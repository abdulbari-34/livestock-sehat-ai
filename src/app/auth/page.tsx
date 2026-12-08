"use client";

export const dynamic = "force-dynamic";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { PUNJAB_CITIES } from "@/lib/constants";

type Mode = "signin" | "signup";

const inputClass =
  "w-full rounded-xl border border-[#D6D3D1] bg-white px-3 py-2 text-[#1C1917] focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600";
const labelClass = "mb-1 block text-sm font-semibold text-stone-700";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState(PUNJAB_CITIES[0]);
  const [role, setRole] = useState<"farmer" | "vet">("farmer");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function friendlyError(err: { message?: string }): string {
    const msg = err.message ?? "Kuch ghalat ho gaya. Dobara koshish karen.";
    if (/already registered/i.test(msg)) {
      return "Ye email pehle se registered hai — sign in karen.";
    }
    if (/invalid login credentials/i.test(msg)) {
      return "Email ya password ghalat hai. Dobara koshish karen.";
    }
    if (/email.*confirm/i.test(msg)) {
      return "Pehle apne email inbox mein confirmation link kholen, phir sign in karen.";
    }
    return msg;
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!name.trim() || !email.trim() || !password) {
      setError("Naam, email aur password zaroori hain.");
      return;
    }
    if (password.length < 6) {
      setError("Password kam se kam 6 characters ka hona chahiye.");
      return;
    }
    setBusy(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { name: name.trim(), phone: phone.trim() || null, city, role },
      },
    });
    if (signUpError) {
      setError(friendlyError(signUpError));
      setBusy(false);
      return;
    }
    // Supabase returns an empty identities list when the email is already
    // registered but email confirmation is on (no error is raised).
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      setError("Ye email pehle se registered hai — sign in karen.");
      setBusy(false);
      return;
    }
    if (!data.user) {
      setError("Account nahi ban saka. Dobara koshish karen.");
      setBusy(false);
      return;
    }
    // Create the profile row for the new user.
    const { error: profileError } = await supabase.from("profiles").insert({
      id: data.user.id,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || null,
      city,
      role,
    });
    setBusy(false);
    if (profileError) {
      // Email confirmation is on: there is no session yet, so the profile
      // insert is blocked by RLS until the user confirms and signs in.
      // The confirmation message is still the correct next step.
      setMessage(
        "Account ban gaya. Apne email inbox mein confirmation link kholen"
      );
      return;
    }
    setMessage(
      "Account ban gaya. Apne email inbox mein confirmation link kholen"
    );
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!email.trim() || !password) {
      setError("Email aur password likhen.");
      return;
    }
    setBusy(true);
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (signInError) {
      setError(friendlyError(signInError));
      return;
    }
    // If email confirmation was on, the profile row could not be created at
    // sign-up (no session yet). Create it now from the sign-up metadata.
    if (data.user) {
      const { data: existing } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", data.user.id)
        .maybeSingle();
      if (!existing) {
        const meta = data.user.user_metadata ?? {};
        await supabase.from("profiles").insert({
          id: data.user.id,
          name: String(meta.name ?? data.user.email ?? "Farmer"),
          email: data.user.email ?? email.trim(),
          phone: (meta.phone as string | null) ?? null,
          city: (meta.city as string | null) ?? null,
          role: (meta.role as "farmer" | "vet" | undefined) ?? "farmer",
        });
      }
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 sm:p-6">
        <h1 className="text-2xl font-extrabold text-[#111827]">
          {mode === "signin" ? "Sign in karen" : "Naya account banayen"}
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          {mode === "signin"
            ? "Apne account mein sign in karen."
            : "Livestock Sehat AI mein shamil hon — bilkul free."}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-brand-50 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
              setMessage(null);
            }}
            className={`rounded-full px-3 py-2 text-sm font-semibold ${
              mode === "signin"
                ? "bg-brand-600 text-white"
                : "text-brand-800 hover:bg-brand-100"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
              setMessage(null);
            }}
            className={`rounded-full px-3 py-2 text-sm font-semibold ${
              mode === "signup"
                ? "bg-brand-600 text-white"
                : "text-brand-800 hover:bg-brand-100"
            }`}
          >
            Sign up
          </button>
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
        {message && (
          <p className="mt-4 rounded-xl border border-brand-100 bg-brand-50 px-3 py-2 text-sm font-medium text-[#111827]">
            {message}
          </p>
        )}

        <form
          onSubmit={mode === "signin" ? handleSignIn : handleSignUp}
          className="mt-5 space-y-4"
        >
          {mode === "signup" && (
            <>
              <div>
                <label htmlFor="auth-name" className={labelClass}>
                  Naam (Name)
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Apna naam likhen"
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label htmlFor="auth-phone" className={labelClass}>
                  Phone number
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="03XX-XXXXXXX"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="auth-city" className={labelClass}>
                  Sheher (City)
                </label>
                <select
                  id="auth-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={inputClass}
                >
                  {PUNJAB_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="auth-role" className={labelClass}>
                  Ap kaun hain? (Role)
                </label>
                <select
                  id="auth-role"
                  value={role}
                  onChange={(e) =>
                    setRole(e.target.value as "farmer" | "vet")
                  }
                  className={inputClass}
                >
                  <option value="farmer">Farmer (Kissan)</option>
                  <option value="vet">Vet (Doctor)</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-email" className={labelClass}>
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="apka@email.com"
              className={inputClass}
              required
            />
          </div>
          <div>
            <label htmlFor="auth-password" className={labelClass}>
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Kam se kam 6 characters"
              className={inputClass}
              required
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {busy
              ? "Rukiye..."
              : mode === "signin"
                ? "Sign in"
                : "Account banayen"}
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-[#57534E]">
          {mode === "signin" ? (
            <>
              Account nahi hai?{" "}
              <button
                type="button"
                className="font-semibold text-brand-700"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                  setMessage(null);
                }}
              >
                Sign up karen
              </button>
            </>
          ) : (
            <>
              Pehle se account hai?{" "}
              <button
                type="button"
                className="font-semibold text-brand-700"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                  setMessage(null);
                }}
              >
                Sign in karen
              </button>
            </>
          )}
        </p>
      </div>

      <p className="mt-4 text-center text-sm text-[#57534E]">
        <Link href="/" className="font-semibold text-brand-700">
          Home wapas jayen
        </Link>
      </p>
    </div>
  );
}
