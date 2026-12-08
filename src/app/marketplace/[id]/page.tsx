"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { ANIMAL_TYPE_LABELS } from "@/lib/constants";
import type { MarketplaceListing, Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function ListingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const listingId = String(params.id);

  const [listing, setListing] = useState<MarketplaceListing | null>(null);
  const [seller, setSeller] = useState<Profile | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      const { data: sessionData } = await supabase.auth.getSession();
      setUserId(sessionData.session?.user.id ?? null);

      const { data, error: fetchError } = await supabase
        .from("marketplace_listings")
        .select(
          "id, seller_id, animal_type, breed, age_years, gender, price_pkr, city, description, photo_url, status, created_at, expires_at"
        )
        .eq("id", listingId)
        .single();
      if (fetchError || !data) {
        setError(fetchError?.message ?? "Listing nahi mili.");
        setLoading(false);
        return;
      }
      const row = data as MarketplaceListing;
      setListing(row);

      const { data: sellerRow } = await supabase
        .from("profiles")
        .select("id, name, email, phone, city, role, created_at")
        .eq("id", row.seller_id)
        .single();
      if (sellerRow) setSeller(sellerRow as Profile);
      setLoading(false);
    }
    load();
  }, [listingId]);

  async function updateListing(patch: Partial<MarketplaceListing>) {
    if (!listing) return;
    setActionBusy(true);
    setError(null);
    const { error: updError } = await supabase
      .from("marketplace_listings")
      .update(patch)
      .eq("id", listing.id);
    if (updError) {
      setError(updError.message);
      setActionBusy(false);
      return;
    }
    setListing({ ...listing, ...patch });
    setActionBusy(false);
  }

  async function deleteListing() {
    if (!listing) return;
    if (!window.confirm("Ye listing delete karni hai?")) return;
    setActionBusy(true);
    setError(null);
    const { error: delError } = await supabase
      .from("marketplace_listings")
      .delete()
      .eq("id", listing.id);
    if (delError) {
      setError(delError.message);
      setActionBusy(false);
      return;
    }
    router.push("/marketplace");
  }

  function renewListing() {
    const expiresAt = new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000
    ).toISOString();
    updateListing({ expires_at: expiresAt, status: "available" });
  }

  if (loading) {
    return <p className="py-10 text-center text-[#57534E]">Loading listing...</p>;
  }

  if (error && !listing) {
    return (
      <div className="space-y-4">
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        <Link href="/marketplace" className="font-semibold text-brand-700">
          &larr; Back to marketplace
        </Link>
      </div>
    );
  }

  if (!listing) return null;
  const isSeller = userId !== null && userId === listing.seller_id;

  return (
    <div className="space-y-6">
      <Link href="/marketplace" className="text-sm font-semibold text-brand-700">
        &larr; Back to marketplace
      </Link>

      {error && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white shadow-sm">
        {listing.photo_url ? (
          <img
            src={listing.photo_url}
            alt={`${ANIMAL_TYPE_LABELS[listing.animal_type]}${listing.breed ? ` — ${listing.breed}` : ""}`}
            className="h-72 w-full object-cover"
          />
        ) : (
          <div className="flex h-72 w-full items-center justify-center bg-brand-100">
            <span className="px-4 text-center text-2xl font-bold text-brand-800">
              {ANIMAL_TYPE_LABELS[listing.animal_type]}
            </span>
          </div>
        )}
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h1 className="text-2xl font-extrabold text-[#111827]">
              {ANIMAL_TYPE_LABELS[listing.animal_type]}
              {listing.breed ? ` — ${listing.breed}` : ""}
            </h1>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                listing.status === "available"
                  ? "bg-brand-50 text-brand-700"
                  : listing.status === "sold"
                    ? "bg-[#F5F5F4] text-[#57534E]"
                    : "bg-amber-50 text-amber-800"
              }`}
            >
              {listing.status === "available"
                ? "Available"
                : listing.status === "sold"
                  ? "Sold"
                  : "Expired"}
            </span>
          </div>

          <p className="text-3xl font-bold text-brand-700">
            Rs {listing.price_pkr.toLocaleString("en-PK")}
          </p>

          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-[#57534E]">City</dt>
              <dd className="text-stone-800">{listing.city}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#57534E]">Age</dt>
              <dd className="text-stone-800">{listing.age_years} saal</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#57534E]">Gender</dt>
              <dd className="text-stone-800">
                {listing.gender === "female" ? "Female" : "Male"}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[#57534E]">Posted on</dt>
              <dd className="text-stone-800">{formatDate(listing.created_at)}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#57534E]">Expires on</dt>
              <dd className="text-stone-800">{formatDate(listing.expires_at)}</dd>
            </div>
          </dl>

          {listing.description && (
            <div>
              <h2 className="font-semibold text-stone-700">Description</h2>
              <p className="mt-1 whitespace-pre-wrap text-stone-700">
                {listing.description}
              </p>
            </div>
          )}

          <div className="rounded-xl bg-brand-50 p-4">
            <h2 className="font-semibold text-[#111827]">Seller contact</h2>
            {userId ? (
              <div className="mt-2 text-sm text-stone-700">
                <p className="font-semibold">{seller?.name ?? "Seller"}</p>
                {seller?.city && <p>{seller.city}</p>}
                {seller?.phone ? (
                  <a
                    href={`tel:${seller.phone}`}
                    className="mt-1 inline-block rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
                  >
                    Call: {seller.phone}
                  </a>
                ) : (
                  <p className="mt-1">Phone number available nahi hai.</p>
                )}
              </div>
            ) : (
              <p className="mt-2 text-sm text-stone-700">
                Sign in to see contact.{" "}
                <Link href="/auth" className="font-semibold underline">
                  Sign in karen
                </Link>
              </p>
            )}
          </div>

          {isSeller && (
            <div className="flex flex-wrap gap-2 border-t border-[#E7E5E4] pt-4">
              {listing.status !== "sold" && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => updateListing({ status: "sold" })}
                  className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  Mark Sold
                </button>
              )}
              <button
                type="button"
                disabled={actionBusy}
                onClick={renewListing}
                className="rounded-full border border-brand-600 bg-white px-4 py-2 font-semibold text-brand-700 disabled:opacity-50"
              >
                Renew (30 din)
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={deleteListing}
                className="rounded-full border border-red-600 bg-white px-4 py-2 font-semibold text-red-600 disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
