// Multi-provider AI client for Sehat Check.
// Keys are read from the database on every request (Supabase Vault via the
// save_ai_key / get_ai_key RPC helpers, with the plain ai_provider_keys
// api_key column as fallback), so a key saved in the admin panel works on
// the very next Sehat Check with no redeploy. Env GEMINI_API_KEY is the
// last fallback, for Gemini only. No key is ever hard-coded here.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { AiCheckResult } from "./types";

export type AiMode = "single" | "fallback" | "parallel";

export interface ProviderEntry {
  id: string;
  provider: string;
  displayName: string;
  model: string;
  baseUrl: string | null;
  key: string | null;
  isEnabled: boolean;
  priority: number;
}

export interface AiProviderConfig {
  mode: AiMode;
  activeProviderId: string | null;
  providers: ProviderEntry[];
}

interface ProviderKeyRow {
  id: string;
  provider: string;
  display_name: string | null;
  model: string | null;
  base_url: string | null;
  api_key: string | null;
  is_enabled: boolean | null;
  priority: number | null;
}

function defaultModel(provider: string): string {
  if (provider === "gemini") return "gemini-3.5-flash-lite";
  if (provider === "openai") return "gpt-4o-mini";
  if (provider === "grok") return "grok-2";
  return "";
}

function envGeminiEntry(key: string): ProviderEntry {
  return {
    id: "env-gemini",
    provider: "gemini",
    displayName: "Gemini",
    model: "gemini-3.5-flash-lite",
    baseUrl: null,
    key,
    isEnabled: true,
    priority: 100,
  };
}

async function resolveProviderKey(
  serviceClient: SupabaseClient,
  provider: string,
  fallbackApiKey: string | null
): Promise<string | null> {
  // 1. Supabase Vault, through the SECURITY DEFINER helper.
  try {
    const { data, error } = await serviceClient.rpc("get_ai_key", {
      p_provider: provider,
    });
    if (!error && typeof data === "string" && data.trim()) return data.trim();
  } catch {
    // Vault helper missing: fall through to the column / env fallbacks.
  }
  // 2. Plain api_key column (fallback storage when Vault is unavailable).
  if (fallbackApiKey && fallbackApiKey.trim()) return fallbackApiKey.trim();
  // 3. Env var, Gemini only.
  if (provider === "gemini") {
    const envKey = process.env.GEMINI_API_KEY?.trim();
    if (envKey) return envKey;
  }
  return null;
}

// Read ai_settings (row id=1) + ai_provider_keys ordered by priority.
// Tolerates missing tables (returns an empty config, so Sehat Check stays
// KB-only) and a missing service client (env Gemini only).
export async function loadProviderConfig(
  serviceClient: SupabaseClient | null
): Promise<AiProviderConfig> {
  const envGeminiKey = process.env.GEMINI_API_KEY?.trim() || null;

  if (!serviceClient) {
    return {
      mode: "fallback",
      activeProviderId: null,
      providers: envGeminiKey ? [envGeminiEntry(envGeminiKey)] : [],
    };
  }

  let mode: AiMode = "fallback";
  let activeProviderId: string | null = null;
  try {
    const { data } = await serviceClient
      .from("ai_settings")
      .select("mode, active_provider_id")
      .eq("id", 1)
      .maybeSingle();
    const row = data as { mode?: string; active_provider_id?: string | null } | null;
    if (row?.mode === "single" || row?.mode === "fallback" || row?.mode === "parallel") {
      mode = row.mode;
    }
    activeProviderId = row?.active_provider_id ?? null;
  } catch {
    // ai_settings missing: defaults stand.
  }

  let rows: ProviderKeyRow[] = [];
  try {
    const { data, error } = await serviceClient
      .from("ai_provider_keys")
      .select("id, provider, display_name, model, base_url, api_key, is_enabled, priority")
      .order("priority", { ascending: true });
    if (!error && Array.isArray(data)) rows = data as ProviderKeyRow[];
  } catch {
    rows = [];
  }

  const providers: ProviderEntry[] = [];
  let hasGeminiWithKey = false;
  for (const row of rows) {
    const key = await resolveProviderKey(serviceClient, row.provider, row.api_key);
    if (row.provider === "gemini" && key) hasGeminiWithKey = true;
    providers.push({
      id: String(row.id),
      provider: row.provider,
      displayName: row.display_name || row.provider,
      model: row.model || defaultModel(row.provider),
      baseUrl: row.base_url ?? null,
      key,
      isEnabled: row.is_enabled !== false,
      priority: typeof row.priority === "number" ? row.priority : 0,
    });
  }
  if (!hasGeminiWithKey && envGeminiKey) {
    providers.push(envGeminiEntry(envGeminiKey));
  }
  return { mode, activeProviderId, providers };
}

async function fetchJson(
  url: string,
  init: RequestInit,
  signal: AbortSignal
): Promise<{ ok: boolean; status: number; json: unknown }> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Request timed out.");
    }
    throw err;
  }
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { ok: res.ok, status: res.status, json };
}

async function callGemini(
  provider: ProviderEntry,
  prompt: string,
  signal: AbortSignal
): Promise<string> {
  const model = provider.model || "gemini-3.5-flash-lite";
  const { ok, status, json } = await fetchJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(provider.key ?? "")}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 400 },
      }),
    },
    signal
  );
  if (!ok) throw new Error(`Gemini error ${status}.`);
  const obj = json as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  } | null;
  const parts = obj?.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .map((p) => p.text ?? "")
    .join("")
    .trim();
  if (!text) throw new Error("Gemini ne khaali jawab diya.");
  return text;
}

function openAiBase(provider: ProviderEntry): string {
  if (provider.provider === "openai") return "https://api.openai.com/v1";
  if (provider.provider === "grok") return "https://api.x.ai/v1";
  if (provider.baseUrl && provider.baseUrl.trim()) {
    return provider.baseUrl.replace(/\/+$/, "");
  }
  throw new Error("Custom provider ke liye base URL zaroori hai.");
}

async function callOpenAiCompatible(
  provider: ProviderEntry,
  prompt: string,
  signal: AbortSignal
): Promise<string> {
  if (!provider.model) throw new Error("Model name set nahi hai.");
  const base = openAiBase(provider);
  const { ok, status, json } = await fetchJson(
    `${base}/chat/completions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.key ?? ""}`,
      },
      body: JSON.stringify({
        model: provider.model,
        messages: [
          {
            role: "system",
            content:
              "You are a helpful assistant for Pakistani small farmers. Reply in simple English with a few Roman Urdu words.",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.3,
        max_tokens: 400,
      }),
    },
    signal
  );
  if (!ok) throw new Error(`${provider.displayName} error ${status}.`);
  const obj = json as {
    choices?: { message?: { content?: string } }[];
  } | null;
  const text = (obj?.choices?.[0]?.message?.content ?? "").trim();
  if (!text) throw new Error(`${provider.displayName} ne khaali jawab diya.`);
  return text;
}

async function callAnthropic(
  provider: ProviderEntry,
  prompt: string,
  signal: AbortSignal
): Promise<string> {
  if (!provider.model) throw new Error("Model name set nahi hai.");
  const { ok, status, json } = await fetchJson(
    "https://api.anthropic.com/v1/messages",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": provider.key ?? "",
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: provider.model,
        max_tokens: 400,
        messages: [{ role: "user", content: prompt }],
      }),
    },
    signal
  );
  if (!ok) throw new Error(`Anthropic error ${status}.`);
  const obj = json as {
    content?: { type?: string; text?: string }[];
  } | null;
  const text = (obj?.content ?? [])
    .filter((b) => b.type === "text")
    .map((b) => b.text ?? "")
    .join("")
    .trim();
  if (!text) throw new Error("Anthropic ne khaali jawab diya.");
  return text;
}

// Call one provider with a timeout. Throws on any failure.
export async function callProvider(
  provider: ProviderEntry,
  prompt: string,
  timeoutMs = 30000
): Promise<string> {
  if (!provider.key) throw new Error(`${provider.displayName} ki key set nahi hai.`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    if (provider.provider === "gemini") {
      return await callGemini(provider, prompt, controller.signal);
    }
    if (provider.provider === "anthropic") {
      return await callAnthropic(provider, prompt, controller.signal);
    }
    return await callOpenAiCompatible(provider, prompt, controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

export interface SehatAiInput {
  symptomsText: string;
  animalType: string | undefined;
  matches: AiCheckResult["matches"];
  urgency: string;
}

export interface SehatAiOutput {
  explanation: string;
  home_care: string[];
  providerLabel: string;
  provider: string;
}

// The same prompt the old Gemini-only route used: JSON only, max 120
// words, never a final diagnosis, never an exact dosage, always advise
// confirming with a vet.
function buildPrompt(input: SehatAiInput): string {
  return [
    "You are a helpful assistant for Pakistani small farmers. A farmer describes livestock symptoms in Roman Urdu, Urdu, or English.",
    `Animal type: ${input.animalType ?? "not specified"}.`,
    `Symptoms: ${input.symptomsText}`,
    input.matches.length > 0
      ? `Knowledge-base possible matches: ${input.matches
          .map((m) => `${m.name} (${m.name_urdu ?? ""})`)
          .join(", ")}.`
      : "Knowledge base found no clear match.",
    `Urgency: ${input.urgency}.`,
    "Reply in SIMPLE English with a few Roman Urdu words where natural, max 120 words, as JSON only:",
    '{"explanation": "2-3 short sentences in simple words about what might be happening and what the farmer should watch for", "home_care": ["short step 1", "short step 2"]}',
    "Rules: never state a final diagnosis. Never give an exact medicine dosage. Always advise confirming with a veterinarian, urgently if the urgency is urgent or emergency.",
  ].join("\n");
}

function parseAiJson(text: string): { explanation: string; home_care: string[] } | null {
  try {
    const cleaned = text.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned) as {
      explanation?: unknown;
      home_care?: unknown;
    };
    if (!parsed || typeof parsed.explanation !== "string" || !parsed.explanation.trim()) {
      return null;
    }
    const homeCare = Array.isArray(parsed.home_care)
      ? parsed.home_care.filter((s: unknown) => typeof s === "string")
      : [];
    return { explanation: parsed.explanation.trim(), home_care: homeCare };
  } catch {
    return null;
  }
}

async function tryProvider(
  entry: ProviderEntry,
  prompt: string
): Promise<SehatAiOutput | null> {
  try {
    const text = await callProvider(entry, prompt);
    const parsed = parseAiJson(text);
    if (!parsed) return null;
    return {
      explanation: parsed.explanation,
      home_care: parsed.home_care,
      providerLabel: entry.displayName,
      provider: entry.provider,
    };
  } catch {
    return null;
  }
}

// Run the Sehat Check AI under the configured mode. Returns null when no
// provider answers, so the caller falls back to the KB result.
export async function runSehatAi(
  config: AiProviderConfig,
  input: SehatAiInput
): Promise<SehatAiOutput | null> {
  const prompt = buildPrompt(input);
  const usable = config.providers.filter((p) => p.isEnabled && p.key);
  if (usable.length === 0) return null;

  if (config.mode === "single") {
    const active = usable.find((p) => p.id === config.activeProviderId);
    if (!active) return null;
    return tryProvider(active, prompt);
  }

  if (config.mode === "parallel") {
    try {
      return await Promise.any(
        usable.map(async (p) => {
          const out = await tryProvider(p, prompt);
          if (!out) throw new Error("no answer");
          return out;
        })
      );
    } catch {
      return null;
    }
  }

  // Fallback: enabled providers in priority order, first success wins.
  const ordered = [...usable].sort((a, b) => a.priority - b.priority);
  for (const p of ordered) {
    const out = await tryProvider(p, prompt);
    if (out) return out;
  }
  return null;
}
