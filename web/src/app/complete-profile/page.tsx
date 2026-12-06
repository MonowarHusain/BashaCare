"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { updatePassword, updateProfile } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { getAssignedFlats, useAuth } from "@/context/AuthContext";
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

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [username, setUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [initialized, setInitialized] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (profile && !initialized) {
      setFullName(profile.fullName || "");
      setPhone(profile.phone || "");
      setUsername(profile.username || "");
      setInitialized(true);
    }
  }, [profile, initialized]);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.replace("/login");
      } else if (profile && profile.mustChangePassword !== true) {
        if (!activeMembership || activeMembership.status !== "approved") {
          router.replace("/onboarding");
        } else {
          router.replace("/dashboard");
        }
      }
    }
  }, [authLoading, user, profile, activeMembership, router]);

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
    setErrorMsg("");
    setSuccessMsg("");

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanUsername = username.trim().toLowerCase();

    if (!cleanName) {
      setErrorMsg("Full name is required.");
      return;
    }
    if (!cleanPhone) {
      setErrorMsg("Phone number is required.");
      return;
    }
    if (cleanUsername && !/^[a-z0-9_]+$/.test(cleanUsername)) {
      setErrorMsg("Username can only contain lowercase letters, numbers, and underscores.");
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match. Please re-enter carefully.");
      return;
    }
    if (!auth.currentUser || !user) {
      setErrorMsg("No active session found. Please sign in again.");
      return;
    }

    try {
      setSubmitting(true);

      // 1. Validate optional username availability before mutating password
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

      // 2. Update Firebase Auth password & displayName
      await updatePassword(auth.currentUser, newPassword);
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
        phone: cleanPhone,
        mustChangePassword: false,
        profileCompleted: true,
        updatedAt: Date.now(),
      };
      if (cleanUsername) {
        updatePayload.username = cleanUsername;
      }

      await updateDoc(doc(db, "users", user.uid), updatePayload);
      await refreshProfile();

      setSuccessMsg("Password updated & profile completed! Redirecting to dashboard...");
      router.replace("/dashboard");
    } catch (err: unknown) {
      console.error("Complete profile error:", err);
      const message = err instanceof Error ? err.message : "Failed to complete profile.";
      if (message.includes("auth/requires-recent-login")) {
        setErrorMsg(
          "Your login session is too old for a password update. Please Sign Out and sign back in with your temporary password."
        );
      } else {
        setErrorMsg(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || !user || !profile) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-sky-700" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
      <Navbar />

      <main className="flex-1 flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 p-6 sm:p-8">
          <div className="text-center mb-5">
            <div className="inline-flex p-3 rounded-2xl bg-sky-100 text-sky-800 mb-2 shadow-sm">
              <KeyRound className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Set Password &amp; Complete Profile
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              First-login security step • নতুন পাসওয়ার্ড ও আপনার তথ্য সেট করুন
            </p>
          </div>

          {/* Read-only Assignment Badge */}
          <div className="mb-5 p-3.5 rounded-xl bg-sky-50 border border-sky-200 flex items-center gap-3">
            <Building2 className="w-5 h-5 text-sky-800 shrink-0" />
            <div className="text-xs">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-800">
                Assigned Workspace (Fixed by Admin)
              </div>
              <div className="font-bold text-slate-900 text-sm mt-0.5">
                {activeMembership?.buildingName || "Building"} • {roleLabel} • Flat {flatsLabel}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Full Name *
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-3 py-2.5 pl-9 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Mobile Phone Number *
              </label>
              <div className="relative">
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 017XXXXXXXX"
                  className="w-full px-3 py-2.5 pl-9 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Username (Optional • a-z, 0-9, _)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. rahim_4b"
                  className="w-full px-3 py-2.5 pl-9 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
                <AtSign className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              </div>
            </div>

            <div className="pt-1 border-t border-slate-100 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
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
                    className="w-full px-3 py-2.5 pl-9 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-600 focus:outline-none"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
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
                    className="w-full px-3 py-2.5 pl-9 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-600 focus:outline-none"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-sky-700 hover:bg-sky-800 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-sky-700/25 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Save Password &amp; Enter Dashboard</span>
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
