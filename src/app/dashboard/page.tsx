"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { ANIMAL_TYPE_LABELS } from "@/lib/constants";
import { daysUntil } from "@/lib/vaccination";
import type {
  AiCheck,
  Animal,
  BreedingRecord,
  CommunityPost,
  MilkRecord,
  VaccinationScheduleItem,
} from "@/lib/types";

interface ScheduleWithAnimal extends VaccinationScheduleItem {
  animals?: { name_or_tag: string | null; type: string } | null;
}

interface BreedingWithAnimal extends BreedingRecord {
  animals?: { name_or_tag: string | null; type: string } | null;
}

function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysISO(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDate(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function animalDisplayName(a: {
  name_or_tag: string | null;
  type: string;
}): string {
  const typeLabel = ANIMAL_TYPE_LABELS[a.type as keyof typeof ANIMAL_TYPE_LABELS] ?? a.type;
  return a.name_or_tag?.trim() ? `${a.name_or_tag} (${typeLabel})` : typeLabel;
}

const URGENCY_LABELS: Record<string, string> = {
  normal: "Normal",
  urgent: "Urgent",
  emergency: "Emergency",
};

export default function DashboardPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [checkedSession, setCheckedSession] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [animals, setAnimals] = useState<Animal[]>([]);
  const [dueVaccines, setDueVaccines] = useState<ScheduleWithAnimal[]>([]);
  const [calvingSoon, setCalvingSoon] = useState<BreedingWithAnimal[]>([]);
  const [milkToday, setMilkToday] = useState(0);
  const [aiChecks, setAiChecks] = useState<AiCheck[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);

  const today = todayISO();
  const sickAnimals = animals.filter((a) => a.status === "sick");

  useEffect(() => {
    let mounted = true;
    async function load() {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user ?? null;
      if (!mounted) return;
      setCheckedSession(true);
      if (!user) {
        setLoading(false);
        return;
      }
      setUserId(user.id);

      const animalsRes = await supabase
        .from("animals")
        .select(
          "id, owner_id, type, breed, name_or_tag, age_years, age_months, gender, weight_kg, photo_url, purchase_date, purchase_price_pkr, status, created_at"
        )
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false });
      if (!mounted) return;
      if (animalsRes.error) {
        setError(animalsRes.error.message);
        setLoading(false);
        return;
      }
      const myAnimals = (animalsRes.data ?? []) as Animal[];
      setAnimals(myAnimals);
      const animalIds = myAnimals.map((a) => a.id);

      const [vaccRes, breedingRes, milkRes, aiRes, postsRes] =
        await Promise.all([
          animalIds.length > 0
            ? supabase
                .from("vaccination_schedule")
                .select(
                  "id, animal_id, vaccine_name, due_date, status, record_id, created_at, animals(name_or_tag, type)"
                )
                .in("animal_id", animalIds)
                .in("status", ["due", "overdue"])
                .lte("due_date", today)
                .order("due_date", { ascending: true })
            : Promise.resolve({ data: [], error: null }),
          animalIds.length > 0
            ? supabase
                .from("breeding_records")
                .select(
                  "id, animal_id, event_type, event_date, expected_calving_date, notes, created_at, animals(name_or_tag, type)"
                )
                .in("animal_id", animalIds)
                .not("expected_calving_date", "is", null)
                .gte("expected_calving_date", today)
                .lte("expected_calving_date", addDaysISO(today, 7))
                .order("expected_calving_date", { ascending: true })
            : Promise.resolve({ data: [], error: null }),
          animalIds.length > 0
            ? supabase
                .from("milk_records")
                .select("id, animal_id, record_date, morning_litres, evening_litres, total_litres, created_at")
                .in("animal_id", animalIds)
                .eq("record_date", today)
            : Promise.resolve({ data: [], error: null }),
          supabase
            .from("ai_checks")
            .select(
              "id, user_id, animal_id, symptoms_text, ai_result, urgency, created_at"
            )
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(5),
          supabase
            .from("community_posts")
            .select("id, community_id, user_id, title, body, created_at")
            .order("created_at", { ascending: false })
            .limit(5),
        ]);
      if (!mounted) return;
      if (vaccRes.error) setError(vaccRes.error.message);
      else setDueVaccines((vaccRes.data ?? []) as ScheduleWithAnimal[]);
      if (breedingRes.error) setError(breedingRes.error.message);
      else setCalvingSoon((breedingRes.data ?? []) as BreedingWithAnimal[]);
      if (milkRes.error) setError(milkRes.error.message);
      else {
        const rows = (milkRes.data ?? []) as MilkRecord[];
        setMilkToday(
          rows.reduce((sum, r) => sum + Number(r.total_litres ?? 0), 0)
        );
      }
      if (aiRes.error) setError(aiRes.error.message);
      else setAiChecks((aiRes.data ?? []) as AiCheck[]);
      if (postsRes.error) setError(postsRes.error.message);
      else setPosts((postsRes.data ?? []) as CommunityPost[]);
      setLoading(false);
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  if (!checkedSession || loading) {
    return (
      <div className="mx-auto max-w-4xl">
        <p className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-[#57534E]">
          Loading ho raha hai...
        </p>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="mx-auto max-w-md">
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-center">
          <h1 className="text-xl font-extrabold text-[#111827]">Please sign in</h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Dashboard dekhne ke liye pehle sign in karen.
          </p>
          <Link
            href="/auth"
            className="mt-4 inline-block rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
          >
            Sign in karen
          </Link>
        </div>
      </div>
    );
  }

  const hasTasks =
    dueVaccines.length > 0 || sickAnimals.length > 0 || calvingSoon.length > 0;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-extrabold text-[#111827]">Mera Dashboard</h1>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      {/* Stats row */}
      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
          <p className="text-sm font-medium text-[#57534E]">Kul janwar</p>
          <p className="mt-1 text-3xl font-bold text-[#111827]">
            {animals.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
          <p className="text-sm font-medium text-[#57534E]">
            Aaj ka doodh (litres)
          </p>
          <p className="mt-1 text-3xl font-bold text-[#111827]">
            {milkToday.toFixed(1)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
          <p className="text-sm font-medium text-[#57534E]">
            Due vaccinations
          </p>
          <p className="mt-1 text-3xl font-bold text-[#111827]">
            {dueVaccines.length}
          </p>
        </div>
      </section>

      {/* Today's tasks */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <h2 className="text-lg font-bold text-[#111827]">
          Aaj ke kaam (Today&apos;s tasks)
        </h2>
        {!hasTasks ? (
          <p className="mt-3 text-sm text-[#57534E]">
            Aaj koi kaam nahi hai — sab theek hai.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {dueVaccines.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-stone-700">
                  Vaccinations — due ya overdue
                </h3>
                <ul className="mt-2 space-y-2">
                  {dueVaccines.map((v) => {
                    const days = daysUntil(v.due_date);
                    const overdue = days < 0 || v.status === "overdue";
                    return (
                      <li
                        key={v.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7E5E4] px-3 py-2"
                      >
                        <span className="text-sm font-medium text-[#1C1917]">
                          {v.vaccine_name} —{" "}
                          {v.animals
                            ? animalDisplayName(v.animals)
                            : "Janwar"}
                          {" · "}
                          {formatDate(v.due_date)}
                        </span>
                        {overdue ? (
                          <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                            Overdue
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                            Aaj due hai
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <Link
                  href="/health"
                  className="mt-2 inline-block text-sm font-semibold"
                >
                  Health schedule kholen
                </Link>
              </div>
            )}

            {sickAnimals.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-stone-700">
                  Beemar janwar (Sick animals)
                </h3>
                <ul className="mt-2 space-y-2">
                  {sickAnimals.map((a) => (
                    <li
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2"
                    >
                      <Link
                        href={`/animals/${a.id}`}
                        className="text-sm font-medium text-[#1C1917] hover:text-brand-700"
                      >
                        {animalDisplayName({
                          name_or_tag: a.name_or_tag,
                          type: a.type,
                        })}
                      </Link>
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                        Sick — foran check karen
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/sehat-check"
                  className="mt-2 inline-block text-sm font-semibold"
                >
                  AI Sehat Check karen
                </Link>
              </div>
            )}

            {calvingSoon.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-stone-700">
                  Calving — agle 7 din mein
                </h3>
                <ul className="mt-2 space-y-2">
                  {calvingSoon.map((b) => (
                    <li
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2"
                    >
                      <Link
                        href={`/animals/${b.animal_id}`}
                        className="text-sm font-medium text-[#1C1917] hover:text-brand-700"
                      >
                        {b.animals
                          ? animalDisplayName(b.animals)
                          : "Janwar"}
                      </Link>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                        Expected:{" "}
                        {b.expected_calving_date
                          ? formatDate(b.expected_calving_date)
                          : "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Recent AI checks */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold text-[#111827]">
            Recent AI Sehat Checks
          </h2>
          <Link href="/sehat-check" className="text-sm font-semibold">
            Naya check karen
          </Link>
        </div>
        {aiChecks.length === 0 ? (
          <p className="mt-3 text-sm text-[#57534E]">
            Abhi koi AI check nahi kiya. Janwar beemar lage to Sehat Check
            karen.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {aiChecks.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7E5E4] px-3 py-2"
              >
                <Link
                  href={`/sehat-check/result/${c.id}`}
                  className="text-sm font-medium text-[#1C1917] hover:text-brand-700"
                >
                  {c.symptoms_text.length > 80
                    ? `${c.symptoms_text.slice(0, 80)}...`
                    : c.symptoms_text}
                </Link>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    c.urgency === "emergency"
                      ? "bg-red-50 text-red-700"
                      : c.urgency === "urgent"
                        ? "bg-amber-50 text-amber-800"
                        : "bg-brand-50 text-brand-700"
                  }`}
                >
                  {URGENCY_LABELS[c.urgency] ?? c.urgency}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Recent community posts */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold text-[#111827]">
            Community mein naya
          </h2>
          <Link href="/community" className="text-sm font-semibold">
            Community kholen
          </Link>
        </div>
        {posts.length === 0 ? (
          <p className="mt-3 text-sm text-[#57534E]">
            Abhi koi post nahi hai. Pehla sawal ap poochhen.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {posts.map((p) => (
              <li
                key={p.id}
                className="rounded-xl border border-[#E7E5E4] px-3 py-2"
              >
                <Link
                  href={`/community/post/${p.id}`}
                  className="text-sm font-medium text-[#1C1917] hover:text-brand-700"
                >
                  {p.title}
                </Link>
                <p className="text-xs text-[#57534E]">
                  {formatDate(p.created_at.slice(0, 10))}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Empty state: no animals yet */}
      {animals.length === 0 && (
        <section className="rounded-2xl border border-brand-100 bg-brand-50 p-5">
          <h2 className="text-lg font-bold text-[#111827]">
            Abhi koi janwar add nahi kiya — pehla janwar add karen
          </h2>
          <p className="mt-1 text-sm text-[#57534E]">
            Janwar add karte hi uska vaccination schedule khud ban jayega, aur
            dashboard par uski sehat, doodh aur calving ki yaad-dehani
            dikhegi.
          </p>
          <Link
            href="/animals/new"
            className="mt-3 inline-block rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
          >
            Pehla janwar add karen
          </Link>
        </section>
      )}
    </div>
  );
}
