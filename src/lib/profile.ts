// Shared "make sure this signed-in user has a profiles row" helper.
//
// Why it exists: several tables (marketplace_listings.seller_id,
// animals.owner_id, ...) reference public.profiles(id) — NOT auth.users.
// The auth page tries to create the profile at sign-up/sign-in, but that
// insert is fire-and-forget and can silently fail (e.g. sign-up insert is
// RLS-blocked while email confirmation is pending). A user with no profile
// row then hits a cryptic error on every insert:
//   insert ... violates foreign key constraint "..._fkey"
// This helper runs right before such an insert, creates the missing row
// from the auth user's metadata, and returns a human-readable error
// instead of letting the FK error reach the user.

import { supabase } from "@/lib/supabase/client";

export async function ensureProfile(): Promise<
  { userId: string } | { error: string }
> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return { error: "Sign in khatam ho gaya hai — dobara sign in karen." };
  }

  const { data: existing, error: checkError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();
  if (checkError) {
    return { error: `Profile check nahi ho saka: ${checkError.message}` };
  }
  if (existing) return { userId: user.id };

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const { error: insertError } = await supabase.from("profiles").insert({
    id: user.id,
    name: String(meta.name ?? user.email ?? "Farmer"),
    email: user.email ?? "",
    phone: (meta.phone as string | null) ?? null,
    city: (meta.city as string | null) ?? null,
    role: (meta.role as "farmer" | "vet" | undefined) ?? "farmer",
  });
  if (insertError) {
    return { error: `Profile nahi ban saka: ${insertError.message}` };
  }
  return { userId: user.id };
}
