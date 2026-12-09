"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { updatePassword, updateProfile } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { getAssignedFlats, useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { getFriendlyAuthError } from "@/lib/authErrors";
import { getBdMobileError, normalizeBdMobileInput } from "@/lib/phoneValidation";
import Navbar from "@/components/Navbar";
import {
  Building2,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Phone,
  ShieldCheck,
  User,
  AtSign,
  AlertCircle,
} from "lucide-react";

export default function CompleteProfilePage() {
  const router = useRouter();
  const { user, profile, activeMembership, loading: authLoading, refreshProfile } = useAuth();
  const { lang } = useI18n();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [username, setUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [initialized, setInitialized] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const isPhoneOtpAccount = Boolean(
    profile?.authMethod === "phone_otp" || (!user?.email && !profile?.email)
  );
  const needsPhoneProfileName =
    isPhoneOtpAccount &&
    (!profile?.fullName?.trim() ||
      profile.fullName.trim() === profile.phone ||
      profile.profileCompleted === false);

  useEffect(() => {
    if (profile && !initialized) {
      const initialName =
        profile.fullName && profile.fullName !== profile.phone ? profile.fullName : "";
      setFullName(initialName);
      setPhone(profile.phone || "");
      setUsername(profile.username || "");
      setInitialized(true);
    }
  }, [profile, initialized]);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.replace("/login");
      } else if (profile && profile.mustChangePassword !== true && !needsPhoneProfileName) {
        if (!activeMembership || activeMembership.status !== "approved") {
          router.replace("/onboarding");
        } else {
          router.replace("/dashboard");
        }
      }
    }
  }, [authLoading, user, profile, activeMembership, needsPhoneProfileName, router]);

  const assignedFlats = getAssignedFlats(activeMembership);
  const flatsLabel = assignedFlats.length > 0 ? assignedFlats.join(", ") : activeMembership?.flatId || "—";
  const roleLabel =
    activeMembership?.role === "admin"
      ? "Admin"
      : activeMembership?.role === "manager"
      ? "Manager"
      : activeMembership?.role === "owner"
      ? "Owner"
      : "Tenant";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg("");
    setSuccessMsg("");

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanUsername = username.trim().toLowerCase();

    if (!cleanName) {
      setErrorMsg("Full name is required.");
      return;
    }
    const phoneError = getBdMobileError(cleanPhone, lang, true);
    if (phoneError) {
      setErrorMsg(phoneError);
      return;
    }
    const normalizedPhone = normalizeBdMobileInput(cleanPhone);
    if (cleanUsername && !/^[a-z0-9_]+$/.test(cleanUsername)) {
      setErrorMsg("Username can only contain lowercase letters, numbers, and underscores.");
      return;
    }
    if (!isPhoneOtpAccount && newPassword.length < 8) {
      setErrorMsg("New password must be at least 8 characters long.");
      return;
    }
    if (!isPhoneOtpAccount && newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match. Please re-enter carefully.");
      return;
    }
    if (!auth.currentUser || !user) {
      setErrorMsg("No active session found. Please sign in again.");
      return;
    }

    try {
      setSubmitting(true);

      // 1. Validate optional username availability before mutating profile/password
      let shouldCreateUsernameDoc = false;
      if (cleanUsername) {
        const usernameRef = doc(db, "usernames", cleanUsername);
        const usernameSnap = await getDoc(usernameRef);
        if (usernameSnap.exists()) {
          const existingOwner = usernameSnap.data()?.uid;
          if (existingOwner && existingOwner !== user.uid) {
            setErrorMsg(`Username "${cleanUsername}" is already taken. Please choose another or leave blank.`);
            setSubmitting(false);
            return;
          }
        } else {
          shouldCreateUsernameDoc = true;
        }
      }

      // 2. Update Firebase Auth password (email-invited users) & displayName
      if (!isPhoneOtpAccount) {
        await updatePassword(auth.currentUser, newPassword);
      }
      await updateProfile(auth.currentUser, { displayName: cleanName }).catch(() => undefined);

      // 3. Reserve username if provided and unused
      if (shouldCreateUsernameDoc && cleanUsername) {
        await setDoc(doc(db, "usernames", cleanUsername), {
          email: user.email || profile?.email || "",
          uid: user.uid,
        });
      }

      // 4. Update Firestore users/{uid}
      const updatePayload: Record<string, unknown> = {
        fullName: cleanName,
        phone: normalizedPhone,
        mustChangePassword: false,
        profileCompleted: true,
        updatedAt: Date.now(),
      };
      if (cleanUsername) {
        updatePayload.username = cleanUsername;
      }

      await updateDoc(doc(db, "users", user.uid), updatePayload);
      await refreshProfile();

      setSuccessMsg(
        isPhoneOtpAccount
          ? "Profile completed! Redirecting to dashboard..."
          : "Password updated & profile completed! Redirecting to dashboard..."
      );
      router.replace("/dashboard");
    } catch (err: unknown) {
      console.error("Complete profile error:", err);
      setErrorMsg(getFriendlyAuthError(err, lang));
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || !user || !profile) {
    return (
      <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#007AFF]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex flex-col text-zinc-900 dark:text-zinc-50">
      <Navbar />

      <main className="flex-1 flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-lg bg-white dark:bg-[#141417] rounded-xl border border-black/[0.08] dark:border-white/[0.08] p-6 sm:p-8 shadow-xs">
          <div className="text-center mb-5">
            <div className="inline-flex p-2.5 rounded-xl bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF] mb-2">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50 tracking-tight">
              Set Password &amp; Complete Profile
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              First-login security step • নতুন পাসওয়ার্ড ও আপনার তথ্য সেট করুন
            </p>
          </div>

          {/* Read-only Assignment Badge */}
          <div className="mb-5 p-3.5 rounded-xl bg-[#007AFF]/5 border border-[#007AFF]/20 flex items-center gap-3">
            <Building2 className="w-5 h-5 text-[#007AFF] shrink-0" />
            <div className="text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#007AFF]">
                Assigned Workspace (Fixed by Admin)
              </div>
              <div className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm mt-0.5">
                {activeMembership?.buildingName || "Building"} • {roleLabel} • Flat {flatsLabel}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-xs font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Full Name *
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-3 py-2 pl-9 bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.1] dark:border-white/[0.1] rounded-lg text-sm text-zinc-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF]/40 focus:outline-none"
                />
                <User className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Mobile Phone Number * {isPhoneOtpAccount ? "(Verified via OTP)" : ""}
              </label>
              <div className="relative">
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  required
                  readOnly={isPhoneOtpAccount}
                  disabled={isPhoneOtpAccount}
                  value={phone}
                  onChange={(e) => setPhone(normalizeBdMobileInput(e.target.value))}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3 py-2 pl-9 bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.1] dark:border-white/[0.1] rounded-lg text-sm text-zinc-900 dark:text-zinc-100 tabular-nums disabled:opacity-70 focus:ring-2 focus:ring-[#007AFF]/40 focus:outline-none"
                />
                <Phone className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Username (Optional • a-z, 0-9, _)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. rahim_4b"
                  className="w-full px-3 py-2 pl-9 bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.1] dark:border-white/[0.1] rounded-lg text-sm text-zinc-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF]/40 focus:outline-none"
                />
                <AtSign className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
              </div>
            </div>

            {!isPhoneOtpAccount && (
              <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    New Password (min 8 characters) *
                  </label>
                  <div className="relative">
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full px-3 py-2 pl-9 bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.1] dark:border-white/[0.1] rounded-lg text-sm text-zinc-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF]/40 focus:outline-none"
                    />
                    <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Confirm New Password *
                  </label>
                  <div className="relative">
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full px-3 py-2 pl-9 bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.1] dark:border-white/[0.1] rounded-lg text-sm text-zinc-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF]/40 focus:outline-none"
                    />
                    <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-[#007AFF] hover:bg-[#0066D6] text-white font-semibold rounded-lg text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {isPhoneOtpAccount
                      ? "Save Profile & Enter Dashboard"
                      : "Save Password & Enter Dashboard"}
                  </span>
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
