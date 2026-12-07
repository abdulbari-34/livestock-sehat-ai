"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { PUNJAB_CITIES, ANIMAL_TYPE_LABELS } from "@/lib/constants";
import type {
  Animal,
  MarketplaceListing,
  Profile,
  VetBooking,
} from "@/lib/types";

interface BookingWithVet extends VetBooking {
  vets?: { clinic_name: string; city: string } | null;
}

const inputClass =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600";
const labelClass = "mb-1 block text-sm font-semibold text-stone-700";

const BOOKING_STATUS_LABELS: Record<string, string> = {
  requested: "Requested",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

const LISTING_STATUS_LABELS: Record<string, string> = {
  available: "Available",
  sold: "Sold",
  expired: "Expired",
};

function animalLabel(a: Animal): string {
  const typeLabel = ANIMAL_TYPE_LABELS[a.type] ?? a.type;
  const name = a.name_or_tag?.trim();
  return name ? `${name} — ${typeLabel}` : typeLabel;
}

export default function ProfilePage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [checkedSession, setCheckedSession] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [bookings, setBookings] = useState<BookingWithVet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState(PUNJAB_CITIES[0]);

  useEffect(() => {
    let mounted = true;
    async function load() {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user ?? null;
      if (!mounted) return;
      setCheckedSession(true);
      if (!user) {
        setLoading(false);
        return;
      }
      setUserId(user.id);
      const [profileRes, animalsRes, listingsRes, bookingsRes] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("id, name, email, phone, city, role, created_at")
            .eq("id", user.id)
            .maybeSingle(),
          supabase
            .from("animals")
            .select(
              "id, owner_id, type, breed, name_or_tag, age_years, age_months, gender, weight_kg, photo_url, purchase_date, purchase_price_pkr, status, created_at"
            )
            .eq("owner_id", user.id)
            .order("created_at", { ascending: false }),
          supabase
            .from("marketplace_listings")
            .select(
              "id, seller_id, animal_type, breed, age_years, gender, price_pkr, city, description, photo_url, status, created_at, expires_at"
            )
            .eq("seller_id", user.id)
            .order("created_at", { ascending: false }),
          supabase
            .from("vet_bookings")
            .select(
              "id, vet_id, farmer_id, animal_id, visit_date, status, notes, created_at, vets(clinic_name, city)"
            )
            .eq("farmer_id", user.id)
            .order("visit_date", { ascending: false }),
        ]);
      if (!mounted) return;
      if (profileRes.error) {
        setError(profileRes.error.message);
      } else if (profileRes.data) {
        const p = profileRes.data as Profile;
        setProfile(p);
        setName(p.name);
        setPhone(p.phone ?? "");
        setCity(p.city ?? PUNJAB_CITIES[0]);
      }
      if (animalsRes.error) setError(animalsRes.error.message);
      else setAnimals((animalsRes.data ?? []) as Animal[]);
      if (listingsRes.error) setError(listingsRes.error.message);
      else setListings((listingsRes.data ?? []) as MarketplaceListing[]);
      if (bookingsRes.error) setError(bookingsRes.error.message);
      else setBookings((bookingsRes.data ?? []) as unknown as BookingWithVet[]);
      setLoading(false);
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setError(null);
    setSaved(false);
    if (!name.trim()) {
      setError("Naam khali nahi ho sakta.");
      return;
    }
    setSaving(true);
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ name: name.trim(), phone: phone.trim() || null, city })
      .eq("id", userId);
    setSaving(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setProfile((prev) =>
      prev
        ? { ...prev, name: name.trim(), phone: phone.trim() || null, city }
        : prev
    );
    setSaved(true);
  }

  if (!checkedSession || loading) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="rounded-xl border border-stone-200 bg-white p-5 text-stone-600">
          Loading ho raha hai...
        </p>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="mx-auto max-w-md">
        <div className="rounded-xl border border-stone-200 bg-white p-5 text-center">
          <h1 className="text-xl font-bold text-brand-900">Please sign in</h1>
          <p className="mt-2 text-sm text-stone-600">
            Profile dekhne ke liye pehle sign in karen.
          </p>
          <Link
            href="/auth"
            className="mt-4 inline-block rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
          >
            Sign in karen
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Meri Profile</h1>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      {saved && (
        <p className="rounded-lg border border-brand-100 bg-brand-50 px-3 py-2 text-sm font-medium text-brand-900">
          Profile save ho gayi.
        </p>
      )}

      {/* Edit profile */}
      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="text-lg font-bold text-stone-900">Profile edit karen</h2>
        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div>
            <label htmlFor="profile-name" className={labelClass}>
              Naam (Name)
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label htmlFor="profile-phone" className={labelClass}>
              Phone number
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="03XX-XXXXXXX"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="profile-city" className={labelClass}>
              Sheher (City)
            </label>
            <select
              id="profile-city"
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
          {profile && (
            <p className="text-sm text-stone-500">
              Email: {profile.email} · Role:{" "}
              {profile.role === "farmer"
                ? "Farmer (Kissan)"
                : profile.role === "vet"
                  ? "Vet (Doctor)"
                  : "Admin"}
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {saving ? "Save ho raha hai..." : "Save karen"}
          </button>
        </form>
      </section>

      {/* My animals */}
      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold text-stone-900">
            Mere janwar ({animals.length})
          </h2>
          <Link href="/animals/new" className="text-sm font-semibold">
            Naya janwar add karen
          </Link>
        </div>
        {animals.length === 0 ? (
          <p className="mt-3 text-sm text-stone-600">
            Abhi koi janwar add nahi kiya —{" "}
            <Link href="/animals/new" className="font-semibold">
              pehla janwar add karen
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {animals.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 px-3 py-2"
              >
                <Link
                  href={`/animals/${a.id}`}
                  className="font-medium text-stone-900 hover:text-brand-700"
                >
                  {animalLabel(a)}
                </Link>
                <span className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                  {a.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* My marketplace listings */}
      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold text-stone-900">
            Meri marketplace listings ({listings.length})
          </h2>
          <Link href="/marketplace/new" className="text-sm font-semibold">
            Nayi listing banayen
          </Link>
        </div>
        {listings.length === 0 ? (
          <p className="mt-3 text-sm text-stone-600">
            Abhi koi listing nahi hai. Janwar bechna ho to marketplace mein
            listing banayen.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {listings.map((l) => (
              <li
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 px-3 py-2"
              >
                <Link
                  href={`/marketplace/${l.id}`}
                  className="font-medium capitalize text-stone-900 hover:text-brand-700"
                >
                  {l.animal_type}
                  {l.breed ? ` — ${l.breed}` : ""} · Rs{" "}
                  {Number(l.price_pkr).toLocaleString("en-PK")}
                </Link>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    l.status === "available"
                      ? "bg-brand-50 text-brand-700"
                      : l.status === "sold"
                        ? "bg-stone-100 text-stone-600"
                        : "bg-amber-50 text-amber-600"
                  }`}
                >
                  {LISTING_STATUS_LABELS[l.status] ?? l.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* My vet bookings */}
      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold text-stone-900">
            Meri vet bookings ({bookings.length})
          </h2>
          <Link href="/vets" className="text-sm font-semibold">
            Vet dhoondhen
          </Link>
        </div>
        {bookings.length === 0 ? (
          <p className="mt-3 text-sm text-stone-600">
            Abhi koi vet booking nahi hai. Janwar beemar ho to vet directory
            se visit book karen.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {bookings.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 px-3 py-2"
              >
                <span className="font-medium text-stone-900">
                  {b.vets?.clinic_name ?? "Vet"}
                  {b.vets?.city ? ` — ${b.vets.city}` : ""} ·{" "}
                  {new Date(b.visit_date + "T00:00:00").toLocaleDateString(
                    "en-GB",
                    { day: "numeric", month: "short", year: "numeric" }
                  )}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    b.status === "confirmed"
                      ? "bg-brand-50 text-brand-700"
                      : b.status === "cancelled"
                        ? "bg-red-50 text-red-700"
                        : b.status === "completed"
                          ? "bg-stone-100 text-stone-600"
                          : "bg-amber-50 text-amber-600"
                  }`}
                >
                  {BOOKING_STATUS_LABELS[b.status] ?? b.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
