"use client";

import React, { useEffect, useState } from "react";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "firebase/auth";
import { doc, updateDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useToast } from "@/components/ToastProvider";
import { getBdMobileError, normalizeBdMobileInput } from "@/lib/phoneValidation";
import { AccessibleDialog, DialogCloseButton } from "@/components/ui/AccessibleDialog";
import { FormField, oeInputClass } from "@/components/ui/FormField";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Button } from "@/components/ui/Button";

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
    <AccessibleDialog
      open={open}
      onClose={onClose}
      titleId="edit-profile-title"
      maxWidthClass="max-w-md"
    >
      <div className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-2">
        <h3 id="edit-profile-title" className="text-base font-bold text-fg">
          {lang === "bn" ? "প্রোফাইল সম্পাদনা" : "Edit Profile"}
        </h3>
        <DialogCloseButton onClick={onClose} />
      </div>
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <FormField id="edit-profile-name" label="Full Name" required>
          <input
            id="edit-profile-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={oeInputClass}
          />
        </FormField>
        <FormField id="edit-profile-phone" label="Phone Number">
          <input
            id="edit-profile-phone"
            type="tel"
            inputMode="numeric"
            maxLength={11}
            value={phone}
            onChange={(e) => setPhone(normalizeBdMobileInput(e.target.value))}
            placeholder="017XXXXXXXX"
            className={`${oeInputClass} tabular-nums`}
          />
        </FormField>
        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" size="md" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button type="submit" variant="primary" size="md" loading={saving}>
            Save Changes
          </Button>
        </div>
      </form>
    </AccessibleDialog>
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
    <AccessibleDialog
      open={open}
      onClose={onClose}
      titleId="change-password-title"
      maxWidthClass="max-w-md"
    >
      <div className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-2">
        <h3 id="change-password-title" className="text-base font-bold text-fg">
          {lang === "bn" ? "পাসওয়ার্ড পরিবর্তন" : "Change Password"}
        </h3>
        <DialogCloseButton onClick={onClose} />
      </div>
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        {error && <StatusBanner variant="error" message={error} />}
        <FormField id="cp-current" label="Current Password" required>
          <input
            id="cp-current"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className={oeInputClass}
          />
        </FormField>
        <FormField id="cp-new" label="New Password (min 8 chars)" required>
          <input
            id="cp-new"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className={oeInputClass}
          />
        </FormField>
        <FormField id="cp-confirm" label="Confirm New Password" required>
          <input
            id="cp-confirm"
            type="password"
            required
            minLength={8}
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            className={oeInputClass}
          />
        </FormField>
        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" size="md" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button type="submit" variant="primary" size="md" loading={changing}>
            Update Password
          </Button>
        </div>
      </form>
    </AccessibleDialog>
  );
}
