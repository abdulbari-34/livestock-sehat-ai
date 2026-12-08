"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { ANIMAL_TYPE_LABELS } from "@/lib/constants";
import type {
  Animal,
  AnimalStatus,
  BreedingRecord,
  HealthRecord,
  HealthRecordType,
  MilkRecord,
  VaccinationScheduleItem,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const inputCls =
  "mt-1 w-full rounded-xl border border-[#D6D3D1] bg-white px-3 py-2 text-[#1C1917] focus:border-brand-600 focus:outline-none";
const labelCls = "block text-sm font-semibold text-stone-800";

const STATUS_BADGE: Record<AnimalStatus, string> = {
  healthy:
    "rounded-full bg-[#EAF4EC] px-3 py-1 text-xs font-semibold text-[#166534]",
  sick: "rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-800",
  sold: "rounded-full bg-[#E7E5E4] px-3 py-1 text-xs font-semibold text-stone-700",
  dead: "rounded-full bg-[#E7E5E4] px-3 py-1 text-xs font-semibold text-stone-700",
};

const RECORD_TYPE_LABELS: Record<HealthRecordType, string> = {
  vaccination: "Vaccination",
  deworming: "Deworming",
  treatment: "Treatment",
  vet_visit: "Vet visit",
};

const BREEDING_LABELS: Record<string, string> = {
  heat: "Heat",
  insemination: "Insemination (AI)",
  pregnancy_check: "Pregnancy check",
  calving: "Calving",
};

function formatAge(ageYears: number, ageMonths: number): string {
  const parts: string[] = [];
  if (ageYears > 0) parts.push(`${ageYears} saal`);
  if (ageMonths > 0) parts.push(`${ageMonths} mahine`);
  if (parts.length === 0) return "Naya (0 mahine)";
  return parts.join(" ");
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  return new Date(dateStr + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function AnimalDetailPage() {
  const params = useParams();
  const id = params.id as string;

  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [animal, setAnimal] = useState<Animal | null>(null);
  const [healthRecords, setHealthRecords] = useState<HealthRecord[]>([]);
  const [schedule, setSchedule] = useState<VaccinationScheduleItem[]>([]);
  const [milkRecords, setMilkRecords] = useState<MilkRecord[]>([]);
  const [breedingRecords, setBreedingRecords] = useState<BreedingRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Status edit
  const [statusSaving, setStatusSaving] = useState(false);

  // Mark-done state per schedule row
  const [markingId, setMarkingId] = useState<string | null>(null);

  // Health record form
  const [recordType, setRecordType] = useState<HealthRecordType>("vaccination");
  const [title, setTitle] = useState("");
  const [recordDate, setRecordDate] = useState(todayISO());
  const [medicine, setMedicine] = useState("");
  const [vetName, setVetName] = useState("");
  const [notes, setNotes] = useState("");
  const [nextDueDate, setNextDueDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSaving, setFormSaving] = useState(false);
  const [formSuccess, setFormSuccess] = useState(false);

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

      const { data: animalData, error: animalError } = await supabase
        .from("animals")
        .select("*")
        .eq("id", id)
        .single();
      if (animalError || !animalData) {
        setError(animalError?.message ?? "Janwar nahi mila.");
        setLoading(false);
        return;
      }
      const found = animalData as Animal;
      setAnimal(found);
      if (found.owner_id !== user.id) {
        setIsOwner(false);
        setLoading(false);
        return;
      }
      setIsOwner(true);

      const twoWeeksAgo = new Date();
      twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
      const [healthRes, scheduleRes, milkRes, breedingRes] = await Promise.all([
        supabase
          .from("health_records")
          .select("*")
          .eq("animal_id", id)
          .order("record_date", { ascending: false }),
        supabase
          .from("vaccination_schedule")
          .select("*")
          .eq("animal_id", id)
          .order("due_date", { ascending: true }),
        supabase
          .from("milk_records")
          .select("*")
          .eq("animal_id", id)
          .gte("record_date", twoWeeksAgo.toISOString().slice(0, 10))
          .order("record_date", { ascending: false }),
        supabase
          .from("breeding_records")
          .select("*")
          .eq("animal_id", id)
          .order("event_date", { ascending: false }),
      ]);
      if (healthRes.error) setError(healthRes.error.message);
      else setHealthRecords((healthRes.data ?? []) as HealthRecord[]);
      if (scheduleRes.error) setError(scheduleRes.error.message);
      else setSchedule((scheduleRes.data ?? []) as VaccinationScheduleItem[]);
      if (milkRes.error) setError(milkRes.error.message);
      else setMilkRecords((milkRes.data ?? []) as MilkRecord[]);
      if (breedingRes.error) setError(breedingRes.error.message);
      else setBreedingRecords((breedingRes.data ?? []) as BreedingRecord[]);
      setLoading(false);
    }
    load();
  }, [id]);

  async function handleStatusChange(newStatus: AnimalStatus) {
    if (!animal) return;
    setStatusSaving(true);
    const { error: updateError } = await supabase
      .from("animals")
      .update({ status: newStatus })
      .eq("id", animal.id);
    if (updateError) {
      setError(updateError.message);
    } else {
      setAnimal({ ...animal, status: newStatus });
    }
    setStatusSaving(false);
  }

  async function handleMarkDone(item: VaccinationScheduleItem) {
    setMarkingId(item.id);
    setError(null);
    const today = todayISO();
    const { data: record, error: recordError } = await supabase
      .from("health_records")
      .insert({
        animal_id: id,
        record_type: "vaccination",
        title: item.vaccine_name,
        record_date: today,
      })
      .select()
      .single();
    if (recordError || !record) {
      setError(recordError?.message ?? "Health record save nahi hua.");
      setMarkingId(null);
      return;
    }
    const { error: updateError } = await supabase
      .from("vaccination_schedule")
      .update({ status: "done", record_id: record.id })
      .eq("id", item.id);
    if (updateError) {
      setError(updateError.message);
      setMarkingId(null);
      return;
    }
    setSchedule((prev) =>
      prev.map((s) =>
        s.id === item.id ? { ...s, status: "done", record_id: record.id } : s
      )
    );
    setHealthRecords((prev) => [record as HealthRecord, ...prev]);
    setMarkingId(null);
  }

  async function handleAddRecord(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(false);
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
        animal_id: id,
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
    setHealthRecords((prev) => [record as HealthRecord, ...prev]);
    setTitle("");
    setMedicine("");
    setVetName("");
    setNotes("");
    setNextDueDate("");
    setRecordDate(todayISO());
    setFormSuccess(true);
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
        <h1 className="text-2xl font-extrabold text-[#111827]">Janwar ki detail</h1>
        <p className="mt-2 text-[#57534E]">
          Janwar ki detail dekhne ke liye pehle sign in karen.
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

  if (!animal || !isOwner) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-center">
        <h1 className="text-2xl font-extrabold text-[#111827]">Janwar ki detail</h1>
        <p className="mt-2 text-[#57534E]">Ye janwar ap ka nahi hai.</p>
        <Link
          href="/animals"
          className="mt-4 inline-block rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
        >
          My Animals wapas
        </Link>
      </div>
    );
  }

  const pendingSchedule = schedule.filter((s) => s.status !== "done");
  const doneSchedule = schedule.filter((s) => s.status === "done");

  return (
    <div className="space-y-6">
      <div>
        <Link href="/animals" className="text-sm font-semibold">
          ← My Animals
        </Link>
        <h1 className="mt-2 text-2xl font-extrabold text-[#111827]">
          {animal.name_or_tag ?? "Bina naam"}
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          {ANIMAL_TYPE_LABELS[animal.type]}
          {animal.breed ? ` — ${animal.breed}` : ""}
        </p>
      </div>

      {error && (
        <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Error: {error}
        </p>
      )}

      {/* Profile card */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="text-lg font-bold text-[#111827]">Profile</h2>
          <span className={STATUS_BADGE[animal.status]}>
            {animal.status === "healthy"
              ? "Healthy"
              : animal.status === "sick"
                ? "Sick"
                : animal.status === "sold"
                  ? "Sold"
                  : "Dead"}
          </span>
        </div>
        {animal.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={animal.photo_url}
            alt={animal.name_or_tag ?? ANIMAL_TYPE_LABELS[animal.type]}
            className="mt-3 h-56 w-full rounded-xl object-cover"
          />
        ) : null}
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-semibold text-[#57534E]">Type</dt>
            <dd className="text-[#1C1917]">{ANIMAL_TYPE_LABELS[animal.type]}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-[#57534E]">Breed (nasal)</dt>
            <dd className="text-[#1C1917]">{animal.breed ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-[#57534E]">Name / Tag</dt>
            <dd className="text-[#1C1917]">{animal.name_or_tag ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-[#57534E]">Umar (age)</dt>
            <dd className="text-[#1C1917]">
              {formatAge(animal.age_years, animal.age_months)}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-[#57534E]">Gender</dt>
            <dd className="text-[#1C1917] capitalize">{animal.gender}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-[#57534E]">Wazan (weight)</dt>
            <dd className="text-[#1C1917]">
              {animal.weight_kg ? `${Number(animal.weight_kg)} kg` : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-[#57534E]">
              Khareedne ki tareekh
            </dt>
            <dd className="text-[#1C1917]">{formatDate(animal.purchase_date)}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-[#57534E]">
              Khareedne ki qeemat
            </dt>
            <dd className="text-[#1C1917]">
              {animal.purchase_price_pkr
                ? `Rs ${Number(animal.purchase_price_pkr).toLocaleString("en-PK")}`
                : "—"}
            </dd>
          </div>
        </dl>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label htmlFor="status" className="text-sm font-semibold text-stone-800">
            Status badlen:
          </label>
          <select
            id="status"
            value={animal.status}
            disabled={statusSaving}
            onChange={(e) => handleStatusChange(e.target.value as AnimalStatus)}
            className="rounded-xl border border-[#D6D3D1] bg-white px-3 py-2 text-[#1C1917] focus:border-brand-600 focus:outline-none"
          >
            <option value="healthy">Healthy</option>
            <option value="sick">Sick</option>
            <option value="sold">Sold</option>
            <option value="dead">Dead</option>
          </select>
          {statusSaving && <span className="text-sm text-[#57534E]">Saving...</span>}
        </div>
      </section>

      {/* Vaccination schedule */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <h2 className="text-lg font-bold text-[#111827]">
          Vaccination schedule
        </h2>
        {schedule.length === 0 ? (
          <p className="mt-2 text-sm text-[#57534E]">
            Is janwar ke liye abhi koi vaccination schedule nahi hai.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {pendingSchedule.map((item) => {
              const isOverdue =
                item.status === "overdue" ||
                new Date(item.due_date + "T00:00:00") <
                  new Date(todayISO() + "T00:00:00");
              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 ${
                    isOverdue
                      ? "border-red-200 bg-red-50"
                      : "border-amber-200 bg-amber-50"
                  }`}
                >
                  <div>
                    <p className="font-semibold text-[#1C1917]">
                      {item.vaccine_name}
                    </p>
                    <p className="text-sm text-[#57534E]">
                      Due: {formatDate(item.due_date)}
                      {isOverdue ? " — Overdue!" : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={markingId === item.id}
                    onClick={() => handleMarkDone(item)}
                    className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                  >
                    {markingId === item.id ? "Saving..." : "Mark done"}
                  </button>
                </div>
              );
            })}
            {doneSchedule.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7E5E4] bg-white shadow-sm p-3"
              >
                <div>
                  <p className="font-semibold text-[#1C1917]">
                    {item.vaccine_name}
                  </p>
                  <p className="text-sm text-[#57534E]">
                    Due tha: {formatDate(item.due_date)}
                  </p>
                </div>
                <span className="rounded-full bg-[#EAF4EC] px-3 py-1 text-xs font-semibold text-[#166534]">
                  Done
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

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
            Record save ho gaya.
          </p>
        )}
        <form onSubmit={handleAddRecord} className="mt-3 space-y-4">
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
              placeholder="Masalan: FMD vaccine, ya bukhar ka ilaaj"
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

      {/* Health timeline */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <h2 className="text-lg font-bold text-[#111827]">
          Health timeline (sehat ki history)
        </h2>
        {healthRecords.length === 0 ? (
          <p className="mt-2 text-sm text-[#57534E]">
            Abhi koi health record nahi hai.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {healthRecords.map((record) => (
              <li
                key={record.id}
                className="rounded-xl border border-[#E7E5E4] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-[#1C1917]">{record.title}</p>
                  <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                    {RECORD_TYPE_LABELS[record.record_type]}
                  </span>
                </div>
                <p className="mt-1 text-sm text-[#57534E]">
                  {formatDate(record.record_date)}
                  {record.medicine ? ` • Dawaai: ${record.medicine}` : ""}
                  {record.vet_name ? ` • Vet: ${record.vet_name}` : ""}
                </p>
                {record.notes ? (
                  <p className="mt-1 text-sm text-[#57534E]">{record.notes}</p>
                ) : null}
                {record.next_due_date ? (
                  <p className="mt-1 text-sm text-amber-800">
                    Agli due date: {formatDate(record.next_due_date)}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Milk history */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <h2 className="text-lg font-bold text-[#111827]">
          Doodh — pichle 14 din
        </h2>
        {milkRecords.length === 0 ? (
          <p className="mt-2 text-sm text-[#57534E]">
            Pichle 14 din ka koi doodh record nahi hai.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E7E5E4] text-[#57534E]">
                  <th className="py-2 pr-3 font-semibold">Tareekh</th>
                  <th className="py-2 pr-3 font-semibold">Subah (litres)</th>
                  <th className="py-2 pr-3 font-semibold">Shaam (litres)</th>
                  <th className="py-2 font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {milkRecords.map((m) => (
                  <tr key={m.id} className="border-b border-stone-100">
                    <td className="py-2 pr-3">{formatDate(m.record_date)}</td>
                    <td className="py-2 pr-3">{Number(m.morning_litres)}</td>
                    <td className="py-2 pr-3">{Number(m.evening_litres)}</td>
                    <td className="py-2 font-semibold">
                      {Number(m.total_litres)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Breeding events */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <h2 className="text-lg font-bold text-[#111827]">Breeding events</h2>
        {breedingRecords.length === 0 ? (
          <p className="mt-2 text-sm text-[#57534E]">
            Abhi koi breeding event nahi hai.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {breedingRecords.map((b) => (
              <li
                key={b.id}
                className="rounded-xl border border-[#E7E5E4] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-[#1C1917]">
                    {BREEDING_LABELS[b.event_type] ?? b.event_type}
                  </p>
                  <p className="text-sm text-[#57534E]">
                    {formatDate(b.event_date)}
                  </p>
                </div>
                {b.expected_calving_date ? (
                  <p className="mt-1 text-sm text-amber-800">
                    Expected calving: {formatDate(b.expected_calving_date)}
                  </p>
                ) : null}
                {b.notes ? (
                  <p className="mt-1 text-sm text-[#57534E]">{b.notes}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
