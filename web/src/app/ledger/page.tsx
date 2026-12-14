"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, getAssignedFlats } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useSeniorPreferences } from "@/context/SeniorPreferencesContext";
import { useWorkspaceData } from "@/context/WorkspaceDataContext";
import { getRoleFlags } from "@/lib/rbac";
import { subscribeScopedServiceBills } from "@/lib/scopedQueries";
import { calculateCommitteeCashflow } from "@/lib/domainMath";
import { formatNumber, formatShortDate, formatTaka } from "@/lib/formatters";
import AppShell from "@/components/AppShell";
import { StatusBadge } from "@/components/Badges";
import IMonoAttribution from "@/components/IMonoAttribution";
import DocumentPreviewModal from "@/components/documents/DocumentPreviewModal";
import AdjustmentNoteModal from "@/components/ledger/AdjustmentNoteModal";
import CommitteeCashflowCard from "@/components/ledger/CommitteeCashflowCard";
import NrbDigestModal from "@/components/ledger/NrbDigestModal";
import { TableLedgerSkeleton } from "@/components/ui/BashaCareSkeleton";
import { useTabTransition } from "@/components/ui/TopNavigationLoader";
import { DocumentGenerateRequest } from "@/types/documents";
import {
  exportLedgerToExcel,
  exportLedgerToPdf,
  TicketRecord,
  toMillis,
} from "@/lib/exportUtils";
import {
  BuildingExpense,
  CommitteeBalanceSummary,
  formatMonthKeyLabel,
  getRecentMonthKeys,
  ServiceBill,
} from "@/types/accounting";
import {
  AlertCircle,
  AlertTriangle,
  FileDown,
  FileSpreadsheet,
  FileText,
  Loader2,
  Mail,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Wallet,
} from "lucide-react";

type AdminLedgerTab = "all" | "flats" | "common" | "petty" | "adjustments";
type OwnerLedgerTab = "my_flats" | "common";

function getMonthKey(ms: number): string {
  const d = new Date(ms || Date.now());
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function getTicketTotal(tk: TicketRecord): number {
  return (
    tk.totalCost ||
    (tk.partsCost || 0) + (tk.laborCost ?? tk.mozuriCost ?? 0) + (tk.pettyCashCost || 0)
  );
}

function LedgerPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile, activeBuildingId, activeMembership, loading: authLoading, isEmailVerified } =
    useAuth();
  const { t } = useI18n();
  const { lang } = usePreferences();
  const { easyMode } = useSeniorPreferences();
  const {
    visibleTickets,
    adjustments,
    dataLoading,
    queryError,
    openTicketDrawer,
  } = useWorkspaceData();

  const { isAdmin, isManager, isOwner, isTenant, isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );
  const { isTransitioning, runWithTransition } = useTabTransition(220);

  const assignedFlats = useMemo(
    () =>
      getAssignedFlats(
        activeMembership || (profile?.flatId ? { flatId: profile.flatId } : null)
      ),
    [activeMembership, profile?.flatId]
  );

  // Role-scoped tabs
  const [adminTab, setAdminTab] = useState<AdminLedgerTab>("all");
  const [ownerTab, setOwnerTab] = useState<OwnerLedgerTab>("my_flats");
  const [selectedOwnerFlat, setSelectedOwnerFlat] = useState<string>("ALL");
  const [managerShowAdjustments, setManagerShowAdjustments] = useState(false);

  // Filters
  const [monthFilter, setMonthFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [lockedOnly, setLockedOnly] = useState(false);
  const [unverifiedReceiptsOnly, setUnverifiedReceiptsOnly] = useState(false);

  // Admin Adjustment Modal
  const [showAdjModal, setShowAdjModal] = useState(false);

  // Committee Cashflow & NRB Digest state
  const [serviceBills, setServiceBills] = useState<ServiceBill[]>([]);
  const [buildingExpenses, setBuildingExpenses] = useState<BuildingExpense[]>([]);
  const [showDigestModal, setShowDigestModal] = useState(false);
  const [docRequest, setDocRequest] = useState<DocumentGenerateRequest | null>(null);
  const [docModalTitle, setDocModalTitle] = useState<string | undefined>(undefined);

  // Deep link ?digest=1
  useEffect(() => {
    if (searchParams.get("digest") === "1" && isAdmin && !authLoading) {
      setShowDigestModal(true);
    }
  }, [searchParams, isAdmin, authLoading]);

  // Subscribe to service_bills and building_expenses for Committee Cashflow
  useEffect(() => {
    if (
      !activeBuildingId ||
      !user ||
      !activeMembership ||
      activeMembership.status !== "approved" ||
      isTenant
    ) {
      setServiceBills([]);
      setBuildingExpenses([]);
      return;
    }

    const unsubBills = subscribeScopedServiceBills({
      db,
      buildingId: activeBuildingId,
      isManagerOrAdmin,
      assignedFlats,
      onDocs: (docs) => {
        const list: ServiceBill[] = [];
        docs.forEach((d) => {
          const data = d.data() as ServiceBill;
          list.push({ ...data, id: d.id, totalDue: Number(data.totalDue) || 0 });
        });
        setServiceBills(list);
      },
      onError: () => setServiceBills([]),
    });

    const unsubExpenses = onSnapshot(
      query(collection(db, "building_expenses"), where("buildingId", "==", activeBuildingId)),
      (snap) => {
        const list: BuildingExpense[] = [];
        snap.forEach((d) => {
          const data = d.data() as BuildingExpense;
          list.push({ ...data, id: d.id, amount: Number(data.amount) || 0 });
        });
        setBuildingExpenses(list);
      },
      () => setBuildingExpenses([])
    );

    return () => {
      unsubBills();
      unsubExpenses();
    };
  }, [activeBuildingId, user, activeMembership, isTenant, isManagerOrAdmin, assignedFlats]);

  // Strict Tenant Block
  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.replace("/login");
      } else if (!isEmailVerified) {
        router.replace("/verify-email");
      } else if (profile?.mustChangePassword) {
        router.replace("/complete-profile");
      } else if (!activeMembership || activeMembership.status !== "approved") {
        router.replace("/onboarding");
      } else if (isTenant) {
        router.replace("/dashboard");
      }
    }
  }, [user, profile?.mustChangePassword, authLoading, isEmailVerified, activeMembership, isTenant, router]);

  // Role-scoped base tickets
  const roleScopedTickets = useMemo(() => {
    if (isAdmin) {
      if (adminTab === "flats") {
        return visibleTickets.filter(
          (tk) => tk.scope?.toLowerCase() !== "common" && tk.flatId?.toUpperCase() !== "COMMON"
        );
      }
      if (adminTab === "common") {
        return visibleTickets.filter(
          (tk) =>
            tk.scope?.toLowerCase() === "common" ||
            tk.flatId?.toUpperCase() === "COMMON" ||
            tk.chargedTo === "COMMON_FUND"
        );
      }
      if (adminTab === "petty") {
        return visibleTickets.filter(
          (tk) => tk.paidFrom === "MANAGER_PETTY_CASH" || (tk.pettyCashCost || 0) > 0
        );
      }
      return visibleTickets;
    }

    if (isOwner) {
      if (ownerTab === "common") {
        return visibleTickets.filter(
          (tk) => tk.scope?.toLowerCase() === "common" || tk.flatId?.toUpperCase() === "COMMON"
        );
      }
      const ownFlatsTickets = visibleTickets.filter((tk) => {
        const isCommon =
          tk.scope?.toLowerCase() === "common" || tk.flatId?.toUpperCase() === "COMMON";
        if (isCommon) return false;
        const tkFlat = (tk.flatId || "").trim().toUpperCase();
        return assignedFlats.includes(tkFlat);
      });
      if (selectedOwnerFlat !== "ALL" && assignedFlats.includes(selectedOwnerFlat)) {
        return ownFlatsTickets.filter(
          (tk) => (tk.flatId || "").trim().toUpperCase() === selectedOwnerFlat
        );
      }
      return ownFlatsTickets;
    }

    // Manager
    return visibleTickets;
  }, [isAdmin, isOwner, adminTab, ownerTab, selectedOwnerFlat, visibleTickets, assignedFlats]);

  // Detected month pills from role-scoped tickets, service_bills, and building_expenses
  const availableMonths = useMemo(() => {
    const map = new Map<string, number>();
    for (const tk of roleScopedTickets) {
      const ms = toMillis(tk.createdAt);
      const key = getMonthKey(ms);
      if (!map.has(key) || (map.get(key) || 0) < ms) {
        map.set(key, ms);
      }
    }
    for (const b of serviceBills) {
      const label = formatMonthKeyLabel(b.monthKey, "en");
      const ms = new Date(`${b.monthKey}-01T12:00:00Z`).getTime() || 0;
      if (label && (!map.has(label) || (map.get(label) || 0) < ms)) {
        map.set(label, ms);
      }
    }
    for (const e of buildingExpenses) {
      const label = formatMonthKeyLabel(e.monthKey, "en");
      const ms = new Date(`${e.monthKey}-01T12:00:00Z`).getTime() || 0;
      if (label && (!map.has(label) || (map.get(label) || 0) < ms)) {
        map.set(label, ms);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => k);
  }, [roleScopedTickets, serviceBills, buildingExpenses]);

  const monthFilterAsIso = useMemo(() => {
    if (monthFilter === "ALL") return getRecentMonthKeys(1)[0];
    const matchBill = serviceBills.find(
      (b) => formatMonthKeyLabel(b.monthKey, "en") === monthFilter
    );
    if (matchBill) return matchBill.monthKey;
    const matchExp = buildingExpenses.find(
      (e) => formatMonthKeyLabel(e.monthKey, "en") === monthFilter
    );
    if (matchExp) return matchExp.monthKey;
    const parsed = new Date(`1 ${monthFilter}`);
    if (!Number.isNaN(parsed.getTime())) {
      return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}`;
    }
    return getRecentMonthKeys(1)[0];
  }, [monthFilter, serviceBills, buildingExpenses]);

  const statementFlatForPdf = useMemo(() => {
    if (isOwner) {
      return selectedOwnerFlat !== "ALL" ? selectedOwnerFlat : assignedFlats[0] || "";
    }
    const billFlat = serviceBills.find(
      (b) => b.flatNumber && b.flatNumber.toUpperCase() !== "COMMON"
    )?.flatNumber;
    if (billFlat) return billFlat;
    const ticketFlat = roleScopedTickets.find(
      (tk) => tk.flatId && tk.flatId.toUpperCase() !== "COMMON"
    )?.flatId;
    return ticketFlat || assignedFlats[0] || "";
  }, [isOwner, selectedOwnerFlat, assignedFlats, serviceBills, roleScopedTickets]);

  const filteredServiceBills = useMemo(() => {
    if (monthFilter === "ALL") return serviceBills;
    return serviceBills.filter((b) => formatMonthKeyLabel(b.monthKey, "en") === monthFilter);
  }, [serviceBills, monthFilter]);

  const filteredBuildingExpenses = useMemo(() => {
    if (monthFilter === "ALL") return buildingExpenses;
    return buildingExpenses.filter((e) => formatMonthKeyLabel(e.monthKey, "en") === monthFilter);
  }, [buildingExpenses, monthFilter]);

  const committeeCashflow = useMemo<CommitteeBalanceSummary>(() => {
    const ticketsForMonth = visibleTickets.filter(
      (tk) => monthFilter === "ALL" || getMonthKey(toMillis(tk.createdAt)) === monthFilter
    );
    return calculateCommitteeCashflow({
      bills: filteredServiceBills,
      tickets: ticketsForMonth,
      expenses: filteredBuildingExpenses,
      monthKey: monthFilter === "ALL" ? "ALL" : monthFilterAsIso,
    });
  }, [
    filteredServiceBills,
    filteredBuildingExpenses,
    visibleTickets,
    monthFilter,
    monthFilterAsIso,
  ]);

  const unverifiedReceiptsCount = useMemo(
    () =>
      roleScopedTickets.filter(
        (tk) => Boolean(tk.receiptPhotoUrl) && tk.receiptVerificationStatus !== "verified"
      ).length,
    [roleScopedTickets]
  );

  // Apply month, lock toggle, receipt audit, and search filters
  const filteredTickets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return roleScopedTickets.filter((tk) => {
      if (lockedOnly && !tk.isLocked) return false;
      if (
        unverifiedReceiptsOnly &&
        (!tk.receiptPhotoUrl || tk.receiptVerificationStatus === "verified")
      ) {
        return false;
      }
      if (monthFilter !== "ALL") {
        if (getMonthKey(toMillis(tk.createdAt)) !== monthFilter) return false;
      }
      if (!q) return true;
      return (
        tk.title.toLowerCase().includes(q) ||
        tk.flatId.toLowerCase().includes(q) ||
        (tk.vendorName || "").toLowerCase().includes(q) ||
        tk.id.toLowerCase().includes(q)
      );
    });
  }, [roleScopedTickets, lockedOnly, unverifiedReceiptsOnly, monthFilter, searchTerm]);

  // KPI Totals across filteredTickets
  const totals = useMemo(() => {
    let lockedSpend = 0;
    let parts = 0;
    let labor = 0;
    let petty = 0;
    let allSpend = 0;

    for (const tk of filteredTickets) {
      const tkTotal = getTicketTotal(tk);
      allSpend += tkTotal;
      if (tk.isLocked || tk.status === "completed" || tk.status === "closed") {
        lockedSpend += tkTotal;
      }
      parts += tk.partsCost || 0;
      labor += tk.laborCost ?? tk.mozuriCost ?? 0;
      petty += tk.pettyCashCost || 0;
    }
    return { lockedSpend, parts, labor, petty, allSpend };
  }, [filteredTickets]);

  const unsettledPettyCashDue = useMemo(
    () =>
      visibleTickets
        .filter(
          (tk) =>
            tk.paidFrom === "MANAGER_PETTY_CASH" &&
            tk.status !== "rejected" &&
            (tk.isLocked ||
              tk.status === "completed" ||
              tk.status === "closed" ||
              (tk.pettyCashCost || 0) > 0)
        )
        .reduce((sum, tk) => sum + (tk.pettyCashCost || getTicketTotal(tk)), 0),
    [visibleTickets]
  );

  const pdfKpis = useMemo(
    () => ({
      commonSpend: visibleTickets
        .filter((t) => t.chargedTo === "COMMON_FUND")
        .reduce((s, t) => s + getTicketTotal(t), 0),
      pendingApprovals: visibleTickets.filter(
        (t) => t.status === "awaiting_approval" || t.status === "pending_approval"
      ).length,
      pettyCashDue: unsettledPettyCashDue,
    }),
    [visibleTickets, unsettledPettyCashDue]
  );

  const activeFilterLabel = useMemo(() => {
    if (isAdmin) {
      return adminTab === "all"
        ? "All Spend"
        : adminTab === "flats"
        ? "Flat Repairs"
        : adminTab === "common"
        ? "Common Fund"
        : adminTab === "petty"
        ? "Petty Cash"
        : "Treasurer Adjustments";
    }
    if (isOwner) {
      return ownerTab === "common"
        ? "Common Fund"
        : selectedOwnerFlat !== "ALL"
        ? `Flat ${selectedOwnerFlat}`
        : `My Flats (${assignedFlats.join(", ")})`;
    }
    return "Operational Repair Spend";
  }, [isAdmin, isOwner, adminTab, ownerTab, selectedOwnerFlat, assignedFlats]);

  if (
    authLoading ||
    !user ||
    !isEmailVerified ||
    profile?.mustChangePassword ||
    !activeMembership ||
    activeMembership.status !== "approved" ||
    isTenant
  ) {
    return (
      <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#007AFF]" />
      </div>
    );
  }

  const showingAdjustmentsTable =
    (isAdmin && adminTab === "adjustments") || (isManager && managerShowAdjustments);

  return (
    <AppShell title={t("ledgerTitle")} subtitle={t("ledgerSubtitle")}>
      <div className="space-y-5">
        {/* Top Action Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-100">
              {lang === "bn" ? "আর্থিক খতিয়ান ও হিসাব" : "Financial Ledger"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {activeMembership.buildingName} • {activeFilterLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] hover:border-[#007AFF] text-xs font-semibold text-[#111114] dark:text-[#F2F2F7]"
            >
              <Printer className="w-4 h-4 text-[#007AFF]" />
              <span>{lang === "bn" ? "রসিদ প্রিন্ট" : "Print Large Receipt"}</span>
            </button>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                lang === "bn"
                  ? `BashaCare হিসাব (${activeMembership.buildingName})\nসময়কাল: ${monthFilter}\nমোট খরচ: ${formatTaka(
                      totals.allSpend,
                      "bn"
                    )}\nমোট এন্ট্রি: ${formatNumber(filteredTickets.length, "bn")} টি`
                  : `BashaCare Financial Summary (${activeMembership.buildingName})\nPeriod: ${monthFilter}\nTotal Spend: ${formatTaka(
                      totals.allSpend,
                      "en"
                    )}\nEntries: ${filteredTickets.length}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{lang === "bn" ? "হোয়াটসঅ্যাপে পাঠান" : "Share on WhatsApp"}</span>
            </a>

            <button
              type="button"
              onClick={() =>
                exportLedgerToExcel(
                  filteredTickets,
                  adjustments,
                  "BashaCare_Financial_Ledger.xlsx",
                  {
                    serviceBills: filteredServiceBills,
                    buildingExpenses: filteredBuildingExpenses,
                  }
                )
              }
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] hover:bg-[#F2F2F7] dark:hover:bg-[#2C2C2E] text-xs font-semibold text-[#111114] dark:text-[#F2F2F7]"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Export Excel</span>
            </button>

            <button
              type="button"
              onClick={() =>
                exportLedgerToPdf(
                  filteredTickets,
                  adjustments,
                  pdfKpis,
                  "BashaCare_Financial_Statement.pdf",
                  {
                    buildingName: activeMembership.buildingName,
                    filterLabel: activeFilterLabel,
                    monthLabel: monthFilter,
                    committeeCashflow,
                  }
                )
              }
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-[#007AFF] hover:bg-[#0062cc] text-white text-xs font-semibold"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export PDF Report</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDocModalTitle(
                  lang === "bn"
                    ? `মাসিক কমিটি আর্থিক বিবরণী (${monthFilterAsIso})`
                    : `Committee Monthly Statement (${monthFilterAsIso})`
                );
                setDocRequest({
                  type: "committee_monthly_statement",
                  buildingId: activeBuildingId,
                  monthKey: monthFilterAsIso,
                  lang: lang === "bn" ? "bn" : "en",
                  paperSize: "a4",
                });
              }}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-[#144227] hover:bg-[#0F331E] text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{lang === "bn" ? "কমিটি স্টেটমেন্ট PDF" : "Committee Statement PDF"}</span>
            </button>

            {statementFlatForPdf && (
              <button
                type="button"
                onClick={() => {
                  setDocModalTitle(
                    lang === "bn"
                      ? `ফ্ল্যাট আর্থিক বিবরণী (${statementFlatForPdf})`
                      : `Flat Financial Statement (${statementFlatForPdf})`
                  );
                  setDocRequest({
                    type: "flat_financial_statement",
                    buildingId: activeBuildingId,
                    flatNumber: statementFlatForPdf,
                    lang: lang === "bn" ? "bn" : "en",
                    paperSize: "a4",
                  });
                }}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl border border-[#144227]/30 bg-[#E4EDE5]/60 dark:bg-[#144227]/20 hover:bg-[#E4EDE5] text-[#144227] dark:text-[#A1D2AD] text-xs font-semibold"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>
                  {lang === "bn"
                    ? `ফ্ল্যাট ${statementFlatForPdf} স্টেটমেন্ট`
                    : `Flat ${statementFlatForPdf} PDF`}
                </span>
              </button>
            )}

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setShowDigestModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[#007AFF]/30 bg-[#007AFF]/10 hover:bg-[#007AFF]/15 text-[#007AFF] dark:text-[#0A84FF] text-xs font-semibold"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Send NRB Monthly Digest</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAdjModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-slate-900 dark:bg-zinc-100 text-white dark:text-slate-900 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t("newAdjustment")}</span>
                </button>
              </>
            )}
          </div>
        </div>

        <CommitteeCashflowCard
          monthLabel={monthFilter === "ALL" ? "All Months" : monthFilter}
          cashflow={committeeCashflow}
          lang={lang}
        />

        {/* Manager Unsettled Petty Cash Due Highlight Banner */}
        {isManager && (
          <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-900 bg-white dark:bg-[#141417] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  Unsettled Petty Cash Due
                </div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Total manager-paid petty cash awaiting reimbursement from committee fund
                </p>
              </div>
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {formatTaka(unsettledPettyCashDue, lang)}
            </div>
          </div>
        )}

        {/* Query Error */}
        {queryError && (
          <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="font-mono break-all">{queryError}</span>
          </div>
        )}

        {/* Role-Scoped View Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {isAdmin && (
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417]">
              {(
                [
                  { id: "all", label: "All Spend" },
                  { id: "flats", label: "Flat Repairs" },
                  { id: "common", label: "Common Fund" },
                  { id: "petty", label: "Petty Cash" },
                  { id: "adjustments", label: `Adjustments (${adjustments.length})` },
                ] as { id: AdminLedgerTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => runWithTransition(() => setAdminTab(tab.id))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    adminTab === tab.id
                      ? "bg-[#007AFF] text-white"
                      : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {isOwner && (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417]">
                <button
                  type="button"
                  onClick={() => runWithTransition(() => setOwnerTab("my_flats"))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    ownerTab === "my_flats"
                      ? "bg-[#007AFF] text-white"
                      : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100"
                  }`}
                >
                  {assignedFlats.length > 1
                    ? `My Flats (${assignedFlats.join(", ")})`
                    : `My Flat (${assignedFlats[0] || "—"})`}
                </button>
                <button
                  type="button"
                  onClick={() => runWithTransition(() => setOwnerTab("common"))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    ownerTab === "common"
                      ? "bg-[#007AFF] text-white"
                      : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100"
                  }`}
                >
                  Common Fund
                </button>
              </div>

              {ownerTab === "my_flats" && assignedFlats.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => runWithTransition(() => setSelectedOwnerFlat("ALL"))}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                      selectedOwnerFlat === "ALL"
                        ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                        : "border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400"
                    }`}
                  >
                    All My Flats
                  </button>
                  {assignedFlats.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => runWithTransition(() => setSelectedOwnerFlat(f))}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold ${
                        selectedOwnerFlat === f
                          ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                          : "border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400"
                      }`}
                    >
                      Flat {f}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {isManager && (
            <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417]">
              <button
                type="button"
                onClick={() => runWithTransition(() => setManagerShowAdjustments(false))}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  !managerShowAdjustments
                    ? "bg-[#007AFF] text-white"
                    : "text-slate-600 dark:text-zinc-400"
                }`}
              >
                Repair Spend ({visibleTickets.length})
              </button>
              <button
                type="button"
                onClick={() => runWithTransition(() => setManagerShowAdjustments(true))}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  managerShowAdjustments
                    ? "bg-[#007AFF] text-white"
                    : "text-slate-600 dark:text-zinc-400"
                }`}
              >
                Adjustments ({adjustments.length})
              </button>
            </div>
          )}
          {isTransitioning && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#007AFF]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{lang === "bn" ? "আপডেট হচ্ছে..." : "Updating view..."}</span>
            </span>
          )}
        </div>

        {/* 4-Card KPI Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Total Locked Spend
            </div>
            <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-zinc-100">
              {formatTaka(totals.lockedSpend, lang)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400 dark:text-zinc-500 tabular-nums">
              All matching: {formatTaka(totals.allSpend, lang)}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Parts Subtotal
            </div>
            <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-[#007AFF]">
              {formatTaka(totals.parts, lang)}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Labor Subtotal
            </div>
            <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatTaka(totals.labor, lang)}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              {isManagerOrAdmin ? "Unsettled Petty Cash" : "Petty Cash Total"}
            </div>
            <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {formatTaka(isManagerOrAdmin ? unsettledPettyCashDue : totals.petty, lang)}
            </div>
            {isManagerOrAdmin && (
              <div className="mt-0.5 text-[11px] text-slate-400 dark:text-zinc-500 tabular-nums">
                Filtered petty: {formatTaka(totals.petty, lang)}
              </div>
            )}
          </div>
        </div>

        {/* Filter Bar (Month Pills, Search, Locked Only Toggle) */}
        {!showingAdjustmentsTable && (
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search flat, issue title, or vendor..."
                  className="w-full pl-8 pr-3 h-9 rounded-lg border border-slate-200 dark:border-[#26262c] bg-slate-50 dark:bg-[#19191d] text-xs text-slate-900 dark:text-zinc-100 focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
                />
              </div>

              {/* Unverified Receipts Audit Pill + Locked Toggle */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    runWithTransition(() => setUnverifiedReceiptsOnly((prev) => !prev))
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                    unverifiedReceiptsOnly
                      ? "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      : "border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] text-slate-600 dark:text-zinc-400"
                  }`}
                >
                  <span>Unverified Receipts</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-85">
                    {formatNumber(unverifiedReceiptsCount, lang)}
                  </span>
                </button>

                <div className="inline-flex items-center gap-1 p-1 rounded-lg border border-slate-200 dark:border-[#26262c] bg-slate-50 dark:bg-[#19191d]">
                  <button
                    type="button"
                    onClick={() => runWithTransition(() => setLockedOnly(true))}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      lockedOnly
                        ? "bg-white dark:bg-[#141417] text-slate-900 dark:text-zinc-100 shadow-sm"
                        : "text-slate-500 dark:text-zinc-400"
                    }`}
                  >
                    Locked Only
                  </button>
                  <button
                    type="button"
                    onClick={() => runWithTransition(() => setLockedOnly(false))}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      !lockedOnly
                        ? "bg-white dark:bg-[#141417] text-slate-900 dark:text-zinc-100 shadow-sm"
                        : "text-slate-500 dark:text-zinc-400"
                    }`}
                  >
                    Include Active Estimates
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable Month Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => runWithTransition(() => setMonthFilter("ALL"))}
                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                  monthFilter === "ALL"
                    ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                    : "border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400"
                }`}
              >
                {lang === "bn" ? "সব মাস" : "All Months"}
              </button>
              {availableMonths.map((month) => (
                <button
                  key={month}
                  type="button"
                  onClick={() => runWithTransition(() => setMonthFilter(month))}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-mono font-semibold whitespace-nowrap ${
                    monthFilter === month
                      ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                      : "border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400"
                  }`}
                >
                  {month}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Ledger Table or Inset-Grouped Easy Cards */}
        {!showingAdjustmentsTable ? (
          <div
            className={`rounded-2xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] overflow-hidden print-only-card transition-opacity duration-200 ${
              isTransitioning ? "opacity-65" : "opacity-100"
            }`}
          >
            {dataLoading ? (
              <div className="p-6 space-y-2.5 animate-pulse">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-14 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E]" />
                ))}
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#48484A] dark:text-[#AEAEB2]">
                No ledger records match the active filter criteria.
              </div>
            ) : easyMode ? (
              <div className="p-3 space-y-3">
                {filteredTickets.map((tk) => {
                  const total = getTicketTotal(tk);
                  const laborCost = tk.laborCost ?? tk.mozuriCost ?? 0;
                  const shareText =
                    lang === "bn"
                      ? `BashaCare রসিদ\nফ্ল্যাট: ${tk.flatId}\nবিষয়: ${tk.title}\nমোট: ${formatTaka(
                          total,
                          "bn"
                        )}\nঅবস্থা: ${tk.isLocked ? "লক ও সম্পন্ন" : "চলমান"}`
                      : `BashaCare Receipt\nFlat: ${tk.flatId}\nIssue: ${tk.title}\nTotal: ${formatTaka(
                          total,
                          "en"
                        )}\nStatus: ${tk.isLocked ? "Locked" : "Active"}`;

                  return (
                    <div
                      key={tk.id}
                      onClick={() => openTicketDrawer(tk.id)}
                      className="cursor-pointer min-h-[64px] rounded-2xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#F2F2F7]/60 dark:bg-black/40 p-4 space-y-3 hover:border-[#007AFF] transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#1C1C1E] border border-[#D1D1D6] dark:border-[#2C2C2E] font-mono text-xs font-bold text-[#111114] dark:text-[#F2F2F7]">
                              {tk.flatId}
                            </span>
                            <StatusBadge
                              status={tk.isLocked ? "completed" : "active"}
                              isLocked={tk.isLocked}
                              label={
                                tk.isLocked
                                  ? lang === "bn"
                                    ? "লক সম্পন্ন"
                                    : "Locked"
                                  : lang === "bn"
                                  ? "চলমান"
                                  : "Active"
                              }
                            />
                            {tk.receiptPhotoUrl &&
                              (tk.receiptVerificationStatus === "verified" ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                                  {lang === "bn" ? "রসিদ যাচাইকৃত" : "Receipt Verified"}
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                                  {lang === "bn" ? "রসিদ যাচাই বাকি" : "Receipt Unverified"}
                                </span>
                              ))}
                          </div>
                          <div className="text-sm font-bold text-[#111114] dark:text-[#F2F2F7]">
                            {tk.title}
                          </div>
                          <div className="text-xs text-[#48484A] dark:text-[#AEAEB2]">
                            {formatShortDate(toMillis(tk.createdAt), lang)} •{" "}
                            {tk.vendorName || "Unassigned"} •{" "}
                            {lang === "bn" ? "যন্ত্রাংশ" : "Parts"}: {formatTaka(tk.partsCost || 0, lang)} •{" "}
                            {lang === "bn" ? "মজুরি" : "Labor"}: {formatTaka(laborCost, lang)}
                          </div>
                        </div>

                        <div className="text-right font-mono text-xl font-bold text-[#111114] dark:text-[#F2F2F7] tabular-nums shrink-0">
                          {formatTaka(total, lang)}
                        </div>
                      </div>

                      <div
                        className="flex flex-wrap items-center gap-2 pt-1 no-print"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] text-xs font-semibold text-[#111114] dark:text-[#F2F2F7]"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#007AFF]" />
                          <span>{lang === "bn" ? "রসিদ প্রিন্ট" : "Print Large Receipt"}</span>
                        </button>
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{lang === "bn" ? "হোয়াটসঅ্যাপে পাঠান" : "Share on WhatsApp"}</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[65vh]">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#48484A] dark:text-[#AEAEB2] font-semibold border-b border-[#D1D1D6] dark:border-[#2C2C2E] uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Flat</th>
                      <th className="py-3 px-4">Issue &amp; Vendor</th>
                      <th className="py-3 px-4 text-right">Parts</th>
                      <th className="py-3 px-4 text-right">Labor</th>
                      <th className="py-3 px-4 text-right">Petty Cash</th>
                      <th className="py-3 px-4 text-right">Total ৳</th>
                      <th className="py-3 px-4 text-center">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5EA] dark:divide-[#2C2C2E] tabular-nums">
                    {filteredTickets.map((tk) => {
                      const total = getTicketTotal(tk);
                      const laborCost = tk.laborCost ?? tk.mozuriCost ?? 0;
                      return (
                        <tr
                          key={tk.id}
                          onClick={() => openTicketDrawer(tk.id)}
                          className="min-h-[64px] cursor-pointer hover:bg-[#F2F2F7]/70 dark:hover:bg-[#2C2C2E]/60 transition-colors"
                        >
                          <td className="py-4 px-4 font-mono text-[11px] text-[#48484A] dark:text-[#AEAEB2] whitespace-nowrap">
                            {formatShortDate(toMillis(tk.createdAt), lang)}
                          </td>
                          <td className="py-4 px-4 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-[#D1D1D6] dark:border-[#3A3A3C] font-mono text-[11px] font-bold text-[#111114] dark:text-[#F2F2F7]">
                              {tk.flatId}
                            </span>
                          </td>
                          <td className="py-4 px-4">
                            <div className="font-semibold text-[#111114] dark:text-[#F2F2F7] flex items-center gap-1.5 flex-wrap">
                              <span>{tk.title}</span>
                              {tk.isEmergencyOverride && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-[10px] font-semibold">
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                  Emergency
                                </span>
                              )}
                              {tk.receiptPhotoUrl &&
                                (tk.receiptVerificationStatus === "verified" ? (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                                    Receipt Verified
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                                    Receipt Unverified
                                  </span>
                                ))}
                            </div>
                            <div className="text-[11px] text-[#48484A] dark:text-[#AEAEB2]">
                              {tk.vendorName || "Unassigned"} •{" "}
                              {tk.paidFrom === "MANAGER_PETTY_CASH" ? "Petty Cash" : "Committee"}
                            </div>
                          </td>
                          <td className="py-4 px-4 text-right font-mono text-[#3A3A3C] dark:text-[#AEAEB2] whitespace-nowrap">
                            {formatTaka(tk.partsCost || 0, lang)}
                          </td>
                          <td className="py-4 px-4 text-right font-mono text-[#3A3A3C] dark:text-[#AEAEB2] whitespace-nowrap">
                            {formatTaka(laborCost, lang)}
                          </td>
                          <td className="py-4 px-4 text-right font-mono text-[#3A3A3C] dark:text-[#AEAEB2] whitespace-nowrap">
                            {formatTaka(tk.pettyCashCost || 0, lang)}
                          </td>
                          <td className="py-4 px-4 text-right font-mono font-bold text-[#111114] dark:text-[#F2F2F7] whitespace-nowrap">
                            {formatTaka(total, lang)}
                          </td>
                          <td className="py-4 px-4 text-center whitespace-nowrap">
                            <StatusBadge
                              status={tk.isLocked ? "completed" : "active"}
                              isLocked={tk.isLocked}
                              label={tk.isLocked ? "Locked" : "Active"}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-slate-50 dark:bg-[#19191d] border-t border-slate-200 dark:border-[#26262c] font-bold tabular-nums">
                    <tr>
                      <td colSpan={3} className="py-3 px-4 text-xs text-slate-700 dark:text-zinc-200">
                        Total ({formatNumber(filteredTickets.length, lang)} entries)
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-900 dark:text-zinc-100">
                        {formatTaka(totals.parts, lang)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-900 dark:text-zinc-100">
                        {formatTaka(totals.labor, lang)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-900 dark:text-zinc-100">
                        {formatTaka(totals.petty, lang)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#007AFF]">
                        {formatTaka(totals.allSpend, lang)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-[#26262c] bg-white dark:bg-[#141417] overflow-hidden">
            {adjustments.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-zinc-400">
                {t("noAdjustments")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-[#19191d] text-slate-500 dark:text-zinc-400 font-semibold border-b border-slate-200 dark:border-[#26262c] uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-2.5 px-4">Note ID</th>
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Linked Ticket</th>
                      <th className="py-2.5 px-4">Type</th>
                      <th className="py-2.5 px-4 text-right">Amount ৳</th>
                      <th className="py-2.5 px-4">Audit Reason</th>
                      <th className="py-2.5 px-4">Authorized By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#26262c] tabular-nums">
                    {adjustments.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-[#19191d]">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-zinc-100">
                          {a.id}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                          {formatShortDate(toMillis(a.createdAt), lang)}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600 dark:text-zinc-300">
                          {a.ticketId || "—"}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                              a.type === "credit"
                                ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                                : "bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300"
                            }`}
                          >
                            {a.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-zinc-100">
                          {formatTaka(a.amount, lang)}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-zinc-300">{a.reason}</td>
                        <td className="py-3 px-4 font-medium text-slate-700 dark:text-zinc-300">
                          {a.authorizedBy}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <footer className="pt-4 pb-2 border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-center print:pt-4">
          <IMonoAttribution prefixText="Generated by BashaCare" />
        </footer>
      </div>

      {isAdmin && (
        <AdjustmentNoteModal
          open={showAdjModal}
          onClose={() => setShowAdjModal(false)}
          buildingId={activeBuildingId}
          authorizedBy={profile?.fullName || user?.displayName || "Committee Treasurer"}
          authorizedByUid={user.uid}
          titleLabel={t("newAdjustment")}
          amountLabel={t("amountBdt")}
          linkedTicketLabel={t("linkedTicket")}
          reasonLabel={t("auditReason")}
          commitLabel={t("commitNote")}
          cancelLabel={t("cancel")}
        />
      )}
      {isAdmin && (
        <NrbDigestModal
          open={showDigestModal}
          onClose={() => setShowDigestModal(false)}
          buildingId={activeBuildingId}
          buildingName={activeMembership.buildingName || "BashaCare Building"}
          defaultMonthKey={monthFilterAsIso}
        />
      )}
      <DocumentPreviewModal
        request={docRequest}
        title={docModalTitle}
        onClose={() => {
          setDocRequest(null);
          setDocModalTitle(undefined);
        }}
      />
    </AppShell>
  );
}

export default function LedgerPage() {
  return (
    <Suspense fallback={<TableLedgerSkeleton />}>
      <LedgerPageContent />
    </Suspense>
  );
}
