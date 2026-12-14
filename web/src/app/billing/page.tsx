"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { BuildingMembership, useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { formatShortDate, formatTaka, toLocaleDigits } from "@/lib/formatters";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import { subscribeScopedServiceBills } from "@/lib/scopedQueries";
import {
  formatMonthKeyLabel,
  getRecentMonthKeys,
  PaymentMethod,
  ServiceBill,
} from "@/types/accounting";
import AppShell from "@/components/AppShell";
import { StatusBadge } from "@/components/Badges";
import GenerateBillsDrawer, {
  BillingFlatOption,
} from "@/components/billing/GenerateBillsDrawer";
import SubmitTrxDrawer from "@/components/billing/SubmitTrxDrawer";
import RecordCashModal from "@/components/billing/RecordCashModal";
import DocumentPreviewModal from "@/components/documents/DocumentPreviewModal";
import { DocumentGenerateRequest } from "@/types/documents";
import { TableLedgerSkeleton } from "@/components/ui/BashaCareSkeleton";
import { useTabTransition } from "@/components/ui/TopNavigationLoader";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  FileDown,
  FileText,
  Home,
  Loader2,
  Plus,
  Printer,
  Search,
  Send,
  Smartphone,
  X,
  XCircle,
} from "lucide-react";

type MatrixFilter = "all" | "submitted" | "unpaid" | "paid";

function BillingPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile, activeBuildingId, activeMembership, loading: authLoading, isEmailVerified } =
    useAuth();
  const { lang } = usePreferences();
  const { toast } = useToast();
  const { isTransitioning, runWithTransition } = useTabTransition(220);

  const { isManagerOrAdmin } = getRoleFlags(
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

  const defaultMonthKey = useMemo(() => getRecentMonthKeys(1)[0], []);
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonthKey);
  const [statusFilter, setStatusFilter] = useState<MatrixFilter>("all");
  const [selectedFlatFilter, setSelectedFlatFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [bills, setBills] = useState<ServiceBill[]>([]);
  const [flatOptions, setFlatOptions] = useState<BillingFlatOption[]>([]);
  const [loadingBills, setLoadingBills] = useState(true);

  const [generateDrawerOpen, setGenerateDrawerOpen] = useState(false);
  const [trxTargetBill, setTrxTargetBill] = useState<ServiceBill | null>(null);
  const [cashTargetBill, setCashTargetBill] = useState<ServiceBill | null>(null);
  const [verifyingBillId, setVerifyingBillId] = useState<string | null>(null);
  const [payingBkashBillId, setPayingBkashBillId] = useState<string | null>(null);
  const [docRequest, setDocRequest] = useState<DocumentGenerateRequest | null>(null);
  const [docModalTitle, setDocModalTitle] = useState<string | undefined>(undefined);
  const [bkashBanner, setBkashBanner] = useState<{
    status: "success" | "failed" | "cancelled";
    trxId?: string;
    amount?: string;
    flat?: string;
    billId?: string;
    message?: string;
  } | null>(null);

  // Deep link ?generate=1
  useEffect(() => {
    if (searchParams.get("generate") === "1" && isManagerOrAdmin && !authLoading) {
      setGenerateDrawerOpen(true);
    }
  }, [searchParams, isManagerOrAdmin, authLoading]);

  // Handle bKash redirect callback (?bkashStatus=...)
  useEffect(() => {
    const bkashStatus = (searchParams.get("bkashStatus") || "").toLowerCase();
    if (
      bkashStatus !== "success" &&
      bkashStatus !== "failed" &&
      bkashStatus !== "cancelled"
    ) {
      return;
    }

    const trxId = searchParams.get("trxId") || undefined;
    const amount = searchParams.get("amount") || undefined;
    const flat = searchParams.get("flat") || undefined;
    const billId = searchParams.get("billId") || undefined;
    const message = searchParams.get("message") || undefined;

    setBkashBanner({
      status: bkashStatus,
      trxId,
      amount,
      flat,
      billId,
      message,
    });

    if (bkashStatus === "success") {
      toast.success(
        trxId
          ? `bKash payment confirmed! TrxID: ${trxId}`
          : "bKash payment confirmed!"
      );
    } else if (bkashStatus === "cancelled") {
      toast.info("bKash checkout was cancelled.");
    } else {
      toast.error(message || "bKash payment failed.");
    }

    router.replace("/billing");
  }, [searchParams, router, toast]);

  // Auth Guard
  useEffect(() => {
    if (!authLoading) {
      if (!user) router.push("/login");
      else if (!isEmailVerified) router.push("/verify-email");
      else if (profile?.mustChangePassword) router.push("/complete-profile");
      else if (!activeMembership || activeMembership.status !== "approved") {
        router.push("/onboarding");
      }
    }
  }, [user, profile?.mustChangePassword, authLoading, isEmailVerified, activeMembership, router]);

  // Listen to role-scoped service_bills for activeBuildingId
  useEffect(() => {
    if (!activeBuildingId || !user || !activeMembership || activeMembership.status !== "approved") {
      return;
    }

    setLoadingBills(true);
    const unsubBills = subscribeScopedServiceBills({
      db,
      buildingId: activeBuildingId,
      isManagerOrAdmin,
      assignedFlats,
      onDocs: (docs) => {
        const list: ServiceBill[] = [];
        docs.forEach((d) => {
          const data = d.data() as ServiceBill;
          list.push({
            ...data,
            id: d.id,
            flatNumber: (data.flatNumber || "").toUpperCase(),
            baseCharge: Number(data.baseCharge) || 0,
            wasaShare: Number(data.wasaShare) || 0,
            generatorShare: Number(data.generatorShare) || 0,
            otherCharge: Number(data.otherCharge) || 0,
            vacantDiscountPercent: Number(data.vacantDiscountPercent) || 0,
            totalDue: Number(data.totalDue) || 0,
          });
        });
        list.sort((a, b) => a.flatNumber.localeCompare(b.flatNumber));
        setBills(list);
        setLoadingBills(false);
      },
      onError: (err) => {
        console.error("Failed to listen to service_bills:", err);
        setLoadingBills(false);
      },
    });

    return () => unsubBills();
  }, [activeBuildingId, user, activeMembership, isManagerOrAdmin, assignedFlats]);

  // For Admin/Manager: discover all residential flats from `flats` & `users`
  useEffect(() => {
    if (!activeBuildingId || !isManagerOrAdmin) {
      setFlatOptions([]);
      return;
    }

    const flatMap = new Map<string, BillingFlatOption>();
    let flatsSnapDocs: { flatNumber: string; label: string; occupied: boolean }[] = [];
    let memberFlatsDocs: { flatNumber: string; label: string }[] = [];

    const rebuild = () => {
      flatMap.clear();
      for (const item of flatsSnapDocs) {
        flatMap.set(item.flatNumber, {
          flatNumber: item.flatNumber,
          residentLabel: item.label,
          isOccupied: item.occupied,
        });
      }
      for (const item of memberFlatsDocs) {
        if (!flatMap.has(item.flatNumber)) {
          flatMap.set(item.flatNumber, {
            flatNumber: item.flatNumber,
            residentLabel: item.label,
            isOccupied: true,
          });
        }
      }
      const arr = Array.from(flatMap.values()).sort((a, b) =>
        a.flatNumber.localeCompare(b.flatNumber)
      );
      setFlatOptions(arr);
    };

    const unsubFlats = onSnapshot(
      query(collection(db, "flats"), where("buildingId", "==", activeBuildingId)),
      (snap) => {
        const list: { flatNumber: string; label: string; occupied: boolean }[] = [];
        snap.forEach((d) => {
          const data = d.data();
          const fn = String(data.flatNumber || data.flatId || "").trim().toUpperCase();
          if (!fn || fn === "OFFICE" || fn === "COMMON") return;
          const label =
            String(data.tenantName || data.ownerName || "").trim() || `Flat ${fn}`;
          const occupied = Boolean(data.activeTenantId || data.tenantName || data.ownerId);
          list.push({ flatNumber: fn, label, occupied });
        });
        flatsSnapDocs = list;
        rebuild();
      }
    );

    const unsubMembers = onSnapshot(
      query(
        collection(db, "users"),
        where(`memberships.${activeBuildingId}.status`, "==", "approved")
      ),
      (snap) => {
        const list: { flatNumber: string; label: string }[] = [];
        snap.forEach((d) => {
          const u = d.data();
          const mem = u.memberships?.[activeBuildingId] as BuildingMembership | undefined;
          if (!mem) return;
          const name = String(u.fullName || u.username || "Resident");
          for (const f of getAssignedFlats(mem)) {
            const clean = f.trim().toUpperCase();
            if (!clean || clean === "OFFICE" || clean === "COMMON") continue;
            list.push({ flatNumber: clean, label: name });
          }
        });
        memberFlatsDocs = list;
        rebuild();
      }
    );

    return () => {
      unsubFlats();
      unsubMembers();
    };
  }, [activeBuildingId, isManagerOrAdmin]);

  const monthPills = useMemo(() => {
    const set = new Set<string>(getRecentMonthKeys(4));
    for (const b of bills) {
      if (b.monthKey) set.add(b.monthKey);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [bills]);

  const existingBillsForMonth = useCallback(
    (mKey: string) => {
      const map: Record<string, ServiceBill> = {};
      for (const b of bills) {
        if (b.monthKey === mKey) {
          map[b.flatNumber] = b;
        }
      }
      return map;
    },
    [bills]
  );

  // Role-scoped bills for selectedMonth
  const scopedBillsForMonth = useMemo(() => {
    const assignedUpper = new Set(assignedFlats.map((f) => f.trim().toUpperCase()));
    return bills.filter((b) => {
      if (b.monthKey !== selectedMonth) return false;
      if (isManagerOrAdmin) return true;
      return assignedUpper.has(b.flatNumber.trim().toUpperCase());
    });
  }, [bills, selectedMonth, isManagerOrAdmin, assignedFlats]);

  const filteredBills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedBillsForMonth.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (!isManagerOrAdmin && selectedFlatFilter !== "all") {
        if (b.flatNumber !== selectedFlatFilter.toUpperCase()) return false;
      }
      if (!q) return true;
      return (
        b.flatNumber.toLowerCase().includes(q) ||
        (b.paidByName || "").toLowerCase().includes(q) ||
        (b.trxId || "").toLowerCase().includes(q) ||
        (b.paymentMethod || "").toLowerCase().includes(q)
      );
    });
  }, [scopedBillsForMonth, statusFilter, isManagerOrAdmin, selectedFlatFilter, searchQuery]);

  const kpis = useMemo(() => {
    let billed = 0;
    let collected = 0;
    let submittedAmount = 0;
    let submittedCount = 0;
    let unpaidAmount = 0;
    let unpaidCount = 0;

    for (const b of scopedBillsForMonth) {
      billed += b.totalDue;
      if (b.status === "paid") {
        collected += b.totalDue;
      } else if (b.status === "submitted") {
        submittedAmount += b.totalDue;
        submittedCount += 1;
      } else {
        unpaidAmount += b.totalDue;
        unpaidCount += 1;
      }
    }

    return { billed, collected, submittedAmount, submittedCount, unpaidAmount, unpaidCount };
  }, [scopedBillsForMonth]);

  const handleVerifyPayment = async (params: {
    billId: string;
    paymentMethod?: PaymentMethod;
    trxId?: string;
    payerName?: string;
  }) => {
    if (!user || !activeBuildingId || !isManagerOrAdmin) return;

    try {
      setVerifyingBillId(params.billId);
      const token = await user.getIdToken();
      const res = await fetch("/api/verify-bill-payment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          buildingId: activeBuildingId,
          billId: params.billId,
          paymentMethod: params.paymentMethod,
          trxId: params.trxId,
          payerName: params.payerName,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.error || "Failed to verify payment.");
        return;
      }

      if (data.emailSent) {
        toast.success(
          `Verified! Receipt ${data.receiptNumber} emailed to flat owner & resident.`
        );
      } else {
        toast.info(
          data.emailWarning || `Verified (Receipt ${data.receiptNumber}). Email not dispatched.`
        );
      }
      setCashTargetBill(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Network error while verifying payment.");
    } finally {
      setVerifyingBillId(null);
    }
  };

  const startBkashCheckout = async (billId: string, forceSimulator = false) => {
    if (!user || payingBkashBillId) return;

    try {
      setPayingBkashBillId(billId);
      const token = await user.getIdToken();
      const res = await fetch("/api/bkash/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          billId,
          source: "web",
          forceSimulator,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.bkashURL) {
        toast.error(data?.error || data?.message || "Failed to initiate bKash checkout.");
        setPayingBkashBillId(null);
        return;
      }

      window.location.href = String(data.bkashURL);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Network error starting bKash checkout.");
      setPayingBkashBillId(null);
    }
  };

  const handlePayWithBkash = async (bill: ServiceBill) => {
    if (bill.status === "paid") return;
    await startBkashCheckout(bill.id, false);
  };

  if (
    authLoading ||
    !user ||
    !isEmailVerified ||
    profile?.mustChangePassword ||
    !activeMembership ||
    activeMembership.status !== "approved"
  ) {
    return (
      <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#007AFF]" />
      </div>
    );
  }

  const buildingName = activeMembership.buildingName || "BashaCare Building";

  const statusLabelFor = (status: ServiceBill["status"]) => {
    if (status === "paid") return lang === "bn" ? "পরিশোধিত" : "Paid";
    if (status === "submitted")
      return lang === "bn" ? "যাচাই অপেক্ষমাণ" : "Verification Pending";
    return lang === "bn" ? "বকেয়া" : "Unpaid";
  };

  return (
    <AppShell
      title={lang === "bn" ? "মাসিক সার্ভিস চার্জ ও বিলিং" : "Service Charge & Billing"}
      subtitle={
        isManagerOrAdmin
          ? `${buildingName} • Monthly dues, bKash/Nagad TrxID verification & automated receipts`
          : `${buildingName} • Monthly service charges for your assigned unit(s)`
      }
    >
      <div className="space-y-5">
        {bkashBanner && (
          <div
            className={`rounded-xl border p-4 flex items-start justify-between gap-3 ${
              bkashBanner.status === "success"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
                : bkashBanner.status === "cancelled"
                ? "bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200"
                : "bg-red-500/10 border-red-500/30 text-red-900 dark:text-red-200"
            }`}
          >
            <div className="flex items-start gap-2.5 text-xs">
              {bkashBanner.status === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5">
                <div className="font-bold">
                  {bkashBanner.status === "success"
                    ? lang === "bn"
                      ? "বিকাশ স্যান্ডবক্স পেমেন্ট সফল হয়েছে"
                      : "bKash Sandbox Payment Successful"
                    : bkashBanner.status === "cancelled"
                    ? lang === "bn"
                      ? "বিকাশ পেমেন্ট বাতিল করা হয়েছে"
                      : "bKash Payment Cancelled"
                    : lang === "bn"
                    ? "বিকাশ পেমেন্ট ব্যর্থ হয়েছে"
                    : "bKash Payment Failed"}
                </div>
                <div className="text-[11px] opacity-90">
                  {bkashBanner.status === "success" ? (
                    <>
                      {bkashBanner.flat ? `Flat ${bkashBanner.flat} • ` : ""}
                      {bkashBanner.amount ? `${formatTaka(Number(bkashBanner.amount) || 0, lang)} • ` : ""}
                      {bkashBanner.trxId ? (
                        <span className="font-mono font-semibold">TrxID: {bkashBanner.trxId}</span>
                      ) : (
                        "Marked Paid"
                      )}
                    </>
                  ) : (
                    <div className="space-y-2">
                      <div>
                        {bkashBanner.message ||
                          "You can retry payment with bKash or submit a manual TrxID."}
                      </div>
                      {bkashBanner.billId && (
                        <button
                          type="button"
                          disabled={payingBkashBillId === bkashBanner.billId}
                          onClick={() => void startBkashCheckout(bkashBanner.billId!, true)}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#E2136E] hover:bg-[#C90E60] disabled:opacity-60 text-white text-[11px] font-semibold transition-colors"
                        >
                          {payingBkashBillId === bkashBanner.billId && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          )}
                          <span>
                            {lang === "bn"
                              ? "স্যান্ডবক্স ফলব্যাক দিয়ে আবার চেষ্টা করুন"
                              : "Retry with Sandbox Fallback Checkout"}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBkashBanner(null)}
              className="p-1 rounded-md opacity-70 hover:opacity-100"
              aria-label="Dismiss payment notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Top Month Strip + Primary Action */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {monthPills.map((mk) => {
              const active = selectedMonth === mk;
              return (
                <button
                  key={mk}
                  type="button"
                  onClick={() => setSelectedMonth(mk)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
                    active
                      ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent"
                      : "bg-white dark:bg-[#141417] text-zinc-600 dark:text-zinc-300 border-black/[0.08] dark:border-white/[0.08] hover:bg-zinc-50 dark:hover:bg-white/[0.04]"
                  }`}
                >
                  {formatMonthKeyLabel(mk, lang)}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeBuildingId &&
              (selectedFlatFilter !== "all" ||
                assignedFlats[0] ||
                (isManagerOrAdmin &&
                  (scopedBillsForMonth[0]?.flatNumber || flatOptions[0]?.flatNumber))) && (
                <button
                  type="button"
                  onClick={() => {
                    const targetFlat =
                      (!isManagerOrAdmin && selectedFlatFilter !== "all"
                        ? selectedFlatFilter
                        : assignedFlats[0]) ||
                      scopedBillsForMonth[0]?.flatNumber ||
                      flatOptions[0]?.flatNumber;
                    if (!targetFlat) return;
                    setDocModalTitle(
                      lang === "bn"
                        ? `ফ্ল্যাট আর্থিক বিবরণী (${targetFlat})`
                        : `Flat Financial Statement (${targetFlat})`
                    );
                    setDocRequest({
                      type: "flat_financial_statement",
                      buildingId: activeBuildingId,
                      flatNumber: targetFlat,
                      lang: lang === "bn" ? "bn" : "en",
                      paperSize: "a4",
                    });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 h-9 rounded-lg border border-[#144227]/30 bg-[#E4EDE5]/60 dark:bg-[#144227]/20 hover:bg-[#E4EDE5] text-[#144227] dark:text-[#A1D2AD] text-xs font-semibold shrink-0 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{lang === "bn" ? "ফ্ল্যাট স্টেটমেন্ট PDF" : "Flat Statement PDF"}</span>
                </button>
              )}

            {isManagerOrAdmin && (
              <button
                type="button"
                onClick={() => setGenerateDrawerOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 h-9 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold shrink-0 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === "bn" ? "+ মাসিক বিল তৈরি" : "Generate Monthly Bills"}</span>
              </button>
            )}
          </div>
        </div>

        {/* 4-column KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {lang === "bn" ? "মোট বিল" : "Total Billed"}
            </div>
            <div className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tabular-nums mt-1">
              {formatTaka(kpis.billed, lang)}
            </div>
            <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
              {toLocaleDigits(scopedBillsForMonth.length, lang)} flat(s)
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {lang === "bn" ? "সংগৃহীত" : "Collected"}
            </div>
            <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
              {formatTaka(kpis.collected, lang)}
            </div>
            <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
              Verified &amp; receipt issued
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {lang === "bn" ? "যাচাই অপেক্ষমাণ" : "Pending Verification"}
            </div>
            <div className="text-xl font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-1">
              {formatTaka(kpis.submittedAmount, lang)}
            </div>
            <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
              {toLocaleDigits(kpis.submittedCount, lang)} submitted TrxID(s)
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {lang === "bn" ? "বকেয়া" : "Unpaid Dues"}
            </div>
            <div className="text-xl font-bold text-red-600 dark:text-red-400 tabular-nums mt-1">
              {formatTaka(kpis.unpaidAmount, lang)}
            </div>
            <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
              {toLocaleDigits(kpis.unpaidCount, lang)} unpaid flat(s)
            </div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                { key: "all", label: lang === "bn" ? "সকল" : "All" },
                {
                  key: "submitted",
                  label: isManagerOrAdmin
                    ? `Verify TrxID (${kpis.submittedCount})`
                    : "Pending Verification",
                },
                { key: "unpaid", label: `Unpaid (${kpis.unpaidCount})` },
                { key: "paid", label: lang === "bn" ? "পরিশোধিত" : "Paid" },
              ] as { key: MatrixFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => runWithTransition(() => setStatusFilter(f.key))}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
                  statusFilter === f.key
                    ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF]"
                    : "border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#141417] text-zinc-600 dark:text-zinc-300"
                }`}
              >
                {f.label}
              </button>
            ))}

            {isTransitioning && (
              <span className="inline-flex items-center gap-1 px-2 text-[11px] font-medium text-[#007AFF] shrink-0">
                <Loader2 className="w-3 h-3 animate-spin" />
              </span>
            )}

            {!isManagerOrAdmin && assignedFlats.length > 1 && (
              <div className="flex items-center gap-1 ml-2 pl-2 border-l border-black/[0.08] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => runWithTransition(() => setSelectedFlatFilter("all"))}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium ${
                    selectedFlatFilter === "all"
                      ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                      : "bg-zinc-100 dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300"
                  }`}
                >
                  All Flats
                </button>
                {assignedFlats.map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => runWithTransition(() => setSelectedFlatFilter(fl))}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium ${
                      selectedFlatFilter === fl
                        ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                        : "bg-zinc-100 dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300"
                    }`}
                  >
                    Flat {fl}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search flat, payer, TrxID..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
            />
          </div>
        </div>

        {/* Service Bills Matrix Table */}
        <div
          className={`rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden transition-opacity duration-200 ${
            isTransitioning ? "opacity-65" : "opacity-100"
          }`}
        >
          {loadingBills ? (
            <div className="p-5 space-y-3 animate-pulse">
              <div className="flex items-center justify-between pb-2 border-b border-black/[0.06] dark:border-white/[0.06]">
                <span className="text-xs font-medium text-zinc-500">
                  Loading monthly service bills...
                </span>
                <Loader2 className="w-4 h-4 animate-spin text-[#007AFF]" />
              </div>
              {[1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800/60"
                />
              ))}
            </div>
          ) : filteredBills.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <CreditCard className="w-7 h-7 text-zinc-400 mx-auto" />
              <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                No bills found for {formatMonthKeyLabel(selectedMonth, lang)}.
              </div>
              {isManagerOrAdmin && (
                <button
                  type="button"
                  onClick={() => setGenerateDrawerOpen(true)}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#007AFF] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Generate bills for {formatMonthKeyLabel(selectedMonth, lang)}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/[0.08] dark:border-white/[0.08] bg-[#FBFBFD] dark:bg-[#18181C] text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th className="py-2.5 px-4">Flat</th>
                    <th className="py-2.5 px-4">Paid / Submitted By</th>
                    <th className="py-2.5 px-4">Channel &amp; TrxID</th>
                    <th className="py-2.5 px-4 text-right">Total Due</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                  {filteredBills.map((bill) => {
                    const isVerifying = verifyingBillId === bill.id;
                    return (
                      <tr
                        key={bill.id}
                        className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.08] text-zinc-900 dark:text-zinc-100 font-semibold tabular-nums">
                              <Home className="w-3 h-3 text-zinc-400" />
                              {toLocaleDigits(bill.flatNumber, lang)}
                            </span>
                            {bill.isVacant && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-medium">
                                Vacant -{bill.vacantDiscountPercent}%
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                            Base {formatTaka(bill.baseCharge, lang)}
                            {bill.wasaShare > 0 ? ` • WASA ${formatTaka(bill.wasaShare, lang)}` : ""}
                            {bill.generatorShare > 0
                              ? ` • Gen ${formatTaka(bill.generatorShare, lang)}`
                              : ""}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          {bill.paidByName ? (
                            <div>
                              <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                {bill.paidByName}
                              </div>
                              {bill.submittedAt && (
                                <div className="text-[11px] text-zinc-400 tabular-nums">
                                  {formatShortDate(bill.submittedAt, lang)}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-zinc-400">Awaiting payment</span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          {bill.paymentMethod || bill.trxId ? (
                            <div className="space-y-0.5">
                              {bill.paymentMethod && (
                                <span className="inline-block px-2 py-0.5 rounded bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF] text-[10px] font-semibold">
                                  {bill.paymentMethod}
                                </span>
                              )}
                              {bill.trxId && (
                                <div className="font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
                                  {bill.trxId}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right font-semibold text-zinc-900 dark:text-zinc-50 tabular-nums">
                          {formatTaka(bill.totalDue, lang)}
                        </td>

                        <td className="py-3 px-4">
                          <StatusBadge status={bill.status} label={statusLabelFor(bill.status)} />
                          {bill.receiptNumber && (
                            <div className="font-mono text-[10px] text-zinc-400 mt-0.5">
                              {bill.receiptNumber}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {bill.status !== "paid" &&
                              (!isManagerOrAdmin ||
                                assignedFlats.some(
                                  (f) => f.trim().toUpperCase() === bill.flatNumber
                                )) && (
                                <button
                                  type="button"
                                  disabled={payingBkashBillId !== null}
                                  onClick={() => handlePayWithBkash(bill)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E2136E] hover:bg-[#C60F5E] text-white text-[11px] font-semibold disabled:opacity-50 transition-colors"
                                >
                                  {payingBkashBillId === bill.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Smartphone className="w-3 h-3" />
                                  )}
                                  <span>
                                    {lang === "bn"
                                      ? "বিকাশে পরিশোধ (স্যান্ডবক্স)"
                                      : "Pay with bKash (Sandbox)"}
                                  </span>
                                </button>
                              )}

                            {isManagerOrAdmin && bill.status === "submitted" && (
                              <button
                                type="button"
                                disabled={isVerifying}
                                onClick={() =>
                                  handleVerifyPayment({
                                    billId: bill.id,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold disabled:opacity-50"
                              >
                                {isVerifying ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Send className="w-3 h-3" />
                                )}
                                <span>Verify &amp; Email Receipt</span>
                              </button>
                            )}

                            {isManagerOrAdmin && bill.status === "unpaid" && (
                              <button
                                type="button"
                                onClick={() => setCashTargetBill(bill)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#1C1C21] hover:bg-zinc-50 dark:hover:bg-white/[0.05] text-zinc-700 dark:text-zinc-200 text-[11px] font-medium"
                              >
                                <Banknote className="w-3 h-3 text-emerald-600" />
                                <span>Record Cash Paid</span>
                              </button>
                            )}

                            {!isManagerOrAdmin && bill.status !== "paid" && (
                              <button
                                type="button"
                                onClick={() => setTrxTargetBill(bill)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-[11px] font-semibold"
                              >
                                <CreditCard className="w-3 h-3" />
                                <span>
                                  {bill.status === "submitted"
                                    ? "Update TrxID"
                                    : "Pay / Submit TrxID"}
                                </span>
                              </button>
                            )}

                            {activeBuildingId && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDocModalTitle(
                                    lang === "bn"
                                      ? `মাসিক বিল ইনভয়েস (${bill.flatNumber})`
                                      : `Monthly Service Bill (${bill.flatNumber})`
                                  );
                                  setDocRequest({
                                    type: "service_bill",
                                    buildingId: activeBuildingId,
                                    billId: bill.id,
                                    lang: lang === "bn" ? "bn" : "en",
                                    paperSize: "a4",
                                  });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05] text-[11px] font-medium"
                              >
                                <FileDown className="w-3 h-3 text-[#144227] dark:text-[#A1D2AD]" />
                                <span>{lang === "bn" ? "বিল PDF" : "Monthly Bill"}</span>
                              </button>
                            )}

                            {bill.status === "paid" && activeBuildingId && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDocModalTitle(
                                    lang === "bn"
                                      ? `পেমেন্ট রসিদ (${bill.flatNumber})`
                                      : `Official Payment Receipt (${bill.flatNumber})`
                                  );
                                  setDocRequest({
                                    type: "payment_receipt",
                                    buildingId: activeBuildingId,
                                    billId: bill.id,
                                    lang: lang === "bn" ? "bn" : "en",
                                    paperSize: "a4",
                                  });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#144227]/30 bg-[#E4EDE5]/60 dark:bg-[#144227]/25 text-[#144227] dark:text-[#A1D2AD] hover:bg-[#E4EDE5] text-[11px] font-semibold"
                              >
                                <Printer className="w-3 h-3" />
                                <span>{lang === "bn" ? "রসিদ PDF" : "Receipt (A4/A5)"}</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Drawers & Modals */}
      {isManagerOrAdmin && (
        <GenerateBillsDrawer
          open={generateDrawerOpen}
          onClose={() => setGenerateDrawerOpen(false)}
          buildingId={activeBuildingId}
          defaultMonthKey={selectedMonth}
          flats={flatOptions}
          existingBillsForMonth={existingBillsForMonth}
        />
      )}

      <SubmitTrxDrawer
        bill={trxTargetBill}
        onClose={() => setTrxTargetBill(null)}
        userUid={user.uid}
        userName={profile?.fullName || user.displayName || profile?.username || "Resident"}
      />

      <RecordCashModal
        bill={cashTargetBill}
        onClose={() => setCashTargetBill(null)}
        loading={Boolean(cashTargetBill && verifyingBillId === cashTargetBill.id)}
        onConfirm={handleVerifyPayment}
      />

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

export default function BillingPage() {
  return (
    <Suspense fallback={<TableLedgerSkeleton />}>
      <BillingPageContent />
    </Suspense>
  );
}
