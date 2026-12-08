// Shared voice-language preference for the whole app.
//
// The user asked for 4 boli (language) modes for voice input + read-aloud:
// Roman Urdu, Urdu, Punjabi, Saraiki. The choice is saved in localStorage
// and broadcast on VOICE_LANG_CHANGE_EVENT so every mic / speaker button
// follows the same mode without prop-drilling.
//
// Honest limits (browser Speech API, not our code):
// - Roman Urdu has no speech locale of its own, so recognition uses en-PK
//   (Latin-script output) and read-aloud uses an English voice.
// - Saraiki has no supported speech locale in Chrome, so it falls back to
//   ur-PK (closest). Punjabi tries pa-PK, then pa-IN, then ur-PK.
// - If a locale is rejected, the recogniser retries the next fallback.

export type VoiceModeId = "roman-urdu" | "urdu" | "punjabi" | "saraiki";

export interface VoiceMode {
  id: VoiceModeId;
  label: string;
  /** BCP-47 tag tried first for speech recognition. */
  recognitionLang: string;
  /** Fallback recognition tags, tried in order on "language-not-supported". */
  recognitionFallbacks: string[];
  /** BCP-47 tag for read-aloud (speechSynthesis). */
  ttsLang: string;
}

export const VOICE_MODES: VoiceMode[] = [
  {
    id: "roman-urdu",
    label: "Roman Urdu",
    recognitionLang: "en-PK",
    recognitionFallbacks: ["en-US"],
    ttsLang: "en-PK",
  },
  {
    id: "urdu",
    label: "Urdu",
    recognitionLang: "ur-PK",
    recognitionFallbacks: [],
    ttsLang: "ur-PK",
  },
  {
    id: "punjabi",
    label: "Punjabi",
    recognitionLang: "pa-PK",
    recognitionFallbacks: ["pa-IN", "ur-PK"],
    ttsLang: "pa-PK",
  },
  {
    id: "saraiki",
    label: "Saraiki",
    recognitionLang: "skr",
    recognitionFallbacks: ["ur-PK"],
    ttsLang: "ur-PK",
  },
];

export const VOICE_LANG_STORAGE_KEY = "livestock-voice-lang";
export const VOICE_LANG_CHANGE_EVENT = "livestock-voice-lang-change";

export function getVoiceMode(): VoiceMode {
  if (typeof window === "undefined") return VOICE_MODES[0];
  try {
    const saved = window.localStorage.getItem(VOICE_LANG_STORAGE_KEY);
    return VOICE_MODES.find((m) => m.id === saved) ?? VOICE_MODES[0];
  } catch {
    return VOICE_MODES[0];
  }
}

export function setVoiceMode(id: VoiceModeId): void {
  try {
    window.localStorage.setItem(VOICE_LANG_STORAGE_KEY, id);
  } catch {
    // Storage unavailable (private mode etc.) — preference just won't persist.
  }
  window.dispatchEvent(
    new CustomEvent(VOICE_LANG_CHANGE_EVENT, { detail: { id } })
  );
}
