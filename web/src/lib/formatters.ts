import type { Language } from "@/lib/i18n";

const BANGLA_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function toLocaleDigits(input: string | number, lang: Language = "en"): string {
  const str = String(input ?? "");
  if (lang !== "bn") return str;
  return str.replace(/\d/g, (d) => BANGLA_DIGITS[Number(d)] ?? d);
}

/**
 * Formats BDT currency cleanly without trailing `.0`, comma-separated,
 * and localized to Bangla digits (`০-৯`) when `lang === "bn"`.
 */
export function formatTaka(amount: number, lang: Language = "en"): string {
  const numeric = Number(amount);
  const safe = Number.isFinite(numeric) ? Math.round(numeric * 100) / 100 : 0;
  const isWhole = Math.abs(safe - Math.round(safe)) < 0.005;
  const formatted = (isWhole ? Math.round(safe) : safe).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: isWhole ? 0 : 2,
  });
  return `৳ ${toLocaleDigits(formatted, lang)}`;
}

export function formatNumber(value: number, lang: Language = "en"): string {
  const numeric = Number(value);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  return toLocaleDigits(safe.toLocaleString("en-US"), lang);
}

export function formatShortDate(ms: number | Date, lang: Language = "en"): string {
  const d = ms instanceof Date ? ms : new Date(ms || Date.now());
  const raw = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return toLocaleDigits(raw, lang);
}

export function formatSpacedOtp(otp?: string | null, lang: Language = "en"): string {
  const clean = String(otp || "").trim();
  if (!clean) return "—";
  return toLocaleDigits(clean.split("").join("  "), lang);
}
