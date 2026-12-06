"use client";

import React, { useMemo } from "react";
import { calculateDieselBurnRateLph } from "@/lib/domainMath";
import { formatShortDate, formatTaka, toLocaleDigits } from "@/lib/formatters";
import { BuildingExpense } from "@/types/accounting";
import { Fuel, Loader2, Trash2 } from "lucide-react";

interface DieselLogSectionProps {
  expenses: readonly BuildingExpense[];
  loading: boolean;
  isAdmin: boolean;
  lang: "en" | "bn";
  onDeleteRequest: (expense: BuildingExpense) => void;
}

export default function DieselLogSection({
  expenses,
  loading,
  isAdmin,
  lang,
  onDeleteRequest,
}: DieselLogSectionProps) {
  const dieselLogsDesc = useMemo(
    () =>
      expenses
        .filter((e) => e.type === "diesel")
        .sort((a, b) => b.date - a.date),
    [expenses]
  );

  const dieselDerived = useMemo(
    () => calculateDieselBurnRateLph(expenses),
    [expenses]
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
          <div className="text-[11px] font-medium text-zinc-500">Total Diesel Spend</div>
          <div className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tabular-nums mt-1">
            {formatTaka(dieselDerived.totalSpend, lang)}
          </div>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
          <div className="text-[11px] font-medium text-zinc-500">Total Liters Purchased</div>
          <div className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tabular-nums mt-1">
            {toLocaleDigits(dieselDerived.totalLiters.toFixed(1).replace(/\.0$/, ""), lang)} L
          </div>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
          <div className="text-[11px] font-medium text-zinc-500">Avg Cost / Liter</div>
          <div className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tabular-nums mt-1">
            {dieselDerived.avgCostPerLiter > 0
              ? `${formatTaka(dieselDerived.avgCostPerLiter, lang)}/L`
              : "—"}
          </div>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
          <div className="text-[11px] font-medium text-zinc-500">Avg Fuel Burn</div>
          <div className="text-xl font-bold text-[#007AFF] tabular-nums mt-1">
            {dieselDerived.avgBurnRateLph > 0
              ? `${dieselDerived.avgBurnRateLph.toFixed(2)} L/hr`
              : "—"}
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-zinc-500">
            <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#007AFF] mb-2" />
            <span>Loading generator diesel logs...</span>
          </div>
        ) : dieselLogsDesc.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Fuel className="w-7 h-7 text-zinc-400 mx-auto" />
            <div className="text-xs font-medium text-zinc-500">
              No diesel refills logged yet.
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-black/[0.08] dark:border-white/[0.08] bg-[#FBFBFD] dark:bg-[#18181C] text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Pump / Vendor</th>
                  <th className="py-2.5 px-4 text-right">Liters</th>
                  <th className="py-2.5 px-4 text-right">Hour-Meter</th>
                  <th className="py-2.5 px-4 text-right">Burn Rate</th>
                  <th className="py-2.5 px-4 text-right">Cost</th>
                  {isAdmin && <th className="py-2.5 px-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                {dieselLogsDesc.map((entry) => {
                  const burn = dieselDerived.deltaById[entry.id];
                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                    >
                      <td className="py-3 px-4 tabular-nums font-medium text-zinc-900 dark:text-zinc-100">
                        {formatShortDate(entry.date, lang)}
                        <div className="text-[11px] text-zinc-400">
                          By {entry.loggedByName}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-zinc-800 dark:text-zinc-200">
                          {entry.pumpOrVendor || "Fuel Station"}
                        </div>
                        {entry.notes && (
                          <div className="text-[11px] text-zinc-400">{entry.notes}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold">
                        {toLocaleDigits(entry.dieselLiters || 0, lang)} L
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-mono text-zinc-700 dark:text-zinc-300">
                        {entry.generatorHours != null ? `${entry.generatorHours}h` : "—"}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {burn ? (
                          <span className="px-2 py-0.5 rounded bg-[#007AFF]/10 text-[#007AFF] text-[11px] font-medium">
                            {burn.lPerHr.toFixed(2)} L/hr ({burn.deltaHrs}h)
                          </span>
                        ) : (
                          <span className="text-zinc-400">Baseline</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold text-zinc-900 dark:text-zinc-50">
                        {formatTaka(entry.amount, lang)}
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteRequest(entry)}
                            className="p-1.5 rounded hover:bg-red-500/10 text-zinc-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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
