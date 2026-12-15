"use client";

import React from "react";
import type { Language } from "@/lib/i18n";
import { formatTaka } from "@/lib/formatters";
import { usePreferences } from "@/context/PreferencesContext";

export type FinancialAmountSize = "sm" | "md" | "lg" | "display";

interface FinancialAmountProps {
  amount: number;
  lang?: Language;
  size?: FinancialAmountSize;
  prefix?: string;
  className?: string;
}

const SIZE_CLASSES: Record<FinancialAmountSize, string> = {
  sm: "text-sm font-mono font-bold tabular-nums",
  md: "text-base font-mono font-bold tabular-nums",
  lg: "type-mono-tabular",
  display: "type-display-lg",
};

export function FinancialAmount({
  amount,
  lang,
  size = "md",
  prefix = "",
  className = "",
}: FinancialAmountProps) {
  const prefs = usePreferences();
  const effectiveLang = lang ?? prefs.lang;

  return (
    <span className={`${SIZE_CLASSES[size]} whitespace-nowrap ${className}`}>
      {prefix}
      {formatTaka(amount, effectiveLang)}
    </span>
  );
}

export default FinancialAmount;
