import type { Language } from "@/lib/i18n";

export type ThemeMode = "light" | "dark";
export type CanonicalTextScale = "normal" | "large" | "xlarge";
export type LegacyTextScale = "standard" | "large";

export const PREFERENCE_STORAGE_KEYS = {
  theme: "bashacare_theme",
  lang: "bashacare_lang",
  scale: "bashacare_text_scale",
  easyMode: "bashacare_easy_mode",
} as const;

export interface ResolvedPreferences {
  theme: ThemeMode;
  lang: Language;
  scale: CanonicalTextScale;
  easyMode: boolean;
  migratedLegacyScale: boolean;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem?: (key: string, value: string) => void;
}

export function parseStoredTheme(raw: string | null): ThemeMode {
  return raw === "dark" ? "dark" : "light";
}

export function parseStoredLang(raw: string | null): Language {
  return raw === "bn" ? "bn" : "en";
}

/**
 * Normalizes stored scale values, safely migrating legacy `"standard"` from
 * early PreferencesContext builds into canonical `"normal"`.
 */
export function parseStoredScale(raw: string | null): CanonicalTextScale {
  if (raw === "xlarge") return "xlarge";
  if (raw === "large") return "large";
  return "normal";
}

export function parseStoredEasyMode(raw: string | null): boolean {
  return raw === "true";
}

export function toLegacyTextScale(scale: CanonicalTextScale): LegacyTextScale {
  return scale === "large" || scale === "xlarge" ? "large" : "standard";
}

export function fromLegacyTextScale(
  value: LegacyTextScale | CanonicalTextScale
): CanonicalTextScale {
  if (value === "xlarge") return "xlarge";
  if (value === "large") return "large";
  return "normal";
}

/**
 * Reads persisted preferences cleanly and migrates legacy `"standard"` text scale
 * in storage so PreferencesContext & SeniorPreferences consumers never collide.
 */
export function resolveAndMigratePreferences(
  storage: StorageLike | null | undefined
): ResolvedPreferences {
  if (!storage) {
    return {
      theme: "light",
      lang: "en",
      scale: "normal",
      easyMode: false,
      migratedLegacyScale: false,
    };
  }

  let rawTheme: string | null = null;
  let rawLang: string | null = null;
  let rawScale: string | null = null;
  let rawEasy: string | null = null;

  try {
    rawTheme = storage.getItem(PREFERENCE_STORAGE_KEYS.theme);
    rawLang = storage.getItem(PREFERENCE_STORAGE_KEYS.lang);
    rawScale = storage.getItem(PREFERENCE_STORAGE_KEYS.scale);
    rawEasy = storage.getItem(PREFERENCE_STORAGE_KEYS.easyMode);
  } catch {
    // Ignore storage access errors in restricted frames
  }

  const theme = parseStoredTheme(rawTheme);
  const lang = parseStoredLang(rawLang);
  const scale = parseStoredScale(rawScale);
  const easyMode = parseStoredEasyMode(rawEasy);

  let migratedLegacyScale = false;
  if (rawScale === "standard") {
    migratedLegacyScale = true;
    try {
      storage.setItem?.(PREFERENCE_STORAGE_KEYS.scale, "normal");
    } catch {
      // Non-fatal in private browsing
    }
  }

  return {
    theme,
    lang,
    scale,
    easyMode,
    migratedLegacyScale,
  };
}

/**
 * Synchronizes `<html lang>`, `.dark`, `data-text-scale`, `data-easy-mode`, and
 * backwards-compatible `.text-scale-large` on the document root in one pass.
 */
export function syncDomPreferenceAttributes(prefs: {
  theme: ThemeMode;
  lang: Language;
  scale: CanonicalTextScale;
  easyMode: boolean;
}): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", prefs.theme === "dark");
  root.lang = prefs.lang;
  root.setAttribute("data-text-scale", prefs.scale);
  root.setAttribute("data-easy-mode", prefs.easyMode ? "true" : "false");
  root.classList.toggle("text-scale-large", prefs.scale === "large");
}

/**
 * Minimal synchronous pre-hydration boot script executed before first paint
 * to eliminate light/dark theme flashes, text-scale shifts, and wrong `<html lang>`.
 */
export const PREFERENCE_BOOT_SCRIPT = `(function(){try{var d=document.documentElement,ls=window.localStorage;var t=ls.getItem("bashacare_theme");var l=ls.getItem("bashacare_lang");var s=ls.getItem("bashacare_text_scale");var e=ls.getItem("bashacare_easy_mode");if(t==="dark"){d.classList.add("dark")}else{d.classList.remove("dark")}d.lang=l==="bn"?"bn":"en";var cs=s==="xlarge"?"xlarge":s==="large"?"large":"normal";if(s==="standard"){try{ls.setItem("bashacare_text_scale","normal")}catch(_){}}d.setAttribute("data-text-scale",cs);d.setAttribute("data-easy-mode",e==="true"?"true":"false");if(cs==="large"){d.classList.add("text-scale-large")}else{d.classList.remove("text-scale-large")}}catch(_){}})();`;
