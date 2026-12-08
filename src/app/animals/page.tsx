"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { ANIMAL_TYPE_LABELS } from "@/lib/constants";
import type { Animal, AnimalStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<AnimalStatus, string> = {
  healthy:
    "rounded-full bg-[#EAF4EC] px-3 py-1 text-xs font-semibold text-[#166534]",
  sick: "rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-800",
  sold: "rounded-full bg-[#E7E5E4] px-3 py-1 text-xs font-semibold text-stone-700",
  dead: "rounded-full bg-[#E7E5E4] px-3 py-1 text-xs font-semibold text-stone-700",
};

const STATUS_LABEL: Record<AnimalStatus, string> = {
  healthy: "Healthy",
  sick: "Sick",
  sold: "Sold",
  dead: "Dead",
};

function formatAge(ageYears: number, ageMonths: number): string {
  const parts: string[] = [];
  if (ageYears > 0) parts.push(`${ageYears} saal`);
  if (ageMonths > 0) parts.push(`${ageMonths} mahine`);
  if (parts.length === 0) return "Naya (0 mahine)";
  return parts.join(" ");
}

export default function AnimalsPage() {
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (!user) {
        setSignedIn(false);
        setLoading(false);
        return;
      }
      setSignedIn(true);
      const { data, error: fetchError } = await supabase
        .from("animals")
        .select("*")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false });
      if (fetchError) {
        setError(fetchError.message);
      } else {
        setAnimals((data ?? []) as Animal[]);
      }
      setLoading(false);
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <p className="text-[#57534E]">Loading... (barah-e-karam intezar karen)</p>
      </div>
    );
  }

  if (!signedIn) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-center">
        <h1 className="text-2xl font-extrabold text-[#111827]">My Animals</h1>
        <p className="mt-2 text-[#57534E]">
          Apne janwar dekhne ke liye pehle sign in karen.
        </p>
        <Link
          href="/auth"
          className="mt-4 inline-block rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
        >
          Sign in karen
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#111827]">My Animals</h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Apne janwar — sehat, umar, aur status ek jagah.
          </p>
        </div>
        <Link
          href="/animals/new"
          className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
        >
          + Add Animal
        </Link>
      </div>

      {error && (
        <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Error: {error}
        </p>
      )}

      {animals.length === 0 ? (
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-center">
          <p className="text-lg font-semibold text-[#1C1917]">
            Abhi koi janwar add nahi kiya
          </p>
          <p className="mt-1 text-sm text-[#57534E]">
            Pehla janwar add karen — vaccination schedule khud ban jayega.
          </p>
          <Link
            href="/animals/new"
            className="mt-4 inline-block rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
          >
            Add Animal
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {animals.map((animal) => (
            <Link
              key={animal.id}
              href={`/animals/${animal.id}`}
              className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 hover:border-brand-400"
            >
              {animal.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={animal.photo_url}
                  alt={animal.name_or_tag ?? ANIMAL_TYPE_LABELS[animal.type]}
                  className="h-40 w-full rounded-xl object-cover"
                />
              ) : null}
              <div className="mt-3 flex items-start justify-between gap-2">
                <p className="text-lg font-bold text-[#1C1917]">
                  {animal.name_or_tag ?? "Bina naam"}
                </p>
                <span className={STATUS_BADGE[animal.status]}>
                  {STATUS_LABEL[animal.status]}
                </span>
              </div>
              <p className="mt-1 text-sm text-[#57534E]">
                {ANIMAL_TYPE_LABELS[animal.type]}
                {animal.breed ? ` — ${animal.breed}` : ""}
              </p>
              <p className="mt-1 text-sm text-[#57534E]">
                Umar: {formatAge(animal.age_years, animal.age_months)}
                {animal.gender === "male" ? " • Male" : " • Female"}
              </p>
              {animal.weight_kg ? (
                <p className="mt-1 text-sm text-[#57534E]">
                  Wazan: {Number(animal.weight_kg)} kg
                </p>
              ) : null}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
