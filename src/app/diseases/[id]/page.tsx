"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { ANIMAL_TYPE_LABELS, AI_DISCLAIMER } from "@/lib/constants";
import type { Disease, Urgency } from "@/lib/types";

function urgencyBadge(urgency: Urgency) {
  if (urgency === "emergency") {
    return (
      <span className="inline-block rounded-full bg-red-100 px-3 py-1 text-sm font-bold text-red-700">
        Emergency — foran vet se rabta karen
      </span>
    );
  }
  if (urgency === "urgent") {
    return (
      <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800">
        Urgent — foran vet se rabta karen
      </span>
    );
  }
  return (
    <span className="inline-block rounded-full bg-brand-100 px-3 py-1 text-sm font-bold text-brand-800">
      Normal
    </span>
  );
}

export default function DiseaseDetailPage() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : "";
  const [disease, setDisease] = useState<Disease | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      const { data, error: fetchError } = await supabase
        .from("diseases")
        .select(
          "id, name, name_urdu, animal_types, symptoms, symptoms_text, prevention, treatment_guidance, urgency, is_verified, created_at"
        )
        .eq("id", id)
        .single();
      if (fetchError || !data) {
        setError("Bimari nahi mili.");
      } else {
        setDisease(data as Disease);
      }
      setLoading(false);
    }
    if (id) load();
  }, [id]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <p className="text-sm text-[#57534E]">Loading...</p>
      </div>
    );
  }

  if (error || !disease) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <p className="text-sm text-red-600">{error || "Bimari nahi mili."}</p>
        <Link
          href="/diseases"
          className="mt-4 inline-block rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
        >
          Disease library par wapas
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link href="/diseases" className="text-sm font-semibold text-brand-700">
        ← Disease library par wapas
      </Link>

      <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-extrabold text-[#111827]">
            {disease.name} {disease.name_urdu ? `(${disease.name_urdu})` : ""}
          </h1>
          {urgencyBadge(disease.urgency)}
          {disease.is_verified ? (
            <span className="inline-block rounded-full bg-brand-100 px-3 py-1 text-sm font-bold text-brand-800">
              Verified
            </span>
          ) : (
            <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800">
              Unverified
            </span>
          )}
        </div>
        <p className="mt-3 text-sm text-[#57534E]">
          <span className="font-semibold text-[#1C1917]">Janwar: </span>
          {disease.animal_types.length > 0
            ? disease.animal_types.map((t) => ANIMAL_TYPE_LABELS[t]).join(", ")
            : "Sab janwar"}
        </p>
      </div>

      <div className="space-y-4 rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <div>
          <h2 className="font-semibold text-[#111827]">Alamat (Symptoms)</h2>
          {disease.symptoms.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-stone-700">
              {disease.symptoms.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          ) : disease.symptoms_text ? (
            <p className="mt-1 text-sm text-stone-700">{disease.symptoms_text}</p>
          ) : (
            <p className="mt-1 text-sm text-[#57534E]">Alamat abhi darj nahi hain.</p>
          )}
        </div>

        <div>
          <h2 className="font-semibold text-[#111827]">Bachao (Prevention)</h2>
          <p className="mt-1 text-sm text-stone-700">
            {disease.prevention ?? "Bachao ki maloomat abhi darj nahi hain."}
          </p>
        </div>

        <div>
          <h2 className="font-semibold text-[#111827]">
            Treatment guidance — General guidance — dawaai ki khuraak vet batayega
          </h2>
          <p className="mt-1 text-sm text-stone-700">
            {disease.treatment_guidance ?? "Treatment guidance abhi darj nahi hai."}
          </p>
        </div>

        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">
          {AI_DISCLAIMER}
        </p>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/sehat-check"
            className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
          >
            AI Sehat Check karen
          </Link>
          <Link
            href="/vets"
            className="rounded-full border border-brand-600 bg-white px-4 py-2 font-semibold text-brand-700"
          >
            Vet dhoondhen
          </Link>
        </div>
      </div>
    </div>
  );
}
