"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { db } from "@/lib/firebase";
import { BuildingMembership, getAssignedFlats } from "@/context/AuthContext";
import { useSeniorPreferences } from "@/context/SeniorPreferencesContext";
import { NoticeRecord } from "@/context/WorkspaceDataContext";
import { TicketRecord } from "@/lib/exportUtils";
import { formatNumber, formatSpacedOtp, formatTaka } from "@/lib/formatters";
import { getRoleFlags } from "@/lib/rbac";
import { subscribeScopedServiceBills } from "@/lib/scopedQueries";
import { useWebSpeech } from "@/lib/webSpeech";
import { Language } from "@/lib/i18n";
import { ServiceBill } from "@/types/accounting";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  KeyRound,
  Loader2,
  Megaphone,
  Plus,
  ReceiptText,
  Square,
  Volume2,
  Wrench,
} from "lucide-react";

interface AppleHealthSummaryProps {
  activeMembership: BuildingMembership | null;
  profileRole?: string;
  lang: Language;
  visibleTickets: TicketRecord[];
  residentOtpTickets: TicketRecord[];
  notices: NoticeRecord[];
  onReportIssue: () => void;
}

export default function AppleHealthSummary({
  activeMembership,
  profileRole,
  lang,
  visibleTickets,
  residentOtpTickets,
  notices,
  onReportIssue,
}: AppleHealthSummaryProps) {
  const { easyMode } = useSeniorPreferences();
  const speech = useWebSpeech(lang);

  const { isAdmin, isManager, isTenant, isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role || profileRole,
    activeMembership?.isFoundingOwner
  );

  const assignedFlats = useMemo(
    () =>
      getAssignedFlats(activeMembership).map((f) => f.trim().toUpperCase()),
    [activeMembership]
  );

  const [bills, setBills] = useState<ServiceBill[]>([]);

  useEffect(() => {
    const bId = activeMembership?.buildingId;
    if (!bId || activeMembership?.status !== "approved") {
      setBills([]);
      return;
    }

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
      },
      onError: () => {
        setBills([]);
      },
    });
    return () => unsub();
  }, [activeMembership?.buildingId, activeMembership?.status, isManagerOrAdmin, assignedFlats]);

  const billSummary = useMemo(() => {
    const latestMonth = bills[0]?.monthKey || "";
    const latestMonthBills = latestMonth
      ? bills.filter((b) => b.monthKey === latestMonth)
      : [];

    if (isManagerOrAdmin) {
      const collected = latestMonthBills
        .filter((b) => b.status === "paid")
        .reduce((s, b) => s + b.totalDue, 0);
      const pendingVerifyCount = bills.filter((b) => b.status === "submitted").length;
      const unpaidCount = latestMonthBills.filter((b) => b.status === "unpaid").length;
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
        statusKind: "due" as const,
        pendingVerifyCount: submittedBills.length,
        unpaidCount: unpaidBills.length,
      };
    }
    if (submittedBills.length > 0) {
      return {
        amount: submittedBills.reduce((s, b) => s + b.totalDue, 0),
        monthKey: submittedBills[0].monthKey,
        statusKind: "pending" as const,
        pendingVerifyCount: submittedBills.length,
        unpaidCount: 0,
      };
    }
    return {
      amount: latestMonthBills.reduce((s, b) => s + b.totalDue, 0),
      monthKey: latestMonth,
      statusKind: "paid" as const,
      pendingVerifyCount: 0,
      unpaidCount: 0,
    };
  }, [bills, isManagerOrAdmin]);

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

  const handleReadSummary = () => {
    const parts: string[] = [];
    if (isManagerOrAdmin) {
      if (lang === "bn") {
        parts.push(
          `সর্বশেষ মাসে সংগৃহীত সার্ভিস বিল ${formatTaka(billSummary.amount, "bn")} এবং ${formatNumber(billSummary.pendingVerifyCount, "bn")} টি পেমেন্ট যাচাই বাকি আছে।`
        );
        parts.push(
          `মোট ${formatNumber(openOrWorkingTicketsCount, "bn")} টি মেরামত কাজ চলমান এবং ${formatNumber(unverifiedReceiptsCount, "bn")} টি রসিদ যাচাই বাকি আছে।`
        );
      } else {
        parts.push(
          `Latest month service collections total ${formatTaka(billSummary.amount, "en")} with ${billSummary.pendingVerifyCount} TrxID submissions pending.`
        );
        parts.push(
          `You have ${openOrWorkingTicketsCount} active repair tickets and ${unverifiedReceiptsCount} unverified vendor receipts.`
        );
      }
    } else {
      if (lang === "bn") {
        const billLine =
          billSummary.statusKind === "due"
            ? `আপনার বকেয়া সার্ভিস বিল ৳ ${Math.round(billSummary.amount)} টাকা।`
            : billSummary.statusKind === "pending"
            ? `আপনার ৳ ${Math.round(billSummary.amount)} টাকা পেমেন্ট যাচাইয়ের অপেক্ষায় আছে।`
            : `আপনার সকল সার্ভিস বিল পরিশোধিত আছে।`;
        parts.push(billLine);
        if (activeOtpTicket?.completionOtp) {
          parts.push(
            `কাজ সমাপ্তির ওটিপি কোড ${activeOtpTicket.completionOtp} এবং সর্বশেষ নোটিশ হলো ${latestNotice?.title || "কোনো নতুন নোটিশ নেই"}।`
          );
        } else {
          parts.push(
            latestNotice
              ? `সর্বশেষ নোটিশ হলো ${latestNotice.title}।`
              : `বর্তমানে আপনার কোনো বকেয়া ওটিপি নেই।`
          );
        }
      } else {
        const billLine =
          billSummary.statusKind === "due"
            ? `Your current due service bill is ৳ ${Math.round(billSummary.amount)}.`
            : billSummary.statusKind === "pending"
            ? `Your payment of ৳ ${Math.round(billSummary.amount)} is pending committee verification.`
            : `All of your service charge bills are paid.`;
        parts.push(billLine);
        if (activeOtpTicket?.completionOtp) {
          parts.push(
            `Your active completion OTP is ${activeOtpTicket.completionOtp.split("").join(" ")} and the latest notice is ${latestNotice?.title || "none"}.`
          );
        } else if (latestNotice) {
          parts.push(`The latest building notice is ${latestNotice.title}.`);
        }
      }
    }

    void speech.speak("health_summary", parts.join(" "), lang);
  };

  const summarySpeaking = speech.speakingId === "health_summary";
  const summaryLoading = speech.loadingId === "health_summary";

  return (
    <section className="space-y-3.5 no-print" aria-label={lang === "bn" ? "সারসংক্ষেপ" : "Summary"}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-[#111114] dark:text-[#F2F2F7]">
            {lang === "bn" ? "আপনার সারসংক্ষেপ" : "My Summary"}
          </h2>
          <p className="text-xs text-[#48484A] dark:text-[#AEAEB2]">
            {lang === "bn"
              ? "বিল, জরুরি কোড এবং সর্বশেষ নোটিশ এক নজরে"
              : "Bills, active codes, and latest announcements at a glance"}
          </p>
        </div>

        {speech.isSupported && (
          <button
            type="button"
            onClick={handleReadSummary}
            className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl border text-xs font-semibold transition-colors ${
              summarySpeaking || summaryLoading
                ? "border-[#007AFF] bg-[#007AFF] text-white"
                : "border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] text-[#111114] dark:text-[#F2F2F7] hover:border-[#007AFF]"
            }`}
          >
            {summaryLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{lang === "bn" ? "লোড হচ্ছে..." : "Loading audio..."}</span>
              </>
            ) : summarySpeaking ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>{lang === "bn" ? "পড়া থামান" : "Stop Reading"}</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-[#007AFF]" />
                <span>{lang === "bn" ? "সারসংক্ষেপ শুনুন" : "Read My Summary"}</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Responsive Apple Health Cards Grid */}
      <div
        className={`grid gap-3.5 ${
          easyMode ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
        }`}
      >
        {/* 1. Current Bill / Collection Summary Card */}
        <div className="apple-health-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[#007AFF]/10 text-[#007AFF] flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#48484A] dark:text-[#AEAEB2]">
                  {isManagerOrAdmin
                    ? lang === "bn"
                      ? "মাসিক সার্ভিস বিল সংগ্রহ"
                      : "Monthly Service Collection"
                    : lang === "bn"
                    ? "বর্তমান সার্ভিস বিল"
                    : "Current Service Bill"}
                </div>
                {billSummary.monthKey && (
                  <div className="text-[11px] font-mono text-[#48484A] dark:text-[#AEAEB2]">
                    {billSummary.monthKey}
                  </div>
                )}
              </div>
            </div>

            {billSummary.statusKind === "paid" ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{lang === "bn" ? "পরিশোধিত" : "Paid"}</span>
              </span>
            ) : billSummary.statusKind === "pending" ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                <Clock className="w-3.5 h-3.5" />
                <span>{lang === "bn" ? "যাচাই বাকি" : "Pending Verification"}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300 text-xs font-semibold">
                <Clock className="w-3.5 h-3.5" />
                <span>{lang === "bn" ? "বকেয়া" : "Due"}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="text-3xl font-bold tracking-tight text-[#111114] dark:text-[#F2F2F7] tabular-nums">
              {formatTaka(billSummary.amount, lang)}
            </div>
            <Link
              href="/billing"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#F2F2F7] dark:bg-black hover:border-[#007AFF] text-xs font-semibold text-[#111114] dark:text-[#F2F2F7] transition-colors"
            >
              <span>{lang === "bn" ? "বিল ও রসিদ দেখুন" : "View Bills"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* 2. Action Needed / Active Completion OTP OR Manager Queue */}
        <div className="apple-health-card p-5 flex flex-col justify-between gap-4">
          {activeOtpTicket ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-[#007AFF]/10 text-[#007AFF] flex items-center justify-center shrink-0">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#48484A] dark:text-[#AEAEB2]">
                      {lang === "bn" ? "কাজ সমাপ্তির ওটিপি কোড" : "Active Completion OTP"}
                    </div>
                    <div className="text-sm font-bold text-[#111114] dark:text-[#F2F2F7] truncate max-w-[240px]">
                      {activeOtpTicket.title}
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-md border border-[#007AFF]/30 bg-[#007AFF]/10 text-[#007AFF] text-xs font-mono font-bold">
                  {activeOtpTicket.flatId}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-[32px] leading-none font-extrabold font-mono tracking-[0.25em] text-[#111114] dark:text-[#F2F2F7] tabular-nums">
                  {formatSpacedOtp(activeOtpTicket.completionOtp, lang)}
                </div>
                {speech.isSupported && (
                  <button
                    type="button"
                    onClick={() =>
                      void speech.speakOtp(
                        `summary_otp_${activeOtpTicket.id}`,
                        activeOtpTicket.completionOtp || ""
                      )
                    }
                    className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[#007AFF] hover:bg-[#0062cc] text-white text-xs font-semibold transition-colors"
                  >
                    {speech.loadingId === `summary_otp_${activeOtpTicket.id}` ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : speech.speakingId === `summary_otp_${activeOtpTicket.id}` ? (
                      <Square className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                    <span>
                      {speech.speakingId === `summary_otp_${activeOtpTicket.id}`
                        ? lang === "bn"
                          ? "থামুন"
                          : "Stop"
                        : lang === "bn"
                        ? "কোড শুনুন"
                        : "Listen to Code"}
                    </span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Wrench className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#48484A] dark:text-[#AEAEB2]">
                      {isManagerOrAdmin
                        ? lang === "bn"
                          ? "ম্যানেজার কার্যক্রম ও রসিদ যাচাই"
                          : "Pending Tickets & Receipt Audit"
                        : lang === "bn"
                        ? "মেরামত কাজের অবস্থা"
                        : "Active Repair Status"}
                    </div>
                    <div className="text-sm font-semibold text-[#111114] dark:text-[#F2F2F7]">
                      {formatNumber(openOrWorkingTicketsCount, lang)}{" "}
                      {lang === "bn" ? "টি চলমান টিকিট" : "active tickets"}
                    </div>
                  </div>
                </div>

                {isManagerOrAdmin && unverifiedReceiptsCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                    {formatNumber(unverifiedReceiptsCount, lang)}{" "}
                    {lang === "bn" ? "রসিদ বাকি" : "Unverified Receipts"}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/tickets"
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#F2F2F7] dark:bg-black hover:border-[#007AFF] text-xs font-semibold text-[#111114] dark:text-[#F2F2F7] transition-colors"
                >
                  <span>{lang === "bn" ? "সব টিকিট দেখুন" : "View Tickets"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                {unverifiedReceiptsCount > 0 && (
                  <Link
                    href="/tickets?status=unverified_receipts"
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-500/15 transition-colors"
                  >
                    <ReceiptText className="w-3.5 h-3.5" />
                    <span>
                      {lang === "bn" ? "রসিদ যাচাই করুন" : "Unverified Receipts"}
                    </span>
                  </Link>
                )}
              </div>
            </>
          )}
        </div>

        {/* 3. Latest Building Notice Card */}
        <div className="apple-health-card p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4" />
              </div>
              <div className="text-xs font-semibold text-[#48484A] dark:text-[#AEAEB2]">
                {lang === "bn" ? "সর্বশেষ ভবন নোটিশ" : "Latest Building Notice"}
              </div>
            </div>
            {latestNotice ? (
              <>
                <div className="text-sm font-bold text-[#111114] dark:text-[#F2F2F7] line-clamp-1">
                  {latestNotice.title}
                </div>
                <p className="text-xs text-[#48484A] dark:text-[#AEAEB2] line-clamp-2 leading-relaxed">
                  {latestNotice.body}
                </p>
              </>
            ) : (
              <p className="text-xs text-[#48484A] dark:text-[#AEAEB2]">
                {lang === "bn"
                  ? "এখনো কোনো নোটিশ প্রকাশ করা হয়নি।"
                  : "No notices published yet."}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {latestNotice && speech.isSupported && (
              <button
                type="button"
                onClick={() =>
                  void speech.speak(
                    `summary_notice_${latestNotice.id}`,
                    `${latestNotice.title}. ${latestNotice.body}`,
                    /[\u0980-\u09FF]/.test(`${latestNotice.title} ${latestNotice.body}`) ||
                      lang === "bn"
                      ? "bn"
                      : "en"
                  )
                }
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-white dark:bg-[#1C1C1E] hover:border-[#007AFF] text-xs font-semibold text-[#111114] dark:text-[#F2F2F7]"
              >
                {speech.loadingId === `summary_notice_${latestNotice.id}` ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#007AFF]" />
                ) : speech.speakingId === `summary_notice_${latestNotice.id}` ? (
                  <Square className="w-3.5 h-3.5 fill-current text-[#007AFF]" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#007AFF]" />
                )}
                <span>
                  {speech.speakingId === `summary_notice_${latestNotice.id}`
                    ? lang === "bn"
                      ? "থামুন"
                      : "Stop"
                    : lang === "bn"
                    ? "শুনুন"
                    : "Listen"}
                </span>
              </button>
            )}
            <Link
              href="/notices"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#F2F2F7] dark:bg-black hover:border-[#007AFF] text-xs font-semibold text-[#111114] dark:text-[#F2F2F7]"
            >
              <span>{lang === "bn" ? "সব নোটিশ" : "All Notices"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* 4. Quick Primary Action Card */}
        <div className="apple-health-card p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[#48484A] dark:text-[#AEAEB2]">
              {lang === "bn" ? "দ্রুত কাজ" : "Quick Primary Action"}
            </div>
            <div className="text-sm font-bold text-[#111114] dark:text-[#F2F2F7]">
              {lang === "bn"
                ? "ফ্ল্যাট বা ভবনের কোনো সমস্যা জানাতে চান?"
                : "Need maintenance support for your flat or building?"}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onReportIssue}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[#007AFF] hover:bg-[#0062cc] text-white text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === "bn" ? "সমস্যা জানান" : "Report a Problem"}</span>
            </button>
            {!isAdmin && isTenant ? (
              <Link
                href="/billing"
                className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#F2F2F7] dark:bg-black hover:border-[#007AFF] text-xs font-semibold text-[#111114] dark:text-[#F2F2F7]"
              >
                <CreditCard className="w-4 h-4 text-[#007AFF]" />
                <span>{lang === "bn" ? "বিল ও রসিদ" : "Bills & Receipts"}</span>
              </Link>
            ) : (
              <Link
                href="/ledger"
                className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl border border-[#D1D1D6] dark:border-[#2C2C2E] bg-[#F2F2F7] dark:bg-black hover:border-[#007AFF] text-xs font-semibold text-[#111114] dark:text-[#F2F2F7]"
              >
                <ReceiptText className="w-4 h-4 text-[#007AFF]" />
                <span>{lang === "bn" ? "বিল ও খতিয়ান" : "Bills & Ledger"}</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
