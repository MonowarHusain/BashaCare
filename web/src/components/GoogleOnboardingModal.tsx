"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { User } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { getBdMobileError, normalizeBdMobileInput } from "@/lib/phoneValidation";
import { UserCheck, AtSign, Phone, ArrowRight } from "lucide-react";
import { AccessibleDialog } from "@/components/ui/AccessibleDialog";
import { FormField, oeInputClass } from "@/components/ui/FormField";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Button } from "@/components/ui/Button";

interface GoogleOnboardingModalProps {
  user: User;
  isOpen: boolean;
  onComplete: () => void;
  onCancel: () => void;
}

export default function GoogleOnboardingModal({
  user,
  isOpen,
  onComplete,
  onCancel,
}: GoogleOnboardingModalProps) {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const { lang, t } = useI18n();

  // Suggest initial username from email
  const initialUsername = (
    user.email
      ? user.email.split("@")[0].replace(/[^a-z0-9_]/g, "").slice(0, 15)
      : ""
  ).toLowerCase();

  const [username, setUsername] = useState(initialUsername);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanUsername = username.toLowerCase().trim();

    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      setErrorMsg("Username must be 3-20 characters long (lowercase letters, numbers, underscores only).");
      return;
    }

    const phoneError = getBdMobileError(phone, lang, true);
    if (phoneError) {
      setErrorMsg(phoneError);
      return;
    }
    const normalizedPhone = normalizeBdMobileInput(phone);

    try {
      setLoading(true);

      // 1. Check if username is already taken
      const usernameDocRef = doc(db, "usernames", cleanUsername);
      const usernameSnap = await getDoc(usernameDocRef);

      if (usernameSnap.exists()) {
        setErrorMsg(`Username "${cleanUsername}" is already taken. Please choose another.`);
        setLoading(false);
        return;
      }

      const now = Date.now();

      // 2. Reserve username
      await setDoc(usernameDocRef, {
        username: cleanUsername,
        email: (user.email || "").toLowerCase().trim(),
        uid: user.uid,
        createdAt: now,
      });

      // 3. Create user profile in `users/{uid}` (Google accounts are pre-verified)
      await setDoc(doc(db, "users", user.uid), {
        uid: user.uid,
        username: cleanUsername,
        email: (user.email || "").toLowerCase().trim(),
        fullName: user.displayName || cleanUsername,
        phone: normalizedPhone,
        emailVerified: true,
        memberships: {},
        activeBuildingId: null,
        createdAt: now,
        updatedAt: now,
      });

      await refreshProfile();
      onComplete();
      router.push("/onboarding");
    } catch (err: unknown) {
      console.error("Google onboarding error:", err);
      setErrorMsg(err instanceof Error ? err.message : "Failed to complete setup.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AccessibleDialog
      open={isOpen}
      onClose={onCancel}
      titleId="google-onboarding-title"
      maxWidthClass="max-w-md"
    >
      <div className="p-6 sm:p-8 space-y-4">
        <div className="text-center">
          <div className="inline-flex p-3 rounded-icon bg-secondary-container text-primary mb-2">
            <UserCheck className="w-7 h-7" />
          </div>
          <h2 id="google-onboarding-title" className="text-xl font-bold text-fg">
            {t("googleOnboardingTitle")}
          </h2>
          <p className="text-xs text-fg-muted mt-1">
            {t("googleOnboardingSubtitle")}
          </p>
        </div>

        {/* User Identity Preview */}
        <div className="p-3 bg-surface-container-low border border-outline-variant rounded-xl flex items-center justify-between text-xs">
          <div className="min-w-0">
            <div className="font-bold text-fg truncate">{user.displayName || "Google Resident"}</div>
            <div className="text-fg-muted truncate">{user.email}</div>
          </div>
          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-pill bg-success/15 text-success shrink-0">
            Google Verified ✓
          </span>
        </div>

        {errorMsg && <StatusBanner variant="error" message={errorMsg} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField id="google-username" label={t("username")} required>
            <div className="relative">
              <input
                id="google-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                placeholder="e.g. monowar_husain"
                className={`${oeInputClass} pl-9 font-mono`}
              />
              <AtSign className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </FormField>

          <FormField id="google-phone" label={t("phone")} required>
            <div className="relative">
              <input
                id="google-phone"
                type="tel"
                inputMode="numeric"
                maxLength={11}
                required
                value={phone}
                onChange={(e) => setPhone(normalizeBdMobileInput(e.target.value))}
                placeholder="017XXXXXXXX"
                className={`${oeInputClass} pl-9 tabular-nums`}
              />
              <Phone className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </FormField>

          <div className="flex gap-2.5 pt-2">
            <Button type="button" variant="outline" size="md" fullWidth onClick={onCancel}>
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              loading={loading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              {t("completeProfileBtn")}
            </Button>
          </div>
        </form>
      </div>
    </AccessibleDialog>
  );
}
