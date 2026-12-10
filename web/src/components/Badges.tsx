"use client";

import React from "react";
import { CheckCircle2, Clock, Lock, Shield, ShieldCheck, Unlock } from "lucide-react";

interface RoleBadgeProps {
  role: string;
  label?: string;
  showIcon?: boolean;
}

export function RoleBadge({ role, label, showIcon = true }: RoleBadgeProps) {
  const normalized = (role || "tenant").toLowerCase();

  const colorClass =
    normalized === "admin"
      ? "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20"
      : normalized === "manager"
      ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20"
      : normalized === "owner"
      ? "bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF] border-[#007AFF]/20"
      : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20";

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-medium capitalize ${colorClass}`}
    >
      {showIcon && normalized === "admin" && <Shield className="w-3 h-3" />}
      {showIcon && normalized === "manager" && <ShieldCheck className="w-3 h-3" />}
      <span>{label || normalized}</span>
    </span>
  );
}

interface StatusBadgeProps {
  status: string;
  isLocked?: boolean;
  label?: string;
}

export function StatusBadge({ status, isLocked, label }: StatusBadgeProps) {
  if (isLocked || status === "completed" || status === "closed") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
        <Lock className="w-3 h-3" />
        <span>{label || "Locked"}</span>
      </span>
    );
  }
  if (status === "work_done") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-900 text-[#007AFF] text-[11px] font-semibold">
        <Clock className="w-3 h-3" />
        <span>{label || "Work Done"}</span>
      </span>
    );
  }
  if (status === "paid") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
        <CheckCircle2 className="w-3 h-3" />
        <span>{label || "Paid"}</span>
      </span>
    );
  }
  if (status === "submitted") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
        <Clock className="w-3 h-3" />
        <span>{label || "Verification Pending"}</span>
      </span>
    );
  }
  if (status === "unpaid") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/20">
        <span>{label || "Unpaid"}</span>
      </span>
    );
  }
  if (status === "active") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
        <Unlock className="w-2.5 h-2.5" />
        <span>{label || "Active"}</span>
      </span>
    );
  }
  if (status === "awaiting_approval" || status === "pending_approval") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-300 text-[11px] font-semibold">
        {label || "Needs Approval"}
      </span>
    );
  }
  if (status === "awaiting_verification") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-900 text-[#007AFF] text-[11px] font-semibold">
        {label || "Verify OTP"}
      </span>
    );
  }
  if (status === "in_progress") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-[11px] font-semibold">
        {label || "Working"}
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-[11px] font-semibold">
        {label || "Rejected"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 text-[11px] font-semibold">
      {label || "Open"}
    </span>
  );
}
