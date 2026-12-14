"use client";

import React from "react";
import { SeniorTextScale, usePreferences } from "@/context/PreferencesContext";

export type { SeniorTextScale };

interface SeniorPreferencesContextValue {
  scale: SeniorTextScale;
  easyMode: boolean;
  mounted: boolean;
  setScale: (scale: SeniorTextScale) => void;
  setEasyMode: (enabled: boolean) => void;
  toggleEasyMode: () => void;
}

/**
 * Backwards-compatible pass-through wrapper preserved so existing trees/tests
 * never break while PreferencesProvider acts as the single storage source of truth.
 */
export function SeniorPreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

/**
 * Backwards-compatible hook delegating directly to the unified PreferencesContext.
 */
export function useSeniorPreferences(): SeniorPreferencesContextValue {
  const { scale, easyMode, mounted, setScale, setEasyMode, toggleEasyMode } =
    usePreferences();
  return { scale, easyMode, mounted, setScale, setEasyMode, toggleEasyMode };
}
