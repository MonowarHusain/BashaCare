"use client";

import React, { useEffect, useState } from "react";
import { usePreferences } from "@/context/PreferencesContext";
import { formatTaka, toLocaleDigits } from "@/lib/formatters";
import { formatMonthKeyLabel, PaymentMethod, ServiceBill } from "@/types/accounting";
import { Banknote, Loader2, X } from "lucide-react";

interface RecordCashModalProps {
  bill: ServiceBill | null;
  onClose: () => void;
  onConfirm: (params: {
    billId: string;
    paymentMethod: PaymentMethod;
    trxId: string;
    payerName: string;
  }) => Promise<void>;
  loading: boolean;
}

export default function RecordCashModal({
  bill,
  onClose,
  onConfirm,
  loading,
}: RecordCashModalProps) {
  const { lang } = usePreferences();
  const [payerName, setPayerName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<Exclude<PaymentMethod, "">>("Cash");
  const [reference, setReference] = useState("CASH-COLLECTED");

  useEffect(() => {
    if (!bill) return;
    setPayerName(bill.paidByName || `Flat ${bill.flatNumber} Resident`);
    setPaymentMethod("Cash");
    setReference("CASH-COLLECTED");
  }, [bill]);

  if (!bill) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onConfirm({
      billId: bill.id,
      paymentMethod,
      trxId: reference.trim() || "CASH-COLLECTED",
      payerName: payerName.trim() || `Flat ${bill.flatNumber} Resident`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Banknote className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              {lang === "bn" ? "নগদ / সরাসরি পেমেন্ট রেকর্ড" : "Record Direct Payment"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="p-3 rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between text-xs">
            <div>
              <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                Flat {toLocaleDigits(bill.flatNumber, lang)}
              </div>
              <div className="text-zinc-500">{formatMonthKeyLabel(bill.monthKey, lang)}</div>
            </div>
            <div className="text-base font-bold text-emerald-600 tabular-nums">
              {formatTaka(bill.totalDue, lang)}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Received From (Resident / Payer Name) *
            </label>
            <input
              type="text"
              required
              value={payerName}
              onChange={(e) => setPayerName(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as Exclude<PaymentMethod, "">)
                }
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100"
              >
                <option value="Cash">Cash</option>
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Rocket">Rocket</option>
                <option value="Bank">Bank</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Reference / TrxID
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Confirm Paid &amp; Email Receipt</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
