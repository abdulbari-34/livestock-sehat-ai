"use client";

import { useEffect, useRef, useState } from "react";
import {
  VOICE_MODES,
  getVoiceMode,
  setVoiceMode,
  type VoiceMode,
  type VoiceModeId,
} from "@/lib/voice-language";

// Minimal local types for the Web Speech API (no `any` in exported types).
interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  item(index: number): SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
}

interface SpeechRecognitionResultEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

export interface VoiceInputProps {
  onResult: (text: string) => void;
  label?: string;
  className?: string;
}

/**
 * Hold-to-talk mic button with a boli (language) selector.
 *
 * The user holds the mic button while speaking — recognition keeps
 * listening for as long as the button is held (continuous + interim
 * results, auto-restart on silence cut-offs). Releasing the button
 * stops listening and drops the recognised text into the input; the
 * user then presses Send, so nothing is submitted by voice alone.
 *
 * Language modes: Roman Urdu, Urdu, Punjabi, Saraiki (see
 * src/lib/voice-language.ts for the locale mapping + fallbacks).
 * The choice is shared app-wide through localStorage, so the
 * read-aloud buttons use the same boli.
 */
export default function VoiceInput({
  onResult,
  label = "Mic dabaye rakhen",
  className = "",
}: VoiceInputProps) {
  const [supported, setSupported] = useState(false);
  const [holding, setHolding] = useState(false);
  const [interim, setInterim] = useState("");
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<VoiceMode>(VOICE_MODES[0]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const holdingRef = useRef(false);
  const finalTextRef = useRef("");
  const fallbackIndexRef = useRef(0);
  const modeRef = useRef(mode);
  const onResultRef = useRef(onResult);
  // Safety net: Chrome sometimes never fires onend after stop() (notably
  // when the recogniser never really started — no mic/audio). Without
  // this the button stays stuck red. endHold arms this timer; onend
  // clears it. 1500ms is long enough for a normal onend, short enough
  // that a stuck button visibly recovers.
  const stopTimerRef = useRef<number | null>(null);

  function clearStopTimer() {
    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
  }

  function forceReset() {
    clearStopTimer();
    holdingRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {
      // Already stopped; ignore.
    }
    recognitionRef.current = null;
    setHolding(false);
    deliverFinal();
  }

  useEffect(() => {
    onResultRef.current = onResult;
  });
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const win = window as unknown as SpeechRecognitionWindow;
    setSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    setMode(getVoiceMode());
  }, []);

  useEffect(() => {
    return () => {
      holdingRef.current = false;
      clearStopTimer();
      try {
        recognitionRef.current?.stop();
      } catch {
        // Already stopped; ignore.
      }
      recognitionRef.current = null;
    };
  }, []);

  if (!supported) return null;

  function deliverFinal() {
    const clean = finalTextRef.current.trim();
    finalTextRef.current = "";
    setInterim("");
    if (clean) onResultRef.current(clean);
  }

  function createRecognition(lang: string): SpeechRecognitionInstance | null {
    const win = window as unknown as SpeechRecognitionWindow;
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) return null;
    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.onresult = (event: SpeechRecognitionResultEvent) => {
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results.item(i);
        const transcript = result.item(0).transcript;
        if (result.isFinal) {
          finalTextRef.current += transcript;
        } else {
          interimText += transcript;
        }
      }
      setInterim(interimText.trim());
    };
    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      const err = event.error ?? "";
      if (err === "language-not-supported") {
        // Try the next fallback locale for this boli, still holding.
        const fallbacks = modeRef.current.recognitionFallbacks;
        if (fallbackIndexRef.current < fallbacks.length) {
          const next = fallbacks[fallbackIndexRef.current];
          fallbackIndexRef.current += 1;
          startRecognition(next);
          return;
        }
      }
      if (err === "not-allowed" || err === "service-not-allowed") {
        setNote("Mic ki permission den — browser ki settings se allow karen");
        endHold();
        return;
      }
      // "no-speech", "aborted", network blips: onend below restarts
      // while the button is still held.
    };
    recognition.onend = () => {
      clearStopTimer();
      recognitionRef.current = null;
      if (holdingRef.current) {
        // Chrome can stop on long pauses even in continuous mode.
        // Keep listening while the user is still holding the mic.
        startRecognition(modeRef.current.recognitionLang);
      } else {
        setHolding(false);
        deliverFinal();
      }
    };
    return recognition;
  }

  function startRecognition(lang: string): boolean {
    try {
      const recognition = createRecognition(lang);
      if (!recognition) return false;
      recognitionRef.current = recognition;
      recognition.start();
      return true;
    } catch {
      // start() while already running etc. — onend/onerror handles it.
      recognitionRef.current = null;
      return false;
    }
  }

  function startHold() {
    if (holdingRef.current) return;
    setNote("");
    setInterim("");
    finalTextRef.current = "";
    fallbackIndexRef.current = 0;
    holdingRef.current = true;
    setHolding(true);
    if (!startRecognition(modeRef.current.recognitionLang)) {
      // Recogniser never started — do not leave the button stuck red.
      setNote("Mic start nahi ho saka — dobara dabayen");
      forceReset();
    }
  }

  function endHold() {
    if (!holdingRef.current && !recognitionRef.current) return;
    holdingRef.current = false;
    const recognition = recognitionRef.current;
    if (!recognition) {
      setHolding(false);
      deliverFinal();
      return;
    }
    try {
      recognition.stop();
    } catch {
      recognitionRef.current = null;
      setHolding(false);
      deliverFinal();
    }
    // onend delivers the final text once the recogniser actually stops.
    // If onend never fires (no-mic environment), the timer recovers.
    clearStopTimer();
    stopTimerRef.current = window.setTimeout(() => {
      stopTimerRef.current = null;
      if (!holdingRef.current) {
        recognitionRef.current = null;
        setHolding(false);
        deliverFinal();
      }
    }, 1500);
  }

  function changeMode(id: VoiceModeId) {
    const next = VOICE_MODES.find((m) => m.id === id) ?? VOICE_MODES[0];
    setMode(next);
    setVoiceMode(id);
  }

  return (
    <span className={`inline-flex flex-wrap items-center gap-2 ${className}`}>
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Pointer capture unsupported; pointerup still ends the hold.
          }
          startHold();
        }}
        onPointerUp={endHold}
        onPointerCancel={endHold}
        onLostPointerCapture={endHold}
        onContextMenu={(e) => e.preventDefault()}
        title="Mic dabaye rakhen aur bolen — chhorne par sunna band ho jayega, phir Send dabayen"
        aria-label={label}
        aria-pressed={holding}
        className={`inline-flex shrink-0 touch-none items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-semibold select-none transition-colors ${
          holding
            ? "animate-pulse border-red-600 bg-red-600 text-white"
            : "border-[#16A34A] bg-[#16A34A] text-white hover:bg-[#15803D]"
        }`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a6 6 0 0 1-12 0H4a8 8 0 0 0 7 7.94V22h2v-2.06a8 8 0 0 0 7-7.94h-2Z" />
        </svg>
        {holding ? "Sun rahe hain... chhor den" : label}
      </button>
      <label className="inline-flex items-center gap-1 text-xs font-semibold text-[#57534E]">
        Boli:
        <select
          value={mode.id}
          onChange={(e) => changeMode(e.target.value as VoiceModeId)}
          aria-label="Boli select karen"
          className="rounded-full border border-[#D6D3D1] bg-white px-2 py-1.5 text-sm font-semibold text-[#1C1917] outline-none focus:border-[#16A34A]"
        >
          {VOICE_MODES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      {holding && interim ? (
        <span className="max-w-56 truncate text-xs text-[#57534E] italic">
          {interim}…
        </span>
      ) : null}
      {note ? <span className="text-xs font-semibold text-red-700">{note}</span> : null}
    </span>
  );
}
