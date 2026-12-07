"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { AI_DISCLAIMER } from "@/lib/constants";
import type { AiCheck, Urgency } from "@/lib/types";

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

export default function SehatCheckResultPage() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : "";
  const [check, setCheck] = useState<AiCheck | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notOwner, setNotOwner] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      setNotOwner(false);
      const { data: sessionData } = await supabase.auth.getSession();
      const uid = sessionData.session?.user.id ?? null;
      if (!uid) {
        setError("Ye result dekhne ke liye sign in karen.");
        setLoading(false);
        return;
      }
      const { data, error: fetchError } = await supabase
        .from("ai_checks")
        .select("id, user_id, animal_id, symptoms_text, ai_result, urgency, created_at")
        .eq("id", id)
        .single();
      if (fetchError || !data) {
        setError("Result nahi mila.");
        setLoading(false);
        return;
      }
      const row = data as AiCheck;
      if (row.user_id !== uid) {
        setNotOwner(true);
        setLoading(false);
        return;
      }
      setCheck(row);
      setLoading(false);
    }
    if (id) load();
  }, [id]);

  if (loading) {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-5">
        <p className="text-sm text-stone-600">Loading...</p>
      </div>
    );
  }

  if (notOwner) {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-5">
        <h1 className="text-xl font-bold text-brand-900">Sehat Check Result</h1>
        <p className="mt-2 text-sm text-red-600">Ye result ap ka nahi hai.</p>
        <Link
          href="/sehat-check"
          className="mt-4 inline-block rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
        >
          Apna Sehat Check karen
        </Link>
      </div>
    );
  }

  if (error || !check) {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-5">
        <h1 className="text-xl font-bold text-brand-900">Sehat Check Result</h1>
        <p className="mt-2 text-sm text-red-600">{error || "Result nahi mila."}</p>
        <Link
          href="/sehat-check"
          className="mt-4 inline-block rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
        >
          Sehat Check par wapas
        </Link>
      </div>
    );
  }

  const result = check.ai_result;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Sehat Check Result</h1>
        <p className="mt-1 text-sm text-stone-500">
          {new Date(check.created_at).toLocaleString("en-PK")}
        </p>
      </div>

      <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-brand-900">Result</h2>
          {urgencyBadge(result.urgency)}
        </div>
        {(result.urgency === "urgent" || result.urgency === "emergency") && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-bold text-red-700">
            Foran vet se rabta karen — ye case urgent hai.
          </p>
        )}

        <div>
          <h3 className="font-semibold text-stone-900">Symptoms</h3>
          <p className="mt-1 text-sm text-stone-700">{check.symptoms_text}</p>
        </div>

        <div>
          <h3 className="font-semibold text-stone-900">Possible bimariyan</h3>
          {result.matches.length === 0 ? (
            <p className="mt-1 text-sm text-stone-600">
              Koi wazeh match nahi mila — vet se mashwara karen.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {result.matches.map((m) => (
                <li key={m.disease_id} className="rounded-lg border border-stone-200 p-3">
                  <p className="font-semibold text-stone-900">
                    {m.name} {m.name_urdu ? `(${m.name_urdu})` : ""} —{" "}
                    <span className="text-sm font-medium text-brand-700">
                      {confidenceLabel(m.confidence)}
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-stone-600">{m.why}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {result.home_care.length > 0 && (
          <div>
            <h3 className="font-semibold text-stone-900">Ghar par dekh-bhaal (Home care)</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-stone-700">
              {result.home_care.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <h3 className="font-semibold text-stone-900">Vet ki salah (Vet advice)</h3>
          <p className="mt-1 text-sm text-stone-700">{result.vet_advice}</p>
        </div>

        {result.ai_explanation && (
          <div>
            <h3 className="font-semibold text-stone-900">AI ki wazahat</h3>
            <p className="mt-1 text-sm text-stone-700">{result.ai_explanation}</p>
          </div>
        )}

        <p className="text-sm text-stone-500">
          Source: {result.source === "kb+gemini" ? "Knowledge base + AI" : "Knowledge base"}
        </p>

        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">
          {result.disclaimer || AI_DISCLAIMER}
        </p>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/vets"
            className="rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
          >
            Vet dhoondhen
          </Link>
          <Link
            href="/sehat-check"
            className="rounded-lg border border-brand-600 bg-white px-4 py-2 font-semibold text-brand-700"
          >
            Naya Sehat Check karen
          </Link>
        </div>
      </div>
    </div>
  );
}
