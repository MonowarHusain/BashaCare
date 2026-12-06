"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { Language } from "@/lib/i18n";

export type ThemeMode = "light" | "dark";
export type TextScale = "standard" | "large";

interface PreferencesContextType {
  theme: ThemeMode;
  lang: Language;
  textScale: TextScale;
  mounted: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  setTextScale: (scale: TextScale) => void;
  toggleTextScale: () => void;
}

const PreferencesContext = createContext<PreferencesContextType>({
  theme: "light",
  lang: "en",
  textScale: "standard",
  mounted: false,
  setTheme: () => {},
  toggleTheme: () => {},
  setLang: () => {},
  toggleLang: () => {},
  setTextScale: () => {},
  toggleTextScale: () => {},
});

const THEME_KEY = "bashacare_theme";
const LANG_KEY = "bashacare_lang";
const SCALE_KEY = "bashacare_text_scale";

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [lang, setLangState] = useState<Language>("en");
  const [textScale, setTextScaleState] = useState<TextScale>("standard");
  const [mounted, setMounted] = useState(false);

  const applyDomClasses = useCallback((nextTheme: ThemeMode, nextScale: TextScale) => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.classList.toggle("dark", nextTheme === "dark");
    root.classList.toggle("text-scale-large", nextScale === "large");
  }, []);

  useEffect(() => {
    let savedTheme: ThemeMode = "light";
    let savedLang: Language = "en";
    let savedScale: TextScale = "standard";

    try {
      const t = localStorage.getItem(THEME_KEY);
      if (t === "dark" || t === "light") savedTheme = t;
      const l = localStorage.getItem(LANG_KEY);
      if (l === "en" || l === "bn") savedLang = l;
      const s = localStorage.getItem(SCALE_KEY);
      if (s === "standard" || s === "large") savedScale = s;
    } catch {
      // ignore storage access issues
    }

    setThemeState(savedTheme);
    setLangState(savedLang);
    setTextScaleState(savedScale);
    applyDomClasses(savedTheme, savedScale);
    setMounted(true);
  }, [applyDomClasses]);

  const setTheme = useCallback(
    (nextTheme: ThemeMode) => {
      setThemeState(nextTheme);
      applyDomClasses(nextTheme, textScale);
      try {
        localStorage.setItem(THEME_KEY, nextTheme);
      } catch {
        // ignore
      }
    },
    [applyDomClasses, textScale]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  const setLang = useCallback((nextLang: Language) => {
    setLangState(nextLang);
    try {
      localStorage.setItem(LANG_KEY, nextLang);
    } catch {
      // ignore
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "en" ? "bn" : "en");
  }, [lang, setLang]);

  const setTextScale = useCallback(
    (nextScale: TextScale) => {
      setTextScaleState(nextScale);
      applyDomClasses(theme, nextScale);
      try {
        localStorage.setItem(SCALE_KEY, nextScale);
      } catch {
        // ignore
      }
    },
    [applyDomClasses, theme]
  );

  const toggleTextScale = useCallback(() => {
    setTextScale(textScale === "standard" ? "large" : "standard");
  }, [textScale, setTextScale]);

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        lang,
        textScale,
        mounted,
        setTheme,
        toggleTheme,
        setLang,
        toggleLang,
        setTextScale,
        toggleTextScale,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export const usePreferences = () => useContext(PreferencesContext);
