export const BD_MOBILE_REGEX = /^01[3-9]\d{8}$/;

const BANGLA_DIGIT_START = 0x09e6; // '০'

function convertBanglaDigits(raw: string): string {
  return raw.replace(/[০-৯]/g, (ch) =>
    String(ch.charCodeAt(0) - BANGLA_DIGIT_START)
  );
}

/**
 * Normalizes controlled mobile input by mapping Bangla digits (০-৯) to ASCII (0-9),
 * stripping non-digit characters, and capping length at 11 digits.
 */
export function normalizeBdMobileInput(raw: string): string {
  return convertBanglaDigits(raw).replace(/\D/g, "").slice(0, 11);
}

/**
 * Strictly validates an 11-digit Bangladesh mobile number (013-019).
 * Preserves non-digit/length errors (e.g. +88 prefix or 12+ digits) instead of truncating,
 * while tolerating accidental spaces or dashes when the cleaned number is 11 digits.
 */
export function isValidBdMobile(raw: string): boolean {
  const cleaned = convertBanglaDigits(raw).trim().replace(/[\s-]/g, "");
  return BD_MOBILE_REGEX.test(cleaned);
}

export function getBdMobileError(
  raw: string,
  lang: "en" | "bn",
  required = true
): string | null {
  if (!required && raw.trim() === "") {
    return null;
  }
  if (isValidBdMobile(raw)) {
    return null;
  }
  return lang === "bn"
    ? "সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (০১৩–০১৯)।"
    : "Enter a valid 11-digit Bangladesh mobile number (013–019).";
}
