"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { collection, onSnapshot, doc, setDoc, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import AppShell from "@/components/AppShell";
import { usePreferences } from "@/context/PreferencesContext";
import { formatTaka } from "@/lib/formatters";
import {
  exportLedgerToExcel,
  exportLedgerToPdf,
  filterTicketsForTenantPrivacy,
  mapFirestoreTicket,
  toMillis,
  TicketRecord,
  AdjustmentNoteRecord,
} from "@/lib/exportUtils";
import {
  ReceiptText,
  FileSpreadsheet,
  FileDown,
  Printer,
  Plus,
  Search,
  Lock,
  Unlock,
  AlertTriangle,
  AlertCircle,
  Loader2,
  FileBadge,
  X,
} from "lucide-react";

export default function LedgerPage() {
  const router = useRouter();
  const {
    user,
    profile,
    activeBuildingId,
    activeMembership,
    loading: authLoading,
    isEmailVerified,
  } = useAuth();
  const { t } = useI18n();
  const { lang } = usePreferences();

  const [rawTickets, setRawTickets] = useState<TicketRecord[]>([]);
  const [tenantMoveInByFlat, setTenantMoveInByFlat] = useState<Record<string, number>>({});
  const [adjustments, setAdjustments] = useState<AdjustmentNoteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const {
    isAdmin,
    isTenant,
    isManagerOrAdmin,
    normalizedRole: activeRole,
  } = getRoleFlags(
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

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [scopeFilter, setScopeFilter] = useState("ALL");
  const [paidFromFilter, setPaidFromFilter] = useState("ALL");
  const [lockFilter, setLockFilter] = useState("ALL");
  const [activeTab, setActiveTab] = useState<"tickets" | "adjustments">("tickets");

  // Adjustment Modal
  const [showAdjModal, setShowAdjModal] = useState(false);
  const [adjTicketId, setAdjTicketId] = useState("");
  const [adjAmount, setAdjAmount] = useState("");
  const [adjType, setAdjType] = useState<"credit" | "debit">("credit");
  const [adjReason, setAdjReason] = useState("");
  const [adjSubmitting, setAdjSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push("/login");
      } else if (!isEmailVerified) {
        router.push("/verify-email");
      } else if (profile?.mustChangePassword) {
        router.push("/complete-profile");
      } else if (!activeMembership || activeMembership.status !== "approved") {
        router.push("/onboarding");
      } else if (isTenant) {
        router.push("/dashboard");
      }
    }
  }, [user, profile?.mustChangePassword, authLoading, isEmailVerified, activeMembership, isTenant, router]);

  // Real-time Firestore subscriptions (buildingId filter only, client-side sort)
  useEffect(() => {
    if (!user || !isEmailVerified || isTenant) return;
    if (!activeBuildingId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setQueryError(null);

    const tQuery = query(collection(db, "tickets"), where("buildingId", "==", activeBuildingId));
    const unsubTickets = onSnapshot(
      tQuery,
      (tSnap) => {
        const ticketList: TicketRecord[] = [];
        tSnap.forEach((d) => {
          ticketList.push(mapFirestoreTicket(d.id, d.data()));
        });
        ticketList.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setRawTickets(ticketList);
        setLoading(false);
      },
      (err) => {
        console.error("Could not subscribe to ledger tickets:", err);
        setQueryError((prev) =>
          prev ? `${prev} | Tickets: ${err.message}` : `Failed to load ledger tickets: ${err.message}`
        );
        setLoading(false);
      }
    );

    const aQuery = query(
      collection(db, "adjustment_notes"),
      where("buildingId", "==", activeBuildingId)
    );
    const unsubAdj = onSnapshot(
      aQuery,
      (aSnap) => {
        const adjList: AdjustmentNoteRecord[] = [];
        aSnap.forEach((d) => {
          const data = d.data();
          adjList.push({
            id: d.id,
            buildingId: data.buildingId,
            ticketId: data.ticketId,
            amount: Number(data.amount) || 0,
            type: data.type || "credit",
            reason: data.reason || "",
            authorizedBy: data.authorizedBy || "Treasurer",
            createdAt: toMillis(data.createdAt) || Date.now(),
          });
        });
        adjList.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setAdjustments(adjList);
      },
      (err) => {
        console.error("Could not subscribe to adjustment notes:", err);
        setQueryError((prev) =>
          prev
            ? `${prev} | Adjustments: ${err.message}`
            : `Failed to load adjustment notes: ${err.message}`
        );
      }
    );

    return () => {
      unsubTickets();
      unsubAdj();
    };
  }, [user, isEmailVerified, activeBuildingId, isTenant]);

  // Tenant move-in privacy listeners on flats/{buildingId}_{flatId}
  useEffect(() => {
    if (!user || !isEmailVerified || activeRole !== "tenant" || !activeBuildingId || assignedFlats.length === 0) {
      setTenantMoveInByFlat({});
      return;
    }

    const fallbackMoveMs = toMillis(profile?.tenantMoveInDate);
    const unsubs = assignedFlats.map((flat) =>
      onSnapshot(
        doc(db, "flats", `${activeBuildingId}_${flat}`),
        (flatSnap) => {
          const moveMs = flatSnap.exists()
            ? toMillis(flatSnap.data().tenantMoveInDate || profile?.tenantMoveInDate)
            : fallbackMoveMs;
          setTenantMoveInByFlat((prev) => ({ ...prev, [flat]: moveMs }));
        },
        (err) => {
          console.error("Ledger flat privacy listener error:", err);
          setTenantMoveInByFlat((prev) => ({ ...prev, [flat]: fallbackMoveMs }));
        }
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user, isEmailVerified, activeRole, activeBuildingId, assignedFlats, profile?.tenantMoveInDate]);

  const tickets = useMemo(
    () =>
      filterTicketsForTenantPrivacy(
        rawTickets,
        activeRole,
        assignedFlats,
        tenantMoveInByFlat,
        activeMembership?.isFoundingOwner
      ),
    [rawTickets, activeRole, assignedFlats, tenantMoveInByFlat, activeMembership?.isFoundingOwner]
  );

  // Handle Save Adjustment Note
  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      setMutationError("Only Building Committee Admins or Founding Owners can record adjustment notes.");
      setShowAdjModal(false);
      return;
    }
    if (!adjAmount || !adjReason) return;

    try {
      setAdjSubmitting(true);
      setMutationError(null);
      const noteId = `ADJ-${Date.now()}`;
      await setDoc(doc(db, "adjustment_notes", noteId), {
        noteId,
        buildingId: activeBuildingId || "DEFAULT",
        ticketId: adjTicketId.trim() || null,
        amount: parseFloat(adjAmount),
        type: adjType,
        reason: adjReason.trim(),
        authorizedBy: profile?.fullName || user?.displayName || "Committee Treasurer",
        authorizedByUid: user?.uid,
        createdAt: Date.now(),
      });

      setShowAdjModal(false);
      setAdjTicketId("");
      setAdjAmount("");
      setAdjReason("");
    } catch (e: unknown) {
      console.error("Failed to record adjustment note:", e);
      const message = e instanceof Error ? e.message : "Failed to record adjustment note.";
      setMutationError(`Failed to save adjustment note: ${message}`);
      setShowAdjModal(false);
    } finally {
      setAdjSubmitting(false);
    }
  };

  // Filtered tickets
  const filteredTickets = tickets.filter((t) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      t.title.toLowerCase().includes(term) ||
      t.flatId.toLowerCase().includes(term) ||
      t.id.toLowerCase().includes(term);

    const normalizedScope =
      t.isInterFlat || t.category === "INTER_FLAT_LEAK"
        ? "INTER_FLAT_LEAK"
        : (t.scope || t.category || "FLAT").toUpperCase();
    const matchesScope = scopeFilter === "ALL" || normalizedScope === scopeFilter;
    const matchesPaidFrom = paidFromFilter === "ALL" || t.paidFrom === paidFromFilter;
    const matchesLock =
      lockFilter === "ALL" ||
      (lockFilter === "LOCKED" && t.isLocked) ||
      (lockFilter === "OPEN" && !t.isLocked);

    return matchesSearch && matchesScope && matchesPaidFrom && matchesLock;
  });

  // Calculate totals
  const totalSpend = tickets.reduce(
    (sum, t) => sum + (t.totalCost || t.partsCost + t.mozuriCost + t.pettyCashCost),
    0
  );
  const commonSpend = tickets
    .filter((t) => t.chargedTo === "COMMON_FUND")
    .reduce((sum, t) => sum + (t.totalCost || t.partsCost + t.mozuriCost + t.pettyCashCost), 0);
  const pettyCashSpend = tickets
    .filter((t) => t.paidFrom === "MANAGER_PETTY_CASH")
    .reduce((sum, t) => sum + (t.totalCost || t.partsCost + t.mozuriCost + t.pettyCashCost), 0);

  const kpis = {
    commonSpend,
    pendingApprovals: tickets.filter(
      (t) => t.status === "awaiting_approval" || t.status === "pending_approval"
    ).length,
    pettyCashDue: pettyCashSpend,
  };

  if (authLoading || (!user && !authLoading) || isTenant || profile?.mustChangePassword) {
    return (
      <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#007AFF]" />
      </div>
    );
  }

  return (
    <AppShell title={t("ledgerTitle")} subtitle={t("ledgerSubtitle")}>
      <div className="space-y-5">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#26262c]">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-[#007AFF] text-white">
                <ReceiptText className="w-4 h-4" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
                {t("ledgerTitle")}
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
              {t("ledgerSubtitle")}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              {activeMembership?.apartmentCode && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 text-[11px] font-bold text-[#007AFF] font-mono">
                  Code: {activeMembership.apartmentCode}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#1c1c21] border border-slate-200 dark:border-[#26262c] text-[11px] font-semibold text-slate-700 dark:text-zinc-300 font-mono">
                Building ID: {activeBuildingId || "UNSET"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => exportLedgerToExcel(tickets, adjustments)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{t("exportExcel")}</span>
            </button>
            <button
              onClick={() => exportLedgerToPdf(tickets, adjustments, kpis)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0062cc] text-white text-xs font-semibold transition-colors"
            >
              <FileDown className="w-4 h-4" />
              <span>{t("exportPdf")}</span>
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-[#26262c] hover:bg-slate-100 dark:hover:bg-[#1c1c21] text-slate-700 dark:text-zinc-200 text-xs font-semibold transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Print View</span>
            </button>
            {isAdmin && (
              <button
                onClick={() => setShowAdjModal(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-zinc-100 hover:bg-slate-800 dark:hover:bg-zinc-200 text-white dark:text-slate-900 text-xs font-semibold transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{t("newAdjustment")}</span>
              </button>
            )}
          </div>
        </div>

        {/* Visible Firestore Query / Mutation Error Banner */}
        {(queryError || mutationError) && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-800 flex items-start gap-3 shadow-sm">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1 break-all flex-1">
              <div className="font-bold text-red-900">Firestore Error</div>
              <p className="font-mono">{queryError || mutationError}</p>
            </div>
            {mutationError && (
              <button
                type="button"
                onClick={() => setMutationError(null)}
                className="p-1 text-red-600 hover:text-red-800"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Ledger Summary Bar */}
        <div
          className={`grid grid-cols-1 ${
            isManagerOrAdmin ? "sm:grid-cols-3" : "sm:grid-cols-2"
          } gap-3.5`}
        >
          <div className="p-4 rounded-xl bg-white dark:bg-[#141417] border border-slate-200 dark:border-[#26262c]">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400 uppercase">{t("totalSpend")}</div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-zinc-100 mt-1">
              {formatTaka(totalSpend, lang)}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#141417] border border-slate-200 dark:border-[#26262c]">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400 uppercase">{t("chargedToCommon")}</div>
            <div className="text-xl font-bold font-mono tabular-nums text-[#007AFF] mt-1">
              {formatTaka(commonSpend, lang)}
            </div>
          </div>
          {isManagerOrAdmin && (
            <div className="p-4 rounded-xl bg-white dark:bg-[#141417] border border-slate-200 dark:border-[#26262c]">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400 uppercase">{t("paidFromPetty")}</div>
              <div className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
                {formatTaka(pettyCashSpend, lang)}
              </div>
            </div>
          )}
        </div>

        {/* Tabs & Search controls */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-xl text-xs font-bold w-full sm:w-auto">
            <button
              onClick={() => setActiveTab("tickets")}
              className={`px-4 py-1.5 rounded-lg transition-all ${
                activeTab === "tickets" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t("maintenanceTickets")} ({tickets.length})
            </button>
            <button
              onClick={() => setActiveTab("adjustments")}
              className={`px-4 py-1.5 rounded-lg transition-all ${
                activeTab === "adjustments" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t("treasurerNotes")} ({adjustments.length})
            </button>
          </div>

          {activeTab === "tickets" && (
            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              {/* Search */}
              <div className="relative flex-1 sm:w-56">
                <input
                  type="text"
                  placeholder={t("searchPlaceholder")}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>

              {/* Scope filter */}
              <select
                value={scopeFilter}
                onChange={(e) => setScopeFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-sky-600 focus:outline-none"
              >
                <option value="ALL">{t("allScopes")}</option>
                <option value="FLAT">{t("flatOnly")}</option>
                <option value="COMMON">{t("commonOnly")}</option>
                <option value="INTER_FLAT_LEAK">{t("interFlatLeak")}</option>
              </select>

              {/* Paid From filter (Admin / Manager only) */}
              {isManagerOrAdmin && (
                <select
                  value={paidFromFilter}
                  onChange={(e) => setPaidFromFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-sky-600 focus:outline-none"
                >
                  <option value="ALL">All Sources</option>
                  <option value="MANAGER_PETTY_CASH">Petty Cash</option>
                  <option value="COMMITTEE_FUND">Committee Fund</option>
                </select>
              )}

              {/* Lock filter */}
              <select
                value={lockFilter}
                onChange={(e) => setLockFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold focus:ring-2 focus:ring-sky-600 focus:outline-none"
              >
                <option value="ALL">All Status</option>
                <option value="LOCKED">Locked 🔒</option>
                <option value="OPEN">Open 🔓</option>
              </select>
            </div>
          )}
        </div>

        {/* TAB 1: Tickets Ledger Table */}
        {activeTab === "tickets" && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {loading ? (
              <div className="py-16 flex justify-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-sky-700" />
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                {t("noTickets")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-4">{t("date")}</th>
                      <th className="py-3 px-4">{t("ticket")}</th>
                      <th className="py-3 px-4">{t("flat")}</th>
                      <th className="py-3 px-4">{t("category")}</th>
                      {isManagerOrAdmin && <th className="py-3 px-4">{t("paidFrom")}</th>}
                      <th className="py-3 px-4">{t("chargedTo")}</th>
                      <th className="py-3 px-4 text-right">{t("parts")}</th>
                      <th className="py-3 px-4 text-right">{t("labor")}</th>
                      <th className="py-3 px-4 text-right">{t("petty")}</th>
                      <th className="py-3 px-4 text-right">{t("totalCost")}</th>
                      <th className="py-3 px-4 text-center">{t("lockStatus")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {filteredTickets.map((tRec) => {
                      const cost = tRec.totalCost || tRec.partsCost + tRec.mozuriCost + tRec.pettyCashCost;
                      return (
                        <tr key={tRec.id} className="hover:bg-slate-50/60">
                          <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                            {new Date(toMillis(tRec.createdAt)).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-4 font-semibold">
                            <div className="flex items-center gap-1.5 text-slate-900">
                              <span>{tRec.title}</span>
                              {tRec.isEmergencyOverride && (
                                <span title="Emergency Override">
                                  <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">#{tRec.id.slice(0, 8)}</div>
                          </td>
                          <td className="py-3 px-4 font-extrabold text-sky-900">{tRec.flatId}</td>
                          <td className="py-3 px-4 text-[11px] font-medium">{tRec.category}</td>
                          {isManagerOrAdmin && (
                            <td className="py-3 px-4">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                {tRec.paidFrom === "MANAGER_PETTY_CASH" ? "Petty Cash" : "Committee"}
                              </span>
                            </td>
                          )}
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                tRec.chargedTo === "COMMON_FUND"
                                  ? "bg-indigo-100 text-indigo-800"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {tRec.chargedTo === "COMMON_FUND" ? "Common Fund" : "Flat Private"}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono">৳ {tRec.partsCost.toLocaleString()}</td>
                          <td className="py-3 px-4 text-right font-mono">৳ {tRec.mozuriCost.toLocaleString()}</td>
                          <td className="py-3 px-4 text-right font-mono">৳ {tRec.pettyCashCost.toLocaleString()}</td>
                          <td className="py-3 px-4 text-right font-black text-sky-950 font-mono">
                            ৳ {cost.toLocaleString()}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {tRec.isLocked ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                <Lock className="w-3 h-3" />
                                <span>{t("locked")}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                                <Unlock className="w-3 h-3" />
                                <span>{t("open")}</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Treasurer Adjustment Notes Table */}
        {activeTab === "adjustments" && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {adjustments.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                {t("noAdjustments")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Note ID</th>
                      <th className="py-3 px-4">{t("date")}</th>
                      <th className="py-3 px-4">Linked Ticket</th>
                      <th className="py-3 px-4">{t("adjustmentType")}</th>
                      <th className="py-3 px-4">{t("amountBdt")}</th>
                      <th className="py-3 px-4">{t("auditReason")}</th>
                      <th className="py-3 px-4">Authorized By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {adjustments.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">{a.id}</td>
                        <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                          {new Date(toMillis(a.createdAt)).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600">{a.ticketId || "N/A"}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              a.type === "credit"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {a.type.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold font-mono">৳ {a.amount.toLocaleString()} BDT</td>
                        <td className="py-3 px-4">{a.reason}</td>
                        <td className="py-3 px-4 font-semibold text-slate-700">{a.authorizedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Adjustment Note Modal */}
      {showAdjModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 border border-slate-200">
            <div className="flex items-center gap-2 mb-1">
              <FileBadge className="w-5 h-5 text-sky-700" />
              <h3 className="text-lg font-bold text-slate-900">{t("newAdjustment")}</h3>
            </div>
            <p className="text-xs text-slate-500 mb-4">{t("ledgerSubtitle")}</p>

            <form onSubmit={handleSaveAdjustment} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{t("adjustmentType")}</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjType("credit")}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      adjType === "credit"
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    {t("credit")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjType("debit")}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      adjType === "debit"
                        ? "border-red-600 bg-red-50 text-red-800 ring-1 ring-red-600"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    {t("debit")}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{t("amountBdt")} *</label>
                <input
                  type="number"
                  step="any"
                  required
                  placeholder="e.g. 1500"
                  value={adjAmount}
                  onChange={(e) => setAdjAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-bold focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{t("linkedTicket")}</label>
                <input
                  type="text"
                  placeholder="e.g. TICKET-12345"
                  value={adjTicketId}
                  onChange={(e) => setAdjTicketId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{t("auditReason")} *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Explain why this financial adjustment was made..."
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-sky-600 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdjModal(false)}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={adjSubmitting}
                  className="flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-1"
                >
                  {adjSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : t("commitNote")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
