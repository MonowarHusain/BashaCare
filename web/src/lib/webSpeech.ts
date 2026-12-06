"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { auth } from "@/lib/firebase";
import {
  formatOtpForSpeech,
  normalizeForSpeech,
  SpeechLanguage,
  splitIntoSpeechChunks,
} from "@/lib/speechNormalizer";

export type VoiceGender = "female" | "male";

export const TTS_VOICE_STORAGE_KEY = "bashacare_tts_voice";
export const TTS_GENDER_STORAGE_KEY = "bashacare_tts_gender";
export const TTS_RATE_STORAGE_KEY = "bashacare_tts_rate";
export const TTS_RATE_SLOW = 0.85;
export const TTS_RATE_NORMAL = 0.98;

const VOICE_LOAD_TIMEOUT_MS = 1200;
const MAX_AUDIO_CACHE_ENTRIES = 30;

// Module-level LRU cache mapping `${lang}:${gender}:${rateMode}:${isOtp}:${text}` -> Blob URL
const neuralAudioCache = new Map<string, string>();

function getCachedAudioUrl(key: string): string | undefined {
  const hit = neuralAudioCache.get(key);
  if (!hit) return undefined;
  neuralAudioCache.delete(key);
  neuralAudioCache.set(key, hit);
  return hit;
}

function setCachedAudioUrl(key: string, url: string): void {
  if (neuralAudioCache.has(key)) {
    const prev = neuralAudioCache.get(key);
    if (prev && prev !== url) {
      URL.revokeObjectURL(prev);
    }
    neuralAudioCache.delete(key);
  }
  neuralAudioCache.set(key, url);
  while (neuralAudioCache.size > MAX_AUDIO_CACHE_ENTRIES) {
    const oldestKey = neuralAudioCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldestUrl = neuralAudioCache.get(oldestKey);
    neuralAudioCache.delete(oldestKey);
    if (oldestUrl) {
      URL.revokeObjectURL(oldestUrl);
    }
  }
}

export function isBrowserTtsSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    (typeof Audio !== "undefined" || isBrowserTtsSupported())
  );
}

/**
 * Resolves browser SpeechSynthesis voices cleanly, waiting for async `voiceschanged`
 * up to 1200ms so offline fallback uses ranked browser voices.
 */
export function loadBrowserVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!isBrowserTtsSupported()) return Promise.resolve([]);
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
  loadingId: string | null;
  speakingId: string | null;
  availableVoices: SpeechSynthesisVoice[];
  selectedVoiceURI: string;
  voiceGender: VoiceGender;
  speechRate: number;
  setSelectedVoiceURI: (uri: string) => void;
  setVoiceGender: (gender: VoiceGender) => void;
  setSpeechRate: (rate: number) => void;
  speak: (id: string, rawText: string, overrideLang?: SpeechLanguage) => Promise<void>;
  speakOtp: (id: string, otp: string) => Promise<void>;
  stop: () => void;
}

export function useWebSpeech(lang: SpeechLanguage): UseWebSpeechResult {
  const [isSupported, setIsSupported] = useState(false);
  const [allVoices, setAllVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [selectedVoiceURI, setSelectedVoiceURIState] = useState("");
  const [voiceGender, setVoiceGenderState] = useState<VoiceGender>("female");
  const [speechRate, setSpeechRateState] = useState<number>(TTS_RATE_NORMAL);

  const sessionRef = useRef(0);
  const loadingIdRef = useRef<string | null>(null);
  const speakingIdRef = useRef<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    loadingIdRef.current = loadingId;
  }, [loadingId]);

  useEffect(() => {
    speakingIdRef.current = speakingId;
  }, [speakingId]);

  const stopActivePlayback = useCallback(() => {
    sessionRef.current += 1;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.removeAttribute("src");
        audioRef.current.load();
      } catch {
        // Ignore media teardown errors
      }
      audioRef.current = null;
    }
    if (isBrowserTtsSupported()) {
      window.speechSynthesis.cancel();
    }
    loadingIdRef.current = null;
    speakingIdRef.current = null;
    setLoadingId(null);
    setSpeakingId(null);
  }, []);

  useEffect(() => {
    const supported = isSpeechSupported();
    setIsSupported(supported);
    if (!supported) return;

    try {
      const savedVoice = window.localStorage.getItem(TTS_VOICE_STORAGE_KEY) || "";
      setSelectedVoiceURIState(savedVoice);
      const savedGender = window.localStorage.getItem(TTS_GENDER_STORAGE_KEY);
      if (savedGender === "male" || savedGender === "female") {
        setVoiceGenderState(savedGender);
      }
      const savedRate = Number(window.localStorage.getItem(TTS_RATE_STORAGE_KEY));
      if (Number.isFinite(savedRate) && savedRate >= 0.6 && savedRate <= 1.5) {
        setSpeechRateState(savedRate);
      }
    } catch {
      // Ignore storage restrictions
    }

    if (!isBrowserTtsSupported()) {
      return () => {
        stopActivePlayback();
      };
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
      window.speechSynthesis.removeEventListener("voiceschanged", handleChange);
      stopActivePlayback();
    };
  }, [stopActivePlayback]);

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

  const setVoiceGender = useCallback((gender: VoiceGender) => {
    setVoiceGenderState(gender);
    try {
      window.localStorage.setItem(TTS_GENDER_STORAGE_KEY, gender);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const setSpeechRate = useCallback((rate: number) => {
    const safe = Number.isFinite(rate)
      ? Math.min(1.5, Math.max(0.6, rate))
      : TTS_RATE_NORMAL;
    setSpeechRateState(safe);
    try {
      window.localStorage.setItem(TTS_RATE_STORAGE_KEY, String(safe));
    } catch {
      // Ignore storage failures
    }
  }, []);

  const stop = useCallback(() => {
    stopActivePlayback();
  }, [stopActivePlayback]);

  const playBrowserFallback = useCallback(
    async (
      id: string,
      preparedText: string,
      targetLang: SpeechLanguage,
      mySession: number,
      rateOverride?: number
    ) => {
      if (sessionRef.current !== mySession) return;
      loadingIdRef.current = null;
      setLoadingId(null);

      if (!isBrowserTtsSupported() || !preparedText.trim()) {
        speakingIdRef.current = null;
        setSpeakingId(null);
        return;
      }

      const loadedVoices =
        allVoices.length > 0 ? allVoices : await loadBrowserVoices();
      if (sessionRef.current !== mySession) return;
      if (allVoices.length === 0 && loadedVoices.length > 0) {
        setAllVoices(loadedVoices);
      }

      const chosenVoice = selectBrowserVoice(
        loadedVoices,
        targetLang,
        selectedVoiceURI
      );
      const chunks = splitIntoSpeechChunks(preparedText, 180);
      if (chunks.length === 0) {
        speakingIdRef.current = null;
        setSpeakingId(null);
        return;
      }

      speakingIdRef.current = id;
      setSpeakingId(id);
      window.speechSynthesis.cancel();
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
    [allVoices, selectedVoiceURI, speechRate]
  );

  const playBlobAudio = useCallback(
    async (
      id: string,
      blobUrl: string,
      preparedFallbackText: string,
      targetLang: SpeechLanguage,
      mySession: number,
      rateOverride?: number
    ) => {
      if (sessionRef.current !== mySession) return;
      if (typeof Audio === "undefined") {
        await playBrowserFallback(
          id,
          preparedFallbackText,
          targetLang,
          mySession,
          rateOverride
        );
        return;
      }

      const audio = new Audio(blobUrl);
      audioRef.current = audio;
      loadingIdRef.current = null;
      setLoadingId(null);
      speakingIdRef.current = id;
      setSpeakingId(id);

      audio.onended = () => {
        if (sessionRef.current !== mySession) return;
        audioRef.current = null;
        speakingIdRef.current = null;
        setSpeakingId(null);
      };

      audio.onerror = () => {
        if (sessionRef.current !== mySession) return;
        audioRef.current = null;
        void playBrowserFallback(
          id,
          preparedFallbackText,
          targetLang,
          mySession,
          rateOverride
        );
      };

      try {
        await audio.play();
      } catch {
        if (sessionRef.current !== mySession) return;
        audioRef.current = null;
        await playBrowserFallback(
          id,
          preparedFallbackText,
          targetLang,
          mySession,
          rateOverride
        );
      }
    },
    [playBrowserFallback]
  );

  const startPlayback = useCallback(
    async (
      id: string,
      rawText: string,
      targetLang: SpeechLanguage,
      isOtp: boolean
    ) => {
      if (!isSpeechSupported()) return;

      if (speakingIdRef.current === id || loadingIdRef.current === id) {
        stopActivePlayback();
        return;
      }

      const cleanRaw = String(rawText || "").trim();
      if (!cleanRaw) return;

      const preparedFallbackText = isOtp
        ? formatOtpForSpeech(cleanRaw, targetLang)
        : normalizeForSpeech(cleanRaw, targetLang);
      if (!preparedFallbackText) return;

      stopActivePlayback();
      const mySession = sessionRef.current;

      const rateMode: "slow" | "normal" =
        speechRate < 0.9 || isOtp ? "slow" : "normal";
      const cacheKey = `${targetLang}:${voiceGender}:${rateMode}:${isOtp}:${preparedFallbackText}`;
      const cachedUrl = getCachedAudioUrl(cacheKey);
      if (cachedUrl) {
        await playBlobAudio(
          id,
          cachedUrl,
          preparedFallbackText,
          targetLang,
          mySession,
          isOtp ? Math.min(speechRate, 0.9) : speechRate
        );
        return;
      }

      loadingIdRef.current = id;
      setLoadingId(id);

      try {
        const token = await auth.currentUser?.getIdToken();
        if (sessionRef.current !== mySession) return;
        if (!token) {
          await playBrowserFallback(
            id,
            preparedFallbackText,
            targetLang,
            mySession,
            isOtp ? Math.min(speechRate, 0.9) : speechRate
          );
          return;
        }

        const controller = new AbortController();
        abortRef.current = controller;

        const response = await fetch("/api/tts", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: cleanRaw.slice(0, 1200),
            lang: targetLang,
            voice: voiceGender,
            rate: rateMode,
            isOtp,
          }),
          signal: controller.signal,
        });

        if (sessionRef.current !== mySession) return;
        if (abortRef.current === controller) {
          abortRef.current = null;
        }

        if (!response.ok) {
          await playBrowserFallback(
            id,
            preparedFallbackText,
            targetLang,
            mySession,
            isOtp ? Math.min(speechRate, 0.9) : speechRate
          );
          return;
        }

        const blob = await response.blob();
        if (sessionRef.current !== mySession) return;
        if (!blob || blob.size === 0) {
          await playBrowserFallback(
            id,
            preparedFallbackText,
            targetLang,
            mySession,
            isOtp ? Math.min(speechRate, 0.9) : speechRate
          );
          return;
        }

        const blobUrl = URL.createObjectURL(blob);
        setCachedAudioUrl(cacheKey, blobUrl);
        await playBlobAudio(
          id,
          blobUrl,
          preparedFallbackText,
          targetLang,
          mySession,
          isOtp ? Math.min(speechRate, 0.9) : speechRate
        );
      } catch {
        if (sessionRef.current !== mySession) return;
        await playBrowserFallback(
          id,
          preparedFallbackText,
          targetLang,
          mySession,
          isOtp ? Math.min(speechRate, 0.9) : speechRate
        );
      }
    },
    [
      playBlobAudio,
      playBrowserFallback,
      speechRate,
      stopActivePlayback,
      voiceGender,
    ]
  );

  const speak = useCallback(
    async (id: string, rawText: string, overrideLang?: SpeechLanguage) => {
      await startPlayback(id, rawText, overrideLang ?? lang, false);
    },
    [lang, startPlayback]
  );

  const speakOtp = useCallback(
    async (id: string, otp: string) => {
      await startPlayback(id, otp, lang, true);
    },
    [lang, startPlayback]
  );

  return {
    isSupported,
    loadingId,
    speakingId,
    availableVoices,
    selectedVoiceURI,
    voiceGender,
    speechRate,
    setSelectedVoiceURI,
    setVoiceGender,
    setSpeechRate,
    speak,
    speakOtp,
    stop,
  };
}
