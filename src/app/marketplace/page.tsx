"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { ANIMAL_TYPES, PUNJAB_CITIES, ANIMAL_TYPE_LABELS } from "@/lib/constants";
import type { MarketplaceListing } from "@/lib/types";

export const dynamic = "force-dynamic";

export default function MarketplacePage() {
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [city, setCity] = useState("");
  const [animalType, setAnimalType] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      const { data, error: fetchError } = await supabase
        .from("marketplace_listings")
        .select(
          "id, seller_id, animal_type, breed, age_years, gender, price_pkr, city, description, photo_url, status, created_at, expires_at"
        )
        .eq("status", "available")
        .order("created_at", { ascending: false });
      if (fetchError) {
        setError(fetchError.message);
      } else {
        setListings((data ?? []) as MarketplaceListing[]);
      }
      setLoading(false);
    }
    load();
  }, []);

  const filtered = useMemo(() => {
    const max = maxPrice.trim() === "" ? null : Number(maxPrice);
    const q = search.trim().toLowerCase();
    return listings.filter((l) => {
      if (city && l.city !== city) return false;
      if (animalType && l.animal_type !== animalType) return false;
      if (max !== null && !Number.isNaN(max) && l.price_pkr > max) return false;
      if (q) {
        const hay = `${l.breed ?? ""} ${l.description ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [listings, city, animalType, maxPrice, search]);

  if (loading) {
    return <p className="py-10 text-center text-[#57534E]">Loading listings...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#111827]">Marketplace</h1>
          <p className="mt-1 text-[#57534E]">
            Janwar khareeden ya bechen — seedha kissan se, bina middleman ke.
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

      <div className="grid gap-3 rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm font-semibold text-stone-700">
          City
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
          >
            <option value="">All cities</option>
            {PUNJAB_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-stone-700">
          Animal type
          <select
            value={animalType}
            onChange={(e) => setAnimalType(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
          >
            <option value="">All types</option>
            {ANIMAL_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-stone-700">
          Max price (Rs)
          <input
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
            placeholder="e.g. 200000"
          />
        </label>
        <label className="block text-sm font-semibold text-stone-700">
          Search breed / description
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
            placeholder="e.g. Sahiwal"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-[#57534E]">
          Abhi koi listing nahi hai.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((l) => (
            <article
              key={l.id}
              className="overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white shadow-sm"
            >
              {l.photo_url ? (
                <img
                  src={l.photo_url}
                  alt={`${ANIMAL_TYPE_LABELS[l.animal_type]}${l.breed ? ` — ${l.breed}` : ""}`}
                  className="h-44 w-full object-cover"
                />
              ) : (
                <div className="flex h-44 w-full items-center justify-center bg-brand-100">
                  <span className="px-4 text-center text-lg font-bold text-brand-800">
                    {ANIMAL_TYPE_LABELS[l.animal_type]}
                  </span>
                </div>
              )}
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-semibold text-[#111827]">
                    {ANIMAL_TYPE_LABELS[l.animal_type]}
                    {l.breed ? ` — ${l.breed}` : ""}
                  </h2>
                  <span className="shrink-0 rounded-full bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700">
                    {l.status === "available" ? "Available" : l.status}
                  </span>
                </div>
                <p className="mt-1 text-xl font-bold text-brand-700">
                  Rs {l.price_pkr.toLocaleString("en-PK")}
                </p>
                <p className="mt-1 text-sm text-[#57534E]">
                  {l.city} · {l.age_years} saal · {l.gender === "female" ? "Female" : "Male"}
                </p>
                <Link
                  href={`/marketplace/${l.id}`}
                  className="mt-4 inline-block rounded-full border border-brand-600 bg-white px-4 py-2 text-sm font-semibold text-brand-700"
                >
                  View details
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
