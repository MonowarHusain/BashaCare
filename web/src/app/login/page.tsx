"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithPopup,
  signInWithCustomToken,
  User as FirebaseUser,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db, googleProvider } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { getFriendlyAuthError } from "@/lib/authErrors";
import { getBdMobileError, normalizeBdMobileInput } from "@/lib/phoneValidation";
import Navbar from "@/components/Navbar";
import GoogleOnboardingModal from "@/components/GoogleOnboardingModal";
import IMonoAttribution from "@/components/IMonoAttribution";
import { useNavigationLoading, useTabTransition } from "@/components/ui/TopNavigationLoader";
import { AccessibleDialog, DialogCloseButton } from "@/components/ui/AccessibleDialog";
import { oeInputClass } from "@/components/ui/FormField";
import { Button } from "@/components/ui/Button";
import {
  LogIn,
  User,
  Lock,
  Loader2,
  ArrowRight,
  ShieldCheck,
  KeyRound,
  CheckCircle,
  Phone,
  MessageSquare,
} from "lucide-react";

type OtpPurpose = "activate" | "reset_password" | "emergency_login";

function mapSmsOtpErrorMessage(
  code: string | undefined,
  lang: "en" | "bn",
  retryAfterSec?: number,
  fallback?: string
): string {
  const isBn = lang === "bn";
  switch (code) {
    case "PHONE_NOT_REGISTERED":
      return isBn
        ? "এই মোবাইল নম্বরের কোনো অ্যাকাউন্ট বা আমন্ত্রণ পাওয়া যায়নি। আপনার অ্যাডমিনের সাথে যোগাযোগ করুন।"
        : "No account or building invitation is registered with this mobile number.";
    case "ACCOUNT_NOT_ACTIVATED":
      return isBn
        ? "আপনার অ্যাকাউন্ট এখনো অ্যাক্টিভেট করা হয়নি। প্রথমে ওটিপি দিয়ে অ্যাকাউন্ট অ্যাক্টিভেট ও পাসওয়ার্ড সেট করুন।"
        : "Your account is not activated yet. Activate your account with OTP first to set a password.";
    case "INVALID_CREDENTIALS":
      return isBn
        ? "মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।"
        : "Incorrect mobile number or password.";
    case "WEAK_PASSWORD":
      return isBn
        ? "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।"
        : "Password must be at least 6 characters.";
    case "TOO_MANY_REQUESTS":
      return isBn
        ? "অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পর চেষ্টা করুন অথবা ওটিপি দিয়ে পাসওয়ার্ড রিসেট করুন।"
        : "Too many failed attempts. Wait a moment or reset your password via OTP.";
    case "COOLDOWN":
      return isBn
        ? `অনুগ্রহ করে ${retryAfterSec || 60} সেকেন্ড পর আবার ওটিপি পাঠান।`
        : `Please wait ${retryAfterSec || 60} seconds before requesting another OTP.`;
    case "DAILY_LIMIT_REACHED":
      return isBn
        ? "আজকের সর্বোচ্চ ওটিপি সীমা (৬ বার) শেষ হয়েছে। অনুগ্রহ করে পরে চেষ্টা করুন।"
        : "Daily OTP limit (6 per 24 hours) reached for this number. Please try again later.";
    case "INVALID_OTP":
    case "INVALID_OTP_FORMAT":
      return isBn
        ? "ভুল ওটিপি কোড দিয়েছেন। অনুগ্রহ করে আবার যাচাই করুন।"
        : "Incorrect OTP code. Please check the SMS and try again.";
    case "OTP_EXPIRED":
      return isBn
        ? "আপনার ওটিপি কোডের মেয়াদ শেষ হয়েছে। নতুন ওটিপি পাঠান।"
        : "Your OTP has expired. Please request a new code.";
    case "OTP_MAX_ATTEMPTS":
      return isBn
        ? "অনেকবার ভুল চেষ্টা হয়েছে। অনুগ্রহ করে নতুন ওটিপি পাঠান।"
        : "Too many incorrect OTP attempts. Please request a new OTP.";
    case "SMS_BALANCE_LOW":
    case "SMS_INSUFFICIENT_BALANCE":
      return isBn
        ? "এসএমএস গেটওয়ে ব্যালেন্স শেষ বা কম রয়েছে। বিল্ডিং অ্যাডমিনকে জানান।"
        : "SMS gateway balance is low or exhausted. Please notify your building administrator.";
    case "SMS_NOT_CONFIGURED":
    case "SENDER_ID_NOT_APPROVED":
      return isBn
        ? "মোবাইল ওটিপি সার্ভিস এখনো চালু করা হয়নি।"
        : "Mobile OTP service is not configured yet.";
    default:
      return (
        fallback ||
        (isBn ? "মোবাইল ওটিপি প্রক্রিয়া সম্পন্ন করা যায়নি।" : "Could not complete Mobile authentication request.")
      );
  }
}

export default function LoginPage() {
  const router = useRouter();
  const { reloadUser, refreshProfile } = useAuth();
  const { lang, t } = useI18n();
  const { triggerRouteLoading } = useNavigationLoading();
  const { isTransitioning: tabSwitching, runWithTransition } = useTabTransition(220);

  const [authTab, setAuthTab] = useState<"phone" | "email">("phone");
  const [phoneFlow, setPhoneFlow] = useState<"login" | "otp">("login");
  const [otpPurpose, setOtpPurpose] = useState<OtpPurpose>("emergency_login");

  // Phone + Password primary login state
  const [loginPhone, setLoginPhone] = useState("");
  const [phonePassword, setPhonePassword] = useState("");
  const [showActivateShortcut, setShowActivateShortcut] = useState(false);

  // Email + Password secondary login state
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Mobile OTP state
  const [otpPhone, setOtpPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpNewPassword, setOtpNewPassword] = useState("");
  const [otpConfirmPassword, setOtpConfirmPassword] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setInterval(() => {
      setCooldownSec((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  // Google Onboarding Modal State
  const [pendingGoogleUser, setPendingGoogleUser] = useState<FirebaseUser | null>(null);
  const [showGoogleModal, setShowGoogleModal] = useState(false);

  // Forgot Password modal/state
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSuccess, setResetSuccess] = useState("");
  const [resetError, setResetError] = useState("");

  // Handle Unified Login (Email or Username)
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || googleLoading) return;
    setErrorMsg("");

    const cleanInput = identifier.trim();
    if (!cleanInput || !password) {
      setErrorMsg("Please provide both your Email/Username and Password.");
      return;
    }

    try {
      setLoading(true);
      let targetEmail = "";

      // 1. If identifier contains '@', treat directly as email
      if (cleanInput.includes("@")) {
        targetEmail = cleanInput.toLowerCase();
      } else {
        // 2. Otherwise look up username in `usernames/{username}`
        const cleanUsername = cleanInput.toLowerCase();
        const usernameDocRef = doc(db, "usernames", cleanUsername);
        const usernameSnap = await getDoc(usernameDocRef);

        if (!usernameSnap.exists()) {
          throw new Error(`No account found matching username "${cleanUsername}". Please verify or register.`);
        }

        targetEmail = usernameSnap.data().email;
      }

      // 3. Sign in via standard Firebase Auth
      const userCredential = await signInWithEmailAndPassword(auth, targetEmail, password);
      const user = userCredential.user;

      // 4. Check email verification status (bypass for @bashacare.demo accounts)
      await reloadUser();
      const isDemoEmail = targetEmail.toLowerCase().endsWith("@bashacare.demo");
      if (!user.emailVerified && !isDemoEmail) {
        router.push(`/verify-email?email=${encodeURIComponent(targetEmail)}`);
      } else {
        const p = await refreshProfile();
        if (p?.mustChangePassword) {
          router.push("/complete-profile");
        } else if (!p?.activeBuildingId || p.memberships?.[p.activeBuildingId]?.status === "pending") {
          router.push("/onboarding");
        } else {
          router.push("/dashboard");
        }
      }
    } catch (err: unknown) {
      console.error("Login error:", err);
      setErrorMsg(getFriendlyAuthError(err, lang));
    } finally {
      setLoading(false);
    }
  };

  // Handle Continue with Google
  const handleGoogleSignIn = async () => {
    if (loading || googleLoading) return;
    try {
      setGoogleLoading(true);
      setErrorMsg("");

      const result = await signInWithPopup(auth, googleProvider);
      const gUser = result.user;

      // Check if user already exists in Firestore
      const userDocRef = doc(db, "users", gUser.uid);
      const userSnap = await getDoc(userDocRef);

      if (userSnap.exists()) {
        // Existing user -> refresh profile & route to /complete-profile, /onboarding, or /dashboard
        const p = await refreshProfile();
        if (p?.mustChangePassword) {
          router.push("/complete-profile");
        } else if (!p?.activeBuildingId || p.memberships?.[p.activeBuildingId]?.status === "pending") {
          router.push("/onboarding");
        } else {
          router.push("/dashboard");
        }
      } else {
        // First-time Google user -> trigger quick onboarding modal
        setPendingGoogleUser(gUser);
        setShowGoogleModal(true);
      }
    } catch (err: unknown) {
      console.error("Google sign-in error:", err);
      const message = err instanceof Error ? err.message : "Google sign-in failed";
      if (!message.includes("auth/popup-closed-by-user")) {
        setErrorMsg(getFriendlyAuthError(err, lang));
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const openOtpFlow = (purpose: OtpPurpose) => {
    setAuthTab("phone");
    setPhoneFlow("otp");
    setOtpPurpose(purpose);
    if (!otpPhone && loginPhone) {
      setOtpPhone(loginPhone);
    }
    setOtpSent(false);
    setOtpCode("");
    setOtpNewPassword("");
    setOtpConfirmPassword("");
    setShowActivateShortcut(false);
    setErrorMsg("");
  };

  // Handle Primary Phone + Password Login
  const handlePhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || googleLoading) return;
    setErrorMsg("");
    setShowActivateShortcut(false);

    const phoneError = getBdMobileError(loginPhone, lang, true);
    if (phoneError) {
      setErrorMsg(phoneError);
      return;
    }
    if (phonePassword.length < 6) {
      setErrorMsg(mapSmsOtpErrorMessage("WEAK_PASSWORD", lang));
      return;
    }

    const cleanPhone = normalizeBdMobileInput(loginPhone);
    try {
      setLoading(true);
      const res = await fetch("/api/auth/phone-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone, password: phonePassword }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        code?: string;
        error?: string;
        message?: string;
        customToken?: string;
      };

      if (!res.ok || !data.customToken) {
        if (data.code === "ACCOUNT_NOT_ACTIVATED") {
          setShowActivateShortcut(true);
        }
        setErrorMsg(
          mapSmsOtpErrorMessage(
            data.code,
            lang,
            undefined,
            data.error || data.message
          )
        );
        return;
      }

      await signInWithCustomToken(auth, data.customToken);
      const p = await refreshProfile();
      triggerRouteLoading();
      if (p?.mustChangePassword) {
        router.push("/complete-profile");
      } else if (
        p?.activeBuildingId ||
        (p?.memberships && Object.keys(p.memberships).length > 0)
      ) {
        router.push("/dashboard");
      } else {
        router.push("/onboarding");
      }
    } catch (err: unknown) {
      console.error("Phone login error:", err);
      setErrorMsg(getFriendlyAuthError(err, lang));
    } finally {
      setLoading(false);
    }
  };

  // Mobile OTP handlers
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (otpSending || otpVerifying || cooldownSec > 0) return;
    setErrorMsg("");

    const phoneError = getBdMobileError(otpPhone, lang, true);
    if (phoneError) {
      setErrorMsg(phoneError);
      return;
    }
    const cleanPhone = normalizeBdMobileInput(otpPhone);

    try {
      setOtpSending(true);
      const res = await fetch("/api/auth/sms-otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone, purpose: otpPurpose }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        code?: string;
        message?: string;
        error?: string;
        cooldownSec?: number;
        cooldownSeconds?: number;
        retryAfterSec?: number;
        retryAfterSeconds?: number;
      };
      const retrySec = data.retryAfterSeconds ?? data.retryAfterSec;
      if (!res.ok) {
        if (data.code === "COOLDOWN" && retrySec) {
          setCooldownSec(retrySec);
        }
        setErrorMsg(
          mapSmsOtpErrorMessage(
            data.code,
            lang,
            retrySec,
            data.error || data.message
          )
        );
        return;
      }

      setOtpSent(true);
      setOtpCode("");
      setCooldownSec(Number(data.cooldownSeconds ?? data.cooldownSec ?? 60));
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === "bn"
          ? "ওটিপি পাঠানো যায়নি।"
          : "Failed to send SMS OTP."
      );
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpVerifying || otpSending) return;
    setErrorMsg("");

    const cleanPhone = normalizeBdMobileInput(otpPhone);
    const cleanOtp = otpCode.replace(/\D/g, "");
    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMsg(
        lang === "bn"
          ? "সঠিক ৬ সংখ্যার ওটিপি কোড লিখুন।"
          : "Enter the 6-digit OTP code sent to your mobile."
      );
      return;
    }

    const needsNewPassword =
      otpPurpose === "activate" || otpPurpose === "reset_password";
    if (needsNewPassword) {
      if (otpNewPassword.length < 6) {
        setErrorMsg(mapSmsOtpErrorMessage("WEAK_PASSWORD", lang));
        return;
      }
      if (otpNewPassword !== otpConfirmPassword) {
        setErrorMsg(
          lang === "bn"
            ? "নতুন পাসওয়ার্ড দুটি মিলছে না।"
            : "Passwords do not match. Please confirm your new password."
        );
        return;
      }
    }

    try {
      setOtpVerifying(true);
      const res = await fetch("/api/auth/sms-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: cleanPhone,
          otp: cleanOtp,
          purpose: otpPurpose,
          ...(needsNewPassword ? { newPassword: otpNewPassword } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        code?: string;
        message?: string;
        error?: string;
        attemptsRemaining?: number;
        customToken?: string;
        isProfileComplete?: boolean;
      };
      if (!res.ok || !data.customToken) {
        const baseMsg = mapSmsOtpErrorMessage(
          data.code,
          lang,
          undefined,
          data.error || data.message
        );
        setErrorMsg(
          data.code === "INVALID_OTP" && typeof data.attemptsRemaining === "number"
            ? `${baseMsg} (${data.attemptsRemaining} ${lang === "bn" ? "বার বাকি" : "attempts remaining"})`
            : baseMsg
        );
        return;
      }

      await signInWithCustomToken(auth, data.customToken);
      const p = await refreshProfile();

      if (!data.isProfileComplete) {
        router.push("/complete-profile");
      } else if (p?.activeBuildingId || (p?.memberships && Object.keys(p.memberships).length > 0)) {
        router.push("/dashboard");
      } else {
        router.push("/onboarding");
      }
    } catch (err: unknown) {
      setErrorMsg(getFriendlyAuthError(err, lang));
    } finally {
      setOtpVerifying(false);
    }
  };

  // Handle Forgot Password
  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetLoading) return;
    setResetError("");
    setResetSuccess("");

    const cleanInput = resetIdentifier.trim();
    if (!cleanInput) {
      setResetError("Please enter your email or username.");
      return;
    }

    try {
      setResetLoading(true);
      let targetEmail = "";

      if (cleanInput.includes("@")) {
        targetEmail = cleanInput.toLowerCase();
      } else {
        const usernameDocRef = doc(db, "usernames", cleanInput.toLowerCase());
        const usernameSnap = await getDoc(usernameDocRef);
        if (!usernameSnap.exists()) {
          throw new Error("No account registered with this username.");
        }
        targetEmail = usernameSnap.data().email;
      }

      await sendPasswordResetEmail(auth, targetEmail);
      setResetSuccess(`Password reset instructions have been dispatched to ${targetEmail}. Please check your inbox.`);
    } catch (err: unknown) {
      setResetError(getFriendlyAuthError(err, lang));
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col text-fg">
      <Navbar />

      <main className="flex-1 flex flex-col items-center justify-center p-4 py-12">
        <div className="w-full max-w-md bg-surface-container-lowest rounded-card border border-outline-variant p-7 sm:p-8 shadow-sm">
          <div className="text-center mb-6">
            <div className="inline-flex p-3 rounded-icon bg-secondary-container text-primary mb-2.5">
              <LogIn className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-fg tracking-tight">
              {t("signInTitle")}
            </h1>
            <p className="text-xs text-fg-muted mt-1">
              {t("signInSubtitle")}
            </p>
          </div>

          {/* Primary Phone+Password vs Secondary Email+Password switcher */}
          <div
            role="tablist"
            aria-label={lang === "bn" ? "লগইন পদ্ধতি" : "Sign in method"}
            className="grid grid-cols-2 gap-1.5 p-1 mb-5 rounded-xl bg-surface-container-low border border-outline-variant"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authTab === "phone"}
              onClick={() =>
                runWithTransition(() => {
                  setAuthTab("phone");
                  setShowActivateShortcut(false);
                  setErrorMsg("");
                })
              }
              className={`min-h-touch py-2 px-3 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
                authTab === "phone"
                  ? "bg-surface-container-lowest text-primary shadow-xs border border-outline-variant"
                  : "text-fg-muted hover:text-fg"
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{lang === "bn" ? "মোবাইল লগইন" : "Mobile Login"}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authTab === "email"}
              onClick={() =>
                runWithTransition(() => {
                  setAuthTab("email");
                  setShowActivateShortcut(false);
                  setErrorMsg("");
                })
              }
              className={`min-h-touch py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                authTab === "email"
                  ? "bg-surface-container-lowest text-fg shadow-xs border border-outline-variant"
                  : "text-fg-muted hover:text-fg"
              }`}
            >
              {lang === "bn" ? "ইমেইল ও গুগল" : "Email & Google"}
            </button>
          </div>

          <div className={`transition-opacity duration-200 ${tabSwitching ? "opacity-65" : "opacity-100"}`}>

          {errorMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs font-medium leading-relaxed space-y-2">
              <div>{errorMsg}</div>
              {showActivateShortcut && (
                <button
                  type="button"
                  onClick={() => openOtpFlow("activate")}
                  className="min-h-touch inline-flex items-center gap-1.5 px-3 py-1.5 rounded-button bg-primary text-on-primary text-xs font-semibold hover:bg-primary-hover transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>
                    {lang === "bn"
                      ? "এখনই ওটিপি দিয়ে অ্যাক্টিভেট করুন"
                      : "Activate Account with OTP Now"}
                  </span>
                </button>
              )}
            </div>
          )}

          {authTab === "phone" ? (
            phoneFlow === "login" ? (
              <div className="space-y-4">
                <form onSubmit={handlePhoneLogin} className="space-y-4">
                  <div>
                    <label htmlFor="login-phone-input" className="block text-xs font-semibold text-fg mb-1.5">
                      {lang === "bn"
                        ? "১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর *"
                        : "11-Digit BD Mobile Number *"}
                    </label>
                    <div className="relative">
                      <input
                        id="login-phone-input"
                        type="tel"
                        inputMode="numeric"
                        maxLength={11}
                        required
                        value={loginPhone}
                        onChange={(e) => setLoginPhone(normalizeBdMobileInput(e.target.value))}
                        placeholder="017XXXXXXXX"
                        className={`${oeInputClass} pl-9 tabular-nums`}
                      />
                      <Phone className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="login-phone-password" className="text-xs font-semibold text-fg">
                        {t("passwordLabel")} *
                      </label>
                      <button
                        type="button"
                        onClick={() => openOtpFlow("reset_password")}
                        className="text-xs text-primary hover:underline font-semibold"
                      >
                        {lang === "bn"
                          ? "পাসওয়ার্ড ভুলে গেছেন?"
                          : "Forgot Password?"}
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="login-phone-password"
                        type="password"
                        required
                        minLength={6}
                        maxLength={128}
                        value={phonePassword}
                        onChange={(e) => setPhonePassword(e.target.value)}
                        placeholder={t("passwordPlaceholder")}
                        className={`${oeInputClass} pl-9`}
                      />
                      <Lock className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    disabled={googleLoading}
                    loading={loading}
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    {t("navLogin")}
                  </Button>
                </form>

                {/* Purpose-based OTP Action Links */}
                <div className="pt-3 border-t border-outline-variant space-y-2">
                  <button
                    type="button"
                    onClick={() => openOtpFlow("activate")}
                    className="w-full min-h-touch py-2 px-3 rounded-button border border-outline-variant bg-surface-container-low hover:bg-surface-container-high text-xs font-semibold text-primary flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>
                      {lang === "bn"
                        ? "নতুন অ্যাকাউন্ট / ওটিপি দিয়ে অ্যাক্টিভেট করুন"
                        : "New Account / Activate with OTP"}
                    </span>
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => openOtpFlow("reset_password")}
                      className="min-h-touch py-2 px-2.5 rounded-button border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-[11px] font-medium text-fg-muted hover:text-fg transition-colors text-center"
                    >
                      {lang === "bn"
                        ? "ওটিপি দিয়ে পাসওয়ার্ড রিসেট"
                        : "Forgot Password? (Reset via OTP)"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openOtpFlow("emergency_login")}
                      className="min-h-touch py-2 px-2.5 rounded-button border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-[11px] font-medium text-fg-muted hover:text-fg transition-colors text-center"
                    >
                      {lang === "bn"
                        ? "জরুরি ওটিপি লগইন"
                        : "Emergency OTP Login"}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-fg">
                    {otpPurpose === "activate"
                      ? lang === "bn"
                        ? "অ্যাকাউন্ট অ্যাক্টিভেশন"
                        : "Activate Account with OTP"
                      : otpPurpose === "reset_password"
                      ? lang === "bn"
                        ? "পাসওয়ার্ড রিসেট"
                        : "Reset Password via OTP"
                      : lang === "bn"
                      ? "জরুরি ওটিপি লগইন"
                      : "Emergency OTP Login"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneFlow("login");
                      setOtpSent(false);
                      setErrorMsg("");
                    }}
                    className="min-h-touch px-2 text-xs font-semibold text-primary hover:underline"
                  >
                    {lang === "bn" ? "← পাসওয়ার্ড লগইন" : "← Password Login"}
                  </button>
                </div>

                {/* Purpose switcher */}
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant text-[11px] font-medium">
                  {(
                    [
                      {
                        key: "activate",
                        en: "Activate",
                        bn: "অ্যাক্টিভেট",
                      },
                      {
                        key: "reset_password",
                        en: "Reset Pass",
                        bn: "রিসেট",
                      },
                      {
                        key: "emergency_login",
                        en: "Quick OTP",
                        bn: "জরুরি ওটিপি",
                      },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => openOtpFlow(item.key)}
                      className={`min-h-touch py-1.5 px-2 rounded-lg transition-colors ${
                        otpPurpose === item.key
                          ? "bg-surface-container-lowest text-primary font-semibold shadow-xs"
                          : "text-fg-muted hover:text-fg"
                      }`}
                    >
                      {lang === "bn" ? item.bn : item.en}
                    </button>
                  ))}
                </div>

                {!otpSent ? (
                  <form onSubmit={handleSendOtp} className="space-y-4">
                    <div>
                      <label htmlFor="otp-phone-input" className="block text-xs font-semibold text-fg mb-1.5">
                        {lang === "bn"
                          ? "১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর *"
                          : "11-Digit BD Mobile Number *"}
                      </label>
                      <div className="relative">
                        <input
                          id="otp-phone-input"
                          type="tel"
                          inputMode="numeric"
                          maxLength={11}
                          required
                          value={otpPhone}
                          onChange={(e) => setOtpPhone(normalizeBdMobileInput(e.target.value))}
                          placeholder="017XXXXXXXX"
                          className={`${oeInputClass} pl-9 tabular-nums`}
                        />
                        <Phone className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
                      </div>
                      <p className="mt-1.5 text-[11px] text-fg-muted">
                        {otpPurpose === "activate"
                          ? lang === "bn"
                            ? "এসএমএস ওটিপি যাচাই করে আপনার স্থায়ী পাসওয়ার্ড সেট করুন।"
                            : "Verify your mobile with an SMS OTP and set your login password."
                          : otpPurpose === "reset_password"
                          ? lang === "bn"
                            ? "এসএমএস ওটিপি দিয়ে আপনার নতুন পাসওয়ার্ড সেট করুন।"
                            : "Receive an SMS OTP to choose a new password."
                          : lang === "bn"
                          ? "জরুরি অবস্থায় পাসওয়ার্ড ছাড়াই এককালীন ওটিপি দিয়ে সাইন ইন করুন।"
                          : "Sign in with a one-time 6-digit SMS code without a password."}
                      </p>
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      fullWidth
                      loading={otpSending}
                      leftIcon={<MessageSquare className="w-4 h-4" />}
                    >
                      {lang === "bn" ? "ওটিপি পাঠান" : "Send OTP"}
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="p-3 rounded-xl bg-secondary-container/60 border border-outline-variant flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="text-fg-muted text-[11px]">
                          {lang === "bn" ? "ওটিপি পাঠানো হয়েছে:" : "OTP sent to"}
                        </div>
                        <div className="font-semibold text-fg tabular-nums">
                          {otpPhone}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpSent(false);
                          setOtpCode("");
                          setErrorMsg("");
                        }}
                        className="min-h-touch px-2 text-primary font-semibold hover:underline"
                      >
                        {lang === "bn" ? "নম্বর পরিবর্তন" : "Change Number"}
                      </button>
                    </div>

                    <div>
                      <label htmlFor="otp-code-input" className="block text-xs font-semibold text-fg mb-1.5">
                        {lang === "bn" ? "৬ সংখ্যার ওটিপি কোড *" : "6-Digit OTP Code *"}
                      </label>
                      <input
                        id="otp-code-input"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        autoComplete="one-time-code"
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="••••••"
                        className={`${oeInputClass} text-center text-base font-bold tracking-[0.35em] tabular-nums`}
                      />
                    </div>

                    {(otpPurpose === "activate" || otpPurpose === "reset_password") && (
                      <>
                        <div>
                          <label htmlFor="otp-new-password" className="block text-xs font-semibold text-fg mb-1.5">
                            {lang === "bn"
                              ? "নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *"
                              : "New Password (min 6 chars) *"}
                          </label>
                          <div className="relative">
                            <input
                              id="otp-new-password"
                              type="password"
                              required
                              minLength={6}
                              maxLength={128}
                              value={otpNewPassword}
                              onChange={(e) => setOtpNewPassword(e.target.value)}
                              placeholder={t("passwordPlaceholder")}
                              className={`${oeInputClass} pl-9`}
                            />
                            <Lock className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="otp-confirm-password" className="block text-xs font-semibold text-fg mb-1.5">
                            {lang === "bn"
                              ? "পাসওয়ার্ড নিশ্চিত করুন *"
                              : "Confirm New Password *"}
                          </label>
                          <div className="relative">
                            <input
                              id="otp-confirm-password"
                              type="password"
                              required
                              minLength={6}
                              maxLength={128}
                              value={otpConfirmPassword}
                              onChange={(e) => setOtpConfirmPassword(e.target.value)}
                              placeholder={t("passwordPlaceholder")}
                              className={`${oeInputClass} pl-9`}
                            />
                            <Lock className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
                          </div>
                        </div>
                      </>
                    )}

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      fullWidth
                      loading={otpVerifying}
                      rightIcon={<ArrowRight className="w-4 h-4" />}
                    >
                      {otpPurpose === "activate"
                        ? lang === "bn"
                          ? "অ্যাক্টিভেট ও সাইন ইন"
                          : "Activate & Sign In"
                        : otpPurpose === "reset_password"
                        ? lang === "bn"
                          ? "পাসওয়ার্ড সেট ও সাইন ইন"
                          : "Set Password & Sign In"
                        : lang === "bn"
                        ? "যাচাই ও সাইন ইন"
                        : "Verify & Sign In"}
                    </Button>

                    <div className="text-center">
                      <button
                        type="button"
                        disabled={cooldownSec > 0 || otpSending}
                        onClick={() => handleSendOtp()}
                        className="min-h-touch px-3 text-xs font-semibold text-primary disabled:text-fg-muted hover:underline tabular-nums"
                      >
                        {cooldownSec > 0
                          ? lang === "bn"
                            ? `${cooldownSec} সেকেন্ড পর আবার পাঠান`
                            : `Resend OTP in ${cooldownSec}s`
                          : lang === "bn"
                          ? "আবার ওটিপি পাঠান"
                          : "Resend OTP"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )
          ) : (
            <>
              {/* Continue with Google Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || loading}
                className="w-full min-h-touch py-2.5 px-4 border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-fg font-semibold rounded-button text-xs flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                ) : (
                  <>
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    <span>{t("continueWithGoogle")}</span>
                  </>
                )}
              </button>

              {/* Subtle "or" divider */}
              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-outline-variant" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase">
                  <span className="bg-surface-container-lowest px-2.5 text-fg-muted font-medium">
                    {t("orDivider")}
                  </span>
                </div>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                {/* Email or Username */}
                <div>
                  <label htmlFor="login-identifier" className="block text-xs font-semibold text-fg mb-1.5">
                    {t("identifierLabel")} *
                  </label>
                  <div className="relative">
                    <input
                      id="login-identifier"
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={t("identifierPlaceholder")}
                      className={`${oeInputClass} pl-9`}
                    />
                    <User className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="login-password" className="text-xs font-semibold text-fg">
                      {t("passwordLabel")} *
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowForgotModal(true)}
                      className="text-xs text-primary hover:underline font-semibold"
                    >
                      {t("forgotPassword")}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("passwordPlaceholder")}
                      className={`${oeInputClass} pl-9`}
                    />
                    <Lock className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={googleLoading}
                  loading={loading}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  className="mt-1"
                >
                  {t("navLogin")}
                </Button>

                <button
                  type="button"
                  onClick={() => openOtpFlow("emergency_login")}
                  className="w-full min-h-touch py-2 px-3 rounded-button border border-outline-variant bg-surface-container-low hover:bg-surface-container-high text-xs font-semibold text-primary flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>
                    {lang === "bn"
                      ? "মোবাইল ও পাসওয়ার্ড / ওটিপি দিয়ে সাইন ইন করুন"
                      : "Switch to Mobile Login / SMS OTP"}
                  </span>
                </button>
              </form>
            </>
          )}

          <div className="mt-6 text-center text-xs text-fg-muted">
            {t("dontHaveAccount")}{" "}
            <Link href="/register" className="font-semibold text-primary hover:underline">
              {t("registerHere")}
            </Link>
          </div>
          </div>

          <div className="mt-6 pt-4 border-t border-outline-variant flex items-center justify-center gap-1.5 text-[11px] text-fg-muted">
            <ShieldCheck className="w-3.5 h-3.5 text-success" />
            <span>Role-Protected Access • Firebase Auth Security</span>
          </div>
        </div>

        <div className="mt-5 text-center">
          <IMonoAttribution prefixText="BashaCare" />
        </div>
      </main>

      {/* First-time Google Onboarding Modal */}
      {showGoogleModal && pendingGoogleUser && (
        <GoogleOnboardingModal
          user={pendingGoogleUser}
          isOpen={showGoogleModal}
          onComplete={() => {
            setShowGoogleModal(false);
            router.push("/dashboard");
          }}
          onCancel={() => {
            setShowGoogleModal(false);
            setPendingGoogleUser(null);
          }}
        />
      )}

      {/* Forgot Password Modal */}
      <AccessibleDialog
        open={showForgotModal}
        onClose={() => {
          setShowForgotModal(false);
          setResetError("");
          setResetSuccess("");
        }}
        titleId="forgot-password-title"
        maxWidthClass="max-w-sm"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-icon bg-secondary-container text-primary">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 id="forgot-password-title" className="text-base font-bold text-fg">
                  {t("forgotPassword")}
                </h3>
                <p className="text-xs text-fg-muted mt-0.5">
                  Enter your registered email or username to receive a password reset link.
                </p>
              </div>
            </div>
            <DialogCloseButton
              onClick={() => {
                setShowForgotModal(false);
                setResetError("");
                setResetSuccess("");
              }}
            />
          </div>

          {resetError && (
            <div className="p-3 rounded-xl bg-danger/10 text-danger text-xs font-medium">
              {resetError}
            </div>
          )}
          {resetSuccess && (
            <div className="p-3 rounded-xl bg-success/10 text-success text-xs font-medium flex items-start gap-1.5">
              <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{resetSuccess}</span>
            </div>
          )}

          {!resetSuccess ? (
            <form onSubmit={handlePasswordReset} className="space-y-3">
              <input
                type="text"
                required
                aria-label="Username or email address"
                value={resetIdentifier}
                onChange={(e) => setResetIdentifier(e.target.value)}
                placeholder="Username or email address"
                className={oeInputClass}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  fullWidth
                  onClick={() => {
                    setShowForgotModal(false);
                    setResetError("");
                    setResetSuccess("");
                  }}
                >
                  {t("cancel")}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  fullWidth
                  loading={resetLoading}
                >
                  Send Link
                </Button>
              </div>
              <div className="pt-2 border-t border-outline-variant text-center">
                <button
                  type="button"
                  onClick={() => {
                    setShowForgotModal(false);
                    setResetError("");
                    setResetSuccess("");
                    openOtpFlow("reset_password");
                  }}
                  className="min-h-touch text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>
                    {lang === "bn"
                      ? "অথবা মোবাইল এসএমএস ওটিপি দিয়ে পাসওয়ার্ড রিসেট করুন"
                      : "Or reset password via Mobile SMS OTP"}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="md"
              fullWidth
              onClick={() => {
                setShowForgotModal(false);
                setResetSuccess("");
              }}
            >
              Close
            </Button>
          )}
        </div>
      </AccessibleDialog>
    </div>
  );
}
