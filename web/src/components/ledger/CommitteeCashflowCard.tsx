"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatTaka } from "@/lib/formatters";
import { CommitteeBalanceSummary } from "@/types/accounting";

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
    <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#141417] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Monthly Committee Cashflow Statement ({monthLabel})
          </h3>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Unified Service Charge Collections vs. Maintenance Repairs, Diesel &amp; Fixed Overheads
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <Link
            href="/billing"
            className="inline-flex items-center gap-1 font-medium text-[#007AFF] hover:underline"
          >
            <span>Service Billing</span>
            <ArrowUpRight className="w-3 h-3" />
          </Link>
          <Link
            href="/operations"
            className="inline-flex items-center gap-1 font-medium text-[#007AFF] hover:underline"
          >
            <span>Operations</span>
            <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 text-xs">
        <div className="p-3 rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.06] dark:border-white/[0.06]">
          <div className="text-[11px] text-zinc-500">Service Collected (+)</div>
          <div className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
            {formatTaka(cashflow.totalServiceCollected, lang)}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.06] dark:border-white/[0.06]">
          <div className="text-[11px] text-zinc-500">Locked Repairs (−)</div>
          <div className="text-base font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums mt-0.5">
            {formatTaka(cashflow.totalLockedRepairs, lang)}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.06] dark:border-white/[0.06]">
          <div className="text-[11px] text-zinc-500">Generator Diesel (−)</div>
          <div className="text-base font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums mt-0.5">
            {formatTaka(cashflow.totalDieselCost, lang)}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.06] dark:border-white/[0.06]">
          <div className="text-[11px] text-zinc-500">Staff &amp; Overheads (−)</div>
          <div className="text-base font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums mt-0.5">
            {formatTaka(cashflow.totalStaffAndOverheads, lang)}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] col-span-2 md:col-span-1">
          <div className="text-[11px] font-medium text-zinc-500">Net Monthly Balance</div>
          <div
            className={`text-base font-bold tabular-nums mt-0.5 ${
              cashflow.netBalance >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {cashflow.netBalance < 0 ? "-" : ""}
            {formatTaka(Math.abs(cashflow.netBalance), lang)}
          </div>
        </div>
      </div>
    </section>
  );
}
