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
import type { TipSummary } from "@/lib/social";
import { initials } from "@/lib/social";
import Avatar from "@/components/inbox/Avatar";

interface BookingWithVet extends VetBooking {
  vets?: { clinic_name: string; city: string } | null;
}

interface ProfileWithSocial extends Profile {
  avatar_url: string | null;
  bio: string | null;
}

const inputClass =
  "w-full rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-[#1C1917] focus:border-[#16A34A] focus:outline-none focus:ring-1 focus:ring-[#16A34A]";
const labelClass = "mb-1 block text-sm font-semibold text-[#1C1917]";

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

const TIP_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

function animalLabel(a: Animal): string {
  const typeLabel = ANIMAL_TYPE_LABELS[a.type] ?? a.type;
  const name = a.name_or_tag?.trim();
  return name ? `${name} - ${typeLabel}` : typeLabel;
}

function tipStatusBadge(status: string) {
  if (status === "approved")
    return "bg-[#EAF4EC] text-[#166534]";
  if (status === "rejected") return "bg-red-50 text-[#B91C1C]";
  return "bg-amber-50 text-amber-800";
}

export default function ProfilePage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [checkedSession, setCheckedSession] = useState(false);
  const [profile, setProfile] = useState<ProfileWithSocial | null>(null);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [bookings, setBookings] = useState<BookingWithVet[]>([]);
  const [tips, setTips] = useState<TipSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState(PUNJAB_CITIES[0]);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bio, setBio] = useState("");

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
      const [profileRes, animalsRes, listingsRes, bookingsRes, tipsRes] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("id, name, email, phone, city, role, avatar_url, bio, created_at")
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
          supabase
            .from("sehat_tips")
            .select(
              "id, title, description, category, animal_types, city, video_url, thumbnail_url, status, rejection_reason, is_official, is_tip_of_day, views_count, created_at"
            )
            .eq("creator_id", user.id)
            .order("created_at", { ascending: false }),
        ]);
      if (!mounted) return;
      if (profileRes.error) {
        setError(profileRes.error.message);
      } else if (profileRes.data) {
        const p = profileRes.data as ProfileWithSocial;
        setProfile(p);
        setName(p.name);
        setPhone(p.phone ?? "");
        setCity(p.city ?? PUNJAB_CITIES[0]);
        setAvatarUrl(p.avatar_url ?? "");
        setBio(p.bio ?? "");
      }
      if (animalsRes.error) setError(animalsRes.error.message);
      else setAnimals((animalsRes.data ?? []) as Animal[]);
      if (listingsRes.error) setError(listingsRes.error.message);
      else setListings((listingsRes.data ?? []) as MarketplaceListing[]);
      if (bookingsRes.error) setError(bookingsRes.error.message);
      else setBookings((bookingsRes.data ?? []) as unknown as BookingWithVet[]);
      // Tips table aati hai v2 migration se; agar abhi nahi hai to
      // section khali dikhayen, baaki profile kaam karta rahe.
      if (!tipsRes.error) setTips((tipsRes.data ?? []) as TipSummary[]);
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
    if (bio.length > 200) {
      setError("Bio 200 characters se zyada nahi ho sakti.");
      return;
    }
    setSaving(true);
    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        name: name.trim(),
        phone: phone.trim() || null,
        city,
        avatar_url: avatarUrl.trim() || null,
        bio: bio.trim() || null,
      })
      .eq("id", userId);
    setSaving(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            name: name.trim(),
            phone: phone.trim() || null,
            city,
            avatar_url: avatarUrl.trim() || null,
            bio: bio.trim() || null,
          }
        : prev
    );
    setSaved(true);
  }

  if (!checkedSession || loading) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="rounded-2xl border border-[#E7E5E4] bg-white p-5 text-[#57534E] shadow-sm">
          Loading ho raha hai...
        </p>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="mx-auto max-w-md">
        <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 text-center shadow-sm">
          <h1 className="text-xl font-extrabold text-[#111827]">Please sign in</h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Profile dekhne ke liye pehle sign in karen.
          </p>
          <Link
            href="/auth"
            className="mt-4 inline-block rounded-full bg-[#16A34A] px-4 py-2 font-semibold text-white"
          >
            Sign in karen
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <Avatar
          name={name || profile?.name || "?"}
          avatarUrl={avatarUrl.trim() || profile?.avatar_url}
          size={64}
        />
        <div>
          <h1 className="text-2xl font-extrabold text-[#111827]">Meri Profile</h1>
          {profile?.bio && (
            <p className="mt-1 text-sm text-[#57534E]">{profile.bio}</p>
          )}
          <p className="mt-1 text-xs text-[#57534E]">
            Initials avatar tab dikhta hai jab tak aap photo URL na lagayen.
          </p>
        </div>
      </div>

      {error && (
        <p className="rounded-full border border-[#B91C1C]/30 bg-red-50 px-3 py-2 text-sm font-medium text-[#B91C1C]">
          {error}
        </p>
      )}
      {saved && (
        <p className="rounded-full border border-[#16A34A]/30 bg-[#EAF4EC] px-3 py-2 text-sm font-medium text-[#166534]">
          Profile save ho gayi.
        </p>
      )}

      {/* Edit profile */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-[#111827]">Profile edit karen</h2>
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
            <p className="mt-1 text-xs text-[#57534E]">
              Phone number sirf aap dekh sakte hain, public profile par nahi
              dikhta.
            </p>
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
          <div>
            <label htmlFor="profile-avatar" className={labelClass}>
              Profile photo URL (Avatar)
            </label>
            <input
              id="profile-avatar"
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://example.com/meri-photo.jpg"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-[#57534E]">
              Khali chhoren to aapke naam ke initials dikhenge.
            </p>
          </div>
          <div>
            <label htmlFor="profile-bio" className={labelClass}>
              Bio (max 200 characters)
            </label>
            <textarea
              id="profile-bio"
              value={bio}
              onChange={(e) => setBio(e.target.value.slice(0, 200))}
              rows={3}
              maxLength={200}
              placeholder="Apne baare mein aik line likhen, masalan: Multan mein 10 bakriyan palta hoon."
              className={inputClass}
            />
            <p className="mt-1 text-right text-xs text-[#57534E]">
              {bio.length}/200
            </p>
          </div>
          {profile && (
            <p className="text-sm text-[#57534E]">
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
            className="rounded-full bg-[#16A34A] px-4 py-2 font-semibold text-white disabled:opacity-60"
          >
            {saving ? "Save ho raha hai..." : "Save karen"}
          </button>
        </form>
      </section>

      {/* My tips */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold text-[#111827]">
            Meri tips ({tips.length})
          </h2>
          <Link
            href="/tips/new"
            className="text-sm font-semibold text-[#15803D]"
          >
            Nayi tip upload karen
          </Link>
        </div>
        {tips.length === 0 ? (
          <p className="mt-3 text-sm text-[#57534E]">
            Abhi koi tip upload nahi ki. Apni pehli tip banayen aur dosre
            kisano se share karen.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {tips.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7E5E4] px-3 py-2"
              >
                <Link
                  href={`/tips/${t.id}`}
                  className="font-medium text-[#1C1917] hover:text-[#15803D]"
                >
                  {t.title}
                </Link>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tipStatusBadge(t.status)}`}
                >
                  {TIP_STATUS_LABELS[t.status] ?? t.status}
                </span>
                {t.status === "rejected" && t.rejection_reason && (
                  <p className="w-full text-xs text-[#B91C1C]">
                    Reject hone ki wajah: {t.rejection_reason}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* My animals */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold text-[#111827]">
            Mere janwar ({animals.length})
          </h2>
          <Link
            href="/animals/new"
            className="text-sm font-semibold text-[#15803D]"
          >
            Naya janwar add karen
          </Link>
        </div>
        {animals.length === 0 ? (
          <p className="mt-3 text-sm text-[#57534E]">
            Abhi koi janwar add nahi kiya, 
            <Link
              href="/animals/new"
              className="font-semibold text-[#15803D]"
            >
              pehla janwar add karen
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {animals.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E7E5E4] px-3 py-2"
              >
                <Link
                  href={`/animals/${a.id}`}
                  className="font-medium text-[#1C1917] hover:text-[#15803D]"
                >
                  {animalLabel(a)}
                </Link>
                <span className="text-xs font-semibold uppercase tracking-wide text-[#57534E]">
                  {a.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* My marketplace listings */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold text-[#111827]">
            Meri marketplace listings ({listings.length})
          </h2>
          <Link
            href="/marketplace/new"
            className="text-sm font-semibold text-[#15803D]"
          >
            Nayi listing banayen
          </Link>
        </div>
        {listings.length === 0 ? (
          <p className="mt-3 text-sm text-[#57534E]">
            Abhi koi listing nahi hai. Janwar bechna ho to marketplace mein
            listing banayen.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {listings.map((l) => (
              <li
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7E5E4] px-3 py-2"
              >
                <Link
                  href={`/marketplace/${l.id}`}
                  className="font-medium capitalize text-[#1C1917] hover:text-[#15803D]"
                >
                  {l.animal_type}
                  {l.breed ? ` - ${l.breed}` : ""} · Rs{" "}
                  {Number(l.price_pkr).toLocaleString("en-PK")}
                </Link>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    l.status === "available"
                      ? "bg-[#EAF4EC] text-[#166534]"
                      : l.status === "sold"
                        ? "bg-stone-100 text-stone-600"
                        : "bg-amber-50 text-amber-800"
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
      <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold text-[#111827]">
            Meri vet bookings ({bookings.length})
          </h2>
          <Link
            href="/vets"
            className="text-sm font-semibold text-[#15803D]"
          >
            Vet dhoondhen
          </Link>
        </div>
        {bookings.length === 0 ? (
          <p className="mt-3 text-sm text-[#57534E]">
            Abhi koi vet booking nahi hai. Janwar beemar ho to vet directory
            se visit book karen.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {bookings.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7E5E4] px-3 py-2"
              >
                <span className="font-medium text-[#1C1917]">
                  {b.vets?.clinic_name ?? "Vet"}
                  {b.vets?.city ? ` - ${b.vets.city}` : ""} ·{" "}
                  {new Date(b.visit_date + "T00:00:00").toLocaleDateString(
                    "en-GB",
                    { day: "numeric", month: "short", year: "numeric" }
                  )}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    b.status === "confirmed"
                      ? "bg-[#EAF4EC] text-[#166534]"
                      : b.status === "cancelled"
                        ? "bg-red-50 text-red-700"
                        : b.status === "completed"
                          ? "bg-stone-100 text-stone-600"
                          : "bg-amber-50 text-amber-800"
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
