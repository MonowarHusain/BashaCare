"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, getAssignedFlats } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { useToast } from "@/components/ToastProvider";
import { useNavigationLoading } from "@/components/ui/TopNavigationLoader";
import { getRoleFlags } from "@/lib/rbac";
import { formatNumber, formatShortDate, formatSpacedOtp, formatTaka } from "@/lib/formatters";
import AppleHealthSummary from "@/components/AppleHealthSummary";
import { StatusBadge, getTicketStepIndex } from "@/components/TicketDrawer";
import { TicketRecord, toMillis } from "@/lib/exportUtils";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  Info,
  KeyRound,
  Lock,
  Megaphone,
  Plus,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";

const URGENT_KEYWORDS = ["urgent", "emergency", "outage", "water", "shutdown", "জরুরি", "বন্ধ"];

function isUrgentNotice(title: string, body: string): boolean {
  const hay = `${title} ${body}`.toLowerCase();
  return URGENT_KEYWORDS.some((kw) => hay.includes(kw));
}

export default function DashboardView() {
  const router = useRouter();
  const { profile, activeMembership } = useAuth();
  const { lang } = usePreferences();
  const {
    visibleTickets,
    notices,
    pendingRequestsCount,
    tenantMoveInMs,
    dataLoading,
    queryError,
    openTicketDrawer,
    openCreateTicketModal,
  } = useWorkspaceData();
  const { toast } = useToast();
  const { triggerRouteLoading } = useNavigationLoading();

  const { isAdmin, isManager, isOwner, isTenant, isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );

  const assignedFlats = useMemo(
    () =>
      getAssignedFlats(
        activeMembership || (profile?.flatId ? { flatId: profile.flatId } : null)
      ),
    [activeMembership, profile?.flatId]
  );

  const isCommonTicket = (tk: TicketRecord) =>
    tk.scope?.toLowerCase() === "common" || tk.flatId?.toUpperCase() === "COMMON";

  // Needs Attention cohorts
  const approvalNeededTickets = useMemo(() => {
    if (!isOwner && !isAdmin) return [];
    return visibleTickets.filter((tk) => {
      if (tk.isLocked) return false;
      const awaiting =
        tk.status === "awaiting_approval" || tk.status === "pending_approval";
      if (!awaiting) return false;
      if (isAdmin) return true;
      return !isCommonTicket(tk) && assignedFlats.includes((tk.flatId || "").trim().toUpperCase());
    });
  }, [visibleTickets, isOwner, isAdmin, assignedFlats]);

  const residentOtpTickets = useMemo(
    () =>
      visibleTickets.filter((tk) => {
        if (
          (tk.status !== "awaiting_verification" && tk.status !== "work_done") ||
          tk.isLocked ||
          !tk.completionOtp ||
          isManager
        ) {
          return false;
        }
        if (isCommonTicket(tk)) return isAdmin;
        const tkFlat = (tk.flatId || "").trim().toUpperCase();
        return (isOwner || isTenant || isAdmin) && assignedFlats.includes(tkFlat);
      }),
    [visibleTickets, isManager, isAdmin, isOwner, isTenant, assignedFlats]
  );

  const managerVerificationQueue = useMemo(() => {
    if (!isManagerOrAdmin) return [];
    return visibleTickets.filter(
      (tk) =>
        (tk.status === "awaiting_verification" || tk.status === "work_done") &&
        !tk.isLocked
    );
  }, [visibleTickets, isManagerOrAdmin]);

  const emergencyAuditTickets = useMemo(() => {
    if (!isAdmin) return [];
    return visibleTickets.filter((tk) => tk.isEmergencyOverride && !tk.emergencyAudited);
  }, [visibleTickets, isAdmin]);

  // 4 KPI metrics
  const activeTicketsCount = useMemo(
    () =>
      visibleTickets.filter((tk) => tk.status === "open" || tk.status === "in_progress")
        .length,
    [visibleTickets]
  );

  const pendingApprovalTickets = useMemo(
    () =>
      visibleTickets.filter(
        (tk) => tk.status === "awaiting_approval" || tk.status === "pending_approval"
      ),
    [visibleTickets]
  );

  const pendingApprovalTotal = useMemo(
    () =>
      pendingApprovalTickets.reduce(
        (sum, tk) =>
          sum +
          (tk.estimatedCost ||
            tk.totalCost ||
            tk.partsCost + (tk.laborCost ?? tk.mozuriCost) + tk.pettyCashCost),
        0
      ),
    [pendingApprovalTickets]
  );

  const lockedSpend = useMemo(
    () =>
      visibleTickets
        .filter((tk) => tk.isLocked || tk.status === "completed")
        .reduce(
          (sum, tk) =>
            sum +
            (tk.totalCost ||
              tk.partsCost + (tk.laborCost ?? tk.mozuriCost) + tk.pettyCashCost),
          0
        ),
    [visibleTickets]
  );

  const unsettledPettyCash = useMemo(
    () =>
      visibleTickets
        .filter(
          (tk) =>
            (tk.isLocked || tk.status === "completed") &&
            tk.paidFrom === "MANAGER_PETTY_CASH"
        )
        .reduce((sum, tk) => sum + (tk.pettyCashCost || 0), 0),
    [visibleTickets]
  );

  // Cost breakdown bar totals (Admin / Manager / Owner only)
  const costBreakdown = useMemo(() => {
    let parts = 0;
    let labor = 0;
    let petty = 0;
    for (const tk of visibleTickets) {
      parts += tk.partsCost || 0;
      labor += tk.laborCost ?? tk.mozuriCost ?? 0;
      petty += tk.pettyCashCost || 0;
    }
    const total = parts + labor + petty;
    return {
      parts,
      labor,
      petty,
      total,
      partsPct: total > 0 ? Math.round((parts / total) * 100) : 0,
      laborPct: total > 0 ? Math.round((labor / total) * 100) : 0,
      pettyPct: total > 0 ? Math.max(0, 100 - Math.round((parts / total) * 100) - Math.round((labor / total) * 100)) : 0,
    };
  }, [visibleTickets]);

  const hasNeedsAttention =
    approvalNeededTickets.length > 0 ||
    residentOtpTickets.length > 0 ||
    (isManagerOrAdmin && (pendingRequestsCount > 0 || managerVerificationQueue.length > 0)) ||
    emergencyAuditTickets.length > 0;

  if (dataLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] p-4"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 h-80 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417]" />
          <div className="h-80 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417]" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-[#111114] dark:text-[#F2F2F7]">
            {lang === "bn" ? "ভবন ওভারভিউ" : "Building Operations"}
          </h2>
          <p className="text-xs text-[#48484A] dark:text-[#AEAEB2]">
            {activeMembership?.buildingName || "BashaCare"} •{" "}
            {assignedFlats.length > 1
              ? `Flats ${assignedFlats.join(", ")}`
              : assignedFlats.length === 1
              ? `Flat ${assignedFlats[0]}`
              : "Management"}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateTicketModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-[#007AFF] hover:bg-[#0062cc] text-white text-xs font-semibold transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === "bn" ? "সমস্যা জানান" : "Report Issue"}</span>
        </button>
      </div>

      {/* Apple Health Summary Grid & 1-Tap Neural Audio Summary */}
      <AppleHealthSummary
        activeMembership={activeMembership}
        profileRole={profile?.role}
        lang={lang}
        visibleTickets={visibleTickets}
        residentOtpTickets={residentOtpTickets}
        notices={notices}
        onReportIssue={openCreateTicketModal}
      />

      {/* Query Error Banner */}
      {queryError && (
        <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="font-mono break-all">{queryError}</span>
        </div>
      )}

      {/* Tenant Move-In Privacy Notice */}
      {isTenant && tenantMoveInMs > 0 && (
        <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] text-xs text-slate-600 dark:text-zinc-300 flex items-center gap-2">
          <Info className="w-4 h-4 text-[#007AFF] shrink-0" />
          <span>
            Showing tickets logged on or after your move-in date (
            <span className="font-mono font-semibold tabular-nums">
              {formatShortDate(tenantMoveInMs, lang)}
            </span>
            ).
          </span>
        </div>
      )}

      {/* Conditional Top Priority "Needs Attention" Strip */}
      {hasNeedsAttention && (
        <section className="space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            {lang === "bn" ? "জরুরি মনোযোগ প্রয়োজন" : "Needs Attention"}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Resident / Admin 4-Digit OTP Cards (NEVER shown to Manager) */}
            {residentOtpTickets.map((tk) => (
              <div
                key={`otp-${tk.id}`}
                className="p-4 rounded-xl border border-[#007AFF]/40 bg-white dark:bg-[#141417] flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#007AFF]">
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>OTP Ready • Flat {tk.flatId}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                    {tk.title}
                  </div>
                  <button
                    type="button"
                    onClick={() => openTicketDrawer(tk.id)}
                    className="text-[11px] font-medium text-[#007AFF] hover:underline"
                  >
                    Open Ticket →
                  </button>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#1c1c21] border border-slate-200 dark:border-[#26262c] font-mono text-base font-extrabold tracking-[0.2em] text-slate-900 dark:text-zinc-100 tabular-nums">
                    {formatSpacedOtp(tk.completionOtp, lang)}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(tk.completionOtp || "");
                      toast.success("OTP copied to clipboard");
                    }}
                    className="p-2 rounded-lg border border-slate-200 dark:border-[#26262c] hover:bg-slate-50 dark:hover:bg-[#1c1c21] text-slate-600 dark:text-zinc-300"
                    title="Copy OTP"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}

            {/* Owner / Admin > 2,000 BDT Approval Cards */}
            {approvalNeededTickets.map((tk) => {
              const estCost =
                tk.estimatedCost ||
                tk.totalCost ||
                tk.partsCost + (tk.laborCost ?? tk.mozuriCost) + tk.pettyCashCost;
              return (
                <div
                  key={`appr-${tk.id}`}
                  className="p-4 rounded-xl border border-amber-300 dark:border-amber-900 bg-white dark:bg-[#141417] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Approval Needed • Flat {tk.flatId}</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                      {tk.title}
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-800 dark:text-zinc-200 tabular-nums">
                      {formatTaka(estCost, lang)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openTicketDrawer(tk.id)}
                    className="px-3 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0062cc] text-white text-xs font-semibold shrink-0"
                  >
                    Review Estimate
                  </button>
                </div>
              );
            })}

            {/* Manager / Admin Pending Member Join Requests */}
            {isManagerOrAdmin && pendingRequestsCount > 0 && (
              <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-900 bg-white dark:bg-[#141417] flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                    <Users className="w-3.5 h-3.5" />
                    <span>Pending Join Requests</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 tabular-nums">
                    {formatNumber(pendingRequestsCount, lang)} resident application(s) waiting
                  </div>
                </div>
                <Link
                  href="/members"
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-[#26262c] hover:bg-slate-50 dark:hover:bg-[#1c1c21] text-xs font-semibold text-slate-800 dark:text-zinc-100 shrink-0"
                >
                  Review →
                </Link>
              </div>
            )}

            {/* Manager / Admin Jobs Ready for OTP Entry (NO OTP digits shown) */}
            {isManagerOrAdmin && managerVerificationQueue.length > 0 && (
              <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-[#141417] flex items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-400">
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Ready for Resident OTP Entry</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate tabular-nums">
                    {formatNumber(managerVerificationQueue.length, lang)} job(s) awaiting OTP lock
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openTicketDrawer(managerVerificationQueue[0].id)}
                  className="px-3 py-2 rounded-lg bg-slate-900 dark:bg-zinc-100 text-white dark:text-slate-900 text-xs font-semibold shrink-0"
                >
                  Enter OTP
                </button>
              </div>
            )}

            {/* Admin-Only Emergency Override Audit Strip */}
            {isAdmin &&
              emergencyAuditTickets.map((tk) => (
                <div
                  key={`em-${tk.id}`}
                  className="p-4 rounded-xl border border-red-300 dark:border-red-900 bg-white dark:bg-[#141417] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-red-700 dark:text-red-400">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Emergency Override Audit • Flat {tk.flatId}</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                      {tk.title}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openTicketDrawer(tk.id)}
                    className="px-3 py-2 rounded-lg border border-red-300 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-semibold shrink-0 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    Audit
                  </button>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* 4-Column Scannable KPI Row */}
      <section
        className={`grid grid-cols-1 ${
          isTenant ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4"
        } gap-3.5`}
      >
        <button
          type="button"
          onClick={() => {
            triggerRouteLoading();
            router.push("/tickets?status=open");
          }}
          className="text-left p-4 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] hover:border-slate-300 dark:hover:border-zinc-600 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span className="font-medium">Active Tickets</span>
            <Wrench className="w-3.5 h-3.5 text-[#007AFF]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-zinc-100">
            {formatNumber(activeTicketsCount, lang)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
            Open &amp; working repairs
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerRouteLoading();
            router.push("/tickets?status=awaiting_approval");
          }}
          className="text-left p-4 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] hover:border-slate-300 dark:hover:border-zinc-600 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span className="font-medium">Pending Approval</span>
            <Clock className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-zinc-100">
              {formatNumber(pendingApprovalTickets.length, lang)}
            </span>
            {!isTenant && pendingApprovalTotal > 0 && (
              <span className="text-xs font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                {formatTaka(pendingApprovalTotal, lang)}
              </span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
            &gt; ৳2,000 estimates
          </div>
        </button>

        {!isTenant && (
          <button
            type="button"
            onClick={() => {
              triggerRouteLoading();
              router.push("/ledger");
            }}
            className="text-left p-4 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] hover:border-slate-300 dark:hover:border-zinc-600 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
              <span className="font-medium">Locked Spend</span>
              <Lock className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-zinc-100">
              {formatTaka(lockedSpend, lang)}
            </div>
            <div className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
              OTP-certified ledger spend
            </div>
          </button>
        )}

        {isManagerOrAdmin ? (
          <button
            type="button"
            onClick={() => {
              triggerRouteLoading();
              router.push("/ledger");
            }}
            className="text-left p-4 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] hover:border-slate-300 dark:hover:border-zinc-600 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
              <span className="font-medium">Unsettled Petty Cash</span>
              <Wallet className="w-3.5 h-3.5 text-[#007AFF]" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-zinc-100">
              {formatTaka(unsettledPettyCash, lang)}
            </div>
            <div className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
              Manager cash reimbursement
            </div>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              triggerRouteLoading();
              router.push("/notices");
            }}
            className="text-left p-4 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] hover:border-slate-300 dark:hover:border-zinc-600 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
              <span className="font-medium">Active Notices</span>
              <Megaphone className="w-3.5 h-3.5 text-[#007AFF]" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-zinc-100">
              {formatNumber(notices.length, lang)}
            </div>
            <div className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
              Building announcements
            </div>
          </button>
        )}
      </section>

      {/* Main Split Workspace (2/3 Left + 1/3 Right) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left (2/3): Recent Activity & Live Tickets */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-[#26262c] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Recent Activity &amp; Live Tickets
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Click any ticket to open the Slide-Over Inspector
              </p>
            </div>
            <Link
              href="/tickets"
              className="text-xs font-semibold text-[#007AFF] hover:underline inline-flex items-center gap-1"
            >
              <span>All Tickets</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {visibleTickets.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2">
              <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
              <div className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                No repair tickets yet
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Use &ldquo;Report Issue&rdquo; to submit your first maintenance request.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#26262c]">
              {visibleTickets.slice(0, 8).map((tk) => {
                const cost =
                  tk.totalCost ||
                  tk.partsCost + (tk.laborCost ?? tk.mozuriCost) + tk.pettyCashCost;
                const stepIdx = getTicketStepIndex(tk);
                return (
                  <button
                    key={tk.id}
                    type="button"
                    onClick={() => openTicketDrawer(tk.id)}
                    className="w-full px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-[#19191d] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#1c1c21] border border-slate-200 dark:border-[#26262c] text-[10px] font-mono font-bold text-slate-700 dark:text-zinc-200">
                          {tk.flatId === "COMMON" ? "Common" : `Flat ${tk.flatId}`}
                        </span>
                        <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                          {tk.title}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                        <span>{tk.category}</span>
                        <span>•</span>
                        <span>{tk.vendorName || "Unassigned"}</span>
                        <span>•</span>
                        <span className="font-mono tabular-nums">
                          {formatShortDate(toMillis(tk.createdAt), lang)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      {/* Compact 4-step micro progress bar */}
                      <div
                        className="hidden md:flex items-center gap-1"
                        title="Reported → Approved → Working → Locked"
                      >
                        {[0, 1, 2, 3].map((i) => (
                          <span
                            key={i}
                            className={`w-3.5 h-1 rounded-full ${
                              i <= stepIdx
                                ? i === 3
                                  ? "bg-emerald-500"
                                  : "bg-[#007AFF]"
                                : "bg-slate-200 dark:bg-[#26262c]"
                            }`}
                          />
                        ))}
                      </div>

                      <StatusBadge status={tk.status} isLocked={tk.isLocked} />

                      {!isTenant && (
                        <span className="font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100 tabular-nums min-w-[68px] text-right">
                          {cost > 0 ? formatTaka(cost, lang) : "—"}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right (1/3): Cost Breakdown + Latest Building Notices */}
        <div className="space-y-5">
          {!isTenant && (
            <div className="rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Cost Breakdown
                </h3>
                <span className="font-mono text-xs font-bold text-[#007AFF] tabular-nums">
                  {formatTaka(costBreakdown.total, lang)}
                </span>
              </div>

              {/* Proportional Horizontal Bar */}
              <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-[#1c1c21] overflow-hidden flex">
                {costBreakdown.total > 0 ? (
                  <>
                    <div
                      style={{ width: `${costBreakdown.partsPct}%` }}
                      className="bg-[#007AFF] h-full"
                      title={`Parts: ${costBreakdown.partsPct}%`}
                    />
                    <div
                      style={{ width: `${costBreakdown.laborPct}%` }}
                      className="bg-emerald-500 h-full"
                      title={`Labor: ${costBreakdown.laborPct}%`}
                    />
                    <div
                      style={{ width: `${costBreakdown.pettyPct}%` }}
                      className="bg-amber-500 h-full"
                      title={`Petty Cash: ${costBreakdown.pettyPct}%`}
                    />
                  </>
                ) : (
                  <div className="w-full bg-slate-200 dark:bg-[#26262c]" />
                )}
              </div>

              <div className="space-y-2 text-xs tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 dark:text-zinc-400">
                    <span className="w-2 h-2 rounded-full bg-[#007AFF]" />
                    <span>Parts</span>
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                    {formatTaka(costBreakdown.parts, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 dark:text-zinc-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>Labor / Mozuri</span>
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                    {formatTaka(costBreakdown.labor, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 dark:text-zinc-400">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>Petty Cash</span>
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                    {formatTaka(costBreakdown.petty, lang)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Latest Building Notices Preview */}
          <div className="rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-[#26262c] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5 text-[#007AFF]" />
                <span>Building Notices</span>
              </h3>
              <Link
                href="/notices"
                className="text-xs font-semibold text-[#007AFF] hover:underline"
              >
                View all
              </Link>
            </div>

            {notices.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 dark:text-zinc-500">
                No notices posted yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#26262c]">
                {notices.slice(0, 3).map((notice) => {
                  const urgent = isUrgentNotice(notice.title, notice.body);
                  return (
                    <Link
                      key={notice.id}
                      href="/notices"
                      className="block p-3.5 hover:bg-slate-50 dark:hover:bg-[#19191d] transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                          {notice.title}
                        </span>
                        {urgent && (
                          <span className="px-1.5 py-0.5 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-[10px] font-semibold text-red-700 dark:text-red-300 shrink-0">
                            Urgent
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                        {notice.body}
                      </p>
                      <div className="text-[10px] font-mono text-slate-400 dark:text-zinc-500 tabular-nums">
                        {formatShortDate(notice.createdAt, lang)}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
