// Admin AI Keys API — GET list, POST upsert, DELETE remove.
// Keys are NEVER returned to the browser in full: only key_hint is sent.
// Full keys are accepted only when saving, over HTTPS, and stored via the
// Supabase Vault helper (fallback: the api_key column when Vault is down).

import { NextResponse } from "next/server";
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

function keyHint(key: string): string {
  if (key.length >= 8) return `${key.slice(0, 4)}...${key.slice(-4)}`;
  return `${key.slice(0, 4)}...`;
}

const PUBLIC_COLUMNS =
  "id, provider, display_name, model, base_url, key_hint, vault_secret_name, is_enabled, priority, last_tested_at, last_test_status, last_test_ms";

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (admin instanceof NextResponse) return admin;
  const service = getServiceSupabase();
  if (!service) {
    return NextResponse.json({ error: "Server setup incomplete." }, { status: 500 });
  }

  const { data: settings } = await service
    .from("ai_settings")
    .select("mode, active_provider_id")
    .eq("id", 1)
    .maybeSingle();
  const { data: providers, error } = await service
    .from("ai_provider_keys")
    .select(PUBLIC_COLUMNS)
    .order("priority", { ascending: true });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({
    settings: {
      mode: (settings as { mode?: string } | null)?.mode ?? "fallback",
      active_provider_id:
        (settings as { active_provider_id?: string | null } | null)?.active_provider_id ??
        null,
    },
    providers: providers ?? [],
  });
}

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (admin instanceof NextResponse) return admin;
  const service = getServiceSupabase();
  if (!service) {
    return NextResponse.json({ error: "Server setup incomplete." }, { status: 500 });
  }

  const body = await req.json().catch(() => ({}));
  const id: string | undefined =
    typeof body?.id === "string" && body.id ? body.id : undefined;
  const provider: string = String(body?.provider ?? "").trim();
  const displayName: string = String(body?.display_name ?? "").trim() || provider;
  const model: string = String(body?.model ?? "").trim();
  const baseUrl: string | null =
    typeof body?.base_url === "string" && body.base_url.trim()
      ? body.base_url.trim()
      : null;
  const isEnabled: boolean = body?.is_enabled !== false;
  const priority: number =
    typeof body?.priority === "number" ? body.priority : 0;
  const apiKey: string =
    typeof body?.api_key === "string" ? body.api_key.trim() : "";

  if (!provider) {
    return NextResponse.json({ error: "Provider zaroori hai." }, { status: 400 });
  }

  // Upsert the metadata row (by id when given, else by provider).
  let rowId = id ?? null;
  if (!rowId) {
    const { data: existing } = await service
      .from("ai_provider_keys")
      .select("id")
      .eq("provider", provider)
      .maybeSingle();
    rowId = (existing as { id?: string } | null)?.id ?? null;
  }

  const metadata: Record<string, unknown> = {
    provider,
    display_name: displayName,
    model,
    base_url: baseUrl,
    is_enabled: isEnabled,
    priority,
    updated_at: new Date().toISOString(),
  };

  if (apiKey) {
    // Try Vault first; fall back to the plain column when Vault is down.
    let vaultSaved = false;
    try {
      const { data, error } = await service.rpc("save_ai_key", {
        p_provider: provider,
        p_key: apiKey,
      });
      if (!error) {
        metadata.vault_secret_name =
          typeof data === "string" && data ? data : `ai_key_${provider}`;
        metadata.api_key = null;
        vaultSaved = true;
      }
    } catch {
      vaultSaved = false;
    }
    if (!vaultSaved) {
      metadata.vault_secret_name = null;
      metadata.api_key = apiKey;
    }
    metadata.key_hint = keyHint(apiKey);
  }

  let saved: unknown = null;
  let saveError: { message: string } | null = null;
  if (rowId) {
    const r = await service
      .from("ai_provider_keys")
      .update(metadata)
      .eq("id", rowId)
      .select(PUBLIC_COLUMNS)
      .single();
    saved = r.data;
    saveError = r.error;
  } else {
    const r = await service
      .from("ai_provider_keys")
      .insert(metadata)
      .select(PUBLIC_COLUMNS)
      .single();
    saved = r.data;
    saveError = r.error;
  }
  if (saveError || !saved) {
    return NextResponse.json(
      { error: saveError?.message ?? "Save nahi hua." },
      { status: 500 }
    );
  }
  return NextResponse.json({ provider: saved });
}

export async function DELETE(req: Request) {
  const admin = await requireAdmin(req);
  if (admin instanceof NextResponse) return admin;
  const service = getServiceSupabase();
  if (!service) {
    return NextResponse.json({ error: "Server setup incomplete." }, { status: 500 });
  }

  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id zaroori hai." }, { status: 400 });
  }

  // Best-effort Vault cleanup; never fail the delete if no helper exists.
  try {
    const { data: row } = await service
      .from("ai_provider_keys")
      .select("provider")
      .eq("id", id)
      .maybeSingle();
    const provider = (row as { provider?: string } | null)?.provider;
    if (provider) {
      await service.rpc("delete_ai_key", { p_provider: provider });
    }
  } catch {
    // No delete helper: the metadata row is still removed below.
  }

  const { error } = await service.from("ai_provider_keys").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
