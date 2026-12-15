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
import { FormField, oeInputClass } from "@/components/ui/FormField";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Button } from "@/components/ui/Button";
import {
  Building2,
  KeyRound,
  Loader2,
  Lock,
  Phone,
  ShieldCheck,
  User,
  AtSign,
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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col text-fg">
      <Navbar />

      <main className="flex-1 flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-lg bg-surface-container-lowest rounded-card border border-outline-variant p-6 sm:p-8 shadow-sm space-y-5">
          <div className="text-center">
            <div className="inline-flex p-3 rounded-icon bg-secondary-container text-primary mb-2">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-fg tracking-tight">
              Set Password &amp; Complete Profile
            </h1>
            <p className="text-xs text-fg-muted mt-1">
              First-login security step • নতুন পাসওয়ার্ড ও আপনার তথ্য সেট করুন
            </p>
          </div>

          {/* Read-only Assignment Badge */}
          <div className="p-3.5 rounded-xl bg-secondary-container/60 border border-outline-variant flex items-center gap-3">
            <Building2 className="w-5 h-5 text-primary shrink-0" />
            <div className="text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                Assigned Workspace (Fixed by Admin)
              </div>
              <div className="font-semibold text-fg text-sm mt-0.5">
                {activeMembership?.buildingName || "Building"} • {roleLabel} • Flat {flatsLabel}
              </div>
            </div>
          </div>

          {errorMsg && <StatusBanner variant="error" message={errorMsg} />}

          {successMsg && <StatusBanner variant="success" message={successMsg} />}

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField id="cp-full-name" label="Full Name" required>
              <div className="relative">
                <input
                  id="cp-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className={`${oeInputClass} pl-9`}
                />
                <User className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </FormField>

            <FormField
              id="cp-phone"
              label={`Mobile Phone Number${isPhoneOtpAccount ? " (Verified via OTP)" : ""}`}
              required
            >
              <div className="relative">
                <input
                  id="cp-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  required
                  readOnly={isPhoneOtpAccount}
                  disabled={isPhoneOtpAccount}
                  value={phone}
                  onChange={(e) => setPhone(normalizeBdMobileInput(e.target.value))}
                  placeholder="017XXXXXXXX"
                  className={`${oeInputClass} pl-9 tabular-nums disabled:opacity-70`}
                />
                <Phone className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </FormField>

            <FormField id="cp-username" label="Username (Optional • a-z, 0-9, _)">
              <div className="relative">
                <input
                  id="cp-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. rahim_4b"
                  className={`${oeInputClass} pl-9`}
                />
                <AtSign className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </FormField>

            {!isPhoneOtpAccount && (
              <div className="pt-3 border-t border-outline-variant space-y-3.5">
                <FormField id="cp-new-password" label="New Password (min 8 characters)" required>
                  <div className="relative">
                    <input
                      id="cp-new-password"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      className={`${oeInputClass} pl-9`}
                    />
                    <Lock className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </FormField>

                <FormField id="cp-confirm-password" label="Confirm New Password" required>
                  <div className="relative">
                    <input
                      id="cp-confirm-password"
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className={`${oeInputClass} pl-9`}
                    />
                    <Lock className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </FormField>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              leftIcon={<ShieldCheck className="w-4 h-4" />}
            >
              {isPhoneOtpAccount
                ? "Save Profile & Enter Dashboard"
                : "Save Password & Enter Dashboard"}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
