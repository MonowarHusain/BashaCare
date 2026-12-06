"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { sendEmailVerification } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import Navbar from "@/components/Navbar";
import { MailCheck, CheckCircle2, RotateCw, LogOut, ArrowRight, AlertCircle, Loader2 } from "lucide-react";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile, activeMembership, isEmailVerified, reloadUser, logout } = useAuth();
  const { t } = useI18n();

  const queryEmail = searchParams.get("email") || user?.email || "";

  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  useEffect(() => {
    if (isEmailVerified) {
      if (profile?.mustChangePassword) {
        router.push("/complete-profile");
      } else if (!activeMembership || activeMembership.status !== "approved") {
        router.push("/onboarding");
      } else {
        router.push("/dashboard");
      }
    }
  }, [isEmailVerified, profile?.mustChangePassword, activeMembership, router]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (cooldown > 0) {
      timer = setInterval(() => setCooldown((prev) => prev - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleCheckVerification = async () => {
    setChecking(true);
    setStatusMsg(null);

    try {
      const verified = await reloadUser();
      if (verified) {
        setStatusMsg({
          type: "success",
          text: t("emailVerifiedSuccess"),
        });
        setTimeout(() => {
          if (!activeMembership || activeMembership.status !== "approved") {
            router.push("/onboarding");
          } else {
            router.push("/dashboard");
          }
        }, 1200);
      } else {
        setStatusMsg({
          type: "error",
          text: t("emailNotVerifiedError"),
        });
      }
    } catch (err: unknown) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to verify email status.",
      });
    } finally {
      setChecking(false);
    }
  };

  const handleResendLink = async () => {
    if (cooldown > 0) return;
    setResending(true);
    setStatusMsg(null);

    try {
      if (auth.currentUser) {
        await sendEmailVerification(auth.currentUser);
        setCooldown(60);
        setStatusMsg({
          type: "info",
          text: `Verification link resent to ${auth.currentUser.email}. Please check your inbox.`,
        });
      } else {
        setStatusMsg({
          type: "error",
          text: "No active session found. Please log in first to resend verification link.",
        });
      }
    } catch (err: unknown) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Could not resend email.",
      });
    } finally {
      setResending(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
      <Navbar />

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-8 text-center">
          <div className="inline-flex p-4 rounded-2xl bg-sky-100 text-sky-800 mb-4 shadow-sm">
            <MailCheck className="w-10 h-10" />
          </div>

          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {t("verifyEmailTitle")}
          </h1>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            {t("verifyEmailSubtitle")}
          </p>

          <p className="text-xs text-slate-600 mt-4 leading-relaxed">
            {t("verifyEmailNotice")} <br />
            <strong className="text-slate-900 text-sm font-bold block mt-1 break-all">
              {queryEmail || "your email address"}
            </strong>
          </p>

          {statusMsg && (
            <div
              className={`mt-4 p-3.5 rounded-xl text-xs font-semibold flex items-start gap-2 text-left ${
                statusMsg.type === "success"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : statusMsg.type === "error"
                  ? "bg-red-50 text-red-800 border border-red-200"
                  : "bg-sky-50 text-sky-800 border border-sky-200"
              }`}
            >
              {statusMsg.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <div className="mt-6 space-y-3">
            {/* Primary Check Button */}
            <button
              onClick={handleCheckVerification}
              disabled={checking}
              className="w-full py-3 bg-sky-700 hover:bg-sky-800 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-sky-700/25 disabled:opacity-50"
            >
              {checking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{t("btnIHaveVerified")}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {/* Resend Link Button */}
            <button
              onClick={handleResendLink}
              disabled={resending || cooldown > 0}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
            >
              {resending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <>
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>
                    {cooldown > 0
                      ? `Resend link available in ${cooldown}s`
                      : t("btnResendLink")}
                  </span>
                </>
              )}
            </button>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <button
              onClick={handleSignOut}
              className="text-slate-500 hover:text-slate-800 flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t("useDifferentAccount")}</span>
            </button>
            <span className="text-slate-400 font-mono text-[11px]">Firebase Auth</span>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-sky-700" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
