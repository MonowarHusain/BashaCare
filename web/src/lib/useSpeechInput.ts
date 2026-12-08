"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Language } from "@/lib/i18n";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export interface UseSpeechInputResult {
  isSupported: boolean;
  isListening: boolean;
  transcript: string;
  error: string | null;
  startListening: () => void;
  stopListening: () => void;
}

/**
 * SSR-safe wrapper over native Web SpeechRecognition (`bn-BD` / `en-US`)
 * with zero third-party dependencies.
 */
export function useSpeechInput(
  lang: Language,
  onFinalResult?: (text: string) => void
): UseSpeechInputResult {
  const [isSupported, setIsSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const onFinalRef = useRef(onFinalResult);

  useEffect(() => {
    onFinalRef.current = onFinalResult;
  }, [onFinalResult]);

  useEffect(() => {
    setIsSupported(Boolean(getSpeechRecognitionCtor()));
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore teardown errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setIsSupported(false);
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore prior instance stop
      }
      recognitionRef.current = null;
    }

    setError(null);
    setTranscript("");

    try {
      const recognition = new Ctor();
      recognition.lang = lang === "bn" ? "bn-BD" : "en-US";
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interimText = "";
        let finalText = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript || "";
          if (result?.isFinal) {
            finalText += text;
          } else {
            interimText += text;
          }
        }
        const combined = (finalText || interimText).trim();
        setTranscript(combined);
        if (finalText.trim() && onFinalRef.current) {
          onFinalRef.current(finalText.trim());
        }
      };

      recognition.onerror = (ev: SpeechRecognitionErrorEventLike) => {
        const code = ev?.error || "speech_error";
        if (code !== "aborted" && code !== "no-speech") {
          setError(
            lang === "bn"
              ? "মাইক্রোফোন ব্যবহারের অনুমতি বা ভয়েস ইনপুটে সমস্যা হয়েছে।"
              : `Voice input unavailable (${code}).`
          );
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setError(
        lang === "bn"
          ? "ভয়েস ইনপুট চালু করা যায়নি।"
          : "Could not start voice dictation."
      );
      setIsListening(false);
    }
  }, [lang]);

  return useMemo(
    () => ({
      isSupported,
      isListening,
      transcript,
      error,
      startListening,
      stopListening,
    }),
    [isSupported, isListening, transcript, error, startListening, stopListening]
  );
}
