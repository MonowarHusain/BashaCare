"use client";

import React, { useEffect, useState } from "react";
import { User } from "firebase/auth";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { getBdMobileError, normalizeBdMobileInput } from "@/lib/phoneValidation";
import {
  AlertCircle,
  AlertTriangle,
  GitMerge,
  Loader2,
  Mail,
  Phone,
  UserPlus,
  X,
} from "lucide-react";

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
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-[480px] h-full bg-white dark:bg-[#141417] border-l border-black/[0.08] dark:border-white/[0.08] flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#007AFF]/10 text-[#007AFF] flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === "bn" ? "সদস্য আমন্ত্রণ ও ফ্ল্যাট মার্জ" : "Invite & Merge Member"}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Invite via email or 11-digit BD mobile (Mobile OTP login)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {inviteError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-xs font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{inviteError}</span>
            </div>
          )}

          {conflictUser && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1 text-amber-950 dark:text-amber-100">
                  <div className="font-semibold">Account already exists on BashaCare</div>
                  <p className="text-amber-800 dark:text-amber-200">
                    <strong>{conflictUser.fullName || conflictUser.email || conflictUser.phone}</strong> (
                    {conflictUser.email || conflictUser.phone})
                  </p>
                  <p className="text-amber-800 dark:text-amber-200">
                    Existing flats in this building:{" "}
                    <strong className="font-mono">
                      {conflictUser.existingFlatsInBuilding.length > 0
                        ? conflictUser.existingFlatsInBuilding.join(", ")
                        : "None yet"}
                    </strong>
                    {conflictUser.existingRoleInBuilding
                      ? ` (${conflictUser.existingRoleInBuilding})`
                      : ""}
                  </p>
                  {conflictUser.hasOtherBuildings && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      Also belongs to another building on BashaCare.
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={inviteSubmitting}
                onClick={() => submitInvite(true)}
                className="w-full py-2.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {inviteSubmitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <>
                    <GitMerge className="w-3.5 h-3.5" />
                    <span>
                      Merge Flat {(inviteFlatId.trim() || "Office").toUpperCase()} with Existing Account
                    </span>
                  </>
                )}
              </button>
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
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {lang === "bn"
                  ? "ইমেইল (মোবাইল দিলে ঐচ্ছিক)"
                  : "Email (Optional if mobile provided)"}
              </label>
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => {
                  setInviteEmail(e.target.value);
                  setConflictUser(null);
                }}
                placeholder="resident@example.com"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {lang === "bn"
                  ? "১১ সংখ্যার মোবাইল নম্বর (বাংলাদেশ)"
                  : "Mobile Number (11-digit BD)"}
              </label>
              <div className="relative">
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  value={invitePhone}
                  onChange={(e) => {
                    setInvitePhone(normalizeBdMobileInput(e.target.value));
                    setConflictUser(null);
                  }}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3 py-2 pl-8 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                />
                <Phone className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
              </div>
              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                {lang === "bn"
                  ? "ইমেইল না থাকলে বাসিন্দারা মোবাইল ওটিপি দিয়ে সরাসরি লগইন করতে পারবেন।"
                  : "Residents without email can sign in directly with Mobile OTP."}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Temporary Full Name *
              </label>
              <input
                type="text"
                required
                value={inviteTempName}
                onChange={(e) => setInviteTempName(e.target.value)}
                placeholder="e.g. Rahim Uddin"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Assigned Role *
              </label>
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
                    className={`py-2 px-3 rounded-lg text-xs font-medium border capitalize transition-colors ${
                      inviteRole === roleOption
                        ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF]"
                        : "border-black/[0.08] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                    }`}
                  >
                    {roleOption}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Fixed Flat Number{" "}
                {inviteRole === "owner" || inviteRole === "tenant"
                  ? "*"
                  : "(Optional — defaults to Office)"}
              </label>
              <input
                type="text"
                required={inviteRole === "owner" || inviteRole === "tenant"}
                value={inviteFlatId}
                onChange={(e) => setInviteFlatId(e.target.value)}
                placeholder={
                  inviteRole === "owner" || inviteRole === "tenant" ? "e.g. 4B" : "Office"
                }
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 uppercase font-semibold tracking-wider focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
              />
            </div>
          </form>
        </div>

        <div className="px-5 py-3.5 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-end gap-2 bg-[#FBFBFD] dark:bg-[#18181C]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            form="invite-member-form"
            disabled={inviteSubmitting}
            className="px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {inviteSubmitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <>
                <Mail className="w-3.5 h-3.5" />
                <span>{lang === "bn" ? "আমন্ত্রণ পাঠান" : "Send Invite"}</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </div>
  );
}
