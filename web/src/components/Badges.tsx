"use client";

import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  CircleDot,
  Clock,
  KeyRound,
  Lock,
  Shield,
  ShieldCheck,
  Unlock,
  Wrench,
  XCircle,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

interface RoleBadgeProps {
  role: string;
  label?: string;
  showIcon?: boolean;
}

export function RoleBadge({ role, label, showIcon = true }: RoleBadgeProps) {
  const { lang } = usePreferences();
  const normalized = (role || "tenant").toLowerCase();

  const colorClass =
    normalized === "admin"
      ? "bg-tertiary-container text-on-tertiary-container border-tertiary/25"
      : normalized === "manager"
      ? "bg-warning-container text-on-warning-container border-warning/25"
      : normalized === "owner"
      ? "bg-secondary-container text-on-secondary-container border-outline-variant"
      : "bg-success-container text-on-success-container border-success/25";

  const localizedRole =
    normalized === "admin"
      ? lang === "bn"
        ? "এডমিন"
        : "Admin"
      : normalized === "manager"
      ? lang === "bn"
        ? "ম্যানেজার"
        : "Manager"
      : normalized === "owner"
      ? lang === "bn"
        ? "মালিক"
        : "Owner"
      : lang === "bn"
      ? "ভাড়াটিয়া"
      : "Tenant";

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-pill border text-[13px] font-semibold ${colorClass}`}
    >
      {showIcon && normalized === "admin" && <Shield className="w-3.5 h-3.5 shrink-0" />}
      {showIcon && normalized === "manager" && <ShieldCheck className="w-3.5 h-3.5 shrink-0" />}
      <span>{label || localizedRole}</span>
    </span>
  );
}

interface StatusBadgeProps {
  status: string;
  isLocked?: boolean;
  label?: string;
}

export function StatusBadge({ status, isLocked, label }: StatusBadgeProps) {
  const { lang } = usePreferences();
  const baseClass =
    "inline-flex items-center gap-1.5 px-3 py-1 rounded-pill border text-[13px] font-semibold whitespace-nowrap";

  if (isLocked || status === "completed" || status === "closed") {
    return (
      <span
        className={`${baseClass} bg-success-container border-success/25 text-on-success-container`}
      >
        <Lock className="w-3.5 h-3.5 shrink-0" />
        <span>{label || (lang === "bn" ? "লকড্" : "Closed")}</span>
      </span>
    );
  }
  if (status === "approved") {
    return (
      <span
        className={`${baseClass} bg-secondary-container border-outline-variant text-on-secondary-container`}
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{label || (lang === "bn" ? "অনুমোদিত" : "Approved")}</span>
      </span>
    );
  }
  if (status === "work_done") {
    return (
      <span
        className={`${baseClass} bg-secondary-container border-outline-variant text-on-secondary-container`}
      >
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>{label || (lang === "bn" ? "কাজ সম্পন্ন" : "Work Done")}</span>
      </span>
    );
  }
  if (status === "paid" || status === "verified") {
    return (
      <span
        className={`${baseClass} bg-success-container border-success/25 text-on-success-container`}
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{label || (lang === "bn" ? "পরিশোধিত" : "Paid")}</span>
      </span>
    );
  }
  if (status === "submitted" || status === "pending") {
    return (
      <span
        className={`${baseClass} bg-warning-container border-warning/25 text-on-warning-container`}
      >
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>{label || (lang === "bn" ? "যাচাই বাকি" : "Verification Pending")}</span>
      </span>
    );
  }
  if (status === "unpaid" || status === "due") {
    return (
      <span
        className={`${baseClass} bg-surface-container-low border-danger/45 text-danger`}
      >
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{label || (lang === "bn" ? "বকেয়া" : "Due")}</span>
      </span>
    );
  }
  if (status === "failed" || status === "cancelled") {
    return (
      <span
        className={`${baseClass} bg-danger-container/80 border-danger/35 text-on-danger-container`}
      >
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        <span>
          {label ||
            (status === "cancelled"
              ? lang === "bn"
                ? "বাতিল"
                : "Cancelled"
              : lang === "bn"
              ? "ব্যর্থ"
              : "Failed")}
        </span>
      </span>
    );
  }
  if (status === "sandbox") {
    return (
      <span
        className={`${baseClass} bg-tertiary-container border-tertiary/30 text-on-tertiary-container`}
      >
        <Shield className="w-3.5 h-3.5 shrink-0" />
        <span>{label || (lang === "bn" ? "স্যান্ডবক্স" : "Sandbox Test")}</span>
      </span>
    );
  }
  if (status === "active") {
    return (
      <span
        className={`${baseClass} bg-warning-container border-warning/25 text-on-warning-container`}
      >
        <Unlock className="w-3.5 h-3.5 shrink-0" />
        <span>{label || (lang === "bn" ? "সক্রিয়" : "Active")}</span>
      </span>
    );
  }
  if (status === "awaiting_approval" || status === "pending_approval") {
    return (
      <span
        className={`${baseClass} bg-warning-container border-warning/25 text-on-warning-container`}
      >
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{label || (lang === "bn" ? "অনুমোদন বাকি" : "Needs Approval")}</span>
      </span>
    );
  }
  if (status === "awaiting_verification") {
    return (
      <span
        className={`${baseClass} bg-tertiary-container border-tertiary/25 text-on-tertiary-container`}
      >
        <KeyRound className="w-3.5 h-3.5 shrink-0" />
        <span>{label || (lang === "bn" ? "ওটিপি যাচাই" : "Verify OTP")}</span>
      </span>
    );
  }
  if (status === "in_progress") {
    return (
      <span
        className={`${baseClass} bg-secondary-container border-outline-variant text-on-secondary-container`}
      >
        <Wrench className="w-3.5 h-3.5 shrink-0" />
        <span>{label || (lang === "bn" ? "কাজ চলছে" : "Working")}</span>
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span
        className={`${baseClass} bg-surface-container-low border-danger/45 text-danger`}
      >
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{label || (lang === "bn" ? "বাতিল" : "Rejected")}</span>
      </span>
    );
  }
  return (
    <span
      className={`${baseClass} bg-surface-container border-outline-variant text-on-surface-variant`}
    >
      <CircleDot className="w-3.5 h-3.5 shrink-0" />
      <span>{label || (lang === "bn" ? "খোলা" : "Open")}</span>
    </span>
  );
}
