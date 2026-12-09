// AI Keys & Models panel for /admin (wired in by the coordinator).
// Admin manages AI provider keys here: add/edit keys, pick the mode
// (Single / Fallback / Parallel), test a key live, and try Sehat Check
// with the current setup. Full keys are never shown, only the masked hint.

"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

interface ProviderRow {
  id: string;
  provider: string;
  display_name: string;
  model: string;
  base_url: string | null;
  key_hint: string | null;
  is_enabled: boolean;
  priority: number;
  last_tested_at: string | null;
  last_test_status: string | null;
  last_test_ms: number | null;
}

type TestResult =
  | { status: "loading" }
  | { status: "ok"; ms: number }
  | { status: "failed"; ms: number; error: string };

interface TryResult {
  explanation: string;
  providerLabel: string;
  urgency: string;
  source: string;
}

const PROVIDER_OPTIONS = [
  { value: "gemini", label: "Gemini" },
  { value: "openai", label: "ChatGPT (OpenAI)" },
  { value: "grok", label: "Grok (xAI)" },
  { value: "anthropic", label: "Claude (Anthropic)" },
  { value: "custom", label: "Custom provider" },
];

async function getToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

function ProviderCard({
  provider,
  onSaved,
  onDeleted,
}: {
  provider: ProviderRow;
  onSaved: () => void;
  onDeleted: () => void;
}) {
  const [model, setModel] = useState(provider.model);
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(provider.base_url ?? "");
  const [isEnabled, setIsEnabled] = useState(provider.is_enabled);
  const [priority, setPriority] = useState(provider.priority);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [test, setTest] = useState<TestResult | null>(null);
  const [message, setMessage] = useState("");

  async function save() {
    setSaving(true);
    setMessage("");
    const token = await getToken();
    if (!token) {
      setMessage("Sign in karen.");
      setSaving(false);
      return;
    }
    const res = await fetch("/api/admin/ai-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        id: provider.id,
        provider: provider.provider,
        display_name: provider.display_name,
        model,
        base_url: baseUrl || null,
        is_enabled: isEnabled,
        priority,
        api_key: apiKey || undefined,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage(json?.error ?? "Save nahi hua.");
    } else {
      setApiKey("");
      setMessage("Save ho gaya.");
      onSaved();
    }
    setSaving(false);
  }

  async function remove() {
    if (!window.confirm(`${provider.display_name} ki key delete karen?`)) return;
    setDeleting(true);
    const token = await getToken();
    if (!token) {
      setDeleting(false);
      return;
    }
    const res = await fetch(`/api/admin/ai-keys?id=${encodeURIComponent(provider.id)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) onDeleted();
    setDeleting(false);
  }

  async function runTest() {
    setTest({ status: "loading" });
    const token = await getToken();
    if (!token) {
      setTest({ status: "failed", ms: 0, error: "Sign in karen." });
      return;
    }
    const res = await fetch("/api/admin/ai-keys/test", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ provider_id: provider.id }),
    });
    const json = await res.json().catch(() => ({}));
    if (json?.ok) {
      setTest({ status: "ok", ms: Number(json.ms ?? 0) });
    } else {
      setTest({
        status: "failed",
        ms: Number(json?.ms ?? 0),
        error: String(json?.error ?? "Test fail hua."),
      });
    }
    onSaved();
  }

  return (
    <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-[#111827]">{provider.display_name}</h3>
        <label className="flex items-center gap-2 text-sm font-medium text-[#57534E]">
          <input
            type="checkbox"
            checked={isEnabled}
            onChange={(e) => setIsEnabled(e.target.checked)}
          />
          Enabled
        </label>
      </div>

      <div className="mt-3 space-y-3">
        <div>
          <label className="text-sm font-medium text-[#57534E]">Model</label>
          <input
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="jaise gemini-3.5-flash-lite"
            className="mt-1 w-full rounded-xl border border-[#E7E5E4] px-3 py-2 text-sm outline-none focus:border-[#16A34A]"
          />
        </div>

        <div>
          <label className="text-sm font-medium text-[#57534E]">API key</label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={provider.key_hint ? `Saved key: ${provider.key_hint}` : "Key yahan paste karen"}
            autoComplete="off"
            className="mt-1 w-full rounded-xl border border-[#E7E5E4] px-3 py-2 text-sm outline-none focus:border-[#16A34A]"
          />
          <p className="mt-1 text-xs text-[#57534E]">
            Khali choren to purani key waisi hi rahegi. Poori key kabhi show nahi hoti.
          </p>
        </div>

        {provider.provider === "custom" && (
          <div>
            <label className="text-sm font-medium text-[#57534E]">Base URL</label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.example.com/v1"
              className="mt-1 w-full rounded-xl border border-[#E7E5E4] px-3 py-2 text-sm outline-none focus:border-[#16A34A]"
            />
          </div>
        )}

        <div>
          <label className="text-sm font-medium text-[#57534E]">Priority (kam number pehle try hoga)</label>
          <input
            type="number"
            value={priority}
            onChange={(e) => setPriority(Number(e.target.value) || 0)}
            className="mt-1 w-24 rounded-xl border border-[#E7E5E4] px-3 py-2 text-sm outline-none focus:border-[#16A34A]"
          />
        </div>
      </div>

      {provider.last_test_status && (
        <p className="mt-3 text-xs text-[#57534E]">
          Last test: {provider.last_test_status === "ok" ? "OK" : "Failed"}
          {provider.last_test_ms != null ? `, ${provider.last_test_ms} ms` : ""}
          {provider.last_tested_at
            ? `, ${new Date(provider.last_tested_at).toLocaleString("en-PK")}`
            : ""}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="rounded-full bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={runTest}
          disabled={test?.status === "loading"}
          className="rounded-full border border-[#16A34A] px-4 py-2 text-sm font-semibold text-[#15803D] disabled:opacity-50"
        >
          Test
        </button>
        <button
          type="button"
          onClick={remove}
          disabled={deleting}
          className="rounded-full border border-[#B91C1C] px-4 py-2 text-sm font-semibold text-[#B91C1C] disabled:opacity-50"
        >
          {deleting ? "Deleting..." : "Delete"}
        </button>
      </div>

      {test && (
        <p
          className={`mt-2 text-sm font-medium ${
            test.status === "ok" ? "text-[#15803D]" : test.status === "failed" ? "text-[#B91C1C]" : "text-[#57534E]"
          }`}
        >
          {test.status === "loading" && "Testing..."}
          {test.status === "ok" && `OK, ${(test.ms / 1000).toFixed(1)}s`}
          {test.status === "failed" && `Failed (${(test.ms / 1000).toFixed(1)}s): ${test.error}`}
        </p>
      )}
      {message && <p className="mt-2 text-sm text-[#15803D]">{message}</p>}
    </div>
  );
}

export default function AiKeysPanel() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mode, setMode] = useState("fallback");
  const [activeProviderId, setActiveProviderId] = useState<string | null>(null);
  const [providers, setProviders] = useState<ProviderRow[]>([]);
  const [settingsNote, setSettingsNote] = useState("");

  const [newProvider, setNewProvider] = useState("gemini");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newModel, setNewModel] = useState("");
  const [newKey, setNewKey] = useState("");
  const [adding, setAdding] = useState(false);
  const [addMessage, setAddMessage] = useState("");

  const [trySymptoms, setTrySymptoms] = useState("");
  const [tryRunning, setTryRunning] = useState(false);
  const [tryResult, setTryResult] = useState<TryResult | null>(null);
  const [tryError, setTryError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const token = await getToken();
    if (!token) {
      setError("Ye panel dekhne ke liye sign in karen.");
      setLoading(false);
      return;
    }
    const res = await fetch("/api/admin/ai-keys", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json?.error ?? "Load nahi hua.");
      setLoading(false);
      return;
    }
    setMode(json?.settings?.mode ?? "fallback");
    setActiveProviderId(json?.settings?.active_provider_id ?? null);
    setProviders((json?.providers ?? []) as ProviderRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveSettings(nextMode: string, nextActiveId: string | null) {
    setSettingsNote("");
    const token = await getToken();
    if (!token) return;
    const res = await fetch("/api/admin/ai-keys/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ mode: nextMode, active_provider_id: nextActiveId }),
    });
    if (res.ok) setSettingsNote("Settings save ho gayi.");
  }

  function changeMode(nextMode: string) {
    setMode(nextMode);
    void saveSettings(nextMode, nextMode === "single" ? activeProviderId : activeProviderId);
  }

  function changeActiveProvider(nextId: string) {
    const id = nextId || null;
    setActiveProviderId(id);
    void saveSettings(mode, id);
  }

  async function addProvider() {
    setAdding(true);
    setAddMessage("");
    const token = await getToken();
    if (!token) {
      setAddMessage("Sign in karen.");
      setAdding(false);
      return;
    }
    const displayName =
      newDisplayName.trim() ||
      PROVIDER_OPTIONS.find((o) => o.value === newProvider)?.label ||
      newProvider;
    const res = await fetch("/api/admin/ai-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        provider: newProvider,
        display_name: displayName,
        model: newModel.trim(),
        is_enabled: true,
        priority: providers.length,
        api_key: newKey.trim() || undefined,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setAddMessage(json?.error ?? "Add nahi hua.");
    } else {
      setNewDisplayName("");
      setNewModel("");
      setNewKey("");
      setAddMessage("Provider add ho gaya.");
      await load();
    }
    setAdding(false);
  }

  async function runTry() {
    if (!trySymptoms.trim()) {
      setTryError("Symptoms likhen.");
      return;
    }
    setTryRunning(true);
    setTryError("");
    setTryResult(null);
    const token = await getToken();
    if (!token) {
      setTryError("Sign in karen.");
      setTryRunning(false);
      return;
    }
    const res = await fetch("/api/sehat-check", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ symptoms_text: trySymptoms.trim() }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setTryError(json?.error ?? "Sehat Check nahi chala.");
    } else {
      const result = json?.result ?? {};
      setTryResult({
        explanation: String(result?.ai_explanation ?? "AI explanation nahi mili, sirf knowledge base result hai."),
        providerLabel: String(result?.ai_provider ?? ""),
        urgency: String(json?.urgency ?? result?.urgency ?? ""),
        source: String(result?.source ?? "kb"),
      });
    }
    setTryRunning(false);
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5">
        <p className="text-sm text-[#57534E]">Loading...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5">
        <h2 className="text-lg font-bold text-[#111827]">AI Keys and Models</h2>
        <p className="mt-2 text-sm text-[#B91C1C]">{error}</p>
        <button
          type="button"
          onClick={load}
          className="mt-3 rounded-full border border-[#16A34A] px-4 py-2 text-sm font-semibold text-[#15803D]"
        >
          Dobara load karen
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5">
        <h2 className="text-lg font-bold text-[#111827]">AI Keys and Models</h2>
        <p className="mt-1 text-sm text-[#57534E]">
          Key save karte hi Sehat Check mein live kaam karegi, redeploy ki zaroorat nahi.
        </p>

        <div className="mt-4">
          <label className="text-sm font-medium text-[#57534E]">Mode</label>
          <select
            value={mode}
            onChange={(e) => changeMode(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-sm outline-none focus:border-[#16A34A] sm:w-64"
          >
            <option value="single">Single (ek provider)</option>
            <option value="fallback">Fallback (pehle wala fail ho to agla)</option>
            <option value="parallel">Parallel (sab ek sath, pehla jawab jeetega)</option>
          </select>
        </div>

        {mode === "single" && (
          <div className="mt-3">
            <label className="text-sm font-medium text-[#57534E]">Active provider</label>
            <select
              value={activeProviderId ?? ""}
              onChange={(e) => changeActiveProvider(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-sm outline-none focus:border-[#16A34A] sm:w-64"
            >
              <option value="">Provider chunen</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.display_name} ({p.model || "model set nahi"})
                </option>
              ))}
            </select>
          </div>
        )}
        {settingsNote && <p className="mt-2 text-sm text-[#15803D]">{settingsNote}</p>}
      </div>

      {providers.length === 0 ? (
        <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5">
          <p className="text-sm text-[#57534E]">
            Abhi koi AI provider add nahi hua. Neeche se provider add karen, warna Sehat Check sirf knowledge base se jawab dega.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {providers.map((p) => (
            <ProviderCard key={p.id} provider={p} onSaved={load} onDeleted={load} />
          ))}
        </div>
      )}

      <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5">
        <h3 className="text-base font-bold text-[#111827]">Naya provider add karen</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-[#57534E]">Provider</label>
            <select
              value={newProvider}
              onChange={(e) => setNewProvider(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-sm outline-none focus:border-[#16A34A]"
            >
              {PROVIDER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-[#57534E]">Display name</label>
            <input
              type="text"
              value={newDisplayName}
              onChange={(e) => setNewDisplayName(e.target.value)}
              placeholder="jaise Gemini"
              className="mt-1 w-full rounded-xl border border-[#E7E5E4] px-3 py-2 text-sm outline-none focus:border-[#16A34A]"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-[#57534E]">Model</label>
            <input
              type="text"
              value={newModel}
              onChange={(e) => setNewModel(e.target.value)}
              placeholder="jaise gemini-3.5-flash-lite"
              className="mt-1 w-full rounded-xl border border-[#E7E5E4] px-3 py-2 text-sm outline-none focus:border-[#16A34A]"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-[#57534E]">API key</label>
            <input
              type="password"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              placeholder="Key yahan paste karen"
              autoComplete="off"
              className="mt-1 w-full rounded-xl border border-[#E7E5E4] px-3 py-2 text-sm outline-none focus:border-[#16A34A]"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={addProvider}
          disabled={adding}
          className="mt-3 rounded-full bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {adding ? "Adding..." : "Add provider"}
        </button>
        {addMessage && <p className="mt-2 text-sm text-[#15803D]">{addMessage}</p>}
      </div>

      <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5">
        <h3 className="text-base font-bold text-[#111827]">Try Sehat Check</h3>
        <p className="mt-1 text-sm text-[#57534E]">
          Sample symptoms likhen aur dekhen ke current mode mein kaunsa model jawab deta hai.
        </p>
        <textarea
          value={trySymptoms}
          onChange={(e) => setTrySymptoms(e.target.value)}
          placeholder="jaise bakri ko bukhar hai aur khana nahi kha rahi"
          rows={3}
          className="mt-3 w-full rounded-xl border border-[#E7E5E4] px-3 py-2 text-sm outline-none focus:border-[#16A34A]"
        />
        <button
          type="button"
          onClick={runTry}
          disabled={tryRunning}
          className="mt-3 rounded-full bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {tryRunning ? "Chal raha hai..." : "Run"}
        </button>
        {tryError && <p className="mt-2 text-sm text-[#B91C1C]">{tryError}</p>}
        {tryResult && (
          <div className="mt-3 rounded-xl bg-[#EAF4EC] p-4">
            {tryResult.providerLabel && (
              <p className="text-sm font-bold text-[#166534]">Jawab: {tryResult.providerLabel}</p>
            )}
            <p className="mt-1 text-sm text-[#1C1917]">{tryResult.explanation}</p>
            <p className="mt-2 text-xs text-[#57534E]">
              Urgency: {tryResult.urgency || "normal"} | Source: {tryResult.source}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
