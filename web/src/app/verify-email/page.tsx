"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { sendEmailVerification } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import Navbar from "@/components/Navbar";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Button } from "@/components/ui/Button";
import { MailCheck, RotateCw, LogOut, ArrowRight, Loader2 } from "lucide-react";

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
    <div className="min-h-screen bg-background flex flex-col text-fg">
      <Navbar />

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-surface-container-lowest rounded-card shadow-sm border border-outline-variant p-7 sm:p-8 text-center">
          <div className="inline-flex p-4 rounded-icon bg-secondary-container text-primary mb-4">
            <MailCheck className="w-10 h-10" />
          </div>

          <h1 className="text-2xl font-bold text-fg tracking-tight">
            {t("verifyEmailTitle")}
          </h1>
          <p className="text-xs text-fg-muted mt-1 font-medium">
            {t("verifyEmailSubtitle")}
          </p>

          <p className="text-xs text-fg-muted mt-4 leading-relaxed">
            {t("verifyEmailNotice")} <br />
            <strong className="text-fg text-sm font-bold block mt-1 break-all">
              {queryEmail || "your email address"}
            </strong>
          </p>

          {statusMsg && (
            <div className="mt-4 text-left">
              <StatusBanner
                variant={
                  statusMsg.type === "success"
                    ? "success"
                    : statusMsg.type === "error"
                    ? "error"
                    : "info"
                }
                message={statusMsg.text}
              />
            </div>
          )}

          <div className="mt-6 space-y-3">
            {/* Primary Check Button */}
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              loading={checking}
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={handleCheckVerification}
            >
              {t("btnIHaveVerified")}
            </Button>

            {/* Resend Link Button */}
            <Button
              type="button"
              variant="outline"
              size="md"
              fullWidth
              disabled={resending || cooldown > 0}
              loading={resending}
              leftIcon={<RotateCw className="w-4 h-4" />}
              onClick={handleResendLink}
            >
              {cooldown > 0
                ? `Resend link available in ${cooldown}s`
                : t("btnResendLink")}
            </Button>
          </div>

          <div className="mt-6 pt-4 border-t border-outline-variant flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-touch text-fg-muted hover:text-fg flex items-center gap-1.5 font-medium"
            >
              <LogOut className="w-4 h-4" />
              <span>{t("useDifferentAccount")}</span>
            </button>
            <span className="text-fg-muted font-mono text-[11px]">Firebase Auth</span>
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
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
