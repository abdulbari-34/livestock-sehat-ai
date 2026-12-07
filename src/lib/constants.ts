// Constants: labels, options, and standard veterinary reference data.
// Nothing here is invented as a verified fact — schedules follow standard
// Pakistani livestock practice (Punjab Livestock Department guidance).

import type { AnimalType } from "./types";

export const ANIMAL_TYPES: { value: AnimalType; label: string; label_urdu: string }[] = [
  { value: "cow", label: "Cow", label_urdu: "Gaaye" },
  { value: "buffalo", label: "Buffalo", label_urdu: "Bhains" },
  { value: "goat", label: "Goat", label_urdu: "Bakri" },
  { value: "sheep", label: "Sheep", label_urdu: "Bher" },
  { value: "camel", label: "Camel", label_urdu: "Ount" },
];

export const ANIMAL_TYPE_LABELS: Record<AnimalType, string> = {
  cow: "Cow (Gaaye)",
  buffalo: "Buffalo (Bhains)",
  goat: "Goat (Bakri)",
  sheep: "Sheep (Bher)",
  camel: "Camel (Ount)",
};

export const BREED_SUGGESTIONS: Record<AnimalType, string[]> = {
  cow: ["Sahiwal", "Cholistani", "Red Sindhi", "Friesian cross", "Jersey cross", "Desi"],
  buffalo: ["Nili-Ravi", "Kundi", "Desi"],
  goat: ["Beetal", "Teddy", "Nachi", "Kamori", "Desi"],
  sheep: ["Kajli", "Lohi", "Thalli", "Desi"],
  camel: ["Barela", "Marecha", "Desi"],
};

export const PUNJAB_CITIES = [
  "Multan",
  "Lahore",
  "Faisalabad",
  "Rawalpindi",
  "Gujranwala",
  "Sialkot",
  "Bahawalpur",
  "Sargodha",
  "Dera Ghazi Khan",
  "Rahim Yar Khan",
  "Sahiwal",
  "Jhang",
  "Kasur",
  "Okara",
  "Vehari",
  "Other",
];

export const SYMPTOM_CHECKLIST = [
  "Bukhar (fever)",
  "Khana nahi kha raha (not eating)",
  "Doodh kam ho gaya (milk dropped)",
  "Munh se jhaag (frothing from mouth)",
  "Dast / loose motion (diarrhea)",
  "Khansi (cough)",
  "Laangrahat (limping)",
  "Soojan (swelling)",
  "Khaarish (itching / skin sores)",
  "Susti / kamzori (weakness)",
  "Naak se pani (nasal discharge)",
  "Pait phoolna (bloat)",
];

// Standard gestation in days, per animal type (guidance only).
export const GESTATION_DAYS: Record<AnimalType, number> = {
  cow: 283,
  buffalo: 310,
  goat: 150,
  sheep: 147,
  camel: 390,
};

// Vaccination / deworming schedule templates: months after birth (or after
// purchase when birth date is unknown) and repeat interval in months.
// Standard Pakistani livestock practice — vet to confirm for each animal.
export interface VaccineTemplate {
  name: string;
  first_due_months: number;
  repeat_months: number;
}

export const VACCINE_TEMPLATES: Record<AnimalType, VaccineTemplate[]> = {
  cow: [
    { name: "FMD vaccine", first_due_months: 4, repeat_months: 6 },
    { name: "HS vaccine", first_due_months: 6, repeat_months: 12 },
    { name: "BQ vaccine", first_due_months: 6, repeat_months: 12 },
    { name: "Deworming", first_due_months: 3, repeat_months: 3 },
  ],
  buffalo: [
    { name: "FMD vaccine", first_due_months: 4, repeat_months: 6 },
    { name: "HS vaccine", first_due_months: 6, repeat_months: 12 },
    { name: "BQ vaccine", first_due_months: 6, repeat_months: 12 },
    { name: "Deworming", first_due_months: 3, repeat_months: 3 },
  ],
  goat: [
    { name: "PPR vaccine", first_due_months: 4, repeat_months: 12 },
    { name: "Enterotoxemia vaccine", first_due_months: 3, repeat_months: 6 },
    { name: "FMD vaccine", first_due_months: 4, repeat_months: 6 },
    { name: "Deworming", first_due_months: 2, repeat_months: 3 },
  ],
  sheep: [
    { name: "PPR vaccine", first_due_months: 4, repeat_months: 12 },
    { name: "Enterotoxemia vaccine", first_due_months: 3, repeat_months: 6 },
    { name: "FMD vaccine", first_due_months: 4, repeat_months: 6 },
    { name: "Deworming", first_due_months: 2, repeat_months: 3 },
  ],
  camel: [
    { name: "HS vaccine", first_due_months: 6, repeat_months: 12 },
    { name: "FMD vaccine", first_due_months: 6, repeat_months: 12 },
    { name: "Deworming", first_due_months: 3, repeat_months: 6 },
  ],
};

export const AI_DISCLAIMER =
  "Ye mashwara hai, ilaaj nahi — vet se confirm karen. This is guidance only, not a diagnosis. Always confirm with a veterinarian, especially for urgent cases.";

export const CITIES_FOR_LISTINGS = PUNJAB_CITIES;
