"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { ANIMAL_TYPE_LABELS } from "@/lib/constants";
import type { MarketplaceListing } from "@/lib/types";

export const dynamic = "force-dynamic";

export default function MyListingsPage() {
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (uid: string) => {
    const { data, error: fetchError } = await supabase
      .from("marketplace_listings")
      .select(
        "id, seller_id, animal_type, breed, age_years, gender, price_pkr, city, description, photo_url, status, created_at, expires_at"
      )
      .eq("seller_id", uid)
      .order("created_at", { ascending: false });
    if (fetchError) {
      setError(fetchError.message);
    } else {
      setListings((data ?? []) as MarketplaceListing[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const uid = data.session?.user.id ?? null;
      setUserId(uid);
      if (uid) {
        load(uid);
      } else {
        setLoading(false);
      }
    });
  }, [load]);

  async function updateListing(id: string, patch: Partial<MarketplaceListing>) {
    setBusyId(id);
    setError(null);
    const { error: updError } = await supabase
      .from("marketplace_listings")
      .update(patch)
      .eq("id", id);
    if (updError) {
      setError(updError.message);
    } else {
      setListings((prev) =>
        prev.map((l) => (l.id === id ? { ...l, ...patch } : l))
      );
    }
    setBusyId(null);
  }

  function renewListing(id: string) {
    const expiresAt = new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000
    ).toISOString();
    updateListing(id, { expires_at: expiresAt, status: "available" });
  }

  async function deleteListing(id: string) {
    if (!window.confirm("Ye listing delete karni hai?")) return;
    setBusyId(id);
    setError(null);
    const { error: delError } = await supabase
      .from("marketplace_listings")
      .delete()
      .eq("id", id);
    if (delError) {
      setError(delError.message);
    } else {
      setListings((prev) => prev.filter((l) => l.id !== id));
    }
    setBusyId(null);
  }

  if (loading) {
    return <p className="py-10 text-center text-[#57534E]">Loading your listings...</p>;
  }

  if (!userId) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold text-[#111827]">My Listings</h1>
        <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-[#111827]">
          Apni listings dekhne ke liye sign in karen.{" "}
          <Link href="/auth" className="font-semibold underline">
            Sign in karen
          </Link>
        </p>
        <Link href="/marketplace" className="font-semibold text-brand-700">
          &larr; Back to marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#111827]">My Listings</h1>
          <p className="mt-1 text-[#57534E]">
            Apki marketplace listings — sold mark karen, renew karen, ya delete karen.
          </p>
        </div>
        <Link
          href="/marketplace/new"
          className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
        >
          + Create Listing
        </Link>
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      {listings.length === 0 ? (
        <p className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-[#57534E]">
          Abhi apki koi listing nahi hai.{" "}
          <Link href="/marketplace/new" className="font-semibold text-brand-700">
            Pehli listing banayen
          </Link>
        </p>
      ) : (
        <div className="space-y-4">
          {listings.map((l) => (
            <article
              key={l.id}
              className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-[#111827]">
                    <Link
                      href={`/marketplace/${l.id}`}
                      className="hover:underline"
                    >
                      {ANIMAL_TYPE_LABELS[l.animal_type]}
                      {l.breed ? ` — ${l.breed}` : ""}
                    </Link>
                  </h2>
                  <p className="mt-1 text-sm text-[#57534E]">
                    Rs {l.price_pkr.toLocaleString("en-PK")} · {l.city} ·{" "}
                    {l.age_years} saal · {l.gender === "female" ? "Female" : "Male"}
                  </p>
                  <p className="mt-1 text-xs text-[#57534E]">
                    Posted:{" "}
                    {new Date(l.created_at).toLocaleDateString("en-PK", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}{" "}
                    · Expires:{" "}
                    {new Date(l.expires_at).toLocaleDateString("en-PK", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    l.status === "available"
                      ? "bg-brand-50 text-brand-700"
                      : l.status === "sold"
                        ? "bg-[#F5F5F4] text-[#57534E]"
                        : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {l.status === "available"
                    ? "Available"
                    : l.status === "sold"
                      ? "Sold"
                      : "Expired"}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/marketplace/${l.id}`}
                  className="rounded-full border border-brand-600 bg-white px-4 py-2 text-sm font-semibold text-brand-700"
                >
                  View
                </Link>
                {l.status !== "sold" && (
                  <button
                    type="button"
                    disabled={busyId === l.id}
                    onClick={() => updateListing(l.id, { status: "sold" })}
                    className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                  >
                    Mark Sold
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === l.id}
                  onClick={() => renewListing(l.id)}
                  className="rounded-full border border-brand-600 bg-white px-4 py-2 text-sm font-semibold text-brand-700 disabled:opacity-50"
                >
                  Renew (30 din)
                </button>
                <button
                  type="button"
                  disabled={busyId === l.id}
                  onClick={() => deleteListing(l.id)}
                  className="rounded-full border border-red-600 bg-white px-4 py-2 text-sm font-semibold text-red-600 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
