"use client";

import React, { createContext, useContext } from "react";
import { Language, translations, TranslationKey } from "@/lib/i18n";
import { usePreferences } from "@/context/PreferencesContext";

interface I18nContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextType>({
  lang: "en",
  setLang: () => {},
  toggleLang: () => {},
  t: (key: TranslationKey) => translations.en[key] || key,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const { lang, setLang, toggleLang } = usePreferences();

  const t = (key: TranslationKey): string => {
    const dict = translations[lang] || translations.en;
    return dict[key] || translations.en[key] || (key as string);
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export const useI18n = () => useContext(I18nContext);
