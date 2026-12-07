// Vaccination schedule generation from the standard templates in constants.ts.
// Base date = purchase_date when known, otherwise the animal's created date.
// Returns the next due date for each vaccine within the next 12 months.

import { VACCINE_TEMPLATES } from "./constants";
import type { Animal, AnimalType } from "./types";

export interface PlannedVaccine {
  vaccine_name: string;
  due_date: string; // YYYY-MM-DD
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function buildScheduleForAnimal(
  animal: Pick<Animal, "type" | "purchase_date" | "created_at" | "age_years" | "age_months">,
  today = new Date()
): PlannedVaccine[] {
  const type: AnimalType = animal.type;
  const templates = VACCINE_TEMPLATES[type] ?? [];
  // Approximate birth date from age when purchase date is missing.
  const ageMonths = (animal.age_years ?? 0) * 12 + (animal.age_months ?? 0);
  const base = animal.purchase_date
    ? new Date(animal.purchase_date)
    : addMonths(today, -ageMonths);
  const horizon = addMonths(today, 12);
  const out: PlannedVaccine[] = [];

  for (const t of templates) {
    let due = addMonths(base, t.first_due_months);
    // Roll forward by repeat interval until the due date is in the future.
    while (due < today) due = addMonths(due, t.repeat_months);
    // Include the next due date only (one row per vaccine at a time).
    if (due <= horizon) out.push({ vaccine_name: t.name, due_date: toISODate(due) });
  }
  return out;
}

export function scheduleStatus(
  dueDate: string,
  today = new Date()
): "due" | "overdue" {
  const due = new Date(dueDate + "T00:00:00");
  const now = new Date(today.toISOString().slice(0, 10) + "T00:00:00");
  return due < now ? "overdue" : "due";
}

export function daysUntil(dueDate: string, today = new Date()): number {
  const due = new Date(dueDate + "T00:00:00").getTime();
  const now = new Date(today.toISOString().slice(0, 10) + "T00:00:00").getTime();
  return Math.round((due - now) / 86400000);
}
