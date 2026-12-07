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
    <header className="sticky top-0 z-40 border-b border-brand-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-brand-900">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-lg font-bold text-white">
            L
          </span>
          <span className="leading-tight">
            <span className="block text-base font-bold sm:text-lg">Livestock Sehat AI</span>
            <span className="hidden text-xs text-stone-500 sm:block">
              Janwaron ki sehat, AI ki madad se
            </span>
          </span>
        </Link>

        <button
          type="button"
          className="rounded-md border border-stone-300 px-3 py-1.5 text-sm font-medium text-stone-700 md:hidden"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Menu"
        >
          Menu
        </button>

        <nav className="hidden items-center gap-4 text-sm font-medium text-stone-700 md:flex">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="hover:text-brand-700">
              {n.label}
            </Link>
          ))}
          {isAdmin && (
            <Link href="/admin" className="font-semibold text-brand-700">
              Admin
            </Link>
          )}
          {userEmail ? (
            <>
              <Link href="/dashboard" className="hover:text-brand-700">
                Dashboard
              </Link>
              <Link href="/profile" className="hover:text-brand-700">
                Profile
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="rounded-md bg-stone-100 px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-200"
              >
                Sign out
              </button>
            </>
          ) : (
            <Link
              href="/auth"
              className="rounded-md bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>

      {menuOpen && (
        <nav className="border-t border-stone-200 bg-white px-4 py-3 md:hidden">
          <div className="grid grid-cols-2 gap-2 text-sm font-medium text-stone-700">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="rounded-md bg-brand-50 px-3 py-2 hover:bg-brand-100"
                onClick={() => setMenuOpen(false)}
              >
                {n.label}
              </Link>
            ))}
            {isAdmin && (
              <Link
                href="/admin"
                className="rounded-md bg-brand-50 px-3 py-2 font-semibold text-brand-700"
                onClick={() => setMenuOpen(false)}
              >
                Admin
              </Link>
            )}
            {userEmail ? (
              <>
                <Link
                  href="/dashboard"
                  className="rounded-md bg-brand-50 px-3 py-2"
                  onClick={() => setMenuOpen(false)}
                >
                  Dashboard
                </Link>
                <Link
                  href="/profile"
                  className="rounded-md bg-brand-50 px-3 py-2"
                  onClick={() => setMenuOpen(false)}
                >
                  Profile
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  className="rounded-md bg-stone-100 px-3 py-2 text-left"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                href="/auth"
                className="rounded-md bg-brand-600 px-3 py-2 font-semibold text-white"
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
