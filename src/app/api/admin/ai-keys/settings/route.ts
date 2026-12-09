// Admin AI settings API — GET / POST the singleton ai_settings row (id=1).
// GET defaults to mode "fallback" when no row exists yet.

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

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (admin instanceof NextResponse) return admin;
  const service = getServiceSupabase();
  if (!service) {
    return NextResponse.json({ error: "Server setup incomplete." }, { status: 500 });
  }
  const { data } = await service
    .from("ai_settings")
    .select("mode, active_provider_id")
    .eq("id", 1)
    .maybeSingle();
  const row = data as { mode?: string; active_provider_id?: string | null } | null;
  return NextResponse.json({
    mode: row?.mode ?? "fallback",
    active_provider_id: row?.active_provider_id ?? null,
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
  const mode: string = String(body?.mode ?? "");
  if (mode !== "single" && mode !== "fallback" && mode !== "parallel") {
    return NextResponse.json({ error: "Mode galat hai." }, { status: 400 });
  }
  const activeProviderId: string | null =
    typeof body?.active_provider_id === "string" && body.active_provider_id
      ? body.active_provider_id
      : null;

  const { data, error } = await service
    .from("ai_settings")
    .upsert(
      {
        id: 1,
        mode,
        active_provider_id: activeProviderId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    )
    .select("mode, active_provider_id")
    .single();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({
    mode: (data as { mode?: string } | null)?.mode ?? mode,
    active_provider_id:
      (data as { active_provider_id?: string | null } | null)?.active_provider_id ??
      activeProviderId,
  });
}
