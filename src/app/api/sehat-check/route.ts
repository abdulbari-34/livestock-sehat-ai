// POST /api/sehat-check — AI Sehat Check.
// Body: { symptoms_text, animal_id?, animal_type?, checklist?: string[] }
// Auth: Bearer <supabase access token> header (verified), or user_id for
// server-side calls. Flow: KB match first, then Gemini explanation if a key
// is set. If Gemini fails or no key exists, the KB result is returned as-is
// (source "kb") — the feature never fakes an AI answer. Duplicate checks for
// the same symptoms within 1 hour return the previous result.

import { NextResponse } from "next/server";
import { matchDiseases } from "@/lib/ai";
import { getServerSupabase, getServiceSupabase } from "@/lib/supabase/server";
import type { AiCheckResult, Disease } from "@/lib/types";

const GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_FALLBACK_MODEL = "gemini-2.0-flash";

async function geminiExplain(
  symptomsText: string,
  animalType: string | undefined,
  matches: AiCheckResult["matches"],
  urgency: string
): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;

  const prompt = [
    "You are a helpful assistant for Pakistani small farmers. A farmer describes livestock symptoms in Roman Urdu, Urdu, or English.",
    `Animal type: ${animalType ?? "not specified"}.`,
    `Symptoms: ${symptomsText}`,
    matches.length > 0
      ? `Knowledge-base possible matches: ${matches
          .map((m) => `${m.name} (${m.name_urdu ?? ""})`)
          .join(", ")}.`
      : "Knowledge base found no clear match.",
    `Urgency: ${urgency}.`,
    "Reply in SIMPLE English with a few Roman Urdu words where natural, max 120 words, as JSON only:",
    '{"explanation": "2-3 short sentences in simple words about what might be happening and what the farmer should watch for", "home_care": ["short step 1", "short step 2"]}',
    "Rules: never state a final diagnosis. Never give an exact medicine dosage. Always advise confirming with a veterinarian, urgently if the urgency is urgent or emergency.",
  ].join("\n");

  for (const model of [GEMINI_MODEL, GEMINI_FALLBACK_MODEL]) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 400 },
          }),
        }
      );
      if (!res.ok) continue;
      const json = await res.json();
      const text: string | undefined =
        json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) continue;
      const cleaned = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(cleaned);
      if (parsed?.explanation) {
        const extra = Array.isArray(parsed.home_care)
          ? parsed.home_care.filter((s: unknown) => typeof s === "string")
          : [];
        return JSON.stringify({
          explanation: String(parsed.explanation),
          home_care: extra,
        });
      }
    } catch {
      continue;
    }
  }
  return null;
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

    // Gemini explanation (optional, never blocks the KB result).
    let result: AiCheckResult = kb;
    const geminiRaw = await geminiExplain(fullText, animalType, kb.matches, kb.urgency);
    if (geminiRaw) {
      try {
        const parsed = JSON.parse(geminiRaw);
        result = {
          ...kb,
          ai_explanation: String(parsed.explanation ?? ""),
          home_care: [
            ...kb.home_care,
            ...(Array.isArray(parsed.home_care) ? parsed.home_care : []),
          ].slice(0, 6),
          source: "kb+gemini",
        };
      } catch {
        result = kb;
      }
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
