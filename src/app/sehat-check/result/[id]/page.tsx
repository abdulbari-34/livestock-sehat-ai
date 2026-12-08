"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import ReadAloudButton from "@/components/voice/ReadAloudButton";
import type { AiCheck, Urgency } from "@/lib/types";

const RESULT_DISCLAIMER =
  "Yeh sirf suggestions hain, ilaaj nahi — vet se confirm karen.";

function urgencyBadge(urgency: Urgency) {
  if (urgency === "emergency") {
    return (
      <span className="inline-block rounded-full bg-red-100 px-3 py-1 text-sm font-bold text-[#B91C1C]">
        Emergency: foran vet se rabta karen
      </span>
    );
  }
  if (urgency === "urgent") {
    return (
      <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-[#B45309]">
        Urgent: foran vet se rabta karen
      </span>
    );
  }
  return (
    <span className="inline-block rounded-full bg-[#EAF4EC] px-3 py-1 text-sm font-bold text-[#2D6A4F]">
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
  const [city, setCity] = useState<string | null>(null);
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
      const { data: profileData } = await supabase
        .from("profiles")
        .select("city")
        .eq("id", uid)
        .single();
      const profileCity = (profileData as { city?: string | null } | null)?.city ?? null;
      if (profileCity) setCity(profileCity);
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
      <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5">
        <p className="text-sm text-[#57534E]">Loading...</p>
      </div>
    );
  }

  if (notOwner) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5">
        <h1 className="text-xl font-bold text-[#1B4332]">Sehat Check Result</h1>
        <p className="mt-2 text-sm text-[#B91C1C]">Ye result ap ka nahi hai.</p>
        <Link
          href="/sehat-check"
          className="mt-4 inline-block rounded-xl bg-[#16A34A] px-4 py-2 font-semibold text-white"
        >
          Apna Sehat Check karen
        </Link>
      </div>
    );
  }

  if (error || !check) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5">
        <h1 className="text-xl font-bold text-[#1B4332]">Sehat Check Result</h1>
        <p className="mt-2 text-sm text-[#B91C1C]">{error || "Result nahi mila."}</p>
        <Link
          href="/sehat-check"
          className="mt-4 inline-block rounded-xl bg-[#16A34A] px-4 py-2 font-semibold text-white"
        >
          Sehat Check par wapas
        </Link>
      </div>
    );
  }

  const result = check.ai_result;
  const vetHref = city ? `/vets?city=${encodeURIComponent(city)}` : "/vets";
  const readAloudText = [
    result.ai_explanation ?? "",
    ...result.matches.map((m) => `${m.name}. ${m.why}`),
    result.home_care.length > 0
      ? `Ghar par dekh-bhaal: ${result.home_care.join(". ")}`
      : "",
    `Vet ki salah: ${result.vet_advice}`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1B4332]">Sehat Check Result</h1>
        <p className="mt-1 text-sm text-[#57534E]">
          {new Date(check.created_at).toLocaleString("en-PK")}
        </p>
      </div>

      <div className="space-y-4 rounded-2xl border border-[#E7E5E4] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#1B4332]">Result</h2>
          {urgencyBadge(result.urgency)}
        </div>
        <div>
          <ReadAloudButton text={readAloudText} label="Result sunen" />
        </div>
        {(result.urgency === "urgent" || result.urgency === "emergency") && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-bold text-[#B91C1C]">
            Foran vet se rabta karen, ye case urgent hai.
          </p>
        )}

        <div>
          <h3 className="font-semibold text-[#1C1917]">Symptoms</h3>
          <p className="mt-1 text-sm text-[#57534E]">{check.symptoms_text}</p>
        </div>

        <div>
          <h3 className="font-semibold text-[#1C1917]">Possible bimariyan</h3>
          {result.matches.length === 0 ? (
            <p className="mt-1 text-sm text-[#57534E]">
              Koi wazeh match nahi mila, vet se mashwara karen.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {result.matches.map((m) => (
                <li key={m.disease_id} className="rounded-xl border border-[#E7E5E4] p-3">
                  <p className="font-semibold text-[#1C1917]">
                    {m.name} {m.name_urdu ? `(${m.name_urdu})` : ""},{" "}
                    <span className="text-sm font-medium text-[#2D6A4F]">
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
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#57534E]">
              {result.home_care.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <h3 className="font-semibold text-[#1C1917]">Vet ki salah (Vet advice)</h3>
          <p className="mt-1 text-sm text-[#57534E]">{result.vet_advice}</p>
        </div>

        {result.ai_explanation && (
          <div>
            <h3 className="font-semibold text-[#1C1917]">AI ki wazahat</h3>
            {result.source !== "kb" && result.ai_provider && (
              <p className="mt-1 text-sm font-bold text-[#1B4332]">
                Jawab: {result.ai_provider}
              </p>
            )}
            <p className="mt-1 text-sm text-[#57534E]">{result.ai_explanation}</p>
          </div>
        )}

        <p className="text-sm text-[#57534E]">
          Source:{" "}
          {result.source === "kb"
            ? "Knowledge base"
            : `Knowledge base + AI${result.ai_provider ? ` (${result.ai_provider})` : ""}`}
        </p>

        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-[#B45309]">
          {RESULT_DISCLAIMER}
        </p>

        <div className="rounded-2xl border border-[#2D6A4F] bg-[#EAF4EC] p-4">
          <h3 className="text-base font-bold text-[#1B4332]">Qareebi vet find karen</h3>
          <p className="mt-1 text-sm text-[#57534E]">
            {city
              ? `${city} ke vets dekhen aur foran rabta karen.`
              : "Apne sheher ke vets dekhen aur foran rabta karen."}
          </p>
          <Link
            href={vetHref}
            className="mt-3 inline-block rounded-xl bg-[#16A34A] px-4 py-2 font-semibold text-white"
          >
            Qareebi vet find karen
          </Link>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/sehat-check"
            className="rounded-xl border border-[#2D6A4F] bg-white px-4 py-2 font-semibold text-[#2D6A4F]"
          >
            Naya Sehat Check karen
          </Link>
        </div>
      </div>
    </div>
  );
}
