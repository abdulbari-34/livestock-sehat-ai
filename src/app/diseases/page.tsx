"use client";

export const dynamic = "force-dynamic";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { ANIMAL_TYPES, ANIMAL_TYPE_LABELS } from "@/lib/constants";
import type { AnimalType, Disease, Urgency } from "@/lib/types";
import VoiceInput from "@/components/voice/VoiceInput";

function urgencyBadge(urgency: Urgency) {
  if (urgency === "emergency") {
    return (
      <span className="inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
        Emergency
      </span>
    );
  }
  if (urgency === "urgent") {
    return (
      <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
        Urgent
      </span>
    );
  }
  return (
    <span className="inline-block rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-800">
      Normal
    </span>
  );
}

export default function DiseasesPage() {
  const [diseases, setDiseases] = useState<Disease[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<AnimalType | "all">("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      const { data, error: fetchError } = await supabase
        .from("diseases")
        .select(
          "id, name, name_urdu, animal_types, symptoms, symptoms_text, prevention, treatment_guidance, urgency, is_verified, created_at"
        )
        .order("name", { ascending: true });
      if (fetchError) {
        setError(fetchError.message);
      } else {
        setDiseases((data ?? []) as Disease[]);
      }
      setLoading(false);
    }
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return diseases.filter((d) => {
      if (filter !== "all" && !d.animal_types.includes(filter)) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        (d.name_urdu ?? "").toLowerCase().includes(q)
      );
    });
  }, [diseases, filter, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#111827]">Disease Library — Bimariyon ki kitab</h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Pakistan mein janwaron ki aam bimariyan — alamat, bachao, aur general
          guidance. Dawaai ki khuraak hamesha vet batayega.
        </p>
      </div>

      <div className="space-y-3 rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={
              filter === "all"
                ? "rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
                : "rounded-full border border-brand-600 bg-white px-4 py-2 font-semibold text-brand-700"
            }
          >
            All
          </button>
          {ANIMAL_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setFilter(t.value)}
              className={
                filter === t.value
                  ? "rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
                  : "rounded-full border border-brand-600 bg-white px-4 py-2 font-semibold text-brand-700"
              }
            >
              {t.label} ({t.label_urdu})
            </button>
          ))}
        </div>
        <div className="flex items-start gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Bimari dhoondhen — naam likhen (e.g. FMD, mastitis)"
            className="w-full rounded-xl border border-[#D6D3D1] bg-white px-3 py-2"
          />
          <VoiceInput
            onResult={(spoken) =>
              setSearch((prev) => (prev ? `${prev} ${spoken}` : spoken))
            }
          />
        </div>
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
            Koi bimari nahi mili — filter ya search badal kar dobara dekhen.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((d) => (
            <Link
              key={d.id}
              href={`/diseases/${d.id}`}
              className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 hover:border-brand-400"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-[#1C1917]">
                  {d.name} {d.name_urdu ? `(${d.name_urdu})` : ""}
                </p>
                {urgencyBadge(d.urgency)}
              </div>
              <p className="mt-2 text-sm text-[#57534E]">
                {d.animal_types.length > 0
                  ? d.animal_types.map((t) => ANIMAL_TYPE_LABELS[t]).join(", ")
                  : "Sab janwar"}
              </p>
              <p className="mt-3 text-sm font-semibold text-brand-700">Detail dekhen →</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
