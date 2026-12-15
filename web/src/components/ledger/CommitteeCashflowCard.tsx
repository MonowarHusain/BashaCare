"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatTaka } from "@/lib/formatters";
import { CommitteeBalanceSummary } from "@/types/accounting";
import Card from "@/components/ui/Card";

interface CommitteeCashflowCardProps {
  monthLabel: string;
  cashflow: CommitteeBalanceSummary;
  lang: "en" | "bn";
}

export default function CommitteeCashflowCard({
  monthLabel,
  cashflow,
  lang,
}: CommitteeCashflowCardProps) {
  return (
    <Card variant="default" padding="md" className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-fg-muted">
            {lang === "bn"
              ? `মাসিক কমিটি ক্যাশফ্লো (${monthLabel})`
              : `Monthly Committee Cashflow Statement (${monthLabel})`}
          </h3>
          <p className="text-xs text-fg-muted mt-0.5">
            {lang === "bn"
              ? "সার্ভিস চার্জ সংগ্রহ বনাম মেরামত, ডিজেল ও পরিচালন খরচ"
              : "Unified Service Charge Collections vs. Maintenance Repairs, Diesel & Fixed Overheads"}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <Link
            href="/billing"
            className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
          >
            <span>{lang === "bn" ? "বিলিং" : "Service Billing"}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/operations"
            className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
          >
            <span>{lang === "bn" ? "পরিচালনা" : "Operations"}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 text-xs">
        <div className="p-3 rounded-button bg-surface-container-low border border-outline-variant">
          <div className="text-xs text-fg-muted">Service Collected (+)</div>
          <div className="text-base font-bold font-mono text-success tabular-nums mt-0.5">
            {formatTaka(cashflow.totalServiceCollected, lang)}
          </div>
        </div>
        <div className="p-3 rounded-button bg-surface-container-low border border-outline-variant">
          <div className="text-xs text-fg-muted">Locked Repairs (−)</div>
          <div className="text-base font-bold font-mono text-fg tabular-nums mt-0.5">
            {formatTaka(cashflow.totalLockedRepairs, lang)}
          </div>
        </div>
        <div className="p-3 rounded-button bg-surface-container-low border border-outline-variant">
          <div className="text-xs text-fg-muted">Generator Diesel (−)</div>
          <div className="text-base font-bold font-mono text-fg tabular-nums mt-0.5">
            {formatTaka(cashflow.totalDieselCost, lang)}
          </div>
        </div>
        <div className="p-3 rounded-button bg-surface-container-low border border-outline-variant">
          <div className="text-xs text-fg-muted">Staff &amp; Overheads (−)</div>
          <div className="text-base font-bold font-mono text-fg tabular-nums mt-0.5">
            {formatTaka(cashflow.totalStaffAndOverheads, lang)}
          </div>
        </div>
        <div className="p-3 rounded-button bg-surface-container-low border border-outline-variant col-span-2 md:col-span-1">
          <div className="text-xs font-semibold text-fg-muted">Net Balance</div>
          <div
            className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
              cashflow.netBalance >= 0 ? "text-success" : "text-danger"
            }`}
          >
            {cashflow.netBalance < 0 ? "-" : ""}
            {formatTaka(Math.abs(cashflow.netBalance), lang)}
          </div>
        </div>
      </div>
    </Card>
  );
}
