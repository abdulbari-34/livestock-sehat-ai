"use client";

export const dynamic = "force-dynamic";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { GESTATION_DAYS, ANIMAL_TYPE_LABELS } from "@/lib/constants";
import type {
  Animal,
  AnimalType,
  BreedingEventType,
  BreedingRecord,
  MilkRecord,
  Transaction,
  TxnCategory,
  TxnType,
} from "@/lib/types";

const inputCls =
  "w-full rounded-xl border border-[#D6D3D1] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-brand-600 focus:outline-none";
const labelCls = "mb-1 block text-sm font-medium text-stone-700";
const btnPrimary =
  "rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50";
const btnSecondary =
  "rounded-full border border-brand-600 bg-white px-4 py-2 font-semibold text-brand-700 hover:bg-brand-50";
const cardCls = "rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5";

function todayStr(): string {
  return new Date().toLocaleDateString("en-CA");
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("en-CA");
}

function animalLabel(a: Animal): string {
  const typeLabel = ANIMAL_TYPE_LABELS[a.type] ?? a.type;
  return a.name_or_tag ? `${a.name_or_tag} (${typeLabel})` : typeLabel;
}

const TXN_CATEGORIES: { value: TxnCategory; label: string }[] = [
  { value: "feed", label: "Feed (Chara / Dana)" },
  { value: "medicine", label: "Medicine (Dawai)" },
  { value: "vet", label: "Vet (Doctor)" },
  { value: "milk_sale", label: "Milk Sale (Doodh ki bikri)" },
  { value: "animal_sale", label: "Animal Sale (Janwar ki bikri)" },
  { value: "other", label: "Other (Dusra)" },
];

const BREEDING_EVENTS: { value: BreedingEventType; label: string }[] = [
  { value: "heat", label: "Heat" },
  { value: "insemination", label: "Insemination (AI)" },
  { value: "pregnancy_check", label: "Pregnancy Check" },
  { value: "calving", label: "Calving (Bacha paida hona)" },
];

export default function MilkKhataPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [milkRecords, setMilkRecords] = useState<MilkRecord[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [breeding, setBreeding] = useState<BreedingRecord[]>([]);

  // Milk form
  const [milkAnimal, setMilkAnimal] = useState("");
  const [milkDate, setMilkDate] = useState(todayStr());
  const [morning, setMorning] = useState("");
  const [evening, setEvening] = useState("");
  const [milkMsg, setMilkMsg] = useState<string | null>(null);
  const [milkSaving, setMilkSaving] = useState(false);

  // Khata form
  const [txnType, setTxnType] = useState<TxnType>("expense");
  const [txnCategory, setTxnCategory] = useState<TxnCategory>("feed");
  const [txnAmount, setTxnAmount] = useState("");
  const [txnDate, setTxnDate] = useState(todayStr());
  const [txnAnimal, setTxnAnimal] = useState("");
  const [txnNotes, setTxnNotes] = useState("");
  const [txnMsg, setTxnMsg] = useState<string | null>(null);
  const [txnSaving, setTxnSaving] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(
    todayStr().slice(0, 7),
  );

  // Breeding form
  const [breedAnimal, setBreedAnimal] = useState("");
  const [breedEvent, setBreedEvent] = useState<BreedingEventType>("heat");
  const [breedDate, setBreedDate] = useState(todayStr());
  const [breedNotes, setBreedNotes] = useState("");
  const [breedMsg, setBreedMsg] = useState<string | null>(null);
  const [breedSaving, setBreedSaving] = useState(false);

  const animalById = useMemo(() => {
    const map = new Map<string, Animal>();
    for (const a of animals) map.set(a.id, a);
    return map;
  }, [animals]);

  async function loadAll(uid: string) {
    setError(null);
    const { data: animalData, error: animalErr } = await supabase
      .from("animals")
      .select("*")
      .eq("owner_id", uid)
      .order("created_at", { ascending: false });
    if (animalErr) {
      setError("Animals load nahi ho sake: " + animalErr.message);
      return;
    }
    const myAnimals = (animalData ?? []) as Animal[];
    setAnimals(myAnimals);
    const ids = myAnimals.map((a) => a.id);

    if (ids.length > 0) {
      const fromDate = addDays(todayStr(), -14);
      const { data: milkData, error: milkErr } = await supabase
        .from("milk_records")
        .select("*")
        .in("animal_id", ids)
        .gte("record_date", fromDate)
        .order("record_date", { ascending: false });
      if (milkErr) {
        setError("Milk records load nahi ho sake: " + milkErr.message);
      } else {
        setMilkRecords((milkData ?? []) as MilkRecord[]);
      }

      const { data: breedData, error: breedErr } = await supabase
        .from("breeding_records")
        .select("*")
        .in("animal_id", ids)
        .order("event_date", { ascending: false });
      if (breedErr) {
        setError("Breeding records load nahi ho sake: " + breedErr.message);
      } else {
        setBreeding((breedData ?? []) as BreedingRecord[]);
      }
    } else {
      setMilkRecords([]);
      setBreeding([]);
    }

    const { data: txnData, error: txnErr } = await supabase
      .from("transactions")
      .select("*")
      .eq("user_id", uid)
      .order("record_date", { ascending: false });
    if (txnErr) {
      setError("Khata load nahi ho saka: " + txnErr.message);
    } else {
      setTransactions((txnData ?? []) as Transaction[]);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (cancelled) return;
      if (!session?.user) {
        setUserId(null);
        setLoading(false);
        return;
      }
      setUserId(session.user.id);
      await loadAll(session.user.id);
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Low-yield alerts ----
  const lowYieldAlerts = useMemo(() => {
    const today = todayStr();
    const alerts: { animal: Animal; todayTotal: number; avg: number }[] = [];
    for (const a of animals) {
      const rows = milkRecords.filter((r) => r.animal_id === a.id);
      const todayRow = rows.find((r) => r.record_date === today);
      if (!todayRow) continue;
      const prior = rows
        .filter((r) => r.record_date < today)
        .sort((x, y) => (x.record_date < y.record_date ? 1 : -1))
        .slice(0, 7);
      if (prior.length < 3) continue;
      const avg =
        prior.reduce((sum, r) => sum + Number(r.total_litres), 0) /
        prior.length;
      if (avg > 0 && Number(todayRow.total_litres) <= avg * 0.7) {
        alerts.push({
          animal: a,
          todayTotal: Number(todayRow.total_litres),
          avg: Math.round(avg * 10) / 10,
        });
      }
    }
    return alerts;
  }, [animals, milkRecords]);

  // ---- Calving reminders (due within 7 days) ----
  const calvingSoon = useMemo(() => {
    const today = todayStr();
    const in7 = addDays(today, 7);
    return breeding.filter(
      (b) =>
        b.expected_calving_date &&
        b.expected_calving_date >= today &&
        b.expected_calving_date <= in7,
    );
  }, [breeding]);

  // ---- Monthly khata summary ----
  const monthTxns = useMemo(
    () => transactions.filter((t) => t.record_date.startsWith(selectedMonth)),
    [transactions, selectedMonth],
  );
  const monthIncome = monthTxns
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount_pkr), 0);
  const monthExpense = monthTxns
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount_pkr), 0);

  async function submitMilk(e: FormEvent) {
    e.preventDefault();
    if (!userId || !milkAnimal) return;
    const m = parseFloat(morning);
    const ev = parseFloat(evening);
    if (Number.isNaN(m) || Number.isNaN(ev) || m < 0 || ev < 0) {
      setMilkMsg("Morning aur evening doodh sahi se likhen (0 ya zyada).");
      return;
    }
    setMilkSaving(true);
    setMilkMsg(null);
    // Check whether a row already exists for this animal + date
    const { data: existing } = await supabase
      .from("milk_records")
      .select("id")
      .eq("animal_id", milkAnimal)
      .eq("record_date", milkDate)
      .maybeSingle();
    const { error: upErr } = await supabase.from("milk_records").upsert(
      {
        animal_id: milkAnimal,
        record_date: milkDate,
        morning_litres: m,
        evening_litres: ev,
      },
      { onConflict: "animal_id,record_date" },
    );
    setMilkSaving(false);
    if (upErr) {
      setMilkMsg("Record save nahi ho saka: " + upErr.message);
      return;
    }
    setMilkMsg(
      existing
        ? "Aaj ka record update kar diya gaya"
        : "Doodh ka record save ho gaya",
    );
    setMorning("");
    setEvening("");
    await loadAll(userId);
  }

  async function submitTxn(e: FormEvent) {
    e.preventDefault();
    if (!userId) return;
    const amount = parseFloat(txnAmount);
    if (Number.isNaN(amount) || amount <= 0) {
      setTxnMsg("Amount 0 se zyada honi chahiye (Rs).");
      return;
    }
    setTxnSaving(true);
    setTxnMsg(null);
    const { error: insErr } = await supabase.from("transactions").insert({
      user_id: userId,
      animal_id: txnAnimal || null,
      type: txnType,
      category: txnCategory,
      amount_pkr: amount,
      record_date: txnDate,
      notes: txnNotes || null,
    });
    setTxnSaving(false);
    if (insErr) {
      setTxnMsg("Khata entry save nahi ho saki: " + insErr.message);
      return;
    }
    setTxnMsg("Khata entry save ho gayi");
    setTxnAmount("");
    setTxnNotes("");
    await loadAll(userId);
  }

  async function submitBreeding(e: FormEvent) {
    e.preventDefault();
    if (!userId || !breedAnimal) return;
    const animal = animalById.get(breedAnimal);
    if (!animal) return;
    // Expected calving date is computed, never typed by hand.
    const expected =
      breedEvent === "insemination"
        ? addDays(breedDate, GESTATION_DAYS[animal.type as AnimalType])
        : null;
    setBreedSaving(true);
    setBreedMsg(null);
    const { error: insErr } = await supabase.from("breeding_records").insert({
      animal_id: breedAnimal,
      event_type: breedEvent,
      event_date: breedDate,
      expected_calving_date: expected,
      notes: breedNotes || null,
    });
    setBreedSaving(false);
    if (insErr) {
      setBreedMsg("Breeding record save nahi ho saka: " + insErr.message);
      return;
    }
    setBreedMsg(
      expected
        ? `Breeding record save ho gaya — expected calving date: ${expected}`
        : "Breeding record save ho gaya",
    );
    setBreedNotes("");
    await loadAll(userId);
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8">
        <p className="text-[#57534E]">Loading... (barah-e-karam intezar karen)</p>
      </main>
    );
  }

  if (!userId) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className={cardCls}>
          <h1 className="text-2xl font-extrabold text-[#111827]">
            Milk &amp; Khata
          </h1>
          <p className="mt-2 text-[#57534E]">
            Please sign in — pehle sign in karen taake aap apna doodh aur
            khata dekh saken.
          </p>
          <Link href="/auth" className={`${btnPrimary} mt-4 inline-block`}>
            Sign In
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-extrabold text-[#111827]">Milk &amp; Khata</h1>
      <p className="mt-1 text-[#57534E]">
        Rozana doodh, khata (income / expense) aur breeding record — sab aik
        jagah.
      </p>

      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {animals.length === 0 && (
        <p className="mt-4 rounded-xl border border-[#E7E5E4] bg-white shadow-sm px-4 py-3 text-sm text-[#57534E]">
          Abhi koi janwar add nahi kiya — pehle{" "}
          <Link href="/animals" className="font-semibold text-brand-700 underline">
            My Animals
          </Link>{" "}
          se janwar add karen.
        </p>
      )}

      {/* ---- Low-yield alerts ---- */}
      {lowYieldAlerts.length > 0 && (
        <div className="mt-6 space-y-3">
          {lowYieldAlerts.map((al) => (
            <div
              key={al.animal.id}
              className="rounded-2xl border border-amber-300 bg-amber-50 p-5"
            >
              <p className="font-semibold text-amber-800">
                Doodh kam ho gaya: {animalLabel(al.animal)} — aaj{" "}
                {al.todayTotal}L, average {al.avg}L. Sehat Check karen.
              </p>
              <Link
                href="/sehat-check"
                className="mt-2 inline-block font-semibold text-brand-700 underline"
              >
                Sehat Check karen →
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* ---- (a) Daily milk entry ---- */}
      <section className={`${cardCls} mt-6`}>
        <h2 className="text-xl font-bold text-[#111827]">
          Rozana Doodh (Daily Milk Entry)
        </h2>
        <form onSubmit={submitMilk} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="milk-animal" className={labelCls}>
              Janwar (Animal)
            </label>
            <select
              id="milk-animal"
              className={inputCls}
              value={milkAnimal}
              onChange={(e) => setMilkAnimal(e.target.value)}
              required
            >
              <option value="">Janwar chunen</option>
              {animals.map((a) => (
                <option key={a.id} value={a.id}>
                  {animalLabel(a)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="milk-date" className={labelCls}>
              Date (Tareekh)
            </label>
            <input
              id="milk-date"
              type="date"
              className={inputCls}
              value={milkDate}
              onChange={(e) => setMilkDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="milk-morning" className={labelCls}>
              Subah ka doodh (Morning, litres)
            </label>
            <input
              id="milk-morning"
              type="number"
              min="0"
              step="0.1"
              className={inputCls}
              value={morning}
              onChange={(e) => setMorning(e.target.value)}
              placeholder="e.g. 5"
              required
            />
          </div>
          <div>
            <label htmlFor="milk-evening" className={labelCls}>
              Shaam ka doodh (Evening, litres)
            </label>
            <input
              id="milk-evening"
              type="number"
              min="0"
              step="0.1"
              className={inputCls}
              value={evening}
              onChange={(e) => setEvening(e.target.value)}
              placeholder="e.g. 4.5"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className={btnPrimary} disabled={milkSaving}>
              {milkSaving ? "Save ho raha hai..." : "Doodh Save Karen"}
            </button>
            {milkMsg && (
              <p className="mt-2 text-sm text-stone-700">{milkMsg}</p>
            )}
          </div>
        </form>

        <h3 className="mt-6 text-lg font-semibold text-[#111827]">
          Milk History (Pichle 14 din)
        </h3>
        {milkRecords.length === 0 ? (
          <p className="mt-2 text-sm text-[#57534E]">
            Abhi koi doodh ka record nahi hai.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E7E5E4] text-[#57534E]">
                  <th className="py-2 pr-3">Janwar</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Subah (L)</th>
                  <th className="py-2 pr-3">Shaam (L)</th>
                  <th className="py-2">Total (L)</th>
                </tr>
              </thead>
              <tbody>
                {milkRecords.map((r) => (
                  <tr key={r.id} className="border-b border-stone-100">
                    <td className="py-2 pr-3">
                      {animalById.get(r.animal_id)
                        ? animalLabel(animalById.get(r.animal_id)!)
                        : "—"}
                    </td>
                    <td className="py-2 pr-3">{r.record_date}</td>
                    <td className="py-2 pr-3">{Number(r.morning_litres)}</td>
                    <td className="py-2 pr-3">{Number(r.evening_litres)}</td>
                    <td className="py-2 font-semibold">
                      {Number(r.total_litres)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ---- (c) Khata ---- */}
      <section className={`${cardCls} mt-6`}>
        <h2 className="text-xl font-bold text-[#111827]">
          Khata (Income / Expense)
        </h2>

        <div className="mt-4 flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="month-select" className={labelCls}>
              Mahina (Month)
            </label>
            <input
              id="month-select"
              type="month"
              className={inputCls}
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-brand-50 px-4 py-2">
              <p className="text-xs text-[#57534E]">Total Income</p>
              <p className="font-bold text-brand-700">
                Rs {monthIncome.toLocaleString("en-PK")}
              </p>
            </div>
            <div className="rounded-full bg-[#F5F5F4] px-4 py-2">
              <p className="text-xs text-[#57534E]">Total Expense</p>
              <p className="font-bold text-stone-800">
                Rs {monthExpense.toLocaleString("en-PK")}
              </p>
            </div>
            <div className="rounded-xl bg-brand-50 px-4 py-2">
              <p className="text-xs text-[#57534E]">Balance</p>
              <p className="font-bold text-[#111827]">
                Rs {(monthIncome - monthExpense).toLocaleString("en-PK")}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={submitTxn} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="txn-type" className={labelCls}>
              Type
            </label>
            <select
              id="txn-type"
              className={inputCls}
              value={txnType}
              onChange={(e) => setTxnType(e.target.value as TxnType)}
            >
              <option value="income">Income (Aamdani)</option>
              <option value="expense">Expense (Kharcha)</option>
            </select>
          </div>
          <div>
            <label htmlFor="txn-category" className={labelCls}>
              Category
            </label>
            <select
              id="txn-category"
              className={inputCls}
              value={txnCategory}
              onChange={(e) => setTxnCategory(e.target.value as TxnCategory)}
            >
              {TXN_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="txn-amount" className={labelCls}>
              Amount (Rs)
            </label>
            <input
              id="txn-amount"
              type="number"
              min="0.01"
              step="0.01"
              className={inputCls}
              value={txnAmount}
              onChange={(e) => setTxnAmount(e.target.value)}
              placeholder="e.g. 2500"
              required
            />
          </div>
          <div>
            <label htmlFor="txn-date" className={labelCls}>
              Date (Tareekh)
            </label>
            <input
              id="txn-date"
              type="date"
              className={inputCls}
              value={txnDate}
              onChange={(e) => setTxnDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="txn-animal" className={labelCls}>
              Janwar (optional)
            </label>
            <select
              id="txn-animal"
              className={inputCls}
              value={txnAnimal}
              onChange={(e) => setTxnAnimal(e.target.value)}
            >
              <option value="">Koi janwar nahi</option>
              {animals.map((a) => (
                <option key={a.id} value={a.id}>
                  {animalLabel(a)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="txn-notes" className={labelCls}>
              Notes (optional)
            </label>
            <input
              id="txn-notes"
              type="text"
              className={inputCls}
              value={txnNotes}
              onChange={(e) => setTxnNotes(e.target.value)}
              placeholder="e.g. 2 bori dana"
            />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className={btnPrimary} disabled={txnSaving}>
              {txnSaving ? "Save ho raha hai..." : "Khata Entry Add Karen"}
            </button>
            {txnMsg && <p className="mt-2 text-sm text-stone-700">{txnMsg}</p>}
          </div>
        </form>

        <h3 className="mt-6 text-lg font-semibold text-[#111827]">
          Transactions
        </h3>
        {transactions.length === 0 ? (
          <p className="mt-2 text-sm text-[#57534E]">
            Abhi koi khata entry nahi hai.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {transactions.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-100 px-3 py-2 text-sm"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span
                    className={
                      t.type === "income"
                        ? "rounded-full bg-[#EAF4EC] px-2 py-0.5 text-xs font-semibold text-[#166534]"
                        : "rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800"
                    }
                  >
                    {t.type === "income" ? "Income" : "Expense"}
                  </span>
                  <span className="font-medium">
                    {TXN_CATEGORIES.find((c) => c.value === t.category)
                      ?.label ?? t.category}
                  </span>
                  {t.animal_id && animalById.get(t.animal_id) && (
                    <span className="text-[#57534E]">
                      ({animalLabel(animalById.get(t.animal_id)!)})
                    </span>
                  )}
                  {t.notes && (
                    <span className="text-[#57534E]">— {t.notes}</span>
                  )}
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-[#57534E]">{t.record_date}</span>
                  <span className="font-semibold">
                    Rs {Number(t.amount_pkr).toLocaleString("en-PK")}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---- (d) Breeding ---- */}
      <section className={`${cardCls} mt-6`}>
        <h2 className="text-xl font-bold text-[#111827]">
          Breeding Records
        </h2>

        {calvingSoon.length > 0 && (
          <div className="mt-4 space-y-3">
            {calvingSoon.map((b) => (
              <div
                key={b.id}
                className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3"
              >
                <p className="font-semibold text-amber-800">
                  Calving due soon:{" "}
                  {animalById.get(b.animal_id)
                    ? animalLabel(animalById.get(b.animal_id)!)
                    : "Janwar"}{" "}
                  — {b.expected_calving_date}
                </p>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={submitBreeding}
          className="mt-4 grid gap-4 sm:grid-cols-2"
        >
          <div>
            <label htmlFor="breed-animal" className={labelCls}>
              Janwar (Animal)
            </label>
            <select
              id="breed-animal"
              className={inputCls}
              value={breedAnimal}
              onChange={(e) => setBreedAnimal(e.target.value)}
              required
            >
              <option value="">Janwar chunen</option>
              {animals.map((a) => (
                <option key={a.id} value={a.id}>
                  {animalLabel(a)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="breed-event" className={labelCls}>
              Event Type
            </label>
            <select
              id="breed-event"
              className={inputCls}
              value={breedEvent}
              onChange={(e) => setBreedEvent(e.target.value as BreedingEventType)}
            >
              {BREEDING_EVENTS.map((ev) => (
                <option key={ev.value} value={ev.value}>
                  {ev.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="breed-date" className={labelCls}>
              Event Date (Tareekh)
            </label>
            <input
              id="breed-date"
              type="date"
              className={inputCls}
              value={breedDate}
              onChange={(e) => setBreedDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="breed-notes" className={labelCls}>
              Notes (optional)
            </label>
            <input
              id="breed-notes"
              type="text"
              className={inputCls}
              value={breedNotes}
              onChange={(e) => setBreedNotes(e.target.value)}
              placeholder="e.g. AI done by Dr. Ahmed"
            />
          </div>
          {breedEvent === "insemination" && breedAnimal && (
            <p className="text-sm text-[#57534E] sm:col-span-2">
              Expected calving date (khud calculate hogi):{" "}
              <span className="font-semibold">
                {addDays(
                  breedDate,
                  GESTATION_DAYS[
                    (animalById.get(breedAnimal)?.type ?? "cow") as AnimalType
                  ],
                )}
              </span>
            </p>
          )}
          <div className="sm:col-span-2">
            <button
              type="submit"
              className={btnPrimary}
              disabled={breedSaving}
            >
              {breedSaving ? "Save ho raha hai..." : "Breeding Event Add Karen"}
            </button>
            {breedMsg && (
              <p className="mt-2 text-sm text-stone-700">{breedMsg}</p>
            )}
          </div>
        </form>

        <h3 className="mt-6 text-lg font-semibold text-[#111827]">
          Breeding Events
        </h3>
        {breeding.length === 0 ? (
          <p className="mt-2 text-sm text-[#57534E]">
            Abhi koi breeding record nahi hai.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {breeding.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-100 px-3 py-2 text-sm"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">
                    {BREEDING_EVENTS.find((e) => e.value === b.event_type)
                      ?.label ?? b.event_type}
                  </span>
                  <span className="text-[#57534E]">
                    {animalById.get(b.animal_id)
                      ? animalLabel(animalById.get(b.animal_id)!)
                      : "—"}
                  </span>
                  {b.notes && (
                    <span className="text-[#57534E]">— {b.notes}</span>
                  )}
                </span>
                <span className="flex items-center gap-3">
                  {b.expected_calving_date && (
                    <span className="text-amber-800">
                      Expected calving: {b.expected_calving_date}
                    </span>
                  )}
                  <span className="text-[#57534E]">{b.event_date}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
