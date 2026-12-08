"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { ANIMAL_TYPES, BREED_SUGGESTIONS } from "@/lib/constants";
import { buildScheduleForAnimal, scheduleStatus } from "@/lib/vaccination";
import type { AnimalType } from "@/lib/types";

export const dynamic = "force-dynamic";

const inputCls =
  "mt-1 w-full rounded-xl border border-[#D6D3D1] bg-white px-3 py-2 text-[#1C1917] focus:border-brand-600 focus:outline-none";
const labelCls = "block text-sm font-semibold text-stone-800";

export default function NewAnimalPage() {
  const router = useRouter();
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  const [type, setType] = useState<AnimalType | "">("");
  const [breed, setBreed] = useState("");
  const [nameOrTag, setNameOrTag] = useState("");
  const [ageYears, setAgeYears] = useState("");
  const [ageMonths, setAgeMonths] = useState("");
  const [gender, setGender] = useState<"male" | "female">("female");
  const [weightKg, setWeightKg] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function check() {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (user) {
        setSignedIn(true);
        setUserId(user.id);
      }
      setCheckingAuth(false);
    }
    check();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!type) {
      setError("Janwar ki type zaroori hai — cow, buffalo, goat, sheep ya camel chunen.");
      return;
    }
    if (ageYears === "" || ageMonths === "") {
      setError("Umar zaroori hai — saal aur mahine dono likhen (0 bhi likh sakte hain).");
      return;
    }
    const years = Number(ageYears);
    const months = Number(ageMonths);
    if (Number.isNaN(years) || years < 0 || Number.isNaN(months) || months < 0 || months > 11) {
      setError("Umar sahi likhen — saal 0 ya zyada, mahine 0 se 11 tak.");
      return;
    }
    if (!userId) {
      setError("Sign in zaroori hai.");
      return;
    }

    setSaving(true);
    const { data: animal, error: insertError } = await supabase
      .from("animals")
      .insert({
        owner_id: userId,
        type,
        breed: breed.trim() || null,
        name_or_tag: nameOrTag.trim() || null,
        age_years: years,
        age_months: months,
        gender,
        weight_kg: weightKg.trim() === "" ? null : Number(weightKg),
        photo_url: photoUrl.trim() || null,
        purchase_date: purchaseDate || null,
        purchase_price_pkr:
          purchasePrice.trim() === "" ? null : Number(purchasePrice),
      })
      .select()
      .single();

    if (insertError || !animal) {
      setError(insertError?.message ?? "Janwar save nahi hua — dobara koshish karen.");
      setSaving(false);
      return;
    }

    // Generate the vaccination schedule for this animal.
    const planned = buildScheduleForAnimal({
      type: animal.type,
      purchase_date: animal.purchase_date,
      created_at: animal.created_at,
      age_years: animal.age_years,
      age_months: animal.age_months,
    });
    if (planned.length > 0) {
      const rows = planned.map((p) => ({
        animal_id: animal.id,
        vaccine_name: p.vaccine_name,
        due_date: p.due_date,
        status: scheduleStatus(p.due_date),
      }));
      const { error: scheduleError } = await supabase
        .from("vaccination_schedule")
        .insert(rows);
      if (scheduleError) {
        // Animal is saved; the schedule can be regenerated later.
        setError(
          `Janwar save ho gaya, lekin vaccination schedule nahi ban saka: ${scheduleError.message}`
        );
        setSaving(false);
        return;
      }
    }

    router.push("/animals");
  }

  if (checkingAuth) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <p className="text-[#57534E]">Loading... (barah-e-karam intezar karen)</p>
      </div>
    );
  }

  if (!signedIn) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-center">
        <h1 className="text-2xl font-extrabold text-[#111827]">Add Animal</h1>
        <p className="mt-2 text-[#57534E]">
          Janwar add karne ke liye pehle sign in karen.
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

  const breedOptions =
    type === "" ? [] : BREED_SUGGESTIONS[type as AnimalType];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#111827]">Add Animal</h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Naya janwar add karen — vaccination schedule khud ban jayega.
        </p>
      </div>

      {error && (
        <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5"
      >
        <div>
          <label htmlFor="type" className={labelCls}>
            Type (qism) *
          </label>
          <select
            id="type"
            value={type}
            onChange={(e) => setType(e.target.value as AnimalType | "")}
            className={inputCls}
            required
          >
            <option value="">— Chunen —</option>
            {ANIMAL_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label} ({t.label_urdu})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="breed" className={labelCls}>
            Breed (nasal)
          </label>
          <input
            id="breed"
            type="text"
            list="breed-suggestions"
            value={breed}
            onChange={(e) => setBreed(e.target.value)}
            placeholder="Masalan: Sahiwal, Nili-Ravi, Beetal"
            className={inputCls}
          />
          <datalist id="breed-suggestions">
            {breedOptions.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </div>

        <div>
          <label htmlFor="name_or_tag" className={labelCls}>
            Name / Tag (naam ya nishan)
          </label>
          <input
            id="name_or_tag"
            type="text"
            value={nameOrTag}
            onChange={(e) => setNameOrTag(e.target.value)}
            placeholder="Masalan: Kali, ya tag number"
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="age_years" className={labelCls}>
              Umar — saal *
            </label>
            <input
              id="age_years"
              type="number"
              min={0}
              value={ageYears}
              onChange={(e) => setAgeYears(e.target.value)}
              placeholder="0"
              className={inputCls}
              required
            />
          </div>
          <div>
            <label htmlFor="age_months" className={labelCls}>
              Umar — mahine *
            </label>
            <input
              id="age_months"
              type="number"
              min={0}
              max={11}
              value={ageMonths}
              onChange={(e) => setAgeMonths(e.target.value)}
              placeholder="0"
              className={inputCls}
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="gender" className={labelCls}>
            Gender
          </label>
          <select
            id="gender"
            value={gender}
            onChange={(e) => setGender(e.target.value as "male" | "female")}
            className={inputCls}
          >
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </div>

        <div>
          <label htmlFor="weight_kg" className={labelCls}>
            Wazan (kg)
          </label>
          <input
            id="weight_kg"
            type="number"
            min={0}
            step="0.1"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            placeholder="Masalan: 350"
            className={inputCls}
          />
        </div>

        <div>
          <label htmlFor="photo_url" className={labelCls}>
            Photo URL (optional)
          </label>
          <input
            id="photo_url"
            type="url"
            value={photoUrl}
            onChange={(e) => setPhotoUrl(e.target.value)}
            placeholder="https://... (tasveer ka link)"
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="purchase_date" className={labelCls}>
              Khareedne ki tareekh
            </label>
            <input
              id="purchase_date"
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="purchase_price_pkr" className={labelCls}>
              Khareedne ki qeemat (PKR)
            </label>
            <input
              id="purchase_price_pkr"
              type="number"
              min={0}
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
              placeholder="Masalan: 250000"
              className={inputCls}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {saving ? "Save ho raha hai..." : "Save karen"}
          </button>
          <Link
            href="/animals"
            className="rounded-full border border-brand-600 bg-white px-4 py-2 font-semibold text-brand-700"
          >
            Wapas
          </Link>
        </div>
      </form>
    </div>
  );
}
