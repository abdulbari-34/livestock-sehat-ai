"use client";

export const dynamic = "force-dynamic";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { PUNJAB_CITIES } from "@/lib/constants";
import type { Vet } from "@/lib/types";

function cityFromParam(value: string | null): string {
  if (!value) return "all";
  const match = PUNJAB_CITIES.find((c) => c.toLowerCase() === value.trim().toLowerCase());
  return match ?? "all";
}

function VetsContent() {
  const searchParams = useSearchParams();
  const [vets, setVets] = useState<Vet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [city, setCity] = useState(() => cityFromParam(searchParams.get("city")));
  const [search, setSearch] = useState("");

  // Keep the filter in sync if the ?city= param changes while on the page.
  useEffect(() => {
    setCity(cityFromParam(searchParams.get("city")));
  }, [searchParams]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const { data, error: fetchError } = await supabase
        .from("vets")
        .select("id, user_id, clinic_name, city, phone, fee_pkr, experience_years, is_verified, created_at")
        .order("clinic_name", { ascending: true });
      if (fetchError) {
        setError(fetchError.message);
      } else {
        setVets((data ?? []) as Vet[]);
      }
      setLoading(false);
    }
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vets.filter((v) => {
      if (city !== "all" && v.city !== city) return false;
      if (!q) return true;
      return v.clinic_name.toLowerCase().includes(q);
    });
  }, [vets, city, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#111827]">Vets — Doctor dhoondhen</h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Apne sheher ke vet dhoondhen — clinic, fee, tajurba, aur Verified
          badge dekhen. Sirf verified vet hi verified hota hai.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 sm:flex-row">
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          aria-label="City filter"
          className="rounded-xl border border-[#D6D3D1] bg-white px-3 py-2 sm:w-56"
        >
          <option value="all">All cities</option>
          {PUNJAB_CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Clinic ka naam dhoondhen"
          className="w-full flex-1 rounded-xl border border-[#D6D3D1] bg-white px-3 py-2"
        />
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
          <p className="text-sm text-[#57534E]">Loading...</p>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
          <p className="text-sm text-red-600">{error}</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
          <p className="text-sm text-[#57534E]">
            Koi vet nahi mila — city ya search badal kar dobara dekhen.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((v) => (
            <Link
              key={v.id}
              href={`/vets/${v.id}`}
              className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 hover:border-brand-400"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-[#1C1917]">{v.clinic_name}</p>
                {v.is_verified ? (
                  <span className="inline-block shrink-0 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-800">
                    Verified
                  </span>
                ) : (
                  <span className="inline-block shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                    Unverified
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-[#57534E]">{v.city}</p>
              <p className="mt-2 text-sm text-stone-700">
                Fee:{" "}
                <span className="font-bold text-brand-700">
                  {v.fee_pkr != null ? `Rs ${Number(v.fee_pkr).toLocaleString("en-PK")}` : "—"}
                </span>
                {v.experience_years != null && (
                  <span className="text-[#57534E]"> · {v.experience_years} saal tajurba</span>
                )}
              </p>
              <p className="mt-1 text-sm text-stone-700">Phone: {v.phone}</p>
              <p className="mt-3 text-sm font-semibold text-brand-700">Detail aur booking →</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function VetsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
          <p className="text-sm text-[#57534E]">Loading...</p>
        </div>
      }
    >
      <VetsContent />
    </Suspense>
  );
}
