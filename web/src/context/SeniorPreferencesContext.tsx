"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type SeniorTextScale = "normal" | "large" | "xlarge";

interface SeniorPreferencesContextValue {
  scale: SeniorTextScale;
  easyMode: boolean;
  mounted: boolean;
  setScale: (scale: SeniorTextScale) => void;
  setEasyMode: (enabled: boolean) => void;
  toggleEasyMode: () => void;
}

const SCALE_STORAGE_KEY = "bashacare_text_scale";
const EASY_MODE_STORAGE_KEY = "bashacare_easy_mode";

const SeniorPreferencesContext = createContext<SeniorPreferencesContextValue>({
  scale: "normal",
  easyMode: false,
  mounted: false,
  setScale: () => {},
  setEasyMode: () => {},
  toggleEasyMode: () => {},
});

function parseStoredScale(raw: string | null): SeniorTextScale {
  if (raw === "large") return "large";
  if (raw === "xlarge") return "xlarge";
  return "normal";
}

function syncDomAttributes(scale: SeniorTextScale, easyMode: boolean) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-text-scale", scale);
  root.setAttribute("data-easy-mode", easyMode ? "true" : "false");
  root.classList.toggle("text-scale-large", scale === "large");
}

export function SeniorPreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [scale, setScaleState] = useState<SeniorTextScale>("normal");
  const [easyMode, setEasyModeState] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);

  useEffect(() => {
    let initialScale: SeniorTextScale = "normal";
    let initialEasy = false;
    try {
      initialScale = parseStoredScale(localStorage.getItem(SCALE_STORAGE_KEY));
      initialEasy = localStorage.getItem(EASY_MODE_STORAGE_KEY) === "true";
    } catch {
      // Ignore storage access errors
    }
    setScaleState(initialScale);
    setEasyModeState(initialEasy);
    syncDomAttributes(initialScale, initialEasy);
    setMounted(true);
  }, []);

  const setScale = useCallback(
    (nextScale: SeniorTextScale) => {
      setScaleState(nextScale);
      syncDomAttributes(nextScale, easyMode);
      try {
        localStorage.setItem(SCALE_STORAGE_KEY, nextScale);
      } catch {
        // Ignore storage errors
      }
    },
    [easyMode]
  );

  const setEasyMode = useCallback(
    (enabled: boolean) => {
      setEasyModeState(enabled);
      syncDomAttributes(scale, enabled);
      try {
        localStorage.setItem(EASY_MODE_STORAGE_KEY, enabled ? "true" : "false");
      } catch {
        // Ignore storage errors
      }
    },
    [scale]
  );

  const toggleEasyMode = useCallback(() => {
    setEasyMode(!easyMode);
  }, [easyMode, setEasyMode]);

  return (
    <SeniorPreferencesContext.Provider
      value={{
        scale,
        easyMode,
        mounted,
        setScale,
        setEasyMode,
        toggleEasyMode,
      }}
    >
      {children}
    </SeniorPreferencesContext.Provider>
  );
}

export function useSeniorPreferences(): SeniorPreferencesContextValue {
  return useContext(SeniorPreferencesContext);
}
