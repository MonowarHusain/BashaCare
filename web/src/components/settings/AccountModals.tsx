"use client";

import React, { useEffect, useState } from "react";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "firebase/auth";
import { doc, updateDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useToast } from "@/components/ToastProvider";
import { getBdMobileError, normalizeBdMobileInput } from "@/lib/phoneValidation";
import { Loader2, X } from "lucide-react";

interface EditProfileModalProps {
  open: boolean;
  onClose: () => void;
  userUid: string;
  initialFullName: string;
  initialPhone: string;
  lang: "en" | "bn";
  cancelLabel: string;
  onSaved: () => Promise<unknown>;
}

export function EditProfileModal({
  open,
  onClose,
  userUid,
  initialFullName,
  initialPhone,
  lang,
  cancelLabel,
  onSaved,
}: EditProfileModalProps) {
  const { toast } = useToast();
  const [fullName, setFullName] = useState(initialFullName);
  const [phone, setPhone] = useState(initialPhone);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setFullName(initialFullName);
      setPhone(initialPhone);
    }
  }, [open, initialFullName, initialPhone]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    if (!cleanName) {
      toast.error("Full name cannot be empty.");
      return;
    }
    const phoneError = getBdMobileError(cleanPhone, lang, false);
    if (phoneError) {
      toast.error(phoneError);
      return;
    }
    const normalizedPhone = cleanPhone ? normalizeBdMobileInput(cleanPhone) : "";

    try {
      setSaving(true);
      await updateDoc(doc(db, "users", userUid), {
        fullName: cleanName,
        phone: normalizedPhone,
        updatedAt: Date.now(),
      });
      await onSaved();
      toast.success(lang === "bn" ? "প্রোফাইল আপডেট হয়েছে।" : "Profile updated.");
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            {lang === "bn" ? "প্রোফাইল সম্পাদনা" : "Edit Profile"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Phone Number
            </label>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={11}
              value={phone}
              onChange={(e) => setPhone(normalizeBdMobileInput(e.target.value))}
              placeholder="017XXXXXXXX"
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300"
            >
              {cancelLabel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
  lang: "en" | "bn";
  cancelLabel: string;
}

export function ChangePasswordModal({
  open,
  onClose,
  lang,
  cancelLabel,
}: ChangePasswordModalProps) {
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    if (open) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changing) return;
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) return;
    setError(null);

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError("New passwords do not match.");
      return;
    }

    try {
      setChanging(true);
      const cred = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, cred);
      await updatePassword(currentUser, newPassword);
      toast.success(
        lang === "bn" ? "পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।" : "Password updated successfully."
      );
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update password.";
      setError(
        msg.includes("wrong-password") || msg.includes("invalid-credential")
          ? "Current password is incorrect."
          : msg
      );
    } finally {
      setChanging(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            {lang === "bn" ? "পাসওয়ার্ড পরিবর্তন" : "Change Password"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-xs">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Current Password *
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              New Password (min 8 chars) *
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Confirm New Password *
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300"
            >
              {cancelLabel}
            </button>
            <button
              type="submit"
              disabled={changing}
              className="px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {changing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Update Password</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
