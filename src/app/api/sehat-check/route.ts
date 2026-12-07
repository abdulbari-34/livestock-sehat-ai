// POST /api/sehat-check — AI Sehat Check.
// Body: { symptoms_text, animal_id?, animal_type?, checklist?: string[] }
// Auth: Bearer <supabase access token> header (verified), or user_id for
// server-side calls. Flow: KB match first, then the multi-provider AI
// (Gemini / OpenAI / Grok / Anthropic / custom) via runSehatAi under the
// admin-configured mode. If no provider answers, the KB result is returned
// as-is (source "kb") — the feature never fakes an AI answer. Duplicate
// checks for the same symptoms within 1 hour return the previous result.

import { NextResponse } from "next/server";
import { matchDiseases } from "@/lib/ai";
import { loadProviderConfig, runSehatAi } from "@/lib/ai-providers";
import { getServerSupabase, getServiceSupabase } from "@/lib/supabase/server";
import type { AiCheckResult, Disease } from "@/lib/types";

function sourceForProvider(provider: string): AiCheckResult["source"] {
  if (provider === "openai") return "kb+openai";
  if (provider === "grok") return "kb+grok";
  if (provider === "anthropic") return "kb+anthropic";
  if (provider === "custom") return "kb+custom";
  return "kb+gemini";
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const symptomsText: string = String(body?.symptoms_text ?? "").trim();
    const checklist: string[] = Array.isArray(body?.checklist)
      ? body.checklist.filter((s: unknown) => typeof s === "string")
      : [];
    const animalId: string | null = body?.animal_id ?? null;
    const animalType: string | undefined = body?.animal_type ?? undefined;

    if (!symptomsText && checklist.length === 0) {
      return NextResponse.json(
        { error: "Symptoms likhen ya checklist se chunen." },
        { status: 400 }
      );
    }
    const fullText = [symptomsText, ...checklist].filter(Boolean).join(". ");

    // Verify the user from the Bearer token (if provided).
    const authHeader = req.headers.get("authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    let userId: string | null = typeof body?.user_id === "string" ? body.user_id : null;
    const anon = getServerSupabase();
    if (token) {
      const { data } = await anon.auth.getUser(token);
      if (data?.user) userId = data.user.id;
    }

    // Load the disease knowledge base (never let a slow DB hang the check).
    const diseases = await Promise.race([
      (async (): Promise<Disease[]> => {
        try {
          const r = await anon
            .from("diseases")
            .select("id, name, name_urdu, animal_types, symptoms, symptoms_text, prevention, treatment_guidance, urgency, is_verified");
          return (r.data ?? []) as Disease[];
        } catch {
          return [] as Disease[];
        }
      })(),
      new Promise<Disease[]>((resolve) => setTimeout(() => resolve([]), 8000)),
    ]);
    const kb = matchDiseases(fullText, diseases, animalType);

    // Duplicate check: same user + same symptoms within 1 hour.
    const service = getServiceSupabase();
    if (userId && service) {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const { data: prev } = await service
        .from("ai_checks")
        .select("id, ai_result, urgency, created_at")
        .eq("user_id", userId)
        .eq("symptoms_text", fullText)
        .gte("created_at", oneHourAgo)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (prev) {
        return NextResponse.json({
          id: prev.id,
          result: prev.ai_result as AiCheckResult,
          urgency: prev.urgency,
          reused: true,
        });
      }
    }

    // Multi-provider AI explanation (optional, never blocks the KB result).
    let result: AiCheckResult = kb;
    const config = await loadProviderConfig(service);
    const ai = await runSehatAi(config, {
      symptomsText: fullText,
      animalType,
      matches: kb.matches,
      urgency: kb.urgency,
    });
    if (ai) {
      result = {
        ...kb,
        ai_explanation: ai.explanation,
        home_care: [...kb.home_care, ...ai.home_care].slice(0, 6),
        source: sourceForProvider(ai.provider),
        ai_provider: ai.providerLabel,
      };
    }

    // Save the check (only when we have a verified user and service key).
    let savedId: string | null = null;
    if (userId && service) {
      const { data: saved } = await service
        .from("ai_checks")
        .insert({
          user_id: userId,
          animal_id: animalId,
          symptoms_text: fullText,
          ai_result: result,
          urgency: result.urgency,
        })
        .select("id")
        .single();
      savedId = saved?.id ?? null;
    }

    return NextResponse.json({ id: savedId, result, urgency: result.urgency });
  } catch (err) {
    console.error("sehat-check error", err);
    return NextResponse.json(
      { error: "Sehat Check mein masla aaya — dobara koshish karen." },
      { status: 500 }
    );
  }
}
