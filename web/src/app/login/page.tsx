"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword, sendPasswordResetEmail, signInWithPopup, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db, googleProvider } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import Navbar from "@/components/Navbar";
import GoogleOnboardingModal from "@/components/GoogleOnboardingModal";
import { LogIn, User, Lock, Loader2, ArrowRight, ShieldCheck, KeyRound, CheckCircle } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { reloadUser, refreshProfile } = useAuth();
  const { t } = useI18n();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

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
      const message = err instanceof Error ? err.message : "Authentication failed";
      if (
        message.includes("auth/invalid-credential") ||
        message.includes("auth/wrong-password") ||
        message.includes("auth/user-not-found")
      ) {
        setErrorMsg("Invalid email/username or password. Please verify and try again.");
      } else {
        setErrorMsg(message);
      }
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
        setErrorMsg(message);
      }
    } finally {
      setGoogleLoading(false);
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
      setResetError(err instanceof Error ? err.message : "Failed to send reset email.");
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex flex-col text-zinc-900 dark:text-zinc-50">
      <Navbar />

      <main className="flex-1 flex items-center justify-center p-4 py-12">
        <div className="w-full max-w-md bg-white dark:bg-[#141417] rounded-xl border border-black/[0.08] dark:border-white/[0.08] p-7 sm:p-8 shadow-xs">
          <div className="text-center mb-6">
            <div className="inline-flex p-2.5 rounded-xl bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF] mb-2.5">
              <LogIn className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50 tracking-tight">
              {t("signInTitle")}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {t("signInSubtitle")}
            </p>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-xs font-medium leading-relaxed">
              {errorMsg}
            </div>
          )}

          {/* Continue with Google Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className="w-full py-2.5 px-4 border border-black/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#1C1C21] hover:bg-zinc-50 dark:hover:bg-white/[0.06] text-zinc-800 dark:text-zinc-100 font-medium rounded-lg text-xs flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
          >
            {googleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#007AFF]" />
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
              <div className="w-full border-t border-black/[0.08] dark:border-white/[0.08]" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase">
              <span className="bg-white dark:bg-[#141417] px-2.5 text-zinc-400 font-medium">
                {t("orDivider")}
              </span>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {/* Email or Username */}
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                {t("identifierLabel")} *
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t("identifierPlaceholder")}
                  className="w-full px-3 py-2 pl-9 bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.1] dark:border-white/[0.1] rounded-lg text-sm text-zinc-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF]/40 focus:outline-none"
                />
                <User className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t("passwordLabel")} *
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-xs text-[#007AFF] hover:underline font-medium"
                >
                  {t("forgotPassword")}
                </button>
              </div>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("passwordPlaceholder")}
                  className="w-full px-3 py-2 pl-9 bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.1] dark:border-white/[0.1] rounded-lg text-sm text-zinc-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF]/40 focus:outline-none"
                />
                <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full mt-2 py-2.5 bg-[#007AFF] hover:bg-[#0066D6] text-white font-semibold rounded-lg text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{t("navLogin")}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {t("dontHaveAccount")}{" "}
            <Link href="/register" className="font-semibold text-[#007AFF] hover:underline">
              {t("registerHere")}
            </Link>
          </div>

          <div className="mt-6 pt-4 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-center gap-1.5 text-[11px] text-zinc-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Role-Protected Access • Firebase Auth Security</span>
          </div>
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
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#141417] rounded-xl shadow-2xl p-6 border border-black/[0.08] dark:border-white/[0.08]">
            <div className="text-center mb-4">
              <div className="inline-flex p-2.5 rounded-xl bg-[#007AFF]/10 text-[#007AFF] mb-2">
                <KeyRound className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">{t("forgotPassword")}</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Enter your registered email or username to receive a password reset link.
              </p>
            </div>

            {resetError && (
              <div className="mb-3 p-3 rounded-lg bg-red-500/10 text-red-700 dark:text-red-300 text-xs font-medium">
                {resetError}
              </div>
            )}
            {resetSuccess && (
              <div className="mb-3 p-3 rounded-lg bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-start gap-1.5">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{resetSuccess}</span>
              </div>
            )}

            {!resetSuccess ? (
              <form onSubmit={handlePasswordReset} className="space-y-3">
                <input
                  type="text"
                  required
                  value={resetIdentifier}
                  onChange={(e) => setResetIdentifier(e.target.value)}
                  placeholder="Username or email address"
                  className="w-full px-3 py-2 bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.1] dark:border-white/[0.1] rounded-lg text-sm text-zinc-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF]/40 focus:outline-none"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotModal(false);
                      setResetError("");
                      setResetSuccess("");
                    }}
                    className="flex-1 py-2 border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-lg"
                  >
                    {t("cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="flex-1 py-2 bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold rounded-lg disabled:opacity-50 flex items-center justify-center gap-1"
                  >
                    {resetLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Send Link"}
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowForgotModal(false);
                  setResetSuccess("");
                }}
                className="w-full py-2 bg-[#007AFF] text-white text-xs font-semibold rounded-lg"
              >
                Close
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
