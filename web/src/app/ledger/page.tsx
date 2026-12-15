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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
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
            <h2 className="type-headline-md text-fg">
              {lang === "bn" ? "আর্থিক খতিয়ান ও হিসাব" : "Financial Ledger"}
            </h2>
            <p className="text-xs text-fg-muted">
              {activeMembership.buildingName} • {activeFilterLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-touch inline-flex items-center gap-1.5 px-3.5 rounded-button border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-xs font-bold text-fg"
            >
              <Printer className="w-4 h-4 text-primary" />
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
              className="min-h-touch inline-flex items-center gap-1.5 px-3.5 rounded-button border border-outline-variant bg-secondary-container hover:bg-secondary-container/80 text-xs font-bold text-on-secondary-container"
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
              className="min-h-touch inline-flex items-center gap-1.5 px-3.5 rounded-button border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-xs font-bold text-fg"
            >
              <FileSpreadsheet className="w-4 h-4 text-success" />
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
              className="min-h-touch inline-flex items-center gap-1.5 px-3.5 rounded-button border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-fg text-xs font-bold"
            >
              <FileDown className="w-4 h-4 text-primary" />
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
              className="min-h-touch inline-flex items-center gap-1.5 px-3.5 rounded-button bg-primary hover:bg-primary-hover text-on-primary text-xs font-bold"
            >
              <FileText className="w-4 h-4" />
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
                className="min-h-touch inline-flex items-center gap-1.5 px-3.5 rounded-button border border-outline-variant bg-secondary-container hover:bg-secondary-container/80 text-on-secondary-container text-xs font-bold"
              >
                <FileText className="w-4 h-4" />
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
                  className="min-h-touch inline-flex items-center gap-1.5 px-3.5 rounded-button border border-primary/30 bg-secondary-container text-on-secondary-container text-xs font-bold"
                >
                  <Mail className="w-4 h-4" />
                  <span>Send NRB Monthly Digest</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAdjModal(true)}
                  className="min-h-touch inline-flex items-center gap-1.5 px-3.5 rounded-button bg-primary hover:bg-primary-hover text-on-primary text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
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
          <div className="p-4 rounded-card border-[1.5px] border-warning/35 bg-warning-container flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-icon bg-surface-container-lowest text-warning">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-on-warning-container">
                  Unsettled Petty Cash Due
                </div>
                <p className="text-xs text-on-warning-container/85">
                  Total manager-paid petty cash awaiting reimbursement from committee fund
                </p>
              </div>
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-on-warning-container">
              {formatTaka(unsettledPettyCashDue, lang)}
            </div>
          </div>
        )}

        {/* Query Error */}
        {queryError && (
          <div className="p-3.5 rounded-card border border-danger/35 bg-danger-container text-on-danger-container text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="font-mono break-all">{queryError}</span>
          </div>
        )}

        {/* Role-Scoped View Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {isAdmin && (
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-card border border-outline-variant bg-surface-container-low">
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
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-button text-xs font-bold transition-colors ${
                    adminTab === tab.id
                      ? "bg-primary text-on-primary"
                      : "text-fg-muted hover:text-fg hover:bg-surface-container"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {isOwner && (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1 p-1 rounded-card border border-outline-variant bg-surface-container-low">
                <button
                  type="button"
                  onClick={() => runWithTransition(() => setOwnerTab("my_flats"))}
                  className={`min-h-touch px-4 py-1.5 rounded-button text-xs font-bold transition-colors ${
                    ownerTab === "my_flats"
                      ? "bg-primary text-on-primary"
                      : "text-fg-muted hover:text-fg hover:bg-surface-container"
                  }`}
                >
                  {assignedFlats.length > 1
                    ? `My Flats (${assignedFlats.join(", ")})`
                    : `My Flat (${assignedFlats[0] || "—"})`}
                </button>
                <button
                  type="button"
                  onClick={() => runWithTransition(() => setOwnerTab("common"))}
                  className={`min-h-touch px-4 py-1.5 rounded-button text-xs font-bold transition-colors ${
                    ownerTab === "common"
                      ? "bg-primary text-on-primary"
                      : "text-fg-muted hover:text-fg hover:bg-surface-container"
                  }`}
                >
                  {lang === "bn" ? "কমন ফান্ড" : "Common Fund"}
                </button>
              </div>

              {ownerTab === "my_flats" && assignedFlats.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => runWithTransition(() => setSelectedOwnerFlat("ALL"))}
                    className={`min-h-[38px] px-3 py-1 rounded-pill border text-xs font-bold ${
                      selectedOwnerFlat === "ALL"
                        ? "border-primary bg-secondary-container text-on-secondary-container"
                        : "border-outline-variant text-fg-muted"
                    }`}
                  >
                    All My Flats
                  </button>
                  {assignedFlats.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => runWithTransition(() => setSelectedOwnerFlat(f))}
                      className={`min-h-[38px] px-3 py-1 rounded-pill border text-xs font-mono font-bold ${
                        selectedOwnerFlat === f
                          ? "border-primary bg-secondary-container text-on-secondary-container"
                          : "border-outline-variant text-fg-muted"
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
            <div className="inline-flex items-center gap-1 p-1 rounded-card border border-outline-variant bg-surface-container-low">
              <button
                type="button"
                onClick={() => runWithTransition(() => setManagerShowAdjustments(false))}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-button text-xs font-bold ${
                  !managerShowAdjustments
                    ? "bg-primary text-on-primary"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                Repair Spend ({visibleTickets.length})
              </button>
              <button
                type="button"
                onClick={() => runWithTransition(() => setManagerShowAdjustments(true))}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-button text-xs font-bold ${
                  managerShowAdjustments
                    ? "bg-primary text-on-primary"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                Adjustments ({adjustments.length})
              </button>
            </div>
          )}
          {isTransitioning && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{lang === "bn" ? "আপডেট হচ্ছে..." : "Updating view..."}</span>
            </span>
          )}
        </div>

        {/* 4-Card KPI Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-card border-[1.5px] border-outline-variant bg-surface-container-lowest">
            <div className="text-xs font-bold uppercase tracking-wider text-fg-muted">
              Total Locked Spend
            </div>
            <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-fg">
              {formatTaka(totals.lockedSpend, lang)}
            </div>
            <div className="mt-0.5 text-xs text-fg-muted tabular-nums">
              All matching: {formatTaka(totals.allSpend, lang)}
            </div>
          </div>

          <div className="p-4 rounded-card border-[1.5px] border-outline-variant bg-surface-container-lowest">
            <div className="text-xs font-bold uppercase tracking-wider text-fg-muted">
              Parts Subtotal
            </div>
            <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-primary">
              {formatTaka(totals.parts, lang)}
            </div>
          </div>

          <div className="p-4 rounded-card border-[1.5px] border-outline-variant bg-surface-container-lowest">
            <div className="text-xs font-bold uppercase tracking-wider text-fg-muted">
              Labor Subtotal
            </div>
            <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-success">
              {formatTaka(totals.labor, lang)}
            </div>
          </div>

          <div className="p-4 rounded-card border-[1.5px] border-outline-variant bg-surface-container-lowest">
            <div className="text-xs font-bold uppercase tracking-wider text-fg-muted">
              {isManagerOrAdmin ? "Unsettled Petty Cash" : "Petty Cash Total"}
            </div>
            <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-warning">
              {formatTaka(isManagerOrAdmin ? unsettledPettyCashDue : totals.petty, lang)}
            </div>
            {isManagerOrAdmin && (
              <div className="mt-0.5 text-xs text-fg-muted tabular-nums">
                Filtered petty: {formatTaka(totals.petty, lang)}
              </div>
            )}
          </div>
        </div>

        {/* Filter Bar (Month Pills, Search, Locked Only Toggle) */}
        {!showingAdjustmentsTable && (
          <div className="p-3.5 rounded-card border-[1.5px] border-outline-variant bg-surface-container-lowest space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search flat, issue title, or vendor..."
                  className="oe-input w-full pl-9 pr-3 text-sm text-fg focus:outline-none"
                />
              </div>

              {/* Unverified Receipts Audit Pill + Locked Toggle */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    runWithTransition(() => setUnverifiedReceiptsOnly((prev) => !prev))
                  }
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill border text-xs font-bold transition-colors ${
                    unverifiedReceiptsOnly
                      ? "border-warning bg-warning-container text-on-warning-container"
                      : "border-outline-variant bg-surface-container-low text-fg-muted hover:text-fg"
                  }`}
                >
                  <span>Unverified Receipts</span>
                  <span className="font-mono text-xs tabular-nums opacity-85">
                    {formatNumber(unverifiedReceiptsCount, lang)}
                  </span>
                </button>

                <div className="inline-flex items-center gap-1 p-1 rounded-button border border-outline-variant bg-surface-container-low">
                  <button
                    type="button"
                    onClick={() => runWithTransition(() => setLockedOnly(true))}
                    className={`min-h-[36px] px-3 py-1 rounded-icon text-xs font-bold transition-colors ${
                      lockedOnly
                        ? "bg-primary text-on-primary"
                        : "text-fg-muted hover:text-fg"
                    }`}
                  >
                    Locked Only
                  </button>
                  <button
                    type="button"
                    onClick={() => runWithTransition(() => setLockedOnly(false))}
                    className={`min-h-[36px] px-3 py-1 rounded-icon text-xs font-bold transition-colors ${
                      !lockedOnly
                        ? "bg-primary text-on-primary"
                        : "text-fg-muted hover:text-fg"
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
                className={`min-h-[38px] px-3 py-1 rounded-pill border text-xs font-bold whitespace-nowrap ${
                  monthFilter === "ALL"
                    ? "border-primary bg-secondary-container text-on-secondary-container"
                    : "border-outline-variant text-fg-muted hover:text-fg"
                }`}
              >
                {lang === "bn" ? "সব মাস" : "All Months"}
              </button>
              {availableMonths.map((month) => (
                <button
                  key={month}
                  type="button"
                  onClick={() => runWithTransition(() => setMonthFilter(month))}
                  className={`min-h-[38px] px-3 py-1 rounded-pill border text-xs font-mono font-bold whitespace-nowrap ${
                    monthFilter === month
                      ? "border-primary bg-secondary-container text-on-secondary-container"
                      : "border-outline-variant text-fg-muted hover:text-fg"
                  }`}
                >
                  {month}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Ledger Table or Mobile/Easy-Mode Cards */}
        {!showingAdjustmentsTable ? (
          <div
            className={`rounded-card border-[1.5px] border-outline-variant bg-surface-container-lowest overflow-hidden print-only-card transition-opacity duration-200 ${
              isTransitioning ? "opacity-65" : "opacity-100"
            }`}
          >
            {dataLoading ? (
              <div className="p-6 space-y-2.5 animate-pulse">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-14 rounded-button bg-surface-container" />
                ))}
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="py-12 text-center text-sm text-fg-muted">
                No ledger records match the active filter criteria.
              </div>
            ) : (
              <>
                <div className={`${easyMode ? "block" : "md:hidden"} p-3 space-y-3`}>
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
                        className="cursor-pointer min-h-[64px] rounded-card border-[1.5px] border-outline-variant bg-surface-container-low p-4 space-y-3 hover:border-primary transition-colors"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2.5 py-0.5 rounded-pill bg-surface-container-lowest border border-outline-variant font-mono text-xs font-bold text-fg">
                                {tk.flatId}
                              </span>
                              <StatusBadge
                                status={tk.isLocked ? "completed" : "active"}
                                isLocked={tk.isLocked}
                                label={
                                  tk.isLocked
                                    ? lang === "bn"
                                      ? "লক সম্পন্ন"
                                      : "Closed"
                                    : lang === "bn"
                                    ? "চলমান"
                                    : "Active"
                                }
                              />
                              {tk.receiptPhotoUrl &&
                                (tk.receiptVerificationStatus === "verified" ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-pill bg-success-container text-on-success-container text-xs font-semibold">
                                    {lang === "bn" ? "রসিদ যাচাইকৃত" : "Receipt Verified"}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-pill bg-warning-container text-on-warning-container text-xs font-semibold">
                                    {lang === "bn" ? "রসিদ যাচাই বাকি" : "Receipt Unverified"}
                                  </span>
                                ))}
                            </div>
                            <div className="text-sm font-bold text-fg">
                              {tk.title}
                            </div>
                            <div className="text-xs text-fg-muted">
                              {formatShortDate(toMillis(tk.createdAt), lang)} •{" "}
                              {tk.vendorName || "Unassigned"} •{" "}
                              {lang === "bn" ? "যন্ত্রাংশ" : "Parts"}: {formatTaka(tk.partsCost || 0, lang)} •{" "}
                              {lang === "bn" ? "মজুরি" : "Labor"}: {formatTaka(laborCost, lang)}
                            </div>
                          </div>

                          <div className="text-right font-mono text-xl font-bold text-fg tabular-nums shrink-0">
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
                            className="min-h-touch inline-flex items-center gap-1.5 px-3.5 rounded-button border border-outline-variant bg-surface-container-lowest text-xs font-bold text-fg"
                          >
                            <Printer className="w-4 h-4 text-primary" />
                            <span>{lang === "bn" ? "রসিদ প্রিন্ট" : "Print Large Receipt"}</span>
                          </button>
                          <a
                            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-touch inline-flex items-center gap-1.5 px-3.5 rounded-button border border-outline-variant bg-secondary-container text-xs font-bold text-on-secondary-container"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>{lang === "bn" ? "হোয়াটসঅ্যাপে পাঠান" : "Share on WhatsApp"}</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!easyMode && (
                  <div className="hidden md:block overflow-x-auto max-h-[65vh]">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="sticky top-0 z-10 bg-surface-container-low text-fg-muted font-bold border-b border-outline-variant uppercase tracking-wider text-xs">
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
                      <tbody className="divide-y divide-outline-variant/60 tabular-nums">
                        {filteredTickets.map((tk) => {
                          const total = getTicketTotal(tk);
                          const laborCost = tk.laborCost ?? tk.mozuriCost ?? 0;
                          return (
                            <tr
                              key={tk.id}
                              onClick={() => openTicketDrawer(tk.id)}
                              className="min-h-[64px] cursor-pointer hover:bg-surface-container-low transition-colors"
                            >
                              <td className="py-4 px-4 font-mono text-xs text-fg-muted whitespace-nowrap">
                                {formatShortDate(toMillis(tk.createdAt), lang)}
                              </td>
                              <td className="py-4 px-4 whitespace-nowrap">
                                <span className="px-2.5 py-0.5 rounded-pill bg-surface-container border border-outline-variant font-mono text-xs font-bold text-fg">
                                  {tk.flatId}
                                </span>
                              </td>
                              <td className="py-4 px-4">
                                <div className="font-bold text-fg flex items-center gap-1.5 flex-wrap">
                                  <span>{tk.title}</span>
                                  {tk.isEmergencyOverride && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill bg-danger-container text-on-danger-container text-[11px] font-semibold">
                                      <AlertTriangle className="w-3 h-3" />
                                      Emergency
                                    </span>
                                  )}
                                  {tk.receiptPhotoUrl &&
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
                                  {tk.vendorName || "Unassigned"} •{" "}
                                  {tk.paidFrom === "MANAGER_PETTY_CASH" ? "Petty Cash" : "Committee"}
                                </div>
                              </td>
                              <td className="py-4 px-4 text-right font-mono text-fg-muted whitespace-nowrap">
                                {formatTaka(tk.partsCost || 0, lang)}
                              </td>
                              <td className="py-4 px-4 text-right font-mono text-fg-muted whitespace-nowrap">
                                {formatTaka(laborCost, lang)}
                              </td>
                              <td className="py-4 px-4 text-right font-mono text-fg-muted whitespace-nowrap">
                                {formatTaka(tk.pettyCashCost || 0, lang)}
                              </td>
                              <td className="py-4 px-4 text-right font-mono font-bold text-fg whitespace-nowrap">
                                {formatTaka(total, lang)}
                              </td>
                              <td className="py-4 px-4 text-center whitespace-nowrap">
                                <StatusBadge
                                  status={tk.isLocked ? "completed" : "active"}
                                  isLocked={tk.isLocked}
                                  label={tk.isLocked ? "Closed" : "Active"}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-surface-container-low border-t border-outline-variant font-bold tabular-nums">
                        <tr>
                          <td colSpan={3} className="py-3 px-4 text-xs text-fg">
                            Total ({formatNumber(filteredTickets.length, lang)} entries)
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-fg">
                            {formatTaka(totals.parts, lang)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-fg">
                            {formatTaka(totals.labor, lang)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-fg">
                            {formatTaka(totals.petty, lang)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-primary">
                            {formatTaka(totals.allSpend, lang)}
                          </td>
                          <td />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="rounded-card border-[1.5px] border-outline-variant bg-surface-container-lowest overflow-hidden">
            {adjustments.length === 0 ? (
              <div className="py-12 text-center text-sm text-fg-muted">
                {t("noAdjustments")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-surface-container-low text-fg-muted font-bold border-b border-outline-variant uppercase tracking-wider text-xs">
                    <tr>
                      <th className="py-3 px-4">Note ID</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Linked Ticket</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4 text-right">Amount ৳</th>
                      <th className="py-3 px-4">Audit Reason</th>
                      <th className="py-3 px-4">Authorized By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60 tabular-nums">
                    {adjustments.map((a) => (
                      <tr key={a.id} className="hover:bg-surface-container-low">
                        <td className="py-3 px-4 font-mono font-bold text-fg">
                          {a.id}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-fg-muted">
                          {formatShortDate(toMillis(a.createdAt), lang)}
                        </td>
                        <td className="py-3 px-4 font-mono text-fg-muted">
                          {a.ticketId || "—"}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-pill text-[11px] font-bold uppercase ${
                              a.type === "credit"
                                ? "bg-success-container text-on-success-container"
                                : "bg-danger-container text-on-danger-container"
                            }`}
                          >
                            {a.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-fg">
                          {formatTaka(a.amount, lang)}
                        </td>
                        <td className="py-3 px-4 text-fg">{a.reason}</td>
                        <td className="py-3 px-4 font-semibold text-fg">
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
