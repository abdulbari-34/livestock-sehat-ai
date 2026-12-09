// Admin AI key test — POST { provider_id }.
// Sends the tiny prompt "Reply with the single word OK." to that provider,
// measures the round-trip time, stores last_tested_at / last_test_status /
// last_test_ms on the row, and returns { ok, ms, error? }.

import { NextResponse } from "next/server";
import { callProvider, type ProviderEntry } from "@/lib/ai-providers";
import { getServerSupabase, getServiceSupabase, getUserSupabase } from "@/lib/supabase/server";

async function requireAdmin(req: Request): Promise<string | NextResponse> {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) {
    return NextResponse.json({ error: "Sign in karen." }, { status: 401 });
  }
  const anon = getServerSupabase();
  const { data } = await anon.auth.getUser(token);
  const userId = data?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Sign in karen." }, { status: 401 });
  }
  const service = getServiceSupabase();
  if (!service) {
    return NextResponse.json({ error: "Server setup incomplete." }, { status: 500 });
  }
  // Role check with the user's own JWT, exactly like the browser-side admin
  // gate on /admin (which works). The service-role lookup used to fail here
  // even though the profile row is admin; a lookup error is now surfaced
  // instead of silently becoming "Sirf admin."
  const userClient = getUserSupabase(token);
  const { data: profile, error: profileError } = await userClient
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) {
    return NextResponse.json(
      { error: `Profile check failed: ${profileError.message}` },
      { status: 500 }
    );
  }
  if ((profile as { role?: string } | null)?.role !== "admin") {
    return NextResponse.json({ error: "Sirf admin." }, { status: 403 });
  }
  return userId;
}

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (admin instanceof NextResponse) return admin;
  const service = getServiceSupabase();
  if (!service) {
    return NextResponse.json({ error: "Server setup incomplete." }, { status: 500 });
  }

  const body = await req.json().catch(() => ({}));
  const providerId: string = String(body?.provider_id ?? "").trim();
  if (!providerId) {
    return NextResponse.json({ error: "provider_id zaroori hai." }, { status: 400 });
  }

  const { data: row, error: rowError } = await service
    .from("ai_provider_keys")
    .select("id, provider, display_name, model, base_url, api_key, is_enabled, priority")
    .eq("id", providerId)
    .single();
  if (rowError || !row) {
    return NextResponse.json({ error: "Provider nahi mila." }, { status: 404 });
  }
  const providerRow = row as {
    id: string;
    provider: string;
    display_name: string | null;
    model: string | null;
    base_url: string | null;
    api_key: string | null;
  };

  // Resolve the key: Vault first, then the plain column, then env (Gemini).
  let key: string | null = null;
  try {
    const { data, error } = await service.rpc("get_ai_key", {
      p_provider: providerRow.provider,
    });
    if (!error && typeof data === "string" && data.trim()) key = data.trim();
  } catch {
    key = null;
  }
  if (!key && providerRow.api_key) key = providerRow.api_key.trim();
  if (!key && providerRow.provider === "gemini") {
    key = process.env.GEMINI_API_KEY?.trim() || null;
  }

  const entry: ProviderEntry = {
    id: String(providerRow.id),
    provider: providerRow.provider,
    displayName: providerRow.display_name || providerRow.provider,
    model: providerRow.model ?? "",
    baseUrl: providerRow.base_url ?? null,
    key,
    isEnabled: true,
    priority: 0,
  };

  const started = Date.now();
  let ok = false;
  let reply = "";
  let errorMessage = "";
  try {
    reply = await callProvider(entry, "Reply with the single word OK.", 30000);
    ok = reply.trim().length > 0;
    if (!ok) errorMessage = "Khaali jawab mila.";
  } catch (err) {
    ok = false;
    errorMessage = err instanceof Error ? err.message : "Test fail hua.";
  }
  const ms = Date.now() - started;

  await service
    .from("ai_provider_keys")
    .update({
      last_tested_at: new Date().toISOString(),
      last_test_status: ok ? "ok" : "failed",
      last_test_ms: ms,
    })
    .eq("id", providerId);

  if (!ok) {
    return NextResponse.json({ ok: false, ms, error: errorMessage });
  }
  return NextResponse.json({ ok: true, ms, reply: reply.trim().slice(0, 200) });
}
