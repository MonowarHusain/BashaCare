"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  formatOtpForSpeech,
  normalizeForSpeech,
  SpeechLanguage,
  splitIntoSpeechChunks,
} from "@/lib/speechNormalizer";

export const TTS_VOICE_STORAGE_KEY = "bashacare_tts_voice";
export const TTS_RATE_STORAGE_KEY = "bashacare_tts_rate";
export const TTS_RATE_SLOW = 0.85;
export const TTS_RATE_NORMAL = 0.98;

const VOICE_LOAD_TIMEOUT_MS = 1200;

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/**
 * Resolves browser SpeechSynthesis voices cleanly, waiting for async `voiceschanged`
 * up to 1200ms so first-click playback uses ranked neural voices.
 */
export function loadBrowserVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!isSpeechSupported()) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const existing = synth.getVoices();
  if (existing && existing.length > 0) {
    return Promise.resolve(existing);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener("voiceschanged", onVoicesChanged);
      window.clearTimeout(timer);
      resolve(synth.getVoices() || []);
    };
    const onVoicesChanged = () => finish();
    const timer = window.setTimeout(finish, VOICE_LOAD_TIMEOUT_MS);
    synth.addEventListener("voiceschanged", onVoicesChanged);
  });
}

export function scoreBrowserVoice(
  voice: SpeechSynthesisVoice,
  lang: SpeechLanguage
): number {
  const normalizedLocale = (voice.lang || "").toLowerCase();
  let score = 0;

  if (lang === "bn") {
    if (normalizedLocale === "bn-bd" || normalizedLocale.startsWith("bn-bd")) score += 100;
    else if (normalizedLocale === "bn-in" || normalizedLocale.startsWith("bn-in")) score += 60;
    else if (normalizedLocale.startsWith("bn")) score += 45;
  } else {
    if (
      normalizedLocale === "en-us" ||
      normalizedLocale === "en-gb" ||
      normalizedLocale.startsWith("en-us") ||
      normalizedLocale.startsWith("en-gb")
    ) {
      score += 100;
    } else if (normalizedLocale.startsWith("en")) {
      score += 60;
    }
  }

  const name = voice.name || "";
  if (/natural|online|nabanita|pradeep/i.test(name)) score += 50;
  else if (/google/i.test(name)) score += 35;
  else if (/microsoft/i.test(name)) score += 20;

  if (voice.localService) score += 10;
  return score;
}

export function rankBrowserVoices(
  voices: readonly SpeechSynthesisVoice[],
  lang: SpeechLanguage
): SpeechSynthesisVoice[] {
  const prefix = lang === "bn" ? "bn" : "en";
  return voices
    .filter((v) => (v.lang || "").toLowerCase().startsWith(prefix))
    .slice()
    .sort((a, b) => scoreBrowserVoice(b, lang) - scoreBrowserVoice(a, lang));
}

export function selectBrowserVoice(
  voices: readonly SpeechSynthesisVoice[],
  lang: SpeechLanguage,
  preferredVoiceURI?: string
): SpeechSynthesisVoice | null {
  const ranked = rankBrowserVoices(voices, lang);
  if (ranked.length === 0) return null;
  if (preferredVoiceURI) {
    const matched = ranked.find((v) => v.voiceURI === preferredVoiceURI);
    if (matched) return matched;
  }
  return ranked[0] ?? null;
}

export interface UseWebSpeechResult {
  isSupported: boolean;
  speakingId: string | null;
  availableVoices: SpeechSynthesisVoice[];
  selectedVoiceURI: string;
  speechRate: number;
  setSelectedVoiceURI: (uri: string) => void;
  setSpeechRate: (rate: number) => void;
  speak: (id: string, rawText: string, overrideLang?: SpeechLanguage) => Promise<void>;
  speakOtp: (id: string, otp: string) => Promise<void>;
  stop: () => void;
}

export function useWebSpeech(lang: SpeechLanguage): UseWebSpeechResult {
  const [isSupported, setIsSupported] = useState(false);
  const [allVoices, setAllVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [selectedVoiceURI, setSelectedVoiceURIState] = useState("");
  const [speechRate, setSpeechRateState] = useState<number>(TTS_RATE_NORMAL);

  const sessionRef = useRef(0);
  const speakingIdRef = useRef<string | null>(null);

  useEffect(() => {
    speakingIdRef.current = speakingId;
  }, [speakingId]);

  useEffect(() => {
    const supported = isSpeechSupported();
    setIsSupported(supported);
    if (!supported) return;

    try {
      const savedVoice = window.localStorage.getItem(TTS_VOICE_STORAGE_KEY) || "";
      setSelectedVoiceURIState(savedVoice);
      const savedRate = Number(window.localStorage.getItem(TTS_RATE_STORAGE_KEY));
      if (Number.isFinite(savedRate) && savedRate >= 0.6 && savedRate <= 1.5) {
        setSpeechRateState(savedRate);
      }
    } catch {
      // Ignore storage access restrictions
    }

    let mounted = true;
    loadBrowserVoices().then((loaded) => {
      if (mounted) setAllVoices(loaded);
    });

    const handleChange = () => {
      if (!mounted) return;
      setAllVoices(window.speechSynthesis.getVoices() || []);
    };
    window.speechSynthesis.addEventListener("voiceschanged", handleChange);

    return () => {
      mounted = false;
      sessionRef.current += 1;
      window.speechSynthesis.removeEventListener("voiceschanged", handleChange);
      window.speechSynthesis.cancel();
    };
  }, []);

  const availableVoices = useMemo(
    () => rankBrowserVoices(allVoices, lang),
    [allVoices, lang]
  );

  const setSelectedVoiceURI = useCallback((uri: string) => {
    setSelectedVoiceURIState(uri);
    try {
      if (uri) window.localStorage.setItem(TTS_VOICE_STORAGE_KEY, uri);
      else window.localStorage.removeItem(TTS_VOICE_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const setSpeechRate = useCallback((rate: number) => {
    const safe = Number.isFinite(rate) ? Math.min(1.5, Math.max(0.6, rate)) : TTS_RATE_NORMAL;
    setSpeechRateState(safe);
    try {
      window.localStorage.setItem(TTS_RATE_STORAGE_KEY, String(safe));
    } catch {
      // Ignore storage failures
    }
  }, []);

  const stop = useCallback(() => {
    sessionRef.current += 1;
    speakingIdRef.current = null;
    setSpeakingId(null);
    if (isSpeechSupported()) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const playNormalizedText = useCallback(
    async (id: string, preparedText: string, targetLang: SpeechLanguage, rateOverride?: number) => {
      if (!isSpeechSupported() || !preparedText.trim()) return;

      if (speakingIdRef.current === id) {
        stop();
        return;
      }

      sessionRef.current += 1;
      const mySession = sessionRef.current;
      window.speechSynthesis.cancel();

      speakingIdRef.current = id;
      setSpeakingId(id);

      const loadedVoices = allVoices.length > 0 ? allVoices : await loadBrowserVoices();
      if (sessionRef.current !== mySession) return;
      if (allVoices.length === 0 && loadedVoices.length > 0) {
        setAllVoices(loadedVoices);
      }

      const chosenVoice = selectBrowserVoice(loadedVoices, targetLang, selectedVoiceURI);
      const chunks = splitIntoSpeechChunks(preparedText, 180);
      if (chunks.length === 0) {
        speakingIdRef.current = null;
        setSpeakingId(null);
        return;
      }

      const effectiveRate = rateOverride ?? speechRate;

      const speakChunkAt = (index: number) => {
        if (sessionRef.current !== mySession) return;
        if (index >= chunks.length) {
          speakingIdRef.current = null;
          setSpeakingId(null);
          return;
        }
        const utterance = new SpeechSynthesisUtterance(chunks[index]);
        if (chosenVoice) {
          utterance.voice = chosenVoice;
          utterance.lang = chosenVoice.lang;
        } else {
          utterance.lang = targetLang === "bn" ? "bn-BD" : "en-US";
        }
        utterance.rate = effectiveRate;
        utterance.pitch = 1.0;

        utterance.onend = () => {
          if (sessionRef.current !== mySession) return;
          speakChunkAt(index + 1);
        };
        utterance.onerror = () => {
          if (sessionRef.current !== mySession) return;
          speakingIdRef.current = null;
          setSpeakingId(null);
        };
        window.speechSynthesis.speak(utterance);
      };

      speakChunkAt(0);
    },
    [allVoices, selectedVoiceURI, speechRate, stop]
  );

  const speak = useCallback(
    async (id: string, rawText: string, overrideLang?: SpeechLanguage) => {
      const targetLang = overrideLang ?? lang;
      const normalized = normalizeForSpeech(rawText, targetLang);
      await playNormalizedText(id, normalized, targetLang);
    },
    [lang, playNormalizedText]
  );

  const speakOtp = useCallback(
    async (id: string, otp: string) => {
      const formatted = formatOtpForSpeech(otp, lang);
      await playNormalizedText(id, formatted, lang, Math.min(speechRate, 0.9));
    },
    [lang, playNormalizedText, speechRate]
  );

  return {
    isSupported,
    speakingId,
    availableVoices,
    selectedVoiceURI,
    speechRate,
    setSelectedVoiceURI,
    setSpeechRate,
    speak,
    speakOtp,
    stop,
  };
}
