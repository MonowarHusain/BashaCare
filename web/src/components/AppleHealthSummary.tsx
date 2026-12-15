"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { db } from "@/lib/firebase";
import { BuildingMembership, getAssignedFlats } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useSeniorPreferences } from "@/context/SeniorPreferencesContext";
import { NoticeRecord } from "@/context/WorkspaceDataContext";
import { TicketRecord } from "@/lib/exportUtils";
import { formatNumber, formatTaka } from "@/lib/formatters";
import { getRoleFlags } from "@/lib/rbac";
import { subscribeScopedServiceBills } from "@/lib/scopedQueries";
import { useWebSpeech } from "@/lib/webSpeech";
import { Language } from "@/lib/i18n";
import { ServiceBill } from "@/types/accounting";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import FinancialAmount from "@/components/ui/FinancialAmount";
import AudioReadButton from "@/components/ui/AudioReadButton";
import StatusBanner from "@/components/ui/StatusBanner";
import { StatusBadge } from "@/components/Badges";
import {
  ArrowRight,
  CreditCard,
  Eye,
  KeyRound,
  Languages,
  Megaphone,
  MessageSquare,
  Plus,
  ReceiptText,
  Wrench,
} from "lucide-react";

interface AppleHealthSummaryProps {
  activeMembership: BuildingMembership | null;
  profileRole?: string;
  userName?: string;
  lang: Language;
  visibleTickets: TicketRecord[];
  residentOtpTickets: TicketRecord[];
  notices: NoticeRecord[];
  onReportIssue: () => void;
}

type BillStatusKind =
  | "loading"
  | "error"
  | "none"
  | "due"
  | "pending"
  | "paid";

function getGreeting(lang: Language, fullName?: string): string {
  const firstName = (fullName || "").trim().split(/\s+/)[0] || "";
  const hour = new Date().getHours();
  if (lang === "bn") {
    const base =
      hour < 12 ? "শুভ সকাল" : hour < 17 ? "শুভ অপরাহ্ন" : "শুভ সন্ধ্যা";
    return firstName ? `${base}, ${firstName}` : base;
  }
  const base =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return firstName ? `${base}, ${firstName}` : base;
}

export default function AppleHealthSummary({
  activeMembership,
  profileRole,
  userName,
  lang,
  visibleTickets,
  residentOtpTickets,
  notices,
  onReportIssue,
}: AppleHealthSummaryProps) {
  const { toggleLang } = usePreferences();
  const { easyMode, toggleEasyMode } = useSeniorPreferences();
  const speech = useWebSpeech(lang);

  const { isManager, isTenant, isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role || profileRole,
    activeMembership?.isFoundingOwner
  );

  const assignedFlats = useMemo(
    () =>
      getAssignedFlats(activeMembership).map((f) => f.trim().toUpperCase()),
    [activeMembership]
  );

  const [bills, setBills] = useState<ServiceBill[]>([]);
  const [billsLoading, setBillsLoading] = useState<boolean>(true);
  const [billsError, setBillsError] = useState<string | null>(null);

  useEffect(() => {
    const bId = activeMembership?.buildingId;
    if (!bId || activeMembership?.status !== "approved") {
      setBills([]);
      setBillsLoading(false);
      setBillsError(null);
      return;
    }

    setBillsLoading(true);
    setBillsError(null);

    const unsub = subscribeScopedServiceBills({
      db,
      buildingId: bId,
      isManagerOrAdmin,
      assignedFlats,
      onDocs: (docs) => {
        const rows: ServiceBill[] = [];
        docs.forEach((docSnap) => {
          const d = docSnap.data();
          const flatNo = String(d.flatNumber || d.flatId || "")
            .trim()
            .toUpperCase();
          if (!isManagerOrAdmin && !assignedFlats.includes(flatNo)) {
            return;
          }
          rows.push({
            id: docSnap.id,
            buildingId: String(d.buildingId || bId),
            monthKey: String(d.monthKey || ""),
            flatNumber: flatNo,
            baseCharge: Number(d.baseCharge) || 0,
            wasaShare: Number(d.wasaShare) || 0,
            generatorShare: Number(d.generatorShare) || 0,
            otherCharge: Number(d.otherCharge) || 0,
            isVacant: Boolean(d.isVacant),
            vacantDiscountPercent: Number(d.vacantDiscountPercent) || 0,
            totalDue: Number(d.totalDue) || 0,
            status: (d.status as ServiceBill["status"]) || "unpaid",
            paymentMethod: (d.paymentMethod as ServiceBill["paymentMethod"]) || "",
            trxId: String(d.trxId || ""),
            paidByUid: String(d.paidByUid || ""),
            paidByName: String(d.paidByName || ""),
            submittedAt: Number(d.submittedAt) || null,
            verifiedByUid: String(d.verifiedByUid || ""),
            verifiedByName: String(d.verifiedByName || ""),
            verifiedAt: Number(d.verifiedAt) || null,
            receiptNumber: String(d.receiptNumber || ""),
            createdAt: Number(d.createdAt) || 0,
          });
        });
        rows.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
        setBills(rows);
        setBillsLoading(false);
        setBillsError(null);
      },
      onError: (err) => {
        setBills([]);
        setBillsLoading(false);
        setBillsError(err?.message || "Could not load bill data.");
      },
    });
    return () => unsub();
  }, [
    activeMembership?.buildingId,
    activeMembership?.status,
    isManagerOrAdmin,
    assignedFlats,
  ]);

  const billSummary = useMemo((): {
    amount: number;
    monthKey: string;
    statusKind: BillStatusKind;
    pendingVerifyCount: number;
    unpaidCount: number;
  } => {
    if (billsLoading) {
      return {
        amount: 0,
        monthKey: "",
        statusKind: "loading",
        pendingVerifyCount: 0,
        unpaidCount: 0,
      };
    }
    if (billsError) {
      return {
        amount: 0,
        monthKey: "",
        statusKind: "error",
        pendingVerifyCount: 0,
        unpaidCount: 0,
      };
    }
    if (bills.length === 0) {
      return {
        amount: 0,
        monthKey: "",
        statusKind: "none",
        pendingVerifyCount: 0,
        unpaidCount: 0,
      };
    }

    const latestMonth = bills[0]?.monthKey || "";
    const latestMonthBills = latestMonth
      ? bills.filter((b) => b.monthKey === latestMonth)
      : [];

    if (isManagerOrAdmin) {
      const collected = latestMonthBills
        .filter((b) => b.status === "paid")
        .reduce((s, b) => s + b.totalDue, 0);
      const pendingVerifyCount = bills.filter(
        (b) => b.status === "submitted"
      ).length;
      const unpaidCount = latestMonthBills.filter(
        (b) => b.status === "unpaid"
      ).length;
      return {
        amount: collected,
        monthKey: latestMonth,
        statusKind:
          pendingVerifyCount > 0 ? "pending" : unpaidCount > 0 ? "due" : "paid",
        pendingVerifyCount,
        unpaidCount,
      };
    }

    const unpaidBills = bills.filter((b) => b.status === "unpaid");
    const submittedBills = bills.filter((b) => b.status === "submitted");
    if (unpaidBills.length > 0) {
      return {
        amount: unpaidBills.reduce((s, b) => s + b.totalDue, 0),
        monthKey: unpaidBills[0].monthKey,
        statusKind: "due",
        pendingVerifyCount: submittedBills.length,
        unpaidCount: unpaidBills.length,
      };
    }
    if (submittedBills.length > 0) {
      return {
        amount: submittedBills.reduce((s, b) => s + b.totalDue, 0),
        monthKey: submittedBills[0].monthKey,
        statusKind: "pending",
        pendingVerifyCount: submittedBills.length,
        unpaidCount: 0,
      };
    }

    const paidBills = latestMonthBills.filter((b) => b.status === "paid");
    if (paidBills.length > 0) {
      return {
        amount: paidBills.reduce((s, b) => s + b.totalDue, 0),
        monthKey: latestMonth,
        statusKind: "paid",
        pendingVerifyCount: 0,
        unpaidCount: 0,
      };
    }

    return {
      amount: 0,
      monthKey: latestMonth,
      statusKind: "none",
      pendingVerifyCount: 0,
      unpaidCount: 0,
    };
  }, [bills, billsLoading, billsError, isManagerOrAdmin]);

  const unverifiedReceiptsCount = useMemo(
    () =>
      visibleTickets.filter(
        (tk) =>
          Boolean(tk.receiptPhotoUrl) && tk.receiptVerificationStatus !== "verified"
      ).length,
    [visibleTickets]
  );

  const openOrWorkingTicketsCount = useMemo(
    () =>
      visibleTickets.filter(
        (tk) =>
          tk.status === "open" ||
          tk.status === "in_progress" ||
          tk.status === "awaiting_approval" ||
          tk.status === "pending_approval" ||
          tk.status === "awaiting_verification" ||
          tk.status === "work_done"
      ).length,
    [visibleTickets]
  );

  const activeOtpTicket = !isManager ? residentOtpTickets[0] : undefined;
  const latestNotice = notices[0];

  // General Home audio summary NEVER includes repair completionOtp digits.
  const handleReadSummary = () => {
    const parts: string[] = [];
    if (isManagerOrAdmin) {
      if (lang === "bn") {
        parts.push(
          billSummary.statusKind === "none"
            ? "এই ভবনে এখনো কোনো মাসিক সার্ভিস বিল তৈরি হয়নি।"
            : `সর্বশেষ মাসে সংগৃহীত সার্ভিস বিল ${formatTaka(billSummary.amount, "bn")} এবং ${formatNumber(billSummary.pendingVerifyCount, "bn")} টি পেমেন্ট যাচাই বাকি আছে।`
        );
        parts.push(
          `মোট ${formatNumber(openOrWorkingTicketsCount, "bn")} টি মেরামত কাজ চলমান এবং ${formatNumber(unverifiedReceiptsCount, "bn")} টি রসিদ যাচাই বাকি আছে।`
        );
      } else {
        parts.push(
          billSummary.statusKind === "none"
            ? "No monthly service bills have been generated yet."
            : `Latest month service collections total ${formatTaka(billSummary.amount, "en")} with ${billSummary.pendingVerifyCount} TrxID submissions pending.`
        );
        parts.push(
          `You have ${openOrWorkingTicketsCount} active repair tickets and ${unverifiedReceiptsCount} unverified vendor receipts.`
        );
      }
    } else {
      if (lang === "bn") {
        const billLine =
          billSummary.statusKind === "due"
            ? `আপনার বকেয়া সার্ভিস বিল ${formatTaka(billSummary.amount, "bn")}।`
            : billSummary.statusKind === "pending"
            ? `আপনার ${formatTaka(billSummary.amount, "bn")} পেমেন্ট যাচাইয়ের অপেক্ষায় আছে।`
            : billSummary.statusKind === "paid"
            ? `আপনার বর্তমান সার্ভিস বিল পরিশোধিত আছে।`
            : billSummary.statusKind === "error"
            ? `এই মুহূর্তে সার্ভিস বিল লোড করা যায়নি।`
            : `এই মুহূর্তে আপনার কোনো সার্ভিস বিল তৈরি হয়নি।`;
        parts.push(billLine);
        if (activeOtpTicket) {
          parts.push(
            `আপনার একটি সম্পন্ন মেরামত কাজের যাচাই বাকি আছে। মেরামতের বিস্তারিত পাতা থেকে যাচাই করুন।`
          );
        } else {
          parts.push(
            `বর্তমানে ${formatNumber(openOrWorkingTicketsCount, "bn")} টি চলমান মেরামত কাজ রয়েছে।`
          );
        }
        if (latestNotice) {
          parts.push(`সর্বশেষ নোটিশ হলো ${latestNotice.title}।`);
        }
      } else {
        const billLine =
          billSummary.statusKind === "due"
            ? `Your current due service bill is ${formatTaka(billSummary.amount, "en")}.`
            : billSummary.statusKind === "pending"
            ? `Your payment of ${formatTaka(billSummary.amount, "en")} is pending committee verification.`
            : billSummary.statusKind === "paid"
            ? `Your current service charge bill is paid.`
            : billSummary.statusKind === "error"
            ? `Unable to load your bill summary right now.`
            : `No service bills have been issued for your flat yet.`;
        parts.push(billLine);
        if (activeOtpTicket) {
          parts.push(
            `You have a completed repair waiting for your review. Open the repair details to complete confirmation.`
          );
        } else {
          parts.push(
            `You have ${openOrWorkingTicketsCount} active repair request${
              openOrWorkingTicketsCount === 1 ? "" : "s"
            }.`
          );
        }
        if (latestNotice) {
          parts.push(`The latest building notice is ${latestNotice.title}.`);
        }
      }
    }

    void speech.speak("health_summary", parts.join(" "), lang);
  };

  const summarySpeaking = speech.speakingId === "health_summary";
  const summaryLoading = speech.loadingId === "health_summary";

  const flatContext =
    assignedFlats.length > 1
      ? `${lang === "bn" ? "ফ্ল্যাট" : "Flats"} ${assignedFlats.join(", ")}`
      : assignedFlats.length === 1
      ? `${lang === "bn" ? "ফ্ল্যাট" : "Flat"} ${assignedFlats[0]}`
      : isManagerOrAdmin
      ? lang === "bn"
        ? "ভবন ব্যবস্থাপনা"
        : "Building Management"
      : lang === "bn"
      ? "বাসিন্দা"
      : "Resident";

  return (
    <section
      className="space-y-4 no-print"
      aria-label={lang === "bn" ? "আমার হোম" : "Resident Home Summary"}
    >
      {/* Greeting, Building & Flat Context + Language, Listen, Easy View */}
      <Card variant="muted" padding="md" className="flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h2 className="type-headline-md text-fg truncate">
              {getGreeting(lang, userName)}
            </h2>
            <p className="text-sm text-fg-muted flex flex-wrap items-center gap-2">
              <span className="font-semibold text-fg">
                {activeMembership?.buildingName || "BashaCare"}
              </span>
              <span aria-hidden="true">•</span>
              <span className="px-2.5 py-0.5 rounded-pill bg-secondary-container text-on-secondary-container text-xs font-mono font-bold">
                {flatContext}
              </span>
            </p>
          </div>

          {/* Language, Listen and Easy View quick controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="oe-btn-standard px-3.5 py-2 border-[1.5px] border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-fg text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Languages className="w-4 h-4 text-primary" aria-hidden="true" />
              <span>{lang === "en" ? "বাংলা" : "English"}</span>
            </button>

            <AudioReadButton
              isPlaying={summarySpeaking}
              isLoading={summaryLoading}
              isSupported={speech.isSupported}
              lang={lang}
              listenLabel={lang === "bn" ? "শুনুন" : "Listen"}
              stopLabel={lang === "bn" ? "থামান" : "Stop"}
              onPlay={handleReadSummary}
              onStop={speech.stop}
              variant="secondary"
            />

            <button
              type="button"
              onClick={toggleEasyMode}
              aria-pressed={easyMode}
              className={`oe-btn-standard px-3.5 py-2 border-[1.5px] text-sm font-semibold inline-flex items-center gap-1.5 ${
                easyMode
                  ? "border-primary bg-primary text-on-primary"
                  : "border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-fg"
              }`}
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              <span>{lang === "bn" ? "সহজ ভিউ" : "Easy View"}</span>
            </button>
          </div>
        </div>
      </Card>

      {/* Bill Feature Card + Sage Report a Problem + Peach Message Management */}
      <div
        className={`grid gap-4 ${
          easyMode ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-12"
        }`}
      >
        {/* 1. Current Bill Summary & Green Pay Bill */}
        <Card
          variant="feature"
          padding="lg"
          className={`${
            easyMode ? "" : "lg:col-span-6"
          } flex flex-col justify-between gap-4`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-icon bg-secondary-container text-on-secondary-container border border-outline-variant flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-fg">
                  {isManagerOrAdmin
                    ? lang === "bn"
                      ? "মাসিক সার্ভিস বিল সংগ্রহ"
                      : "Monthly Service Collection"
                    : lang === "bn"
                    ? "বর্তমান সার্ভিস বিল"
                    : "Current Service Bill"}
                </div>
                {billSummary.monthKey && (
                  <div className="text-xs font-mono text-fg-muted">
                    {billSummary.monthKey}
                  </div>
                )}
              </div>
            </div>

            {billSummary.statusKind === "paid" && <StatusBadge status="paid" />}
            {billSummary.statusKind === "pending" && (
              <StatusBadge status="submitted" />
            )}
            {billSummary.statusKind === "due" && <StatusBadge status="due" />}
          </div>

          {billSummary.statusKind === "loading" ? (
            <div className="space-y-2 animate-pulse py-2">
              <div className="h-9 w-40 rounded-lg bg-surface-container-high" />
              <div className="h-4 w-56 rounded bg-surface-container" />
            </div>
          ) : billSummary.statusKind === "error" ? (
            <StatusBanner
              variant="error"
              message={
                lang === "bn"
                  ? "বিলের তথ্য লোড করা যায়নি। অনুগ্রহ করে বিল পাতায় গিয়ে পুনরায় চেষ্টা করুন।"
                  : "Could not load your current bill right now. Open Bills to retry."
              }
            />
          ) : billSummary.statusKind === "none" ? (
            <div className="space-y-1.5 py-1">
              <div className="type-title-lg text-fg">
                {lang === "bn" ? "কোনো বিল তৈরি হয়নি" : "No Bill Issued Yet"}
              </div>
              <p className="text-sm text-fg-muted">
                {lang === "bn"
                  ? "কমিটি নতুন মাসের সার্ভিস বিল প্রকাশ করলে এখানে দেখা যাবে।"
                  : "Monthly service bills will appear here once published for your flat."}
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <FinancialAmount
                amount={billSummary.amount}
                lang={lang}
                size="display"
                className="text-fg block"
              />
              <p className="text-sm text-fg-muted">
                {billSummary.statusKind === "due"
                  ? lang === "bn"
                    ? `${formatNumber(billSummary.unpaidCount, lang)} টি বকেয়া বিল পরিশোধযোগ্য`
                    : `${billSummary.unpaidCount} due bill${
                        billSummary.unpaidCount === 1 ? "" : "s"
                      } ready for payment`
                  : billSummary.statusKind === "pending"
                  ? lang === "bn"
                    ? "পেমেন্ট যাচাইয়ের অপেক্ষায় আছে"
                    : "Submitted payment awaiting committee verification"
                  : lang === "bn"
                  ? "সর্বশেষ বিল সম্পূর্ণ পরিশোধিত"
                  : "Latest issued bill is settled"}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Link href="/billing" className="flex-1 min-w-[160px]">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {billSummary.statusKind === "due"
                  ? lang === "bn"
                    ? "বিল পরিশোধ করুন"
                    : "Pay Bill"
                  : lang === "bn"
                  ? "বিল ও রসিদ দেখুন"
                  : "View Bills & Receipts"}
              </Button>
            </Link>
            {!isTenant && (
              <Link href="/ledger">
                <Button
                  variant="outline"
                  size="lg"
                  leftIcon={<ReceiptText className="w-4 h-4" />}
                >
                  {lang === "bn" ? "খতিয়ান" : "Ledger"}
                </Button>
              </Link>
            )}
          </div>
        </Card>

        {/* 2. Sage Report a Problem + Peach Message Management */}
        <div
          className={`grid gap-4 ${
            easyMode
              ? "grid-cols-1"
              : "grid-cols-1 sm:grid-cols-2 lg:col-span-6 lg:grid-cols-1"
          }`}
        >
          {/* Sage Report a Problem */}
          <Card
            variant="sage"
            padding="md"
            className="flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-sm font-bold">
                  <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === "bn" ? "সমস্যা জানান" : "Report a Problem"}
                  </span>
                </div>
                <p className="text-sm opacity-90 leading-relaxed">
                  {lang === "bn"
                    ? "ফ্ল্যাট বা ভবনের মেরামতের জন্য ছবি ও বিবরণসহ দ্রুত অনুরোধ পাঠান।"
                    : "Submit a flat or common-area repair request with photos and details."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size={easyMode ? "lg" : "md"}
                onClick={onReportIssue}
                leftIcon={<Plus className="w-4 h-4" />}
                className="flex-1 sm:flex-none"
              >
                {lang === "bn" ? "নতুন মেরামত অনুরোধ" : "Report a Problem"}
              </Button>
              <Link href="/tickets">
                <Button variant="outline" size={easyMode ? "lg" : "md"}>
                  {lang === "bn"
                    ? `চলমান (${formatNumber(openOrWorkingTicketsCount, lang)})`
                    : `Repairs (${openOrWorkingTicketsCount})`}
                </Button>
              </Link>
            </div>
          </Card>

          {/* Peach Message Management */}
          <Card
            variant="peach"
            padding="md"
            className="flex flex-col justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-sm font-bold">
                <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {lang === "bn"
                    ? "ম্যানেজমেন্টকে বার্তা দিন"
                    : "Message Management"}
                </span>
              </div>
              <p className="text-sm opacity-90 leading-relaxed">
                {lang === "bn"
                  ? "কমিটি বা ম্যানেজারের সাথে সরাসরি ব্যক্তিগত বার্তালাপ শুরু করুন।"
                  : "Start a private conversation with your building manager or committee."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link href="/feedback" className="flex-1 sm:flex-none">
                <Button
                  variant="outline"
                  size={easyMode ? "lg" : "md"}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  className="w-full sm:w-auto"
                >
                  {lang === "bn" ? "বার্তা খুলুন" : "Message Management"}
                </Button>
              </Link>
              <Link href="/notices">
                <Button
                  variant="ghost"
                  size={easyMode ? "lg" : "md"}
                  leftIcon={<Megaphone className="w-4 h-4" />}
                >
                  {lang === "bn" ? "নোটিশ বোর্ড" : "Notices"}
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </div>

      {/* Actionable Completed-Repair Prompt (NEVER exposes completionOtp digits) */}
      {activeOtpTicket && (
        <Card
          variant="muted"
          padding="md"
          className="border-primary/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-icon bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-bold uppercase tracking-wider text-primary">
                {lang === "bn"
                  ? "কাজ সমাপ্তি যাচাই বাকি"
                  : "Completed Repair Ready to Confirm"}
              </div>
              <div className="text-sm font-bold text-fg truncate">
                {activeOtpTicket.title}
              </div>
              <p className="text-xs text-fg-muted">
                {lang === "bn"
                  ? "গোপনীয় যাচাই কোড দেখতে টিকিটের বিস্তারিত পাতা খুলুন।"
                  : "Open Repair Details to retrieve your protected verification code."}
              </p>
            </div>
          </div>
          <Link href="/tickets?status=work_done" className="shrink-0">
            <Button
              variant="primary"
              size="md"
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              {lang === "bn" ? "বিস্তারিত দেখুন" : "Open Repair Details"}
            </Button>
          </Link>
        </Card>
      )}
    </section>
  );
}
