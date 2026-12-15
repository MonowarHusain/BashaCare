"use client";

import React, { useMemo } from "react";
import { calculateDieselBurnRateLph } from "@/lib/domainMath";
import { formatShortDate, formatTaka, toLocaleDigits } from "@/lib/formatters";
import { BuildingExpense } from "@/types/accounting";
import { Card } from "@/components/ui/Card";
import { FinancialAmount } from "@/components/ui/FinancialAmount";
import { EmptyStateCard } from "@/components/ui/EmptyStateCard";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Fuel, Trash2 } from "lucide-react";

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
        <Card padding="md">
          <div className="text-xs font-medium text-fg-muted">Total Diesel Spend</div>
          <FinancialAmount
            amount={dieselDerived.totalSpend}
            lang={lang}
            size="lg"
            className="mt-1 text-fg"
          />
        </Card>
        <Card padding="md">
          <div className="text-xs font-medium text-fg-muted">Total Liters Purchased</div>
          <div className="text-xl font-bold text-fg tabular-nums mt-1">
            {toLocaleDigits(dieselDerived.totalLiters.toFixed(1).replace(/\.0$/, ""), lang)} L
          </div>
        </Card>
        <Card padding="md">
          <div className="text-xs font-medium text-fg-muted">Avg Cost / Liter</div>
          <div className="text-xl font-bold text-fg tabular-nums mt-1">
            {dieselDerived.avgCostPerLiter > 0
              ? `${formatTaka(dieselDerived.avgCostPerLiter, lang)}/L`
              : "—"}
          </div>
        </Card>
        <Card variant="sage" padding="md">
          <div className="text-xs font-medium text-on-secondary-container/80">Avg Fuel Burn</div>
          <div className="text-xl font-bold text-primary tabular-nums mt-1">
            {dieselDerived.avgBurnRateLph > 0
              ? `${dieselDerived.avgBurnRateLph.toFixed(2)} L/hr`
              : "—"}
          </div>
        </Card>
      </div>

      {loading ? (
        <StatusBanner variant="loading" message="Loading generator diesel logs..." />
      ) : dieselLogsDesc.length === 0 ? (
        <EmptyStateCard
          icon={<Fuel className="w-6 h-6" />}
          title="No diesel refills logged yet."
          description="Log generator fuel purchases to track cost per liter and burn rate."
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-outline-variant">
            {dieselLogsDesc.map((entry) => {
              const burn = dieselDerived.deltaById[entry.id];
              return (
                <div key={entry.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-fg">
                        {entry.pumpOrVendor || "Fuel Station"}
                      </div>
                      <div className="text-xs text-fg-muted tabular-nums">
                        {formatShortDate(entry.date, lang)} • By {entry.loggedByName}
                      </div>
                    </div>
                    <FinancialAmount amount={entry.amount} lang={lang} size="md" className="text-fg shrink-0" />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-fg-muted tabular-nums">
                      <span className="font-semibold text-fg">{toLocaleDigits(entry.dieselLiters || 0, lang)} L</span>
                      <span>• {entry.generatorHours != null ? `${entry.generatorHours}h` : "—"}</span>
                      {burn ? (
                        <span className="px-2 py-0.5 rounded-pill bg-primary/10 text-primary font-semibold">
                          {burn.lPerHr.toFixed(2)} L/hr
                        </span>
                      ) : (
                        <span>Baseline</span>
                      )}
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteRequest(entry)}
                        aria-label="Delete diesel entry"
                        className="min-h-touch min-w-[44px] inline-flex items-center justify-center rounded-button hover:bg-danger/10 text-fg-muted hover:text-danger transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {entry.notes && (
                    <div className="text-xs text-fg-muted">{entry.notes}</div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container-low text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Pump / Vendor</th>
                  <th className="py-3 px-4 text-right">Liters</th>
                  <th className="py-3 px-4 text-right">Hour-Meter</th>
                  <th className="py-3 px-4 text-right">Burn Rate</th>
                  <th className="py-3 px-4 text-right">Cost</th>
                  {isAdmin && <th className="py-3 px-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {dieselLogsDesc.map((entry) => {
                  const burn = dieselDerived.deltaById[entry.id];
                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-surface-container-low/60 transition-colors"
                    >
                      <td className="py-3 px-4 tabular-nums font-medium text-fg">
                        {formatShortDate(entry.date, lang)}
                        <div className="text-[11px] text-fg-muted">
                          By {entry.loggedByName}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-fg">
                          {entry.pumpOrVendor || "Fuel Station"}
                        </div>
                        {entry.notes && (
                          <div className="text-[11px] text-fg-muted">{entry.notes}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold text-fg">
                        {toLocaleDigits(entry.dieselLiters || 0, lang)} L
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-mono text-fg-muted">
                        {entry.generatorHours != null ? `${entry.generatorHours}h` : "—"}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {burn ? (
                          <span className="px-2 py-0.5 rounded-pill bg-primary/10 text-primary text-[11px] font-semibold">
                            {burn.lPerHr.toFixed(2)} L/hr ({burn.deltaHrs}h)
                          </span>
                        ) : (
                          <span className="text-fg-muted">Baseline</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold text-fg">
                        {formatTaka(entry.amount, lang)}
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteRequest(entry)}
                            aria-label="Delete diesel entry"
                            className="p-2 rounded-button hover:bg-danger/10 text-fg-muted hover:text-danger transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
