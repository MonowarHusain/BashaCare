"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { Language } from "@/lib/i18n";
import {
  CanonicalTextScale,
  fromLegacyTextScale,
  LegacyTextScale,
  PREFERENCE_STORAGE_KEYS,
  resolveAndMigratePreferences,
  syncDomPreferenceAttributes,
  ThemeMode,
  toLegacyTextScale,
} from "@/lib/preferencesMigration";

export type { ThemeMode };
export type TextScale = LegacyTextScale;
export type SeniorTextScale = CanonicalTextScale;

interface PreferencesContextType {
  theme: ThemeMode;
  lang: Language;
  scale: CanonicalTextScale;
  easyMode: boolean;
  textScale: LegacyTextScale;
  mounted: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  setScale: (scale: CanonicalTextScale) => void;
  setEasyMode: (enabled: boolean) => void;
  toggleEasyMode: () => void;
  setTextScale: (scale: LegacyTextScale) => void;
  toggleTextScale: () => void;
}

const PreferencesContext = createContext<PreferencesContextType>({
  theme: "light",
  lang: "en",
  scale: "normal",
  easyMode: false,
  textScale: "standard",
  mounted: false,
  setTheme: () => {},
  toggleTheme: () => {},
  setLang: () => {},
  toggleLang: () => {},
  setScale: () => {},
  setEasyMode: () => {},
  toggleEasyMode: () => {},
  setTextScale: () => {},
  toggleTextScale: () => {},
});

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [lang, setLangState] = useState<Language>("en");
  const [scale, setScaleState] = useState<CanonicalTextScale>("normal");
  const [easyMode, setEasyModeState] = useState<boolean>(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const resolved = resolveAndMigratePreferences(
      typeof window !== "undefined" ? window.localStorage : null
    );
    setThemeState(resolved.theme);
    setLangState(resolved.lang);
    setScaleState(resolved.scale);
    setEasyModeState(resolved.easyMode);
    syncDomPreferenceAttributes(resolved);
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    syncDomPreferenceAttributes({ theme, lang, scale, easyMode });
  }, [mounted, theme, lang, scale, easyMode]);

  const setTheme = useCallback(
    (nextTheme: ThemeMode) => {
      setThemeState(nextTheme);
      syncDomPreferenceAttributes({ theme: nextTheme, lang, scale, easyMode });
      try {
        localStorage.setItem(PREFERENCE_STORAGE_KEYS.theme, nextTheme);
      } catch {
        // Ignore storage write errors
      }
    },
    [lang, scale, easyMode]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  const setLang = useCallback(
    (nextLang: Language) => {
      setLangState(nextLang);
      syncDomPreferenceAttributes({ theme, lang: nextLang, scale, easyMode });
      try {
        localStorage.setItem(PREFERENCE_STORAGE_KEYS.lang, nextLang);
      } catch {
        // Ignore storage write errors
      }
    },
    [theme, scale, easyMode]
  );

  const toggleLang = useCallback(() => {
    setLang(lang === "en" ? "bn" : "en");
  }, [lang, setLang]);

  const setScale = useCallback(
    (nextScale: CanonicalTextScale) => {
      setScaleState(nextScale);
      syncDomPreferenceAttributes({ theme, lang, scale: nextScale, easyMode });
      try {
        localStorage.setItem(PREFERENCE_STORAGE_KEYS.scale, nextScale);
      } catch {
        // Ignore storage write errors
      }
    },
    [theme, lang, easyMode]
  );

  const setEasyMode = useCallback(
    (enabled: boolean) => {
      setEasyModeState(enabled);
      syncDomPreferenceAttributes({ theme, lang, scale, easyMode: enabled });
      try {
        localStorage.setItem(
          PREFERENCE_STORAGE_KEYS.easyMode,
          enabled ? "true" : "false"
        );
      } catch {
        // Ignore storage write errors
      }
    },
    [theme, lang, scale]
  );

  const toggleEasyMode = useCallback(() => {
    setEasyMode(!easyMode);
  }, [easyMode, setEasyMode]);

  const setTextScale = useCallback(
    (legacyScale: LegacyTextScale) => {
      setScale(fromLegacyTextScale(legacyScale));
    },
    [setScale]
  );

  const toggleTextScale = useCallback(() => {
    setScale(scale === "normal" ? "large" : "normal");
  }, [scale, setScale]);

  const textScale: LegacyTextScale = toLegacyTextScale(scale);

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        lang,
        scale,
        easyMode,
        textScale,
        mounted,
        setTheme,
        toggleTheme,
        setLang,
        toggleLang,
        setScale,
        setEasyMode,
        toggleEasyMode,
        setTextScale,
        toggleTextScale,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export const usePreferences = () => useContext(PreferencesContext);
