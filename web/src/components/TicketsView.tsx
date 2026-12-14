"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { db } from "@/lib/firebase";
import { getRoleFlags } from "@/lib/rbac";
import { isTicketConversationsEnabled } from "@/lib/featureFlags";
import { getTicketConversationCopy } from "@/lib/ticketConversationCopy";
import { subscribeScopedFeedbackThreads } from "@/lib/ticketConversationClient";
import { isFeedbackThreadUnreadForUser } from "@/lib/ticketConversationPolicy";
import { formatNumber, formatShortDate, formatTaka } from "@/lib/formatters";
import { exportLedgerToExcel, exportLedgerToPdf, toMillis } from "@/lib/exportUtils";
import { StatusBadge, getTicketStepIndex } from "@/components/TicketDrawer";
import { useTabTransition } from "@/components/ui/TopNavigationLoader";
import {
  AlertTriangle,
  FileDown,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  MessageCircle,
  Plus,
  Search,
  Wrench,
} from "lucide-react";

type StatusFilter =
  | "all"
  | "open"
  | "awaiting_approval"
  | "in_progress"
  | "awaiting_verification"
  | "completed"
  | "unverified_receipts";

type CategoryFilter = "ALL" | "Plumbing" | "Electrical" | "Lift" | "General";

export default function TicketsView() {
  const searchParams = useSearchParams();
  const { user, profile, activeBuildingId, activeMembership } = useAuth();
  const { lang } = usePreferences();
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

  const initialStatus = (searchParams.get("status") as StatusFilter) || "all";
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    [
      "all",
      "open",
      "awaiting_approval",
      "in_progress",
      "awaiting_verification",
      "completed",
      "unverified_receipts",
    ].includes(initialStatus)
      ? initialStatus
      : "all"
  );
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const s = searchParams.get("status") as StatusFilter | null;
    if (
      s &&
      [
        "all",
        "open",
        "awaiting_approval",
        "in_progress",
        "awaiting_verification",
        "completed",
        "unverified_receipts",
      ].includes(s)
    ) {
      setStatusFilter(s);
    }
  }, [searchParams]);

  useEffect(() => {
    const deepLinkTicketId = searchParams.get("ticketId")?.trim();
    if (!deepLinkTicketId || visibleTickets.length === 0) return;
    if (visibleTickets.some((tk) => tk.id === deepLinkTicketId)) {
      openTicketDrawer(deepLinkTicketId);
    }
  }, [searchParams, visibleTickets, openTicketDrawer]);

  const statusCounts = useMemo(
    () => ({
      all: visibleTickets.length,
      open: visibleTickets.filter((tk) => tk.status === "open").length,
      awaiting_approval: visibleTickets.filter(
        (tk) => tk.status === "awaiting_approval" || tk.status === "pending_approval"
      ).length,
      in_progress: visibleTickets.filter((tk) => tk.status === "in_progress").length,
      awaiting_verification: visibleTickets.filter(
        (tk) => tk.status === "awaiting_verification" || tk.status === "work_done"
      ).length,
      completed: visibleTickets.filter(
        (tk) => tk.status === "completed" || tk.status === "closed" || tk.isLocked
      ).length,
      unverified_receipts: visibleTickets.filter(
        (tk) =>
          (Boolean(tk.receiptPhotoUrls?.length) || Boolean(tk.receiptPhotoUrl)) &&
          tk.receiptVerificationStatus !== "verified"
      ).length,
    }),
    [visibleTickets]
  );

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleTickets.filter((tk) => {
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
        if (categoryFilter === "Lift" && !cat.includes("lift") && !cat.includes("generator"))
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
  }, [visibleTickets, statusFilter, categoryFilter, searchQuery]);

  const kpis = useMemo(() => {
    const commonSpend = visibleTickets
      .filter((t) => t.chargedTo === "COMMON_FUND")
      .reduce((s, t) => s + (t.totalCost || t.partsCost + (t.laborCost ?? t.mozuriCost) + t.pettyCashCost), 0);
    const pettyCashDue = visibleTickets
      .filter((t) => t.paidFrom === "MANAGER_PETTY_CASH" && t.status !== "rejected")
      .reduce((s, t) => s + (t.totalCost || t.partsCost + (t.laborCost ?? t.mozuriCost) + t.pettyCashCost), 0);
    return {
      commonSpend,
      pendingApprovals: statusCounts.awaiting_approval,
      pettyCashDue,
    };
  }, [visibleTickets, statusCounts.awaiting_approval]);

  const statusPills: { key: StatusFilter; label: string; count: number }[] = [
    { key: "all", label: "All", count: statusCounts.all },
    { key: "open", label: "Open", count: statusCounts.open },
    { key: "awaiting_approval", label: "Approval", count: statusCounts.awaiting_approval },
    { key: "in_progress", label: "Working", count: statusCounts.in_progress },
    { key: "awaiting_verification", label: "OTP Ready", count: statusCounts.awaiting_verification },
    { key: "completed", label: "Locked", count: statusCounts.completed },
    { key: "unverified_receipts", label: "Unverified Receipts", count: statusCounts.unverified_receipts },
  ];

  return (
    <div className="space-y-4">
      {/* Header & Exports */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            {lang === "bn" ? "রক্ষণাবেক্ষণ টিকিট" : "Maintenance Tickets"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
            {formatNumber(filteredTickets.length, lang)} of {formatNumber(visibleTickets.length, lang)} tickets shown
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isTenant && (
            <>
              <button
                type="button"
                onClick={() => exportLedgerToExcel(visibleTickets, adjustments)}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] hover:bg-slate-50 dark:hover:bg-[#1c1c21] text-xs font-semibold text-slate-700 dark:text-zinc-200"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={() => exportLedgerToPdf(visibleTickets, adjustments, kpis)}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] hover:bg-slate-50 dark:hover:bg-[#1c1c21] text-xs font-semibold text-slate-700 dark:text-zinc-200"
              >
                <FileDown className="w-3.5 h-3.5 text-[#007AFF]" />
                <span>PDF</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={openCreateTicketModal}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-[#007AFF] hover:bg-[#0062cc] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === "bn" ? "সমস্যা জানান" : "Report Issue"}</span>
          </button>
        </div>
      </div>

      {/* Fast Filter Toolbar */}
      <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, flat (e.g. 5B), or vendor..."
              className="w-full pl-8 pr-3 h-9 rounded-lg border border-slate-200 dark:border-[#26262c] bg-slate-50 dark:bg-[#19191d] text-xs text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) =>
              runWithTransition(() =>
                setCategoryFilter(e.target.value as CategoryFilter)
              )
            }
            className="px-3 h-9 rounded-lg border border-slate-200 dark:border-[#26262c] bg-slate-50 dark:bg-[#19191d] text-xs font-semibold text-slate-700 dark:text-zinc-200 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            <option value="Plumbing">Plumbing</option>
            <option value="Electrical">Electrical</option>
            <option value="Lift">Lift</option>
            <option value="General">General</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {statusPills.map((pill) => {
            const active = statusFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => runWithTransition(() => setStatusFilter(pill.key))}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  active
                    ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                    : "border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-[#1c1c21]"
                }`}
              >
                <span>{pill.label}</span>
                <span className="font-mono text-[10px] tabular-nums opacity-80">
                  {formatNumber(pill.count, lang)}
                </span>
              </button>
            );
          })}
          {isTransitioning && (
            <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#007AFF]">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>{lang === "bn" ? "আপডেট হচ্ছে..." : "Updating..."}</span>
            </span>
          )}
        </div>
      </div>

      {/* Tickets Table */}
      <div
        className={`rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] overflow-hidden transition-opacity duration-200 ${
          isTransitioning ? "opacity-65" : "opacity-100"
        }`}
      >
        {dataLoading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-lg bg-slate-100 dark:bg-[#1c1c21]" />
            ))}
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Wrench className="w-7 h-7 text-slate-400 mx-auto" />
            <div className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
              No matching tickets
            </div>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Try clearing your filters or create a new repair ticket.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-[#19191d] text-slate-500 dark:text-zinc-400 font-semibold border-b border-slate-200 dark:border-[#26262c] uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Unit</th>
                  <th className="py-2.5 px-4">Issue</th>
                  <th className="py-2.5 px-4 hidden md:table-cell">Vendor</th>
                  <th className="py-2.5 px-4 hidden lg:table-cell">Progress</th>
                  <th className="py-2.5 px-4">Status</th>
                  {!isTenant && <th className="py-2.5 px-4 text-right">Total</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#26262c]">
                {filteredTickets.map((tk) => {
                  const total =
                    tk.totalCost ||
                    tk.partsCost + (tk.laborCost ?? tk.mozuriCost) + tk.pettyCashCost;
                  const stepIdx = getTicketStepIndex(tk);
                  const canShowOtpBadge =
                    !isManager &&
                    !tk.isLocked &&
                    (tk.status === "awaiting_verification" || tk.status === "work_done") &&
                    (tk.scope?.toLowerCase() === "common" ? isAdmin : isOwner || isTenant || isAdmin);

                  return (
                    <tr
                      key={tk.id}
                      onClick={() => openTicketDrawer(tk.id)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-[#19191d] transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 dark:text-zinc-400 whitespace-nowrap tabular-nums">
                        {formatShortDate(toMillis(tk.createdAt), lang)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#1c1c21] border border-slate-200 dark:border-[#26262c] font-mono text-[11px] font-bold text-slate-800 dark:text-zinc-200">
                          {tk.flatId}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-1.5 flex-wrap">
                          <span className="truncate">{tk.title}</span>
                          {tk.isEmergencyOverride && (
                            <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                          )}
                          {canShowOtpBadge && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#007AFF]/10 text-[#007AFF] text-[10px] font-mono font-bold">
                              <KeyRound className="w-2.5 h-2.5" />
                              OTP Ready
                            </span>
                          )}
                          {unreadTicketIds.has(tk.id) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill bg-primary-container text-on-primary-container text-[10px] font-semibold">
                              <MessageCircle className="w-2.5 h-2.5" />
                              {chatCopy.unreadLabel}
                            </span>
                          )}
                          {(Boolean(tk.receiptPhotoUrls?.length) || Boolean(tk.receiptPhotoUrl)) &&
                            (tk.receiptVerificationStatus === "verified" ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                                Receipt Verified
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                                Receipt Unverified
                              </span>
                            ))}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                          {tk.category}
                        </div>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell text-slate-600 dark:text-zinc-300">
                        {tk.vendorName || "—"}
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell">
                        <div className="flex items-center gap-1">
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
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={tk.status} isLocked={tk.isLocked} />
                      </td>
                      {!isTenant && (
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 dark:text-zinc-100 whitespace-nowrap tabular-nums">
                          {total > 0 ? formatTaka(total, lang) : "—"}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
