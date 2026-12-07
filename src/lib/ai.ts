// AI Sehat Check — knowledge-base matching (no API key needed).
// Scores each disease by keyword overlap between the farmer's symptom text
// and the disease's symptom keywords. Never invents a diagnosis: when
// nothing matches clearly, the result says so and recommends a vet.

import { AI_DISCLAIMER } from "./constants";
import type { AiCheckResult, AiMatch, Disease, Urgency } from "./types";

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[.,;:!?()"'“”]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Small Roman Urdu / Urdu symptom synonyms mapped to the English keywords
// stored in the diseases table.
const SYNONYMS: Record<string, string[]> = {
  fever: ["bukhar", "bukhaar", "tez bukhar", "temperature"],
  eating: ["khana nahi kha raha", "khana nahi kha rahi", "bhook nahi", "kha nahi raha"],
  milk: ["doodh kam", "doodh nahi", "doodh band"],
  frothing: ["jhaag", "munh se jhaag", "jhag"],
  diarrhea: ["dast", "loose motion", "dast lagna", "peet kharab"],
  cough: ["khansi", "khans raha", "khaansi"],
  limping: ["laangra", "langra", "chal nahi raha", "paon dard"],
  swelling: ["soojan", "sooj", "phool gaya", "sooj gaya"],
  itching: ["khaarish", "khujli", "kharish", "daane"],
  weakness: ["susti", "kamzor", "kamzori", "utha nahi raha"],
  discharge: ["naak se pani", "naak behna", "aankh se pani"],
  bloat: ["pait phoolna", "pait phool gaya", "aphara", "pait bara"],
  blisters: ["chhale", "munh ke chhale", "paon ke chhale", "zakham"],
  abortion: ["bacha gira", "bacha gir gaya", "hamal zaya"],
};

function expandKeywords(text: string): string[] {
  const out = new Set<string>();
  const norm = normalize(text);
  for (const word of norm.split(" ")) if (word) out.add(word);
  for (const [key, syns] of Object.entries(SYNONYMS)) {
    for (const s of syns) if (norm.includes(s)) out.add(key);
  }
  return [...out];
}

export function matchDiseases(
  symptomsText: string,
  diseases: Disease[],
  animalType?: string
): AiCheckResult {
  const haystack = expandKeywords(symptomsText);
  const hay = new Set(haystack);

  const scored: { disease: Disease; matched: string[]; score: number }[] = [];
  for (const d of diseases) {
    if (animalType && d.animal_types?.length && !d.animal_types.includes(animalType as never)) {
      continue;
    }
    const matched: string[] = [];
    for (const kw of d.symptoms ?? []) {
      const k = normalize(kw);
      if (!k) continue;
      if (hay.has(k)) {
        matched.push(kw);
        continue;
      }
      // Multi-word keyword: count it when most of its words appear.
      const parts = k.split(" ").filter(Boolean);
      if (parts.length > 1) {
        const hits = parts.filter((p) => hay.has(p)).length;
        if (hits >= Math.ceil(parts.length / 2)) matched.push(kw);
      }
    }
    // Also match on the Urdu name / name words.
    const nameWords = normalize(`${d.name} ${d.name_urdu ?? ""}`).split(" ");
    let nameHits = 0;
    for (const w of nameWords) if (w.length > 3 && hay.has(w)) nameHits++;
    const score = matched.length * 2 + nameHits;
    if (score > 0) scored.push({ disease: d, matched, score });
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 3);

  const matches: AiMatch[] = top.map((s) => ({
    disease_id: s.disease.id,
    name: s.disease.name,
    name_urdu: s.disease.name_urdu,
    confidence: s.score >= 4 ? "high" : s.score >= 2 ? "medium" : "low",
    matched_keywords: s.matched,
    why: s.disease.symptoms_text ?? "",
  }));

  let urgency: Urgency = "normal";
  if (matches.length > 0) {
    const order: Record<Urgency, number> = { normal: 0, urgent: 1, emergency: 2 };
    urgency = matches
      .map((m) => {
        const d = top.find((t) => t.disease.id === m.disease_id)?.disease;
        return d?.urgency ?? "normal";
      })
      .sort((a, b) => order[b] - order[a])[0];
  }

  const homeCare: string[] = [];
  for (const m of matches) {
    const d = top.find((t) => t.disease.id === m.disease_id)?.disease;
    if (d?.treatment_guidance) homeCare.push(`${d.name}: ${d.treatment_guidance}`);
  }

  const vetAdvice =
    urgency === "emergency"
      ? "Emergency hai — foran vet se rabta karen, intezar na karen. Call your vet immediately."
      : urgency === "urgent"
        ? "Foran vet se rabta karen — aaj hi vet ko dikhayen. Contact your vet today."
        : matches.length === 0
          ? "Symptoms se koi wazeh bimari match nahi hui — vet se check karwayen. No clear match — please get a vet to check the animal."
          : "Vet se confirm karwayen, khaas tor par agar halat bigre. Confirm with a vet, especially if the condition worsens.";

  return {
    matches,
    urgency,
    home_care: homeCare,
    vet_advice: vetAdvice,
    ai_explanation: null,
    source: "kb",
    disclaimer: AI_DISCLAIMER,
  };
}
