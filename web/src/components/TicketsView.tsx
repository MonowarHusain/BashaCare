"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useSeniorPreferences } from "@/context/SeniorPreferencesContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { db } from "@/lib/firebase";
import { isTicketFinalized } from "@/lib/constants";
import { getRoleFlags } from "@/lib/rbac";
import { isTicketConversationsEnabled } from "@/lib/featureFlags";
import { getTicketConversationCopy } from "@/lib/ticketConversationCopy";
import { subscribeScopedFeedbackThreads } from "@/lib/ticketConversationClient";
import { isFeedbackThreadUnreadForUser } from "@/lib/ticketConversationPolicy";
import { formatNumber, formatShortDate, formatTaka } from "@/lib/formatters";
import { exportLedgerToExcel, exportLedgerToPdf, toMillis } from "@/lib/exportUtils";
import { StatusBadge } from "@/components/TicketDrawer";
import { useTabTransition } from "@/components/ui/TopNavigationLoader";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import EmptyStateCard from "@/components/ui/EmptyStateCard";
import RepairProgressTracker from "@/components/ui/RepairProgressTracker";
import { oeInputClass, oeSelectClass } from "@/components/ui/FormField";
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  MessageCircle,
  Plus,
  Search,
  Wrench,
} from "lucide-react";

type ListGroup = "active" | "completed";

type StatusFilter =
  | "all"
  | "open"
  | "awaiting_approval"
  | "in_progress"
  | "awaiting_verification"
  | "completed"
  | "unverified_receipts";

type CategoryFilter = "ALL" | "Plumbing" | "Electrical" | "Lift" | "General";

// Work Done remains Active until verified closure (closed/completed/isLocked or rejected)
function isCompletedRepairRecord(tk: { status: string; isLocked?: boolean }) {
  return isTicketFinalized(tk.status, tk.isLocked) || tk.status === "rejected";
}

export default function TicketsView() {
  const searchParams = useSearchParams();
  const { user, profile, activeBuildingId, activeMembership } = useAuth();
  const { lang } = usePreferences();
  const { easyMode } = useSeniorPreferences();
  const {
    visibleTickets,
    adjustments,
    dataLoading,
    openTicketDrawer,
    openCreateTicketModal,
  } = useWorkspaceData();

  const { isAdmin, isManager, isOwner, isTenant, isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );
  const chatCopy = useMemo(() => getTicketConversationCopy(lang), [lang]);
  const [unreadTicketIds, setUnreadTicketIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (
      !isTicketConversationsEnabled() ||
      !activeBuildingId ||
      !user?.uid ||
      activeMembership?.status !== "approved"
    ) {
      setUnreadTicketIds(new Set());
      return;
    }

    return subscribeScopedFeedbackThreads({
      db,
      buildingId: activeBuildingId,
      uid: user.uid,
      isManagerOrAdmin,
      membership: activeMembership,
      onThreads: (threads) => {
        const next = new Set<string>();
        for (const thread of threads) {
          if (
            thread.conversationType === "ticket" &&
            thread.ticketId &&
            isFeedbackThreadUnreadForUser(thread, user.uid, isManagerOrAdmin)
          ) {
            next.add(thread.ticketId);
          }
        }
        setUnreadTicketIds(next);
      },
      onError: () => setUnreadTicketIds(new Set()),
    });
  }, [activeBuildingId, user?.uid, isManagerOrAdmin, activeMembership]);

  const { isTransitioning, runWithTransition } = useTabTransition(220);

  const rawStatusParam = searchParams.get("status");
  const initialStatus: StatusFilter =
    rawStatusParam === "work_done"
      ? "awaiting_verification"
      : rawStatusParam &&
        [
          "all",
          "open",
          "awaiting_approval",
          "in_progress",
          "awaiting_verification",
          "completed",
          "unverified_receipts",
        ].includes(rawStatusParam)
      ? (rawStatusParam as StatusFilter)
      : "all";

  const [listGroup, setListGroup] = useState<ListGroup>(
    initialStatus === "completed" ? "completed" : "active"
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatus);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const raw = searchParams.get("status");
    if (!raw) return;
    const mapped: StatusFilter | null =
      raw === "work_done"
        ? "awaiting_verification"
        : [
            "all",
            "open",
            "awaiting_approval",
            "in_progress",
            "awaiting_verification",
            "completed",
            "unverified_receipts",
          ].includes(raw)
        ? (raw as StatusFilter)
        : null;
    if (mapped) {
      setStatusFilter(mapped);
      setListGroup(mapped === "completed" ? "completed" : "active");
    }
  }, [searchParams]);

  useEffect(() => {
    const deepLinkTicketId = searchParams.get("ticketId")?.trim();
    if (!deepLinkTicketId || visibleTickets.length === 0) return;
    if (visibleTickets.some((tk) => tk.id === deepLinkTicketId)) {
      openTicketDrawer(deepLinkTicketId);
    }
  }, [searchParams, visibleTickets, openTicketDrawer]);

  const groupCounts = useMemo(() => {
    const active = visibleTickets.filter((tk) => !isCompletedRepairRecord(tk)).length;
    const completed = visibleTickets.filter((tk) => isCompletedRepairRecord(tk)).length;
    return { active, completed };
  }, [visibleTickets]);

  const statusCounts = useMemo(() => {
    const pool = visibleTickets.filter((tk) =>
      listGroup === "active"
        ? !isCompletedRepairRecord(tk)
        : isCompletedRepairRecord(tk)
    );
    return {
      all: pool.length,
      open: pool.filter((tk) => tk.status === "open").length,
      awaiting_approval: pool.filter(
        (tk) => tk.status === "awaiting_approval" || tk.status === "pending_approval"
      ).length,
      in_progress: pool.filter((tk) => tk.status === "in_progress").length,
      awaiting_verification: pool.filter(
        (tk) => tk.status === "awaiting_verification" || tk.status === "work_done"
      ).length,
      completed: pool.filter(
        (tk) => tk.status === "completed" || tk.status === "closed" || tk.isLocked
      ).length,
      unverified_receipts: pool.filter(
        (tk) =>
          (Boolean(tk.receiptPhotoUrls?.length) || Boolean(tk.receiptPhotoUrl)) &&
          tk.receiptVerificationStatus !== "verified"
      ).length,
    };
  }, [visibleTickets, listGroup]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleTickets.filter((tk) => {
      const completed = isCompletedRepairRecord(tk);
      if (listGroup === "active" && completed) return false;
      if (listGroup === "completed" && !completed) return false;

      const matchesStatus =
        statusFilter === "all" ||
        tk.status === statusFilter ||
        (statusFilter === "awaiting_approval" && tk.status === "pending_approval") ||
        (statusFilter === "awaiting_verification" && tk.status === "work_done") ||
        (statusFilter === "completed" &&
          (tk.isLocked || tk.status === "completed" || tk.status === "closed")) ||
        (statusFilter === "unverified_receipts" &&
          (Boolean(tk.receiptPhotoUrls?.length) || Boolean(tk.receiptPhotoUrl)) &&
          tk.receiptVerificationStatus !== "verified");
      if (!matchesStatus) return false;

      if (categoryFilter !== "ALL") {
        const cat = (tk.category || "").toLowerCase();
        if (categoryFilter === "Plumbing" && !cat.includes("plumb")) return false;
        if (categoryFilter === "Electrical" && !cat.includes("electr")) return false;
        if (
          categoryFilter === "Lift" &&
          !cat.includes("lift") &&
          !cat.includes("generator")
        )
          return false;
        if (
          categoryFilter === "General" &&
          !cat.includes("civil") &&
          !cat.includes("general") &&
          !cat.includes("flat") &&
          !cat.includes("common")
        )
          return false;
      }

      if (!q) return true;
      return (
        tk.title.toLowerCase().includes(q) ||
        tk.flatId.toLowerCase().includes(q) ||
        (tk.vendorName || "").toLowerCase().includes(q) ||
        tk.category.toLowerCase().includes(q)
      );
    });
  }, [visibleTickets, listGroup, statusFilter, categoryFilter, searchQuery]);

  const kpis = useMemo(() => {
    const commonSpend = visibleTickets
      .filter((t) => t.chargedTo === "COMMON_FUND")
      .reduce(
        (s, t) =>
          s +
          (t.totalCost || t.partsCost + (t.laborCost ?? t.mozuriCost) + t.pettyCashCost),
        0
      );
    const pettyCashDue = visibleTickets
      .filter((t) => t.paidFrom === "MANAGER_PETTY_CASH" && t.status !== "rejected")
      .reduce(
        (s, t) =>
          s +
          (t.totalCost || t.partsCost + (t.laborCost ?? t.mozuriCost) + t.pettyCashCost),
        0
      );
    return {
      commonSpend,
      pendingApprovals: visibleTickets.filter(
        (tk) => tk.status === "awaiting_approval" || tk.status === "pending_approval"
      ).length,
      pettyCashDue,
    };
  }, [visibleTickets]);

  const activeStatusPills: { key: StatusFilter; label: string; count: number }[] = [
    { key: "all", label: lang === "bn" ? "সব সক্রিয়" : "All Active", count: statusCounts.all },
    { key: "open", label: lang === "bn" ? "খোলা" : "Open", count: statusCounts.open },
    {
      key: "awaiting_approval",
      label: lang === "bn" ? "অনুমোদন" : "Approval",
      count: statusCounts.awaiting_approval,
    },
    { key: "in_progress", label: lang === "bn" ? "কাজ চলছে" : "Working", count: statusCounts.in_progress },
    {
      key: "awaiting_verification",
      label: lang === "bn" ? "কাজ সম্পন্ন" : "Work Done",
      count: statusCounts.awaiting_verification,
    },
    ...(isManagerOrAdmin
      ? [
          {
            key: "unverified_receipts" as const,
            label: lang === "bn" ? "রসিদ বাকি" : "Unverified Receipts",
            count: statusCounts.unverified_receipts,
          },
        ]
      : []),
  ];

  const handleGroupSwitch = (nextGroup: ListGroup) => {
    runWithTransition(() => {
      setListGroup(nextGroup);
      setStatusFilter("all");
    });
  };

  return (
    <div className="space-y-4">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="type-headline-md text-fg">
            {lang === "bn" ? "মেরামত ও রক্ষণাবেক্ষণ" : "Repairs & Maintenance"}
          </h2>
          <p className="text-xs text-fg-muted tabular-nums">
            {lang === "bn"
              ? `${formatNumber(visibleTickets.length, lang)}টির মধ্যে ${formatNumber(filteredTickets.length, lang)}টি দেখানো হচ্ছে`
              : `Showing ${formatNumber(filteredTickets.length, lang)} of ${formatNumber(visibleTickets.length, lang)} repairs`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isTenant && isManagerOrAdmin && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportLedgerToExcel(visibleTickets, adjustments)}
                leftIcon={<FileSpreadsheet className="w-4 h-4 text-success" />}
              >
                Excel
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportLedgerToPdf(visibleTickets, adjustments, kpis)}
                leftIcon={<FileDown className="w-4 h-4 text-primary" />}
              >
                PDF
              </Button>
            </>
          )}

          <Button
            variant="primary"
            size={easyMode ? "lg" : "md"}
            onClick={openCreateTicketModal}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            {lang === "bn" ? "সমস্যা জানান" : "Report a Problem"}
          </Button>
        </div>
      </div>

      {/* Compact Active / Completed Segmented Tabs (Work Done stays Active until verified closure) */}
      <div
        role="tablist"
        aria-label={lang === "bn" ? "মেরামত অবস্থা" : "Repair status groups"}
        className="grid grid-cols-2 gap-2 p-1.5 rounded-card border-[1.5px] border-outline-variant bg-surface-container-low"
      >
        <button
          role="tab"
          type="button"
          aria-selected={listGroup === "active"}
          onClick={() => handleGroupSwitch("active")}
          className={`min-h-touch px-4 py-2 rounded-button text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
            listGroup === "active"
              ? "bg-primary text-on-primary"
              : "text-fg-muted hover:text-fg hover:bg-surface-container"
          }`}
        >
          <span>{lang === "bn" ? "সক্রিয়" : "Active"}</span>
          <span
            className={`px-2 py-0.5 rounded-pill text-xs font-mono tabular-nums ${
              listGroup === "active"
                ? "bg-on-primary/20 text-on-primary"
                : "bg-surface-container-high text-fg"
            }`}
          >
            {formatNumber(groupCounts.active, lang)}
          </span>
        </button>

        <button
          role="tab"
          type="button"
          aria-selected={listGroup === "completed"}
          onClick={() => handleGroupSwitch("completed")}
          className={`min-h-touch px-4 py-2 rounded-button text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
            listGroup === "completed"
              ? "bg-primary text-on-primary"
              : "text-fg-muted hover:text-fg hover:bg-surface-container"
          }`}
        >
          <span>{lang === "bn" ? "সম্পন্ন" : "Completed"}</span>
          <span
            className={`px-2 py-0.5 rounded-pill text-xs font-mono tabular-nums ${
              listGroup === "completed"
                ? "bg-on-primary/20 text-on-primary"
                : "bg-surface-container-high text-fg"
            }`}
          >
            {formatNumber(groupCounts.completed, lang)}
          </span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <Card variant="default" padding="sm" className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={lang === "bn" ? "মেরামত খুঁজুন" : "Search repairs"}
              placeholder={
                lang === "bn"
                  ? "শিরোনাম, ফ্ল্যাট (যেমন 4B) বা টেকনিশিয়ান খুঁজুন..."
                  : "Search by title, flat (e.g. 5B), or vendor..."
              }
              className={`${oeInputClass} pl-10`}
            />
          </div>

          <select
            value={categoryFilter}
            aria-label={lang === "bn" ? "ধরণ বাছাই" : "Filter by category"}
            onChange={(e) =>
              runWithTransition(() =>
                setCategoryFilter(e.target.value as CategoryFilter)
              )
            }
            className={`${oeSelectClass} sm:w-48`}
          >
            <option value="ALL">
              {lang === "bn" ? "সব ধরণ" : "All Categories"}
            </option>
            <option value="Plumbing">
              {lang === "bn" ? "প্লাম্বিং" : "Plumbing"}
            </option>
            <option value="Electrical">
              {lang === "bn" ? "ইলেকট্রিক্যাল" : "Electrical"}
            </option>
            <option value="Lift">
              {lang === "bn" ? "লিফট / জেনারেটর" : "Lift / Generator"}
            </option>
            <option value="General">
              {lang === "bn" ? "সাধারণ" : "General"}
            </option>
          </select>
        </div>

        {listGroup === "active" && (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeStatusPills.map((pill) => {
              const active = statusFilter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => runWithTransition(() => setStatusFilter(pill.key))}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill text-xs font-bold border transition-colors ${
                    active
                      ? "border-primary bg-secondary-container text-on-secondary-container"
                      : "border-outline-variant bg-surface-container-lowest text-fg-muted hover:bg-surface-container hover:text-fg"
                  }`}
                >
                  <span>{pill.label}</span>
                  <span className="font-mono text-[11px] tabular-nums opacity-85">
                    {formatNumber(pill.count, lang)}
                  </span>
                </button>
              );
            })}
            {isTransitioning && (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-primary">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{lang === "bn" ? "আপডেট হচ্ছে..." : "Updating..."}</span>
              </span>
            )}
          </div>
        )}
      </Card>

      {/* Content */}
      <div
        className={`transition-opacity duration-200 ${
          isTransitioning ? "opacity-65" : "opacity-100"
        }`}
      >
        {dataLoading ? (
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-24 rounded-card border border-outline-variant bg-surface-container-lowest"
              />
            ))}
          </div>
        ) : filteredTickets.length === 0 ? (
          <EmptyStateCard
            icon={
              listGroup === "active" ? (
                <CheckCircle2 className="w-6 h-6 text-success" />
              ) : (
                <Wrench className="w-6 h-6 text-primary" />
              )
            }
            title={
              listGroup === "active"
                ? lang === "bn"
                  ? "কোনো সক্রিয় মেরামত নেই"
                  : "No active repairs"
                : lang === "bn"
                ? "কোনো সম্পন্ন মেরামত নেই"
                : "No completed repairs yet"
            }
            description={
              lang === "bn"
                ? "ফিল্টার পরিবর্তন করে দেখুন অথবা নতুন মেরামত অনুরোধ পাঠান।"
                : "Adjust your filters or submit a new maintenance request."
            }
            actionLabel={
              listGroup === "active"
                ? lang === "bn"
                  ? "সমস্যা জানান"
                  : "Report a Problem"
                : undefined
            }
            onAction={listGroup === "active" ? openCreateTicketModal : undefined}
          />
        ) : (
          <>
            {/* Mobile Compact Cards (< md — eliminates horizontal scroll) */}
            <div className="md:hidden space-y-3">
              {filteredTickets.map((tk) => {
                const total =
                  tk.totalCost ||
                  tk.partsCost +
                    (tk.laborCost ?? tk.mozuriCost) +
                    tk.pettyCashCost;
                const canShowReadyAction =
                  !isManager &&
                  !tk.isLocked &&
                  (tk.status === "awaiting_verification" ||
                    tk.status === "work_done") &&
                  (tk.scope?.toLowerCase() === "common"
                    ? isAdmin
                    : isOwner || isTenant || isAdmin);

                return (
                  <button
                    key={tk.id}
                    type="button"
                    onClick={() => openTicketDrawer(tk.id)}
                    className="w-full text-left rounded-card border-[1.5px] border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low p-4 space-y-3 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-pill bg-surface-container border border-outline-variant font-mono text-xs font-bold text-fg">
                            {tk.flatId === "COMMON" ? "Common" : `Flat ${tk.flatId}`}
                          </span>
                          <span className="text-xs font-mono text-fg-muted tabular-nums">
                            {formatShortDate(toMillis(tk.createdAt), lang)}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-fg leading-snug">
                          {tk.title}
                        </div>
                      </div>
                      <StatusBadge status={tk.status} isLocked={tk.isLocked} />
                    </div>

                    <RepairProgressTracker
                      status={tk.status}
                      isLocked={tk.isLocked}
                      lang={lang}
                      compact
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{tk.category}</span>
                        {tk.vendorName && (
                          <>
                            <span aria-hidden="true">•</span>
                            <span>{tk.vendorName}</span>
                          </>
                        )}
                      </div>
                      {!isTenant && total > 0 && (
                        <span className="font-mono font-bold text-fg tabular-nums">
                          {formatTaka(total, lang)}
                        </span>
                      )}
                    </div>

                    {(canShowReadyAction || unreadTicketIds.has(tk.id)) && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {canShowReadyAction && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-secondary-container text-on-secondary-container text-xs font-bold">
                            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {lang === "bn" ? "যাচাই প্রস্তুত" : "Review & Confirm"}
                            </span>
                          </span>
                        )}
                        {unreadTicketIds.has(tk.id) && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-primary-container text-on-primary-container text-xs font-bold">
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{chatCopy.unreadLabel}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Desktop / Tablet Table (md+) */}
            <Card
              variant="default"
              padding="none"
              className="hidden md:block overflow-hidden"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-surface-container-low text-fg-muted font-bold border-b border-outline-variant uppercase tracking-wider text-xs">
                    <tr>
                      <th className="py-3 px-4">
                        {lang === "bn" ? "তারিখ" : "Date"}
                      </th>
                      <th className="py-3 px-4">
                        {lang === "bn" ? "ফ্ল্যাট" : "Unit"}
                      </th>
                      <th className="py-3 px-4">
                        {lang === "bn" ? "সমস্যা" : "Issue"}
                      </th>
                      <th className="py-3 px-4 hidden lg:table-cell">
                        {lang === "bn" ? "টেকনিশিয়ান" : "Vendor"}
                      </th>
                      <th className="py-3 px-4 hidden lg:table-cell">
                        {lang === "bn" ? "অগ্রগতি" : "Progress"}
                      </th>
                      <th className="py-3 px-4">
                        {lang === "bn" ? "অবস্থা" : "Status"}
                      </th>
                      {!isTenant && (
                        <th className="py-3 px-4 text-right">
                          {lang === "bn" ? "মোট" : "Total"}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60">
                    {filteredTickets.map((tk) => {
                      const total =
                        tk.totalCost ||
                        tk.partsCost +
                          (tk.laborCost ?? tk.mozuriCost) +
                          tk.pettyCashCost;
                      const canShowReadyBadge =
                        !isManager &&
                        !tk.isLocked &&
                        (tk.status === "awaiting_verification" ||
                          tk.status === "work_done") &&
                        (tk.scope?.toLowerCase() === "common"
                          ? isAdmin
                          : isOwner || isTenant || isAdmin);

                      return (
                        <tr
                          key={tk.id}
                          onClick={() => openTicketDrawer(tk.id)}
                          className="cursor-pointer hover:bg-surface-container-low transition-colors"
                        >
                          <td className="py-3.5 px-4 font-mono text-xs text-fg-muted whitespace-nowrap tabular-nums">
                            {formatShortDate(toMillis(tk.createdAt), lang)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="px-2.5 py-0.5 rounded-pill bg-surface-container border border-outline-variant font-mono text-xs font-bold text-fg">
                              {tk.flatId}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 max-w-sm">
                            <div className="font-bold text-fg flex items-center gap-1.5 flex-wrap">
                              <span className="truncate">{tk.title}</span>
                              {tk.isEmergencyOverride && (
                                <AlertTriangle className="w-4 h-4 text-danger shrink-0" />
                              )}
                              {canShowReadyBadge && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill bg-secondary-container text-on-secondary-container text-[11px] font-bold">
                                  <KeyRound className="w-3 h-3" />
                                  {lang === "bn" ? "যাচাই প্রস্তুত" : "Ready"}
                                </span>
                              )}
                              {unreadTicketIds.has(tk.id) && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill bg-primary-container text-on-primary-container text-[11px] font-bold">
                                  <MessageCircle className="w-3 h-3" />
                                  {chatCopy.unreadLabel}
                                </span>
                              )}
                              {(Boolean(tk.receiptPhotoUrls?.length) ||
                                Boolean(tk.receiptPhotoUrl)) &&
                                (tk.receiptVerificationStatus === "verified" ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-pill bg-success-container text-on-success-container text-[11px] font-semibold">
                                    Receipt Verified
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-pill bg-warning-container text-on-warning-container text-[11px] font-semibold">
                                    Receipt Unverified
                                  </span>
                                ))}
                            </div>
                            <div className="text-xs text-fg-muted">
                              {tk.category}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 hidden lg:table-cell text-fg-muted text-xs">
                            {tk.vendorName || "—"}
                          </td>
                          <td className="py-3.5 px-4 hidden lg:table-cell min-w-[160px]">
                            <RepairProgressTracker
                              status={tk.status}
                              isLocked={tk.isLocked}
                              lang={lang}
                              compact
                            />
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <StatusBadge status={tk.status} isLocked={tk.isLocked} />
                          </td>
                          {!isTenant && (
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-fg whitespace-nowrap tabular-nums">
                              {total > 0 ? formatTaka(total, lang) : "—"}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
