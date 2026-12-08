/**
 * Maps Firebase Auth error codes/messages into concise, user-friendly EN/BN strings
 * and avoids exposing raw `Firebase: Error (...)` strings in auth forms.
 */
export function getFriendlyAuthError(err: unknown, lang: "en" | "bn"): string {
  const isBn = lang === "bn";
  const code =
    typeof err === "object" && err !== null && "code" in err && typeof (err as { code?: unknown }).code === "string"
      ? (err as { code: string }).code
      : "";
  const message = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  const combined = `${code} ${message}`;

  if (combined.includes("auth/network-request-failed")) {
    return isBn
      ? "ইন্টারনেট বা ব্রাউজারের অ্যাড-ব্লকার (uBlock / Brave Shield / VPN) Firebase লগইন অনুরোধ ব্লক করেছে। অ্যাড-ব্লকার বন্ধ করে বা অন্য নেটওয়ার্ক থেকে আবার চেষ্টা করুন।"
      : "Network request blocked or offline. Please check your internet connection or disable ad-blockers (uBlock, Brave Shields, Privacy Badger) for this site and try again.";
  }

  if (
    combined.includes("auth/invalid-credential") ||
    combined.includes("auth/wrong-password") ||
    combined.includes("auth/user-not-found")
  ) {
    return isBn
      ? "ইমেইল/ইউজারনেম বা পাসওয়ার্ড সঠিক নয়। দয়া করে যাচাই করে আবার চেষ্টা করুন।"
      : "Invalid email/username or password. Please verify and try again.";
  }

  if (combined.includes("auth/too-many-requests")) {
    return isBn
      ? "অতিরিক্ত চেষ্টার কারণে সাময়িকভাবে লগইন বন্ধ আছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।"
      : "Too many failed attempts. Please wait a few minutes before trying again.";
  }

  if (combined.includes("auth/requires-recent-login")) {
    return isBn
      ? "পাসওয়ার্ড আপডেট করার জন্য আপনার সেশনটি অনেক পুরনো। অনুগ্রহ করে সাইন আউট করে অস্থায়ী পাসওয়ার্ড দিয়ে আবার সাইন ইন করুন।"
      : "Your login session is too old for a password update. Please Sign Out and sign back in with your temporary password.";
  }

  if (combined.includes("auth/popup-blocked")) {
    return isBn
      ? "ব্রাউজার Google সাইন-ইন পপ-আপ ব্লক করেছে। অনুগ্রহ করে পপ-আপ অনুমতি দিন এবং আবার চেষ্টা করুন।"
      : "Your browser blocked the Google sign-in pop-up. Please allow pop-ups for this site and try again.";
  }

  if (message && !message.includes("Firebase:") && !message.includes("auth/")) {
    return message;
  }

  return isBn
    ? "প্রমাণীকরণ সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।"
    : "Authentication failed. Please try again.";
}
