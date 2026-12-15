"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { BuildingMembership, useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useSeniorPreferences } from "@/context/SeniorPreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { formatShortDate, formatTaka, toLocaleDigits } from "@/lib/formatters";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import { subscribeScopedServiceBills } from "@/lib/scopedQueries";
import { isSandboxPaymentRecord } from "@/lib/documents/documentPolicy";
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
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import EmptyStateCard from "@/components/ui/EmptyStateCard";
import StatusBanner from "@/components/ui/StatusBanner";
import FinancialAmount from "@/components/ui/FinancialAmount";
import { oeInputClass } from "@/components/ui/FormField";
import {
  Banknote,
  CreditCard,
  FileDown,
  FileText,
  History,
  Home,
  Loader2,
  Plus,
  Printer,
  ReceiptText,
  Search,
  Send,
  Smartphone,
} from "lucide-react";

type MatrixFilter = "all" | "submitted" | "unpaid" | "paid";
type BillingViewTab = "monthly" | "history";

function BillingPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    profile,
    activeBuildingId,
    activeMembership,
    loading: authLoading,
    isEmailVerified,
  } = useAuth();
  const { lang } = usePreferences();
  const { easyMode } = useSeniorPreferences();
  const { toast } = useToast();
  const { isTransitioning, runWithTransition } = useTabTransition(220);

  const { isTenant, isManagerOrAdmin } = getRoleFlags(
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
  const [viewTab, setViewTab] = useState<BillingViewTab>("monthly");
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonthKey);
  const [statusFilter, setStatusFilter] = useState<MatrixFilter>("all");
  const [selectedFlatFilter, setSelectedFlatFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [bills, setBills] = useState<ServiceBill[]>([]);
  const [flatOptions, setFlatOptions] = useState<BillingFlatOption[]>([]);
  const [loadingBills, setLoadingBills] = useState(true);
  const [billsError, setBillsError] = useState<string | null>(null);

  const [generateDrawerOpen, setGenerateDrawerOpen] = useState(false);
  const [trxTargetBill, setTrxTargetBill] = useState<ServiceBill | null>(null);
  const [cashTargetBill, setCashTargetBill] = useState<ServiceBill | null>(null);
  const [verifyingBillId, setVerifyingBillId] = useState<string | null>(null);
  const [payingBkashBillId, setPayingBkashBillId] = useState<string | null>(null);
  const [docRequest, setDocRequest] = useState<DocumentGenerateRequest | null>(null);
  const [docModalTitle, setDocModalTitle] = useState<string | undefined>(undefined);
  const [bkashBanner, setBkashBanner] = useState<{
    status: "success" | "failed" | "cancelled" | "duplicate";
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
          ? `bKash sandbox payment recorded! TrxID: ${trxId}`
          : "bKash sandbox payment recorded!"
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
  }, [
    user,
    profile?.mustChangePassword,
    authLoading,
    isEmailVerified,
    activeMembership,
    router,
  ]);

  // Listen to role-scoped service_bills for activeBuildingId
  useEffect(() => {
    if (
      !activeBuildingId ||
      !user ||
      !activeMembership ||
      activeMembership.status !== "approved"
    ) {
      return;
    }

    setLoadingBills(true);
    setBillsError(null);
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
        setBillsError(null);
      },
      onError: (err) => {
        console.error("Failed to listen to service_bills:", err);
        setLoadingBills(false);
        setBillsError(err?.message || "Failed to load service bills.");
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
          const fn = String(data.flatNumber || data.flatId || "")
            .trim()
            .toUpperCase();
          if (!fn || fn === "OFFICE" || fn === "COMMON") return;
          const label =
            String(data.tenantName || data.ownerName || "").trim() || `Flat ${fn}`;
          const occupied = Boolean(
            data.activeTenantId || data.tenantName || data.ownerId
          );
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
          const mem = u.memberships?.[activeBuildingId] as
            | BuildingMembership
            | undefined;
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

  // Cross-month Payment History (paid & submitted)
  const paymentHistoryBills = useMemo(() => {
    const assignedUpper = new Set(assignedFlats.map((f) => f.trim().toUpperCase()));
    const q = searchQuery.trim().toLowerCase();
    return bills
      .filter((b) => {
        if (b.status !== "paid" && b.status !== "submitted") return false;
        if (!isManagerOrAdmin && !assignedUpper.has(b.flatNumber.trim().toUpperCase())) {
          return false;
        }
        if (!isManagerOrAdmin && selectedFlatFilter !== "all") {
          if (b.flatNumber !== selectedFlatFilter.toUpperCase()) return false;
        }
        if (!q) return true;
        return (
          b.flatNumber.toLowerCase().includes(q) ||
          b.monthKey.toLowerCase().includes(q) ||
          (b.paidByName || "").toLowerCase().includes(q) ||
          (b.trxId || "").toLowerCase().includes(q) ||
          (b.receiptNumber || "").toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          b.monthKey.localeCompare(a.monthKey) ||
          (b.verifiedAt || b.submittedAt || 0) - (a.verifiedAt || a.submittedAt || 0)
      );
  }, [bills, isManagerOrAdmin, assignedFlats, selectedFlatFilter, searchQuery]);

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
          data.emailWarning ||
            `Verified (Receipt ${data.receiptNumber}). Email not dispatched.`
        );
      }
      setCashTargetBill(null);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Network error while verifying payment."
      );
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
      if (res.status === 409 || data?.code === "BILL_ALREADY_PAID") {
        setBkashBanner({
          status: "duplicate",
          billId,
          message:
            lang === "bn"
              ? "এই বিলটি ইতিমধ্যে পরিশোধিত। ডুপ্লিকেট পেমেন্ট প্রতিরোধ করা হয়েছে।"
              : "This bill is already marked Paid. Duplicate payment was blocked by the server.",
        });
        toast.info(
          lang === "bn"
            ? "বিলটি ইতিমধ্যে পরিশোধিত।"
            : "Bill already paid — duplicate payment prevented."
        );
        setPayingBkashBillId(null);
        return;
      }

      if (!res.ok || !data?.bkashURL) {
        toast.error(data?.error || data?.message || "Failed to initiate bKash checkout.");
        setPayingBkashBillId(null);
        return;
      }

      window.location.href = String(data.bkashURL);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Network error starting bKash checkout."
      );
      setPayingBkashBillId(null);
    }
  };

  const handlePayWithBkash = async (bill: ServiceBill) => {
    if (bill.status === "paid") {
      setBkashBanner({
        status: "duplicate",
        billId: bill.id,
        flat: bill.flatNumber,
        message:
          lang === "bn"
            ? "এই বিলটি ইতিমধ্যে পরিশোধিত।"
            : "This bill is already settled.",
      });
      return;
    }
    await startBkashCheckout(bill.id, false);
  };

  const openBillPdf = (bill: ServiceBill) => {
    if (!activeBuildingId) return;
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
  };

  const openReceiptPdf = (bill: ServiceBill) => {
    if (!activeBuildingId) return;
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
  };

  if (
    authLoading ||
    !user ||
    !isEmailVerified ||
    profile?.mustChangePassword ||
    !activeMembership ||
    activeMembership.status !== "approved"
  ) {
    return <TableLedgerSkeleton />;
  }

  const buildingName = activeMembership.buildingName || "BashaCare Building";

  const statusLabelFor = (status: ServiceBill["status"]) => {
    if (status === "paid") return lang === "bn" ? "পরিশোধিত" : "Paid";
    if (status === "submitted")
      return lang === "bn" ? "যাচাই অপেক্ষমাণ" : "Verification Pending";
    return lang === "bn" ? "বকেয়া" : "Due";
  };

  const renderBillActions = (bill: ServiceBill, fullWidth = false) => {
    const isVerifying = verifyingBillId === bill.id;
    const canPayThisFlat =
      bill.status !== "paid" &&
      (!isManagerOrAdmin ||
        assignedFlats.some((f) => f.trim().toUpperCase() === bill.flatNumber));

    return (
      <div
        className={`flex flex-wrap items-center gap-2 ${
          fullWidth ? "w-full" : "justify-end"
        }`}
      >
        {/* Generic Green Payment Action (Manual TrxID / Bank / Nagad / Rocket / Cash) */}
        {!isManagerOrAdmin && bill.status !== "paid" && (
          <Button
            variant="primary"
            size={easyMode ? "lg" : "sm"}
            onClick={() => setTrxTargetBill(bill)}
            leftIcon={<CreditCard className="w-4 h-4" />}
            className={fullWidth ? "flex-1 min-w-[140px]" : ""}
          >
            {bill.status === "submitted"
              ? lang === "bn"
                ? "TrxID আপডেট"
                : "Update TrxID"
              : lang === "bn"
              ? "বিল পরিশোধ / TrxID"
              : "Pay / Submit TrxID"}
          </Button>
        )}

        {/* Branded bKash Pink Checkout (ONLY for bKash checkout action) */}
        {canPayThisFlat && (
          <Button
            variant="bkash"
            size={easyMode ? "lg" : "sm"}
            loading={payingBkashBillId === bill.id}
            disabled={payingBkashBillId !== null}
            onClick={() => handlePayWithBkash(bill)}
            leftIcon={<Smartphone className="w-4 h-4" />}
            className={fullWidth ? "flex-1 min-w-[160px]" : ""}
          >
            {lang === "bn" ? "বিকাশে পেমেন্ট (স্যান্ডবক্স)" : "bKash Checkout (Sandbox)"}
          </Button>
        )}

        {isManagerOrAdmin && bill.status === "submitted" && (
          <Button
            variant="primary"
            size="sm"
            loading={isVerifying}
            onClick={() => handleVerifyPayment({ billId: bill.id })}
            leftIcon={<Send className="w-3.5 h-3.5" />}
          >
            Verify &amp; Email Receipt
          </Button>
        )}

        {isManagerOrAdmin && bill.status === "unpaid" && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCashTargetBill(bill)}
            leftIcon={<Banknote className="w-3.5 h-3.5 text-success" />}
          >
            Record Cash Paid
          </Button>
        )}

        {activeBuildingId && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => openBillPdf(bill)}
            leftIcon={<FileDown className="w-3.5 h-3.5 text-primary" />}
          >
            {lang === "bn" ? "বিল PDF" : "Monthly Bill"}
          </Button>
        )}

        {bill.status === "paid" && activeBuildingId && (
          <Button
            variant="sage"
            size="sm"
            onClick={() => openReceiptPdf(bill)}
            leftIcon={<Printer className="w-3.5 h-3.5" />}
          >
            {lang === "bn" ? "রসিদ (A4/A5)" : "Receipt (A4/A5)"}
          </Button>
        )}
      </div>
    );
  };

  return (
    <AppShell
      title={lang === "bn" ? "বিল ও পেমেন্ট" : "Bills & Payments"}
      subtitle={
        isManagerOrAdmin
          ? `${buildingName} • Monthly dues, TrxID verification & automated receipts`
          : `${buildingName} • Monthly charges, payment history & receipts`
      }
    >
      <div className="space-y-5">
        {bkashBanner && (
          <div className="space-y-2">
            <StatusBanner
              variant={
                bkashBanner.status === "success"
                  ? "success"
                  : bkashBanner.status === "cancelled" || bkashBanner.status === "duplicate"
                  ? "warning"
                  : "error"
              }
              title={
                bkashBanner.status === "success"
                  ? lang === "bn"
                    ? "বিকাশ স্যান্ডবক্স পেমেন্ট সম্পন্ন"
                    : "bKash Sandbox Payment Recorded"
                  : bkashBanner.status === "duplicate"
                  ? lang === "bn"
                    ? "ডুপ্লিকেট পেমেন্ট প্রতিরোধিত"
                    : "Duplicate Payment Prevented"
                  : bkashBanner.status === "cancelled"
                  ? lang === "bn"
                    ? "বিকাশ পেমেন্ট বাতিল করা হয়েছে"
                    : "bKash Payment Cancelled"
                  : lang === "bn"
                  ? "বিকাশ পেমেন্ট ব্যর্থ হয়েছে"
                  : "bKash Payment Failed"
              }
              message={
                bkashBanner.status === "success"
                  ? `${bkashBanner.flat ? `Flat ${bkashBanner.flat} • ` : ""}${
                      bkashBanner.amount
                        ? `${formatTaka(Number(bkashBanner.amount) || 0, lang)} • `
                        : ""
                    }${
                      bkashBanner.trxId
                        ? `TrxID: ${bkashBanner.trxId} (Sandbox test — does not settle real bills)`
                        : "Sandbox test complete"
                    }`
                  : bkashBanner.message ||
                    "You can retry with bKash or submit a manual TrxID."
              }
              actionLabel={lang === "bn" ? "বন্ধ করুন" : "Dismiss"}
              onAction={() => setBkashBanner(null)}
            />
            {(bkashBanner.status === "failed" || bkashBanner.status === "cancelled") &&
              bkashBanner.billId && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="bkash"
                    size="sm"
                    loading={payingBkashBillId === bkashBanner.billId}
                    onClick={() => void startBkashCheckout(bkashBanner.billId!, true)}
                  >
                    {lang === "bn"
                      ? "স্যান্ডবক্স ফলব্যাক দিয়ে আবার চেষ্টা করুন"
                      : "Retry with Sandbox Fallback Checkout"}
                  </Button>
                </div>
              )}
          </div>
        )}

        {billsError && <StatusBanner variant="error" message={billsError} />}

        {/* View Tabs: Monthly Bills vs Payment History + Ledger Link */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label={lang === "bn" ? "বিলিং বিভাগ" : "Billing sections"}
            className="grid grid-cols-2 sm:inline-flex gap-1.5 p-1 rounded-card border-[1.5px] border-outline-variant bg-surface-container-low"
          >
            <button
              role="tab"
              type="button"
              aria-selected={viewTab === "monthly"}
              onClick={() => runWithTransition(() => setViewTab("monthly"))}
              className={`min-h-touch px-4 py-2 rounded-button text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                viewTab === "monthly"
                  ? "bg-primary text-on-primary"
                  : "text-fg-muted hover:text-fg hover:bg-surface-container"
              }`}
            >
              <CreditCard className="w-4 h-4" />
              <span>{lang === "bn" ? "মাসিক বিল" : "Monthly Bills"}</span>
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={viewTab === "history"}
              onClick={() => runWithTransition(() => setViewTab("history"))}
              className={`min-h-touch px-4 py-2 rounded-button text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                viewTab === "history"
                  ? "bg-primary text-on-primary"
                  : "text-fg-muted hover:text-fg hover:bg-surface-container"
              }`}
            >
              <History className="w-4 h-4" />
              <span>
                {lang === "bn"
                  ? `পেমেন্ট ইতিহাস (${toLocaleDigits(paymentHistoryBills.length, lang)})`
                  : `Payment History (${paymentHistoryBills.length})`}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isTenant && (
              <Link href="/ledger">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<ReceiptText className="w-4 h-4 text-primary" />}
                >
                  {lang === "bn"
                    ? "ফ্ল্যাট ও কমন ফান্ড খতিয়ান"
                    : "My Flat & Common Fund"}
                </Button>
              </Link>
            )}

            {activeBuildingId &&
              (selectedFlatFilter !== "all" ||
                assignedFlats[0] ||
                (isManagerOrAdmin &&
                  (scopedBillsForMonth[0]?.flatNumber || flatOptions[0]?.flatNumber))) && (
                <Button
                  variant="sage"
                  size="sm"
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
                  leftIcon={<FileText className="w-4 h-4" />}
                >
                  {lang === "bn" ? "ফ্ল্যাট স্টেটমেন্ট PDF" : "Flat Statement PDF"}
                </Button>
              )}

            {isManagerOrAdmin && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setGenerateDrawerOpen(true)}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                {lang === "bn" ? "মাসিক বিল তৈরি" : "Generate Monthly Bills"}
              </Button>
            )}
          </div>
        </div>

        {viewTab === "monthly" ? (
          <>
            {/* Month Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {monthPills.map((mk) => {
                const active = selectedMonth === mk;
                return (
                  <button
                    key={mk}
                    type="button"
                    onClick={() => setSelectedMonth(mk)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-pill text-xs font-bold border whitespace-nowrap transition-colors ${
                      active
                        ? "bg-primary text-on-primary border-transparent"
                        : "bg-surface-container-lowest text-fg-muted border-outline-variant hover:bg-surface-container hover:text-fg"
                    }`}
                  >
                    {formatMonthKeyLabel(mk, lang)}
                  </button>
                );
              })}
            </div>

            {/* 4-column KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Card variant="default" padding="sm">
                <div className="text-xs font-semibold text-fg-muted">
                  {lang === "bn" ? "মোট বিল" : "Total Billed"}
                </div>
                <FinancialAmount amount={kpis.billed} lang={lang} size="lg" className="text-fg block mt-1" />
                <div className="text-xs text-fg-muted mt-0.5 tabular-nums">
                  {toLocaleDigits(scopedBillsForMonth.length, lang)} flat(s)
                </div>
              </Card>

              <Card variant="default" padding="sm">
                <div className="text-xs font-semibold text-fg-muted">
                  {lang === "bn" ? "পরিশোধিত" : "Collected / Paid"}
                </div>
                <FinancialAmount amount={kpis.collected} lang={lang} size="lg" className="text-success block mt-1" />
                <div className="text-xs text-fg-muted mt-0.5">
                  Verified &amp; receipt issued
                </div>
              </Card>

              <Card variant="default" padding="sm">
                <div className="text-xs font-semibold text-fg-muted">
                  {lang === "bn" ? "যাচাই অপেক্ষমাণ" : "Pending Verification"}
                </div>
                <FinancialAmount amount={kpis.submittedAmount} lang={lang} size="lg" className="text-warning block mt-1" />
                <div className="text-xs text-fg-muted mt-0.5 tabular-nums">
                  {toLocaleDigits(kpis.submittedCount, lang)} submitted
                </div>
              </Card>

              <Card variant="default" padding="sm">
                <div className="text-xs font-semibold text-fg-muted">
                  {lang === "bn" ? "বকেয়া" : "Due"}
                </div>
                <FinancialAmount amount={kpis.unpaidAmount} lang={lang} size="lg" className="text-danger block mt-1" />
                <div className="text-xs text-fg-muted mt-0.5 tabular-nums">
                  {toLocaleDigits(kpis.unpaidCount, lang)} due flat(s)
                </div>
              </Card>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    { key: "all", label: lang === "bn" ? "সকল" : "All" },
                    {
                      key: "submitted",
                      label: isManagerOrAdmin
                        ? `Verify TrxID (${kpis.submittedCount})`
                        : lang === "bn"
                        ? "যাচাই বাকি"
                        : "Pending",
                    },
                    {
                      key: "unpaid",
                      label: `${lang === "bn" ? "বকেয়া" : "Due"} (${kpis.unpaidCount})`,
                    },
                    { key: "paid", label: lang === "bn" ? "পরিশোধিত" : "Paid" },
                  ] as { key: MatrixFilter; label: string }[]
                ).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => runWithTransition(() => setStatusFilter(f.key))}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-pill text-xs font-bold border whitespace-nowrap transition-colors ${
                      statusFilter === f.key
                        ? "border-primary bg-secondary-container text-on-secondary-container"
                        : "border-outline-variant bg-surface-container-lowest text-fg-muted hover:text-fg"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}

                {isTransitioning && (
                  <span className="inline-flex items-center gap-1 px-2 text-xs font-medium text-primary shrink-0">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  </span>
                )}

                {!isManagerOrAdmin && assignedFlats.length > 1 && (
                  <div className="flex items-center gap-1 ml-2 pl-2 border-l border-outline-variant">
                    <button
                      type="button"
                      onClick={() => runWithTransition(() => setSelectedFlatFilter("all"))}
                      className={`min-h-[36px] px-2.5 py-1 rounded-button text-xs font-bold ${
                        selectedFlatFilter === "all"
                          ? "bg-primary text-on-primary"
                          : "bg-surface-container text-fg-muted"
                      }`}
                    >
                      All Flats
                    </button>
                    {assignedFlats.map((fl) => (
                      <button
                        key={fl}
                        type="button"
                        onClick={() => runWithTransition(() => setSelectedFlatFilter(fl))}
                        className={`min-h-[36px] px-2.5 py-1 rounded-button text-xs font-bold ${
                          selectedFlatFilter === fl
                            ? "bg-primary text-on-primary"
                            : "bg-surface-container text-fg-muted"
                        }`}
                      >
                        Flat {fl}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative sm:w-64">
                <Search className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search flat, payer, TrxID..."
                  className={`${oeInputClass} pl-9`}
                />
              </div>
            </div>

            {/* Bills Content */}
            <div
              className={`transition-opacity duration-200 ${
                isTransitioning ? "opacity-65" : "opacity-100"
              }`}
            >
              {loadingBills ? (
                <div className="space-y-3 animate-pulse">
                  {[1, 2, 3].map((row) => (
                    <div
                      key={row}
                      className="h-24 rounded-card border border-outline-variant bg-surface-container-lowest"
                    />
                  ))}
                </div>
              ) : filteredBills.length === 0 ? (
                <EmptyStateCard
                  icon={<CreditCard className="w-6 h-6 text-primary" />}
                  title={
                    lang === "bn"
                      ? `${formatMonthKeyLabel(selectedMonth, lang)}-এর কোনো বিল নেই`
                      : `No bills for ${formatMonthKeyLabel(selectedMonth, lang)}`
                  }
                  description={
                    isManagerOrAdmin
                      ? "Generate monthly service charge bills for building flats."
                      : "Your monthly bills will appear here once published by management."
                  }
                  actionLabel={
                    isManagerOrAdmin ? "Generate Bills" : undefined
                  }
                  onAction={
                    isManagerOrAdmin ? () => setGenerateDrawerOpen(true) : undefined
                  }
                />
              ) : (
                <>
                  {/* Mobile Cards (< md) */}
                  <div className="md:hidden space-y-3">
                    {filteredBills.map((bill) => {
                      const isSandbox = isSandboxPaymentRecord(bill);
                      const discountAmount = bill.isVacant
                        ? Math.round(
                            bill.baseCharge * (bill.vacantDiscountPercent / 100)
                          )
                        : 0;
                      return (
                        <Card key={bill.id} variant="default" padding="md" className="space-y-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface-container border border-outline-variant font-mono text-xs font-bold text-fg">
                                  <Home className="w-3.5 h-3.5 text-primary" />
                                  Flat {toLocaleDigits(bill.flatNumber, lang)}
                                </span>
                                {bill.isVacant && (
                                  <span className="px-2 py-0.5 rounded-pill bg-warning-container text-on-warning-container text-xs font-semibold">
                                    Vacant -{bill.vacantDiscountPercent}%
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-fg-muted">
                                {formatMonthKeyLabel(bill.monthKey, lang)}
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-1">
                              <StatusBadge
                                status={bill.status}
                                label={statusLabelFor(bill.status)}
                              />
                              {isSandbox && <StatusBadge status="sandbox" />}
                            </div>
                          </div>

                          {/* Breakdown */}
                          <div className="rounded-button bg-surface-container-low border border-outline-variant p-3 space-y-1.5 text-xs">
                            <div className="flex justify-between">
                              <span className="text-fg-muted">Base Charge</span>
                              <span className="font-mono tabular-nums text-fg">
                                {formatTaka(bill.baseCharge, lang)}
                              </span>
                            </div>
                            {discountAmount > 0 && (
                              <div className="flex justify-between text-success">
                                <span>Vacant Discount</span>
                                <span className="font-mono tabular-nums">
                                  - {formatTaka(discountAmount, lang)}
                                </span>
                              </div>
                            )}
                            {bill.wasaShare > 0 && (
                              <div className="flex justify-between">
                                <span className="text-fg-muted">WASA Share</span>
                                <span className="font-mono tabular-nums text-fg">
                                  {formatTaka(bill.wasaShare, lang)}
                                </span>
                              </div>
                            )}
                            {bill.generatorShare > 0 && (
                              <div className="flex justify-between">
                                <span className="text-fg-muted">Generator Share</span>
                                <span className="font-mono tabular-nums text-fg">
                                  {formatTaka(bill.generatorShare, lang)}
                                </span>
                              </div>
                            )}
                            {bill.otherCharge > 0 && (
                              <div className="flex justify-between">
                                <span className="text-fg-muted">Other Charge</span>
                                <span className="font-mono tabular-nums text-fg">
                                  {formatTaka(bill.otherCharge, lang)}
                                </span>
                              </div>
                            )}
                            <div className="pt-1.5 border-t border-outline-variant flex justify-between items-center font-bold text-sm">
                              <span className="text-fg">Total Due</span>
                              <FinancialAmount amount={bill.totalDue} lang={lang} size="md" className="text-fg" />
                            </div>
                          </div>

                          {(bill.paymentMethod || bill.trxId || bill.receiptNumber) && (
                            <div className="text-xs text-fg-muted space-y-0.5">
                              {bill.paymentMethod && (
                                <div>
                                  Channel: <strong className="text-fg">{bill.paymentMethod}</strong>
                                  {bill.trxId ? ` • ${bill.trxId}` : ""}
                                </div>
                              )}
                              {bill.receiptNumber && (
                                <div className="font-mono">Receipt: {bill.receiptNumber}</div>
                              )}
                            </div>
                          )}

                          {renderBillActions(bill, true)}
                        </Card>
                      );
                    })}
                  </div>

                  {/* Desktop Table (md+) */}
                  <Card variant="default" padding="none" className="hidden md:block overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-outline-variant bg-surface-container-low text-xs font-bold uppercase tracking-wider text-fg-muted">
                            <th className="py-3 px-4">Flat</th>
                            <th className="py-3 px-4">Paid / Submitted By</th>
                            <th className="py-3 px-4">Channel &amp; TrxID</th>
                            <th className="py-3 px-4 text-right">Total Due</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant/60">
                          {filteredBills.map((bill) => {
                            const isSandbox = isSandboxPaymentRecord(bill);
                            return (
                              <tr
                                key={bill.id}
                                className="hover:bg-surface-container-low transition-colors"
                              >
                                <td className="py-3.5 px-4">
                                  <div className="flex items-center gap-2">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface-container border border-outline-variant text-fg font-mono font-bold tabular-nums">
                                      <Home className="w-3 h-3 text-primary" />
                                      {toLocaleDigits(bill.flatNumber, lang)}
                                    </span>
                                    {bill.isVacant && (
                                      <span className="px-2 py-0.5 rounded-pill bg-warning-container text-on-warning-container text-[11px] font-semibold">
                                        Vacant -{bill.vacantDiscountPercent}%
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-xs text-fg-muted mt-1 tabular-nums">
                                    Base {formatTaka(bill.baseCharge, lang)}
                                    {bill.wasaShare > 0
                                      ? ` • WASA ${formatTaka(bill.wasaShare, lang)}`
                                      : ""}
                                    {bill.generatorShare > 0
                                      ? ` • Gen ${formatTaka(bill.generatorShare, lang)}`
                                      : ""}
                                    {bill.otherCharge > 0
                                      ? ` • Other ${formatTaka(bill.otherCharge, lang)}`
                                      : ""}
                                  </div>
                                </td>

                                <td className="py-3.5 px-4">
                                  {bill.paidByName ? (
                                    <div>
                                      <div className="font-semibold text-fg">
                                        {bill.paidByName}
                                      </div>
                                      {bill.submittedAt && (
                                        <div className="text-xs text-fg-muted tabular-nums">
                                          {formatShortDate(bill.submittedAt, lang)}
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-fg-muted">Awaiting payment</span>
                                  )}
                                </td>

                                <td className="py-3.5 px-4">
                                  {bill.paymentMethod || bill.trxId ? (
                                    <div className="space-y-1">
                                      {bill.paymentMethod && (
                                        <span className="inline-block px-2 py-0.5 rounded-pill bg-secondary-container text-on-secondary-container text-[11px] font-bold">
                                          {bill.paymentMethod}
                                        </span>
                                      )}
                                      {bill.trxId && (
                                        <div className="font-mono text-xs text-fg">
                                          {bill.trxId}
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-fg-muted">—</span>
                                  )}
                                </td>

                                <td className="py-3.5 px-4 text-right font-mono font-bold text-fg tabular-nums">
                                  {formatTaka(bill.totalDue, lang)}
                                </td>

                                <td className="py-3.5 px-4">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <StatusBadge
                                      status={bill.status}
                                      label={statusLabelFor(bill.status)}
                                    />
                                    {isSandbox && <StatusBadge status="sandbox" />}
                                  </div>
                                  {bill.receiptNumber && (
                                    <div className="font-mono text-[11px] text-fg-muted mt-1">
                                      {bill.receiptNumber}
                                    </div>
                                  )}
                                </td>

                                <td className="py-3.5 px-4 text-right">
                                  {renderBillActions(bill, false)}
                                </td>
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
          </>
        ) : (
          /* Payment History Section */
          <div className="space-y-3">
            {paymentHistoryBills.length === 0 ? (
              <EmptyStateCard
                icon={<History className="w-6 h-6 text-primary" />}
                title={
                  lang === "bn" ? "কোনো পেমেন্ট ইতিহাস নেই" : "No Payment History Yet"
                }
                description={
                  lang === "bn"
                    ? "পরিশোধিত বা যাচাই অপেক্ষমাণ পেমেন্টসমূহ এবং রসিদ এখানে দেখা যাবে।"
                    : "Verified receipts and pending payment submissions across all months appear here."
                }
              />
            ) : (
              <div className="space-y-3">
                {paymentHistoryBills.map((bill) => {
                  const isSandbox = isSandboxPaymentRecord(bill);
                  const ts = bill.verifiedAt || bill.submittedAt || bill.createdAt;
                  return (
                    <Card
                      key={`hist-${bill.id}`}
                      variant="default"
                      padding="md"
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-pill bg-surface-container border border-outline-variant font-mono text-xs font-bold text-fg">
                            Flat {toLocaleDigits(bill.flatNumber, lang)}
                          </span>
                          <span className="text-sm font-bold text-fg">
                            {formatMonthKeyLabel(bill.monthKey, lang)}
                          </span>
                          <StatusBadge
                            status={bill.status}
                            label={statusLabelFor(bill.status)}
                          />
                          {isSandbox && <StatusBadge status="sandbox" />}
                        </div>
                        <div className="text-xs text-fg-muted flex flex-wrap items-center gap-2">
                          <span>{bill.paymentMethod || "Payment"}</span>
                          {bill.trxId && (
                            <>
                              <span aria-hidden="true">•</span>
                              <span className="font-mono text-fg">{bill.trxId}</span>
                            </>
                          )}
                          {bill.receiptNumber && (
                            <>
                              <span aria-hidden="true">•</span>
                              <span className="font-mono">{bill.receiptNumber}</span>
                            </>
                          )}
                          {ts > 0 && (
                            <>
                              <span aria-hidden="true">•</span>
                              <span className="font-mono tabular-nums">
                                {formatShortDate(ts, lang)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 shrink-0">
                        <FinancialAmount
                          amount={bill.totalDue}
                          lang={lang}
                          size="md"
                          className="text-fg"
                        />
                        {bill.status === "paid" && activeBuildingId && (
                          <Button
                            variant="sage"
                            size="sm"
                            onClick={() => openReceiptPdf(bill)}
                            leftIcon={<Printer className="w-3.5 h-3.5" />}
                          >
                            {lang === "bn" ? "রসিদ PDF" : "Receipt (A4/A5)"}
                          </Button>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}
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
        userName={
          profile?.fullName || user.displayName || profile?.username || "Resident"
        }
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
