"use client";

import { useEffect, useRef, useState } from "react";
import {
  VOICE_LANG_CHANGE_EVENT,
  getVoiceMode,
  type VoiceMode,
} from "@/lib/voice-language";

export interface ReadAloudButtonProps {
  text: string;
  label?: string;
  className?: string;
}

export default function ReadAloudButton({ text, label = "Sunen", className = "" }: ReadAloudButtonProps) {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [mode, setMode] = useState<VoiceMode>(() => getVoiceMode());
  const speakingRef = useRef(false);

  useEffect(() => {
    setSupported(
      typeof window !== "undefined" &&
        "speechSynthesis" in window &&
        typeof window.speechSynthesis?.speak === "function"
    );
    setMode(getVoiceMode());
    const onModeChange = () => setMode(getVoiceMode());
    window.addEventListener(VOICE_LANG_CHANGE_EVENT, onModeChange);
    return () => window.removeEventListener(VOICE_LANG_CHANGE_EVENT, onModeChange);
  }, []);

  useEffect(() => {
    return () => {
      if (speakingRef.current) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore cleanup errors.
        }
        speakingRef.current = false;
      }
    };
  }, []);

  if (!supported || !text.trim()) return null;

  function stopSpeaking() {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore.
    }
    speakingRef.current = false;
    setSpeaking(false);
  }

  function startSpeaking() {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      // Same boli the user picked on the mic (Roman Urdu / Urdu /
      // Punjabi / Saraiki). Falls back to the browser default voice
      // when no matching voice exists on the device.
      utterance.lang = mode.ttsLang;
      try {
        const base = mode.ttsLang.slice(0, 2).toLowerCase();
        const voice = window.speechSynthesis
          .getVoices()
          .find((v) => v.lang.toLowerCase().startsWith(base));
        if (voice) utterance.voice = voice;
      } catch {
        // Voice lookup is best-effort; lang alone is enough.
      }
      utterance.onend = () => {
        speakingRef.current = false;
        setSpeaking(false);
      };
      utterance.onerror = () => {
        speakingRef.current = false;
        setSpeaking(false);
      };
      speakingRef.current = true;
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      speakingRef.current = false;
      setSpeaking(false);
    }
  }

  return (
    <button
      type="button"
      onClick={speaking ? stopSpeaking : startSpeaking}
      title={speaking ? "Bolna band karen" : "Ye text sunen"}
      aria-label={label}
      aria-pressed={speaking}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-semibold transition-colors ${
        speaking
          ? "animate-pulse border-red-600 bg-red-600 text-white"
          : "border-[#16A34A] bg-[#16A34A] text-white hover:bg-[#15803D]"
      } ${className}`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        className="h-4 w-4"
        aria-hidden="true"
      >
        <path d="M4 9v6h4l5 4.5v-15L8 9H4Zm13.5 3a3.5 3.5 0 0 0-2-3.15v6.3a3.5 3.5 0 0 0 2-3.15Zm-2-7.6v2.1a5.5 5.5 0 0 1 0 11v2.1a7.5 7.5 0 0 0 0-15.2Z" />
      </svg>
      {speaking ? "Rukiye..." : label}
    </button>
  );
}
