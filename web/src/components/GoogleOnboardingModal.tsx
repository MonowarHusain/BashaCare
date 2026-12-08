"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { User } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { getBdMobileError, normalizeBdMobileInput } from "@/lib/phoneValidation";
import { UserCheck, AtSign, Phone, Loader2, ArrowRight } from "lucide-react";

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
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 sm:p-8 border border-slate-200">
        <div className="text-center mb-5">
          <div className="inline-flex p-3 rounded-2xl bg-sky-100 text-sky-800 mb-2 shadow-sm">
            <UserCheck className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black text-slate-900">
            {t("googleOnboardingTitle")}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {t("googleOnboardingSubtitle")}
          </p>
        </div>

        {/* User Identity Preview */}
        <div className="mb-4 p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs">
          <div>
            <div className="font-bold text-slate-900">{user.displayName || "Google Resident"}</div>
            <div className="text-slate-500">{user.email}</div>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
            Google Verified ✓
          </span>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Username */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t("username")} *
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                placeholder="e.g. monowar_husain"
                className="w-full px-3 py-2.5 pl-9 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none font-mono"
              />
              <AtSign className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            </div>
          </div>

          {/* Phone */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t("phone")} *
            </label>
            <div className="relative">
              <input
                type="tel"
                inputMode="numeric"
                maxLength={11}
                required
                value={phone}
                onChange={(e) => setPhone(normalizeBdMobileInput(e.target.value))}
                placeholder="017XXXXXXXX"
                className="w-full px-3 py-2.5 pl-9 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
              />
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-sm transition-all"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{t("completeProfileBtn")}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
