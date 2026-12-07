"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import {
  ANIMAL_TYPES,
  ANIMAL_TYPE_LABELS,
  SYMPTOM_CHECKLIST,
  AI_DISCLAIMER,
} from "@/lib/constants";
import type { AiCheck, AiCheckResult, Animal, AnimalType, Urgency } from "@/lib/types";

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
      <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-700">
        Urgent — foran vet se rabta karen
      </span>
    );
  }
  return (
    <span className="inline-block rounded-full bg-brand-100 px-3 py-1 text-sm font-bold text-brand-700">
      Normal
    </span>
  );
}

function confidenceLabel(confidence: string) {
  if (confidence === "high") return "High confidence";
  if (confidence === "medium") return "Medium confidence";
  return "Low confidence";
}

export default function SehatCheckPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [selectedAnimalId, setSelectedAnimalId] = useState("");
  const [animalType, setAnimalType] = useState<AnimalType | "">("");
  const [symptomsText, setSymptomsText] = useState("");
  const [checked, setChecked] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AiCheckResult | null>(null);
  const [resultId, setResultId] = useState<string | null>(null);
  const [reused, setReused] = useState(false);
  const [recent, setRecent] = useState<AiCheck[]>([]);
  const [recentError, setRecentError] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      const { data: sessionData } = await supabase.auth.getSession();
      const uid = sessionData.session?.user.id ?? null;
      setUserId(uid);
      if (uid) {
        const { data: animalsData, error: animalsError } = await supabase
          .from("animals")
          .select("id, owner_id, type, breed, name_or_tag, age_years, age_months, gender, weight_kg, photo_url, purchase_date, purchase_price_pkr, status, created_at")
          .eq("owner_id", uid)
          .order("created_at", { ascending: false });
        if (animalsError) {
          setRecentError(animalsError.message);
        } else {
          setAnimals((animalsData ?? []) as Animal[]);
        }
        const { data: checksData, error: checksError } = await supabase
          .from("ai_checks")
          .select("id, user_id, animal_id, symptoms_text, ai_result, urgency, created_at")
          .eq("user_id", uid)
          .order("created_at", { ascending: false })
          .limit(5);
        if (checksError) {
          setRecentError(checksError.message);
        } else {
          setRecent((checksData ?? []) as AiCheck[]);
        }
      }
      setLoading(false);
    }
    load();
  }, []);

  function toggleSymptom(symptom: string) {
    setChecked((prev) =>
      prev.includes(symptom) ? prev.filter((s) => s !== symptom) : [...prev, symptom]
    );
  }

  function handleAnimalChange(value: string) {
    setSelectedAnimalId(value);
    const animal = animals.find((a) => a.id === value);
    if (animal) setAnimalType(animal.type);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResult(null);
    setResultId(null);
    setReused(false);

    const text = symptomsText.trim();
    if (!text && checked.length === 0) {
      setError("Symptoms likhen ya checklist se kam se kam ek symptom chunen.");
      return;
    }
    if (!animalType) {
      setError("Janwar chunen ya janwar ki type chunen.");
      return;
    }

    setSubmitting(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch("/api/sehat-check", {
        method: "POST",
        headers,
        body: JSON.stringify({
          symptoms_text: text,
          animal_id: selectedAnimalId || null,
          animal_type: animalType,
          checklist: checked,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error ?? "Sehat Check mein masla aaya — dobara koshish karen.");
        return;
      }
      setResult(json.result as AiCheckResult);
      setResultId(json.id ?? null);
      setReused(Boolean(json.reused));
      if (json.id && userId) {
        const { data: fresh } = await supabase
          .from("ai_checks")
          .select("id, user_id, animal_id, symptoms_text, ai_result, urgency, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(5);
        if (fresh) setRecent(fresh as AiCheck[]);
      }
    } catch {
      setError("Sehat Check mein masla aaya — dobara koshish karen.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <p className="text-sm text-[#57534E]">Loading...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">AI Sehat Check</h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Janwar ki alamat likhen — AI possible bimariyan, urgency, aur ghar
          par dekh-bhaal batayega. Ye mashwara hai, ilaaj nahi.
        </p>
      </div>

      {!userId && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Sign in karen taa ke ap ki check history save ho. Bina sign in ke bhi
          check kar sakte hain, lekin result save nahi hoga.
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5"
      >
        {userId && animals.length > 0 && (
          <div>
            <label htmlFor="animal" className="block text-sm font-semibold text-[#1C1917]">
              Apna janwar chunen (optional)
            </label>
            <select
              id="animal"
              value={selectedAnimalId}
              onChange={(e) => handleAnimalChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#D6D3D1] bg-white px-3 py-2"
            >
              <option value="">— Janwar chunen —</option>
              {animals.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name_or_tag ?? ANIMAL_TYPE_LABELS[a.type]} — {ANIMAL_TYPE_LABELS[a.type]}
                  {a.breed ? ` (${a.breed})` : ""}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="animal-type" className="block text-sm font-semibold text-[#1C1917]">
            Janwar ki type
          </label>
          <select
            id="animal-type"
            value={animalType}
            onChange={(e) => setAnimalType(e.target.value as AnimalType | "")}
            className="mt-1 w-full rounded-xl border border-[#D6D3D1] bg-white px-3 py-2"
          >
            <option value="">— Type chunen —</option>
            {ANIMAL_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label} ({t.label_urdu})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="symptoms" className="block text-sm font-semibold text-[#1C1917]">
            Symptoms likhen (Roman Urdu / Urdu / English)
          </label>
          <textarea
            id="symptoms"
            value={symptomsText}
            onChange={(e) => setSymptomsText(e.target.value)}
            rows={4}
            placeholder="bakri khana nahi kha rahi, bukhar hai"
            className="mt-1 w-full rounded-xl border border-[#D6D3D1] bg-white px-3 py-2"
          />
        </div>

        <fieldset>
          <legend className="text-sm font-semibold text-[#1C1917]">
            Symptom checklist (jo bhi ho, tick karen)
          </legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {SYMPTOM_CHECKLIST.map((symptom) => (
              <label
                key={symptom}
                className="flex cursor-pointer items-start gap-2 rounded-xl border border-[#E7E5E4] px-3 py-2 text-sm text-stone-700"
              >
                <input
                  type="checkbox"
                  checked={checked.includes(symptom)}
                  onChange={() => toggleSymptom(symptom)}
                  className="mt-0.5"
                />
                {symptom}
              </label>
            ))}
          </div>
        </fieldset>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {submitting ? "Check ho raha hai..." : "Sehat Check karen"}
        </button>
      </form>

      {result && (
        <div className="space-y-4 rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-brand-900">Sehat Check Result</h2>
            {urgencyBadge(result.urgency)}
          </div>
          {reused && (
            <p className="text-sm text-[#57534E]">
              Yehi symptoms pehle bhi check hue the — pichla result dikhaya gaya hai.
            </p>
          )}
          {(result.urgency === "urgent" || result.urgency === "emergency") && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-bold text-red-700">
              Foran vet se rabta karen — ye case urgent hai.
            </p>
          )}

          <div>
            <h3 className="font-semibold text-[#1C1917]">Possible bimariyan</h3>
            {result.matches.length === 0 ? (
              <p className="mt-1 text-sm text-[#57534E]">
                Koi wazeh match nahi mila — vet se mashwara karen.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {result.matches.map((m) => (
                  <li key={m.disease_id} className="rounded-xl border border-[#E7E5E4] p-3">
                    <p className="font-semibold text-[#1C1917]">
                      {m.name} {m.name_urdu ? `(${m.name_urdu})` : ""} —{" "}
                      <span className="text-sm font-medium text-brand-700">
                        {confidenceLabel(m.confidence)}
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-[#57534E]">{m.why}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {result.home_care.length > 0 && (
            <div>
              <h3 className="font-semibold text-[#1C1917]">Ghar par dekh-bhaal (Home care)</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-stone-700">
                {result.home_care.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h3 className="font-semibold text-[#1C1917]">Vet ki salah (Vet advice)</h3>
            <p className="mt-1 text-sm text-stone-700">{result.vet_advice}</p>
          </div>

          {result.ai_explanation && (
            <div>
              <h3 className="font-semibold text-[#1C1917]">AI ki wazahat</h3>
              <p className="mt-1 text-sm text-stone-700">{result.ai_explanation}</p>
            </div>
          )}

          <p className="text-sm text-[#57534E]">
            Source: {result.source === "kb+gemini" ? "Knowledge base + AI" : "Knowledge base"}
          </p>

          <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">
            {result.disclaimer || AI_DISCLAIMER}
          </p>

          <div className="flex flex-wrap gap-3">
            {resultId && (
              <Link
                href={`/sehat-check/result/${resultId}`}
                className="rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
              >
                Full result dekhen
              </Link>
            )}
            <Link
              href="/vets"
              className="rounded-xl border border-brand-600 bg-white px-4 py-2 font-semibold text-brand-700"
            >
              Vet dhoondhen
            </Link>
          </div>
        </div>
      )}

      {userId && (
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
          <h2 className="text-lg font-bold text-brand-900">Meri recent AI checks</h2>
          {recentError && (
            <p className="mt-2 text-sm text-red-600">{recentError}</p>
          )}
          {recent.length === 0 ? (
            <p className="mt-2 text-sm text-[#57534E]">
              Abhi koi AI check nahi hai. Upar se pehla check karen.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {recent.map((c) => (
                <li key={c.id} className="rounded-xl border border-[#E7E5E4] p-3">
                  <Link
                    href={`/sehat-check/result/${c.id}`}
                    className="font-medium text-[#1C1917] hover:text-brand-700"
                  >
                    {c.symptoms_text}
                  </Link>
                  <p className="mt-1 text-xs text-[#57534E]">
                    {new Date(c.created_at).toLocaleDateString("en-PK")} — Urgency: {c.urgency}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
