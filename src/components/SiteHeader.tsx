"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { ensureProfile } from "@/lib/profile";

export interface NavItem {
  href: string;
  label: string;
}

export default function SiteHeader({ nav }: { nav: NavItem[] }) {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const email = data.session?.user?.email ?? null;
      setUserEmail(email);
      if (data.session?.user) {
        // Guarantee: a signed-in user always has a profiles row. The
        // sign-up insert is RLS-blocked while email confirmation is
        // pending (no session yet), and the sign-in form's fallback only
        // runs on a fresh password sign-in — restored sessions skipped
        // it, so users ended up with no profile row and hit foreign-key
        // errors on every insert (marketplace, animals, ...). The header
        // runs on every page, so this covers every sign-in path.
        await ensureProfile();
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.session.user.id)
          .maybeSingle();
        if (mounted && profile?.role === "admin") setIsAdmin(true);
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
      if (!session?.user) setIsAdmin(false);
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function signOut() {
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7E5E4] bg-white shadow-sm">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-[#111827]">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#16A34A] text-lg font-bold text-white">
            L
          </span>
          <span className="leading-tight">
            <span className="block text-base font-extrabold sm:text-lg">Livestock Sehat AI</span>
            <span className="hidden text-xs text-[#57534E] sm:block">
              Janwaron ki sehat, AI ki madad se
            </span>
          </span>
        </Link>

        <button
          type="button"
          className="rounded-full border border-[#D6D3D1] px-3 py-1.5 text-sm font-medium text-[#1C1917] md:hidden"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Menu"
        >
          Menu
        </button>

        <nav className="hidden items-center gap-4 text-sm font-medium text-[#1C1917] md:flex">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="hover:text-[#15803D]">
              {n.label}
            </Link>
          ))}
          {isAdmin && (
            <Link href="/admin" className="font-semibold text-[#15803D]">
              Admin
            </Link>
          )}
          {userEmail ? (
            <>
              <Link href="/dashboard" className="hover:text-[#15803D]">
                Dashboard
              </Link>
              <Link href="/profile" className="hover:text-[#15803D]">
                Profile
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="rounded-full bg-[#F5F5F4] px-3 py-1.5 text-sm font-medium text-[#1C1917] hover:bg-[#E7E5E4]"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link
              href="/auth"
              className="rounded-full bg-[#16A34A] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#15803D]"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>

      {menuOpen && (
        <nav className="border-t border-[#E7E5E4] bg-white px-4 py-3 md:hidden">
          <div className="grid grid-cols-2 gap-2 text-sm font-medium text-[#1C1917]">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="rounded-full bg-[#F0FDF4] px-3 py-2 hover:bg-[#DCFCE7]"
                onClick={() => setMenuOpen(false)}
              >
                {n.label}
              </Link>
            ))}
            {isAdmin && (
              <Link
                href="/admin"
                className="rounded-full bg-[#F0FDF4] px-3 py-2 font-semibold text-[#15803D]"
                onClick={() => setMenuOpen(false)}
              >
                Admin
              </Link>
            )}
            {userEmail ? (
              <>
                <Link
                  href="/dashboard"
                  className="rounded-full bg-[#F0FDF4] px-3 py-2"
                  onClick={() => setMenuOpen(false)}
                >
                  Dashboard
                </Link>
                <Link
                  href="/profile"
                  className="rounded-full bg-[#F0FDF4] px-3 py-2"
                  onClick={() => setMenuOpen(false)}
                >
                  Profile
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  className="rounded-full bg-[#F5F5F4] px-3 py-2 text-left"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                href="/auth"
                className="rounded-full bg-[#16A34A] px-3 py-2 font-semibold text-white"
                onClick={() => setMenuOpen(false)}
              >
                Sign in
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
