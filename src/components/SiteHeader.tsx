"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";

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
    <header className="sticky top-0 z-40 border-b border-[#E7E5E4] bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-[#1B4332]">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B4332] text-lg font-bold text-white">
            L
          </span>
          <span className="leading-tight">
            <span className="block text-base font-bold sm:text-lg">Livestock Sehat AI</span>
            <span className="hidden text-xs text-[#57534E] sm:block">
              Janwaron ki sehat, AI ki madad se
            </span>
          </span>
        </Link>

        <button
          type="button"
          className="rounded-xl border border-[#D6D3D1] px-3 py-1.5 text-sm font-medium text-[#57534E] md:hidden"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Menu"
        >
          Menu
        </button>

        <nav className="hidden items-center gap-4 text-sm font-medium text-[#57534E] md:flex">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="hover:text-[#2D6A4F]">
              {n.label}
            </Link>
          ))}
          {isAdmin && (
            <Link href="/admin" className="font-semibold text-[#2D6A4F]">
              Admin
            </Link>
          )}
          {userEmail ? (
            <>
              <Link href="/dashboard" className="hover:text-[#2D6A4F]">
                Dashboard
              </Link>
              <Link href="/profile" className="hover:text-[#2D6A4F]">
                Profile
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="rounded-xl bg-[#F5F5F4] px-3 py-1.5 text-sm font-medium text-[#57534E] hover:bg-[#E7E5E4]"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link
              href="/auth"
              className="rounded-xl bg-[#1B4332] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#2D6A4F]"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>

      {menuOpen && (
        <nav className="border-t border-[#E7E5E4] bg-white px-4 py-3 md:hidden">
          <div className="grid grid-cols-2 gap-2 text-sm font-medium text-[#57534E]">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="rounded-xl bg-[#EAF4EC] px-3 py-2 hover:bg-[#D8EBDD]"
                onClick={() => setMenuOpen(false)}
              >
                {n.label}
              </Link>
            ))}
            {isAdmin && (
              <Link
                href="/admin"
                className="rounded-xl bg-[#EAF4EC] px-3 py-2 font-semibold text-[#2D6A4F]"
                onClick={() => setMenuOpen(false)}
              >
                Admin
              </Link>
            )}
            {userEmail ? (
              <>
                <Link
                  href="/dashboard"
                  className="rounded-xl bg-[#EAF4EC] px-3 py-2"
                  onClick={() => setMenuOpen(false)}
                >
                  Dashboard
                </Link>
                <Link
                  href="/profile"
                  className="rounded-xl bg-[#EAF4EC] px-3 py-2"
                  onClick={() => setMenuOpen(false)}
                >
                  Profile
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  className="rounded-xl bg-[#F5F5F4] px-3 py-2 text-left"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                href="/auth"
                className="rounded-xl bg-[#1B4332] px-3 py-2 font-semibold text-white"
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
