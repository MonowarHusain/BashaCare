"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, getAssignedFlats } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useSeniorPreferences } from "@/context/SeniorPreferencesContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { useNavigationLoading } from "@/components/ui/TopNavigationLoader";
import { getRoleFlags } from "@/lib/rbac";
import { formatNumber, formatShortDate, formatTaka } from "@/lib/formatters";
import AppleHealthSummary from "@/components/AppleHealthSummary";
import { StatusBadge } from "@/components/TicketDrawer";
import Card from "@/components/ui/Card";
import EmptyStateCard from "@/components/ui/EmptyStateCard";
import StatusBanner from "@/components/ui/StatusBanner";
import RepairProgressTracker from "@/components/ui/RepairProgressTracker";
import { TicketRecord, toMillis } from "@/lib/exportUtils";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Info,
  KeyRound,
  Lock,
  Megaphone,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";

const URGENT_KEYWORDS = [
  "urgent",
  "emergency",
  "outage",
  "water",
  "shutdown",
  "জরুরি",
  "বন্ধ",
];

function isUrgentNotice(title: string, body: string): boolean {
  const hay = `${title} ${body}`.toLowerCase();
  return URGENT_KEYWORDS.some((kw) => hay.includes(kw));
}

export default function DashboardView() {
  const router = useRouter();
  const { user, profile, activeMembership } = useAuth();
  const { lang } = usePreferences();
  const { easyMode } = useSeniorPreferences();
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
      return (
        !isCommonTicket(tk) &&
        assignedFlats.includes((tk.flatId || "").trim().toUpperCase())
      );
    });
  }, [visibleTickets, isOwner, isAdmin, assignedFlats]);

  const residentOtpTickets = useMemo(
    () =>
      visibleTickets.filter((tk) => {
        if (
          (tk.status !== "awaiting_verification" && tk.status !== "work_done") ||
          tk.isLocked ||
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
    return visibleTickets.filter(
      (tk) => tk.isEmergencyOverride && !tk.emergencyAudited
    );
  }, [visibleTickets, isAdmin]);

  // KPI metrics (used for Manager/Admin executive overview)
  const activeTicketsCount = useMemo(
    () =>
      visibleTickets.filter(
        (tk) =>
          tk.status === "open" ||
          tk.status === "in_progress" ||
          tk.status === "work_done" ||
          tk.status === "awaiting_verification"
      ).length,
    [visibleTickets]
  );

  const pendingApprovalTickets = useMemo(
    () =>
      visibleTickets.filter(
        (tk) =>
          tk.status === "awaiting_approval" || tk.status === "pending_approval"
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
        .filter((tk) => tk.isLocked || tk.status === "completed" || tk.status === "closed")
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
            (tk.isLocked || tk.status === "completed" || tk.status === "closed") &&
            tk.paidFrom === "MANAGER_PETTY_CASH"
        )
        .reduce((sum, tk) => sum + (tk.pettyCashCost || 0), 0),
    [visibleTickets]
  );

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
      pettyPct:
        total > 0
          ? Math.max(
              0,
              100 -
                Math.round((parts / total) * 100) -
                Math.round((labor / total) * 100)
            )
          : 0,
    };
  }, [visibleTickets]);

  const hasNeedsAttention =
    approvalNeededTickets.length > 0 ||
    residentOtpTickets.length > 0 ||
    (isManagerOrAdmin &&
      (pendingRequestsCount > 0 || managerVerificationQueue.length > 0)) ||
    emergencyAuditTickets.length > 0;

  if (dataLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 rounded-feature border border-outline-variant bg-surface-container-low" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-52 rounded-feature border border-outline-variant bg-surface-container-lowest" />
          <div className="h-52 rounded-feature border border-outline-variant bg-surface-container-lowest" />
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-5 ${!isManagerOrAdmin ? "max-w-5xl mx-auto" : ""}`}>
      {/* Resident Home Hero / Manager Summary */}
      <AppleHealthSummary
        activeMembership={activeMembership}
        profileRole={profile?.role}
        userName={profile?.fullName || user?.displayName || undefined}
        lang={lang}
        visibleTickets={visibleTickets}
        residentOtpTickets={residentOtpTickets}
        notices={notices}
        onReportIssue={openCreateTicketModal}
      />

      {/* Query Error Banner */}
      {queryError && (
        <StatusBanner
          variant="error"
          title={lang === "bn" ? "তথ্য লোড সমস্যা" : "Sync Notice"}
          message={queryError}
        />
      )}

      {/* Tenant Move-In Privacy Notice */}
      {isTenant && tenantMoveInMs > 0 && (
        <StatusBanner
          variant="info"
          message={
            lang === "bn"
              ? `আপনার প্রবেশের তারিখ (${formatShortDate(tenantMoveInMs, lang)}) থেকে পরবর্তী মেরামত তথ্য প্রদর্শিত হচ্ছে।`
              : `Showing repairs recorded on or after your move-in date (${formatShortDate(tenantMoveInMs, lang)}).`
          }
        />
      )}

      {/* Conditional Top Priority "Needs Attention" Strip */}
      {hasNeedsAttention && (
        <section className="space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-fg-muted">
            {lang === "bn" ? "জরুরি মনোযোগ প্রয়োজন" : "Needs Attention"}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Resident / Admin Confirmation Ready Cards (NEVER exposes OTP digits on Home) */}
            {residentOtpTickets.map((tk) => (
              <Card
                key={`otp-${tk.id}`}
                variant="default"
                padding="sm"
                className="border-primary/40 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {lang === "bn" ? "যাচাইয়ের জন্য প্রস্তুত" : "Ready to Confirm"} •{" "}
                      {tk.flatId === "COMMON" ? "Common" : `Flat ${tk.flatId}`}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-fg truncate">
                    {tk.title}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openTicketDrawer(tk.id)}
                  className="oe-btn-standard shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-hover text-on-primary text-xs font-bold"
                >
                  <span>{lang === "bn" ? "খুলুন" : "Open Details"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </Card>
            ))}

            {/* Owner / Admin > 2,000 BDT Approval Cards */}
            {approvalNeededTickets.map((tk) => {
              const estCost =
                tk.estimatedCost ||
                tk.totalCost ||
                tk.partsCost + (tk.laborCost ?? tk.mozuriCost) + tk.pettyCashCost;
              return (
                <Card
                  key={`appr-${tk.id}`}
                  variant="default"
                  padding="sm"
                  className="border-warning/45 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-warning">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {lang === "bn" ? "অনুমোদন প্রয়োজন" : "Approval Needed"} •{" "}
                        Flat {tk.flatId}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-fg truncate">
                      {tk.title}
                    </div>
                    <div className="text-xs font-mono font-bold text-fg tabular-nums">
                      {formatTaka(estCost, lang)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openTicketDrawer(tk.id)}
                    className="oe-btn-standard px-3.5 py-2 bg-primary hover:bg-primary-hover text-on-primary text-xs font-bold shrink-0"
                  >
                    {lang === "bn" ? "পর্যালোচনা" : "Review"}
                  </button>
                </Card>
              );
            })}

            {/* Manager / Admin Pending Member Join Requests */}
            {isManagerOrAdmin && pendingRequestsCount > 0 && (
              <Card
                variant="default"
                padding="sm"
                className="border-warning/45 flex items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-warning">
                    <Users className="w-3.5 h-3.5" />
                    <span>Pending Join Requests</span>
                  </div>
                  <div className="text-sm font-semibold text-fg tabular-nums">
                    {formatNumber(pendingRequestsCount, lang)} resident application(s) waiting
                  </div>
                </div>
                <Link
                  href="/members"
                  className="oe-btn-standard px-3.5 py-2 border border-outline-variant hover:bg-surface-container text-xs font-semibold text-fg shrink-0 inline-flex items-center"
                >
                  Review →
                </Link>
              </Card>
            )}

            {/* Manager / Admin Jobs Ready for OTP Entry */}
            {isManagerOrAdmin && managerVerificationQueue.length > 0 && (
              <Card
                variant="default"
                padding="sm"
                className="border-primary/40 flex items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Ready for Resident OTP Entry</span>
                  </div>
                  <div className="text-sm font-semibold text-fg truncate tabular-nums">
                    {formatNumber(managerVerificationQueue.length, lang)} job(s) awaiting OTP lock
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openTicketDrawer(managerVerificationQueue[0].id)}
                  className="oe-btn-standard px-3.5 py-2 bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold shrink-0"
                >
                  Enter OTP
                </button>
              </Card>
            )}

            {/* Admin-Only Emergency Override Audit Strip */}
            {isAdmin &&
              emergencyAuditTickets.map((tk) => (
                <Card
                  key={`em-${tk.id}`}
                  variant="default"
                  padding="sm"
                  className="border-danger/45 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-danger">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Emergency Override Audit • Flat {tk.flatId}</span>
                    </div>
                    <div className="text-sm font-semibold text-fg truncate">
                      {tk.title}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openTicketDrawer(tk.id)}
                    className="oe-btn-standard px-3.5 py-2 border border-danger/40 text-danger text-xs font-semibold shrink-0 hover:bg-danger-container"
                  >
                    Audit
                  </button>
                </Card>
              ))}
          </div>
        </section>
      )}

      {/* Manager/Admin KPI Row (Residents keep calm uncluttered Home focused on Bill + Report + Message + Recent) */}
      {isManagerOrAdmin && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => {
              triggerRouteLoading();
              router.push("/tickets?status=open");
            }}
            className="text-left p-4 rounded-card border-[1.5px] border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-fg-muted">
              <span className="font-semibold">Active Tickets</span>
              <Wrench className="w-4 h-4 text-primary" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-fg">
              {formatNumber(activeTicketsCount, lang)}
            </div>
            <div className="mt-1 text-xs text-fg-muted">
              Open &amp; working repairs
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerRouteLoading();
              router.push("/tickets?status=awaiting_approval");
            }}
            className="text-left p-4 rounded-card border-[1.5px] border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-fg-muted">
              <span className="font-semibold">Pending Approval</span>
              <Clock className="w-4 h-4 text-warning" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-fg">
                {formatNumber(pendingApprovalTickets.length, lang)}
              </span>
              {pendingApprovalTotal > 0 && (
                <span className="text-xs font-mono font-semibold text-warning tabular-nums">
                  {formatTaka(pendingApprovalTotal, lang)}
                </span>
              )}
            </div>
            <div className="mt-1 text-xs text-fg-muted">&gt; ৳2,000 estimates</div>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerRouteLoading();
              router.push("/ledger");
            }}
            className="text-left p-4 rounded-card border-[1.5px] border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-fg-muted">
              <span className="font-semibold">Locked Spend</span>
              <Lock className="w-4 h-4 text-success" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-fg">
              {formatTaka(lockedSpend, lang)}
            </div>
            <div className="mt-1 text-xs text-fg-muted">
              OTP-certified ledger spend
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerRouteLoading();
              router.push("/ledger");
            }}
            className="text-left p-4 rounded-card border-[1.5px] border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-fg-muted">
              <span className="font-semibold">Unsettled Petty Cash</span>
              <Wallet className="w-4 h-4 text-primary" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-fg">
              {formatTaka(unsettledPettyCash, lang)}
            </div>
            <div className="mt-1 text-xs text-fg-muted">
              Manager cash reimbursement
            </div>
          </button>
        </section>
      )}

      {/* Recent Repairs & Recent Notices */}
      <section
        className={`grid gap-5 ${
          easyMode ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-3"
        }`}
      >
        {/* Recent Repairs */}
        <Card
          variant="default"
          padding="none"
          className={`${easyMode ? "" : "lg:col-span-2"} overflow-hidden`}
        >
          <div className="px-4 sm:px-5 py-3.5 border-b border-outline-variant flex items-center justify-between gap-3">
            <div>
              <h3 className="type-title-md text-fg">
                {lang === "bn" ? "সাম্প্রতিক মেরামত" : "Recent Repairs"}
              </h3>
              <p className="text-xs text-fg-muted">
                {lang === "bn"
                  ? "বিস্তারিত দেখতে যেকোনো মেরামত ট্যাপ করুন"
                  : "Tap any repair to view progress, photos, or chat"}
              </p>
            </div>
            <Link
              href="/tickets"
              className="min-h-touch inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline shrink-0"
            >
              <span>{lang === "bn" ? "সব দেখুন" : "All Repairs"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {visibleTickets.length === 0 ? (
            <div className="p-5">
              <EmptyStateCard
                icon={<CheckCircle2 className="w-6 h-6 text-success" />}
                title={
                  lang === "bn" ? "কোনো মেরামত অনুরোধ নেই" : "No repairs yet"
                }
                description={
                  lang === "bn"
                    ? "কোনো সমস্যা থাকলে উপরের 'সমস্যা জানান' বোতাম ব্যবহার করুন।"
                    : "Use Report a Problem above whenever your flat or building needs maintenance."
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-outline-variant/60">
              {visibleTickets.slice(0, 5).map((tk) => {
                const cost =
                  tk.totalCost ||
                  tk.partsCost +
                    (tk.laborCost ?? tk.mozuriCost) +
                    tk.pettyCashCost;
                return (
                  <button
                    key={tk.id}
                    type="button"
                    onClick={() => openTicketDrawer(tk.id)}
                    className="w-full px-4 sm:px-5 py-3.5 text-left hover:bg-surface-container-low transition-colors flex flex-col gap-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded-pill bg-surface-container border border-outline-variant text-xs font-mono font-bold text-fg">
                          {tk.flatId === "COMMON" ? "Common" : `Flat ${tk.flatId}`}
                        </span>
                        <span className="text-sm font-bold text-fg truncate">
                          {tk.title}
                        </span>
                      </div>
                      <StatusBadge status={tk.status} isLocked={tk.isLocked} />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{tk.category}</span>
                        <span aria-hidden="true">•</span>
                        <span className="font-mono tabular-nums">
                          {formatShortDate(toMillis(tk.createdAt), lang)}
                        </span>
                      </div>
                      {!isTenant && cost > 0 && (
                        <span className="font-mono font-bold text-fg tabular-nums">
                          {formatTaka(cost, lang)}
                        </span>
                      )}
                    </div>

                    <RepairProgressTracker
                      status={tk.status}
                      isLocked={tk.isLocked}
                      lang={lang}
                      compact
                    />
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* Right Column: Cost Breakdown (for Owners/Management) + Recent Notices */}
        <div className="space-y-5">
          {isManagerOrAdmin && !isTenant && (
            <Card variant="default" padding="md" className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="type-title-md text-fg">Cost Breakdown</h3>
                <span className="font-mono text-sm font-bold text-primary tabular-nums">
                  {formatTaka(costBreakdown.total, lang)}
                </span>
              </div>

              <div className="h-2.5 w-full rounded-pill bg-surface-container overflow-hidden flex">
                {costBreakdown.total > 0 ? (
                  <>
                    <div
                      style={{ width: `${costBreakdown.partsPct}%` }}
                      className="bg-primary h-full"
                      title={`Parts: ${costBreakdown.partsPct}%`}
                    />
                    <div
                      style={{ width: `${costBreakdown.laborPct}%` }}
                      className="bg-success h-full"
                      title={`Labor: ${costBreakdown.laborPct}%`}
                    />
                    <div
                      style={{ width: `${costBreakdown.pettyPct}%` }}
                      className="bg-warning h-full"
                      title={`Petty Cash: ${costBreakdown.pettyPct}%`}
                    />
                  </>
                ) : (
                  <div className="w-full bg-surface-container-high" />
                )}
              </div>

              <div className="space-y-2 text-xs tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-fg-muted">
                    <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                    <span>Parts</span>
                  </span>
                  <span className="font-mono font-bold text-fg">
                    {formatTaka(costBreakdown.parts, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-fg-muted">
                    <span className="w-2.5 h-2.5 rounded-full bg-success" />
                    <span>Labor / Mozuri</span>
                  </span>
                  <span className="font-mono font-bold text-fg">
                    {formatTaka(costBreakdown.labor, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-fg-muted">
                    <span className="w-2.5 h-2.5 rounded-full bg-warning" />
                    <span>Petty Cash</span>
                  </span>
                  <span className="font-mono font-bold text-fg">
                    {formatTaka(costBreakdown.petty, lang)}
                  </span>
                </div>
              </div>
            </Card>
          )}

          {/* Recent Notices */}
          <Card variant="default" padding="none" className="overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-outline-variant flex items-center justify-between">
              <h3 className="type-title-md text-fg flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-tertiary" aria-hidden="true" />
                <span>{lang === "bn" ? "সাম্প্রতিক নোটিশ" : "Recent Notices"}</span>
              </h3>
              <Link
                href="/notices"
                className="min-h-touch inline-flex items-center text-xs font-bold text-primary hover:underline"
              >
                {lang === "bn" ? "সব নোটিশ" : "View all"}
              </Link>
            </div>

            {notices.length === 0 ? (
              <div className="p-6 text-center text-sm text-fg-muted">
                {lang === "bn"
                  ? "এখনো কোনো নোটিশ প্রকাশ করা হয়নি।"
                  : "No notices posted yet."}
              </div>
            ) : (
              <div className="divide-y divide-outline-variant/60">
                {notices.slice(0, 3).map((notice) => {
                  const urgent = isUrgentNotice(notice.title, notice.body);
                  return (
                    <Link
                      key={notice.id}
                      href="/notices"
                      className="block p-4 hover:bg-tertiary-container/35 transition-colors space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-fg truncate">
                          {notice.title}
                        </span>
                        {urgent && (
                          <span className="px-2 py-0.5 rounded-pill bg-danger-container border border-danger/35 text-xs font-bold text-on-danger-container shrink-0">
                            {lang === "bn" ? "জরুরি" : "Urgent"}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-fg-muted line-clamp-2 leading-relaxed">
                        {notice.body}
                      </p>
                      <div className="text-xs font-mono text-fg-muted tabular-nums">
                        {formatShortDate(notice.createdAt, lang)}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </section>
    </div>
  );
}
