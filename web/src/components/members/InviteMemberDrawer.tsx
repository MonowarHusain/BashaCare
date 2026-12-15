"use client";

import React, { useEffect, useState } from "react";
import { User } from "firebase/auth";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { getBdMobileError, normalizeBdMobileInput } from "@/lib/phoneValidation";
import {
  AlertTriangle,
  GitMerge,
  Mail,
  Phone,
  UserPlus,
} from "lucide-react";
import { AccessibleDialog, DialogCloseButton } from "@/components/ui/AccessibleDialog";
import { FormField, oeInputClass } from "@/components/ui/FormField";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Button } from "@/components/ui/Button";

export interface ExistingInviteUser {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  existingRoleInBuilding: string | null;
  existingFlatsInBuilding: string[];
  hasOtherBuildings: boolean;
}

interface InviteMemberDrawerProps {
  open: boolean;
  onClose: () => void;
  activeBuildingId: string;
  user: User;
  isAdmin: boolean;
  cancelLabel: string;
  onSuccessBanner: (message: string) => void;
}

export default function InviteMemberDrawer({
  open,
  onClose,
  activeBuildingId,
  user,
  isAdmin,
  cancelLabel,
  onSuccessBanner,
}: InviteMemberDrawerProps) {
  const { lang } = usePreferences();
  const { toast } = useToast();

  const [inviteEmail, setInviteEmail] = useState("");
  const [invitePhone, setInvitePhone] = useState("");
  const [inviteTempName, setInviteTempName] = useState("");
  const [inviteRole, setInviteRole] = useState<"owner" | "tenant" | "manager" | "admin">("owner");
  const [inviteFlatId, setInviteFlatId] = useState("");
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [conflictUser, setConflictUser] = useState<ExistingInviteUser | null>(null);

  useEffect(() => {
    if (!open) return;
    setInviteEmail("");
    setInvitePhone("");
    setInviteTempName("");
    setInviteRole("owner");
    setInviteFlatId("");
    setInviteError(null);
    setConflictUser(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const submitInvite = async (mergeExisting: boolean) => {
    if (!activeBuildingId || !user) return;
    setInviteError(null);
    if (!mergeExisting) {
      setConflictUser(null);
    }

    const cleanEmail = inviteEmail.trim().toLowerCase();
    const cleanPhone = invitePhone.trim();
    const cleanName = inviteTempName.trim();
    const cleanFlat = inviteFlatId.trim().toUpperCase();
    const requiresFlat = inviteRole === "owner" || inviteRole === "tenant";

    if (!cleanName) {
      setInviteError("Temporary Name is required.");
      return;
    }
    if (!cleanEmail && !cleanPhone) {
      setInviteError(
        lang === "bn"
          ? "ইমেইল অথবা ১১ সংখ্যার মোবাইল নম্বর দিন।"
          : "Provide either an Email Address or an 11-digit Mobile Number."
      );
      return;
    }
    const phoneErr = getBdMobileError(cleanPhone, lang, false);
    if (phoneErr) {
      setInviteError(phoneErr);
      return;
    }
    const normalizedPhone = cleanPhone ? normalizeBdMobileInput(cleanPhone) : "";
    if (requiresFlat && !cleanFlat) {
      setInviteError("Fixed Flat Number is required for Owner and Tenant invites.");
      return;
    }

    try {
      setInviteSubmitting(true);
      const token = await user.getIdToken();
      const res = await fetch("/api/invite-member", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          buildingId: activeBuildingId,
          ...(cleanEmail ? { email: cleanEmail } : {}),
          ...(normalizedPhone ? { phone: normalizedPhone } : {}),
          tempName: cleanName,
          role: inviteRole,
          flatId:
            cleanFlat ||
            (inviteRole === "manager" || inviteRole === "admin" ? "Office" : ""),
          mergeExisting,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (
        res.status === 409 &&
        (data?.code === "EMAIL_ALREADY_REGISTERED" || data?.code === "PHONE_ALREADY_REGISTERED")
      ) {
        setConflictUser(data.existingUser as ExistingInviteUser);
        return;
      }

      if (!res.ok) {
        setInviteError(data?.error || data?.message || "Failed to send invite.");
        return;
      }

      const targetFlatLabel = cleanFlat || "Office";
      const msg = cleanEmail
        ? data?.status === "merged"
          ? `Flat ${targetFlatLabel} merged and notification email sent to ${cleanEmail}`
          : `Invite email sent to ${cleanEmail} with temporary password`
        : data?.status === "merged"
        ? `Flat ${targetFlatLabel} linked to ${normalizedPhone}${data?.smsSent ? " & SMS alert sent" : ""}`
        : `Member added (${normalizedPhone})${data?.smsSent ? " & welcome SMS sent" : " — ready for Mobile OTP login"}`;

      onSuccessBanner(msg);
      toast.success(msg);
      setConflictUser(null);
      onClose();
    } catch (err: unknown) {
      setInviteError(
        err instanceof Error ? err.message : "Network error while inviting member."
      );
    } finally {
      setInviteSubmitting(false);
    }
  };

  return (
    <AccessibleDialog
      open={open}
      onClose={onClose}
      titleId="invite-member-title"
      variant="drawer"
      maxWidthClass="max-w-[480px]"
    >
      <div className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-icon bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <UserPlus className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 id="invite-member-title" className="text-base font-bold text-fg truncate">
              {lang === "bn" ? "সদস্য আমন্ত্রণ ও ফ্ল্যাট মার্জ" : "Invite & Merge Member"}
            </h3>
            <p className="text-xs text-fg-muted">
              Invite via email or 11-digit BD mobile (Mobile OTP login)
            </p>
          </div>
        </div>
        <DialogCloseButton onClick={onClose} />
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {inviteError && <StatusBanner variant="error" message={inviteError} />}

        {conflictUser && (
          <div className="p-4 rounded-card bg-warning/10 border border-warning/30 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
              <div className="text-xs space-y-1 text-fg">
                <div className="font-semibold">Account already exists on BashaCare</div>
                <p className="text-fg-muted">
                  <strong className="text-fg">{conflictUser.fullName || conflictUser.email || conflictUser.phone}</strong> (
                  {conflictUser.email || conflictUser.phone})
                </p>
                <p className="text-fg-muted">
                  Existing flats in this building:{" "}
                  <strong className="font-mono text-fg">
                    {conflictUser.existingFlatsInBuilding.length > 0
                      ? conflictUser.existingFlatsInBuilding.join(", ")
                      : "None yet"}
                  </strong>
                  {conflictUser.existingRoleInBuilding
                    ? ` (${conflictUser.existingRoleInBuilding})`
                    : ""}
                </p>
                {conflictUser.hasOtherBuildings && (
                  <p className="text-[11px] text-warning font-medium">
                    Also belongs to another building on BashaCare.
                  </p>
                )}
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="md"
              fullWidth
              loading={inviteSubmitting}
              leftIcon={<GitMerge className="w-4 h-4" />}
              onClick={() => submitInvite(true)}
            >
              Merge Flat {(inviteFlatId.trim() || "Office").toUpperCase()} with Existing Account
            </Button>
          </div>
        )}

        <form
          id="invite-member-form"
          onSubmit={(e) => {
            e.preventDefault();
            submitInvite(false);
          }}
          className="space-y-4"
        >
          <FormField
            id="invite-email"
            label={lang === "bn" ? "ইমেইল (মোবাইল দিলে ঐচ্ছিক)" : "Email (Optional if mobile provided)"}
          >
            <input
              id="invite-email"
              type="email"
              value={inviteEmail}
              onChange={(e) => {
                setInviteEmail(e.target.value);
                setConflictUser(null);
              }}
              placeholder="resident@example.com"
              className={oeInputClass}
            />
          </FormField>

          <FormField
            id="invite-phone"
            label={lang === "bn" ? "১১ সংখ্যার মোবাইল নম্বর (বাংলাদেশ)" : "Mobile Number (11-digit BD)"}
            hint={
              lang === "bn"
                ? "ইমেইল না থাকলে বাসিন্দারা মোবাইল ওটিপি দিয়ে সরাসরি লগইন করতে পারবেন।"
                : "Residents without email can sign in directly with Mobile OTP."
            }
          >
            <div className="relative">
              <input
                id="invite-phone"
                type="tel"
                inputMode="numeric"
                maxLength={11}
                value={invitePhone}
                onChange={(e) => {
                  setInvitePhone(normalizeBdMobileInput(e.target.value));
                  setConflictUser(null);
                }}
                placeholder="017XXXXXXXX"
                className={`${oeInputClass} pl-9 tabular-nums`}
              />
              <Phone className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </FormField>

          <FormField id="invite-temp-name" label="Temporary Full Name" required>
            <input
              id="invite-temp-name"
              type="text"
              required
              value={inviteTempName}
              onChange={(e) => setInviteTempName(e.target.value)}
              placeholder="e.g. Rahim Uddin"
              className={oeInputClass}
            />
          </FormField>

          <div>
            <span className="block text-xs font-semibold text-fg mb-1.5">
              Assigned Role <span className="text-danger">*</span>
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                isAdmin
                  ? (["owner", "tenant", "manager", "admin"] as const)
                  : (["owner", "tenant"] as const)
              ).map((roleOption) => (
                <button
                  key={roleOption}
                  type="button"
                  onClick={() => setInviteRole(roleOption)}
                  className={`min-h-touch py-2 px-3 rounded-button text-xs font-semibold border capitalize transition-colors ${
                    inviteRole === roleOption
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-outline-variant bg-surface-container-low text-fg-muted hover:text-fg"
                  }`}
                >
                  {roleOption}
                </button>
              ))}
            </div>
          </div>

          <FormField
            id="invite-flat-id"
            label={`Fixed Flat Number${
              inviteRole === "owner" || inviteRole === "tenant"
                ? ""
                : " (Optional — defaults to Office)"
            }`}
            required={inviteRole === "owner" || inviteRole === "tenant"}
          >
            <input
              id="invite-flat-id"
              type="text"
              required={inviteRole === "owner" || inviteRole === "tenant"}
              value={inviteFlatId}
              onChange={(e) => setInviteFlatId(e.target.value)}
              placeholder={
                inviteRole === "owner" || inviteRole === "tenant" ? "e.g. 4B" : "Office"
              }
              className={`${oeInputClass} uppercase font-semibold tracking-wider`}
            />
          </FormField>
        </form>
      </div>

      <div className="px-5 py-3.5 border-t border-outline-variant flex items-center justify-end gap-2.5 bg-surface-container-low shrink-0">
        <Button type="button" variant="outline" size="md" onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button
          type="submit"
          form="invite-member-form"
          variant="primary"
          size="md"
          loading={inviteSubmitting}
          leftIcon={<Mail className="w-4 h-4" />}
        >
          {lang === "bn" ? "আমন্ত্রণ পাঠান" : "Send Invite"}
        </Button>
      </div>
    </AccessibleDialog>
  );
}
