export type SpeechLanguage = "en" | "bn";

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

const BN_DIGIT_WORDS = [
  "শূন্য",
  "এক",
  "দুই",
  "তিন",
  "চার",
  "পাঁচ",
  "ছয়",
  "সাত",
  "আট",
  "নয়",
];

const BN_LETTER_PHONETICS: Record<string, string> = {
  A: "এ",
  B: "বি",
  C: "সি",
  D: "ডি",
  E: "ই",
  F: "এফ",
  G: "জি",
  H: "এইচ",
  I: "আই",
  J: "জে",
  K: "কে",
  L: "এল",
  M: "এম",
  N: "এন",
  O: "ও",
  P: "পি",
  Q: "কিউ",
  R: "আর",
  S: "এস",
  T: "টি",
  U: "ইউ",
  V: "ভি",
  W: "ডব্লিউ",
  X: "এক্স",
  Y: "ওয়াই",
  Z: "জেড",
};

function convertDigits(input: string, lang: SpeechLanguage): string {
  return Array.from(input)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (lang === "bn" && code >= 48 && code <= 57) {
        return BN_DIGITS[code - 48] ?? ch;
      }
      if (lang === "en" && code >= 0x09e6 && code <= 0x09ef) {
        return String(code - 0x09e6);
      }
      return ch;
    })
    .join("");
}

/**
 * Normalizes Taka amounts, flat identifiers, and UI symbols into natural spoken text.
 */
export function normalizeForSpeech(rawText: string, lang: SpeechLanguage): string {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) return "";

  let text = trimmed.replace(
    /(?:৳|BDT|Tk\.?)\s*([0-9০-৯][0-9০-৯,]*(?:\.[0-9০-৯]+)?)/gi,
    (_m, amountStr: string) => {
      const cleanNum = convertDigits(amountStr.replace(/,/g, ""), lang);
      return lang === "bn" ? `${cleanNum} টাকা` : `${cleanNum} taka`;
    }
  );

  text = text.replace(
    /(?:Flat|ফ্ল্যাট)[\s\-:]*([0-9০-৯]+)\s*([A-Za-z])?\b/gi,
    (_m, digits: string, suffix?: string) => {
      const unitDigits = convertDigits(digits, lang);
      const upperSuffix = suffix ? suffix.trim().toUpperCase() : "";
      if (lang === "bn") {
        const spokenSuffix = upperSuffix
          ? BN_LETTER_PHONETICS[upperSuffix] ?? upperSuffix
          : "";
        return spokenSuffix ? `ফ্ল্যাট ${unitDigits} ${spokenSuffix}` : `ফ্ল্যাট ${unitDigits}`;
      }
      return upperSuffix ? `Flat ${unitDigits} ${upperSuffix}` : `Flat ${unitDigits}`;
    }
  );

  text = text
    .replace(/([0-9০-৯]),(?=[0-9০-৯])/g, "$1")
    .replace(/[✓✔🔊⏹🔇🔔📋🛠️📢📞⚡🔧🏠💳📄]/g, " ")
    .replace(/(?:[\uD83C-\uDBFF][\uDC00-\uDFFF])+|\uFE0F|\u200D/g, " ")
    .replace(/\s*[•|—–]+\s*/g, lang === "bn" ? "। " : ", ")
    .replace(/\s+/g, " ")
    .trim();

  return text;
}

/**
 * Expands a 4-digit Completion OTP into clearly paused spoken words/digits.
 */
export function formatOtpForSpeech(otp: string, lang: SpeechLanguage): string {
  const tokens: string[] = [];
  for (const ch of String(otp || "")) {
    const code = ch.charCodeAt(0);
    let digitIdx = -1;
    if (code >= 48 && code <= 57) digitIdx = code - 48;
    else if (code >= 0x09e6 && code <= 0x09ef) digitIdx = code - 0x09e6;
    if (digitIdx >= 0 && digitIdx <= 9) {
      tokens.push(lang === "bn" ? BN_DIGIT_WORDS[digitIdx] : String(digitIdx));
    }
  }
  if (tokens.length === 0) return "";
  if (lang === "bn") {
    return `আপনার চার সংখ্যার যাচাইকরণ কোড হলো। ${tokens.join("। ")}`;
  }
  return `Your 4-digit completion code is, ${tokens.join(", ")}`;
}

/**
 * Splits normalized speech text into chunks under `maxChars` so Chromium browsers never stall
 * mid-sentence on long announcements.
 */
export function splitIntoSpeechChunks(text: string, maxChars = 180): string[] {
  const clean = String(text || "").trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.split(/(?<=[।.!?])\s+|\n+/);
  const chunks: string[] = [];
  let buffer = "";

  const pushOversized = (longStr: string) => {
    const words = longStr.split(/\s+/);
    let current = "";
    for (const word of words) {
      if (current && current.length + 1 + word.length > maxChars) {
        chunks.push(current);
        current = word;
      } else {
        current = current ? `${current} ${word}` : word;
      }
    }
    if (current) chunks.push(current);
  };

  for (const rawSentence of sentences) {
    const part = rawSentence.trim();
    if (!part) continue;
    if (buffer && buffer.length + 1 + part.length > maxChars) {
      chunks.push(buffer);
      buffer = "";
    }
    if (part.length > maxChars) {
      pushOversized(part);
    } else {
      buffer = buffer ? `${buffer} ${part}` : part;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}
