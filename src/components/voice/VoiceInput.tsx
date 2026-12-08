"use client";

import { useEffect, useRef, useState } from "react";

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

export default function VoiceInput({ onResult, label = "Mic se bolen", className = "" }: VoiceInputProps) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const onResultRef = useRef(onResult);
  useEffect(() => {
    onResultRef.current = onResult;
  });

  useEffect(() => {
    const win = window as unknown as SpeechRecognitionWindow;
    setSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Already stopped; ignore.
      }
      recognitionRef.current = null;
    };
  }, []);

  if (!supported) return null;

  function startListening() {
    const win = window as unknown as SpeechRecognitionWindow;
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) return;
    try {
      const recognition = new Ctor();
      recognition.lang = "ur-PK";
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.onresult = (event: SpeechRecognitionResultEvent) => {
        let finalText = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results.item(i);
          if (result.isFinal) {
            finalText += result.item(0).transcript;
          }
        }
        const clean = finalText.trim();
        if (clean) onResultRef.current(clean);
      };
      recognition.onerror = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      recognition.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      recognitionRef.current = null;
    }
  }

  function stopListening() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Already stopped; ignore.
    }
    setListening(false);
    recognitionRef.current = null;
  }

  return (
    <button
      type="button"
      onClick={listening ? stopListening : startListening}
      title={
        listening
          ? "Sun rahe hain, band karne ke liye dabayen"
          : "Mic se bolen, mic ki permission chahiye"
      }
      aria-label={label}
      aria-pressed={listening}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
        listening
          ? "animate-pulse border-red-600 bg-red-600 text-white"
          : "border-[#2D6A4F] bg-white text-[#2D6A4F] hover:bg-[#EAF4EC]"
      } ${className}`}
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
      {listening ? "Sun rahe hain..." : label}
    </button>
  );
}
