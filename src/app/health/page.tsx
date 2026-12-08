"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { daysUntil } from "@/lib/vaccination";
import type {
  Animal,
  HealthRecordType,
  VaccinationScheduleItem,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const inputCls =
  "mt-1 w-full rounded-xl border border-[#D6D3D1] bg-white px-3 py-2 text-[#1C1917] focus:border-brand-600 focus:outline-none";
const labelCls = "block text-sm font-semibold text-stone-800";

interface ScheduleRow extends VaccinationScheduleItem {
  animals: { id: string; name_or_tag: string | null; owner_id: string } | null;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysUntilText(dueDate: string): string {
  const d = daysUntil(dueDate);
  if (d < 0) return `${Math.abs(d)} din overdue`;
  if (d === 0) return "Aaj due hai";
  if (d === 1) return "Kal due hai (1 din)";
  return `${d} din baad due`;
}

type Group = "overdue" | "dueSoon" | "done" | "upcoming";

function groupOf(row: ScheduleRow): Group {
  if (row.status === "done") return "done";
  const d = daysUntil(row.due_date);
  if (d < 0) return "overdue";
  if (d <= 7) return "dueSoon";
  return "upcoming";
}

function ScheduleGroup({
  title,
  tone,
  rows,
}: {
  title: string;
  tone: "red" | "amber" | "green" | "stone";
  rows: ScheduleRow[];
}) {
  const badgeCls =
    tone === "red"
      ? "rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-800"
      : tone === "amber"
        ? "rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800"
        : tone === "green"
          ? "rounded-full bg-[#EAF4EC] px-3 py-1 text-xs font-semibold text-[#166534]"
          : "rounded-full bg-[#E7E5E4] px-3 py-1 text-xs font-semibold text-stone-700";
  const statusLabel =
    tone === "red"
      ? "Overdue"
      : tone === "amber"
        ? "Due soon"
        : tone === "green"
          ? "Done"
          : "Upcoming";
  return (
    <section className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
      <h2 className="text-lg font-bold text-[#111827]">
        {title} ({rows.length})
      </h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-[#57534E]">Is mein kuch nahi hai.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7E5E4] p-3"
            >
              <div>
                <p className="font-semibold text-[#1C1917]">
                  {row.vaccine_name}
                  {row.animals?.name_or_tag
                    ? ` — ${row.animals.name_or_tag}`
                    : ""}
                </p>
                <p className="mt-1 text-sm text-[#57534E]">
                  Due: {formatDate(row.due_date)} •{" "}
                  {row.status === "done"
                    ? "Ho gaya"
                    : daysUntilText(row.due_date)}
                </p>
                {row.animals?.id ? (
                  <Link
                    href={`/animals/${row.animals.id}`}
                    className="text-sm font-semibold"
                  >
                    Janwar kholen →
                  </Link>
                ) : null}
              </div>
              <span className={badgeCls}>{statusLabel}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function HealthPage() {
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [schedule, setSchedule] = useState<ScheduleRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Health record form
  const [animalId, setAnimalId] = useState("");
  const [recordType, setRecordType] = useState<HealthRecordType>("vaccination");
  const [title, setTitle] = useState("");
  const [recordDate, setRecordDate] = useState(todayISO());
  const [medicine, setMedicine] = useState("");
  const [vetName, setVetName] = useState("");
  const [notes, setNotes] = useState("");
  const [nextDueDate, setNextDueDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSaving, setFormSaving] = useState(false);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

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

      const { data: animalsData, error: animalsError } = await supabase
        .from("animals")
        .select("*")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false });
      if (animalsError) {
        setError(animalsError.message);
        setLoading(false);
        return;
      }
      const myAnimals = (animalsData ?? []) as Animal[];
      setAnimals(myAnimals);
      if (myAnimals.length > 0) setAnimalId(myAnimals[0].id);

      // All-animals schedule, joined with my animals (owner filter).
      const { data: scheduleData, error: scheduleError } = await supabase
        .from("vaccination_schedule")
        .select("*, animals!inner(id, name_or_tag, owner_id)")
        .eq("animals.owner_id", user.id)
        .order("due_date", { ascending: true });
      if (scheduleError) {
        setError(scheduleError.message);
      } else {
        setSchedule((scheduleData ?? []) as ScheduleRow[]);
      }
      setLoading(false);
    }
    load();
  }, []);

  async function handleAddRecord(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    if (!animalId) {
      setFormError("Pehle janwar chunen.");
      return;
    }
    if (!title.trim()) {
      setFormError("Title zaroori hai — masalan: FMD vaccine ya bukhar ka ilaaj.");
      return;
    }
    if (!recordDate) {
      setFormError("Record ki tareekh zaroori hai.");
      return;
    }
    setFormSaving(true);
    const { data: record, error: insertError } = await supabase
      .from("health_records")
      .insert({
        animal_id: animalId,
        record_type: recordType,
        title: title.trim(),
        record_date: recordDate,
        medicine: medicine.trim() || null,
        vet_name: vetName.trim() || null,
        notes: notes.trim() || null,
        next_due_date: nextDueDate || null,
      })
      .select()
      .single();
    if (insertError || !record) {
      setFormError(insertError?.message ?? "Record save nahi hua.");
      setFormSaving(false);
      return;
    }

    // Vaccination record: mark the matching schedule row done.
    if (recordType === "vaccination") {
      const match = schedule.find(
        (s) =>
          s.animal_id === animalId &&
          s.status !== "done" &&
          s.vaccine_name.trim().toLowerCase() ===
            title.trim().toLowerCase()
      );
      if (match) {
        const { error: updateError } = await supabase
          .from("vaccination_schedule")
          .update({ status: "done", record_id: record.id })
          .eq("id", match.id);
        if (updateError) {
          setFormError(
            `Record save ho gaya, lekin schedule update nahi hua: ${updateError.message}`
          );
        } else {
          setSchedule((prev) =>
            prev.map((s) =>
              s.id === match.id
                ? { ...s, status: "done", record_id: record.id }
                : s
            )
          );
        }
      }
    }

    setTitle("");
    setMedicine("");
    setVetName("");
    setNotes("");
    setNextDueDate("");
    setRecordDate(todayISO());
    setFormSuccess("Record save ho gaya.");
    setFormSaving(false);
  }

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
        <h1 className="text-2xl font-extrabold text-[#111827]">Health</h1>
        <p className="mt-2 text-[#57534E]">
          Vaccination schedule dekhne ke liye pehle sign in karen.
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

  if (animals.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold text-[#111827]">Health</h1>
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-center">
          <p className="text-lg font-semibold text-[#1C1917]">
            Abhi koi janwar add nahi kiya
          </p>
          <p className="mt-1 text-sm text-[#57534E]">
            Vaccination schedule tab dikhega jab ap pehla janwar add karenge.
          </p>
          <Link
            href="/animals/new"
            className="mt-4 inline-block rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
          >
            Add Animal
          </Link>
        </div>
      </div>
    );
  }

  const overdue = schedule.filter((s) => groupOf(s) === "overdue");
  const dueSoon = schedule.filter((s) => groupOf(s) === "dueSoon");
  const done = schedule.filter((s) => groupOf(s) === "done");
  const upcoming = schedule.filter((s) => groupOf(s) === "upcoming");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#111827]">Health</h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Sab janwaron ka vaccination schedule — overdue, due soon, aur done.
        </p>
      </div>

      {error && (
        <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Error: {error}
        </p>
      )}

      <ScheduleGroup
        title="Overdue — foran karen"
        tone="red"
        rows={overdue}
      />
      <ScheduleGroup
        title="Due soon — agle 7 din mein"
        tone="amber"
        rows={dueSoon}
      />
      <ScheduleGroup title="Done — ho gaya" tone="green" rows={done} />
      <ScheduleGroup title="Aane wale (upcoming)" tone="stone" rows={upcoming} />

      {/* Add health record */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <h2 className="text-lg font-bold text-[#111827]">
          Health record add karen
        </h2>
        {formError && (
          <p className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {formError}
          </p>
        )}
        {formSuccess && (
          <p className="mt-3 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-800">
            {formSuccess}
          </p>
        )}
        <form onSubmit={handleAddRecord} className="mt-3 space-y-4">
          <div>
            <label htmlFor="animal_id" className={labelCls}>
              Janwar *
            </label>
            <select
              id="animal_id"
              value={animalId}
              onChange={(e) => setAnimalId(e.target.value)}
              className={inputCls}
              required
            >
              {animals.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name_or_tag ?? "Bina naam"} ({a.type})
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="record_type" className={labelCls}>
                Record type *
              </label>
              <select
                id="record_type"
                value={recordType}
                onChange={(e) =>
                  setRecordType(e.target.value as HealthRecordType)
                }
                className={inputCls}
              >
                <option value="vaccination">Vaccination</option>
                <option value="deworming">Deworming</option>
                <option value="treatment">Treatment</option>
                <option value="vet_visit">Vet visit</option>
              </select>
            </div>
            <div>
              <label htmlFor="record_date" className={labelCls}>
                Tareekh (date) *
              </label>
              <input
                id="record_date"
                type="date"
                value={recordDate}
                onChange={(e) => setRecordDate(e.target.value)}
                className={inputCls}
                required
              />
            </div>
          </div>
          <div>
            <label htmlFor="title" className={labelCls}>
              Title *
            </label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Vaccination ho to vaccine ka naam likhen — masalan: FMD vaccine"
              className={inputCls}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="medicine" className={labelCls}>
                Dawaai (medicine)
              </label>
              <input
                id="medicine"
                type="text"
                value={medicine}
                onChange={(e) => setMedicine(e.target.value)}
                placeholder="Dawaai ka naam"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="vet_name" className={labelCls}>
                Vet ka naam
              </label>
              <input
                id="vet_name"
                type="text"
                value={vetName}
                onChange={(e) => setVetName(e.target.value)}
                placeholder="Vet ka naam"
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label htmlFor="notes" className={labelCls}>
              Notes
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Kuch aur likhna ho to..."
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="next_due_date" className={labelCls}>
              Agli due date
            </label>
            <input
              id="next_due_date"
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            disabled={formSaving}
            className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {formSaving ? "Save ho raha hai..." : "Record save karen"}
          </button>
        </form>
      </section>
    </div>
  );
}
