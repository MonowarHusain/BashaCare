"use client";

import React, { useEffect, useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { formatTaka, toLocaleDigits } from "@/lib/formatters";
import { formatMonthKeyLabel, PaymentMethod, ServiceBill } from "@/types/accounting";
import { CreditCard, Loader2, X } from "lucide-react";

const METHODS: Exclude<PaymentMethod, "">[] = ["bKash", "Nagad", "Rocket", "Bank", "Cash"];

interface SubmitTrxDrawerProps {
  bill: ServiceBill | null;
  onClose: () => void;
  userUid: string;
  userName: string;
}

export default function SubmitTrxDrawer({
  bill,
  onClose,
  userUid,
  userName,
}: SubmitTrxDrawerProps) {
  const { lang } = usePreferences();
  const { toast } = useToast();

  const [paymentMethod, setPaymentMethod] = useState<Exclude<PaymentMethod, "">>("bKash");
  const [trxId, setTrxId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!bill) return;
    setPaymentMethod((bill.paymentMethod as Exclude<PaymentMethod, "">) || "bKash");
    setTrxId(bill.trxId || "");
  }, [bill]);

  useEffect(() => {
    if (!bill) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [bill, onClose]);

  if (!bill) return null;

  const isDigital = paymentMethod !== "Cash";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTrx = trxId.trim().toUpperCase();
    if (isDigital && !cleanTrx) {
      toast.error("Please enter the transaction ID (TrxID) for digital transfer verification.");
      return;
    }

    try {
      setSubmitting(true);
      await updateDoc(doc(db, "service_bills", bill.id), {
        status: "submitted",
        paymentMethod,
        trxId: cleanTrx || "CASH-HANDED-TO-MANAGER",
        paidByUid: userUid,
        paidByName: userName,
        submittedAt: Date.now(),
      });
      toast.success(
        lang === "bn"
          ? "পেমেন্ট তথ্য জমা হয়েছে — ম্যানেজার যাচাইয়ের অপেক্ষায়।"
          : "Payment TrxID submitted for manager verification."
      );
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to submit TrxID.");
    } finally {
      setSubmitting(false);
    }
  };

  const discountAmount = bill.isVacant
    ? Math.round(bill.baseCharge * (bill.vacantDiscountPercent / 100))
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-[440px] h-full bg-white dark:bg-[#141417] border-l border-black/[0.08] dark:border-white/[0.08] flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#007AFF]/10 text-[#007AFF] flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === "bn" ? "পেমেন্ট ও TrxID জমা দিন" : "Submit Service Charge Payment"}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Flat {toLocaleDigits(bill.flatNumber, lang)} • {formatMonthKeyLabel(bill.monthKey, lang)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          id="submit-trx-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-5"
        >
          {/* Breakdown */}
          <div className="rounded-xl bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-500">Base Service Charge</span>
              <span className="tabular-nums text-zinc-900 dark:text-zinc-100">
                {formatTaka(bill.baseCharge, lang)}
              </span>
            </div>
            {bill.isVacant && discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Vacant Flat Discount ({toLocaleDigits(bill.vacantDiscountPercent, lang)}%)</span>
                <span className="tabular-nums">- {formatTaka(discountAmount, lang)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-zinc-500">WASA Share</span>
              <span className="tabular-nums text-zinc-900 dark:text-zinc-100">
                {formatTaka(bill.wasaShare, lang)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Generator Share</span>
              <span className="tabular-nums text-zinc-900 dark:text-zinc-100">
                {formatTaka(bill.generatorShare, lang)}
              </span>
            </div>
            {bill.otherCharge > 0 && (
              <div className="flex justify-between">
                <span className="text-zinc-500">Other Charge</span>
                <span className="tabular-nums text-zinc-900 dark:text-zinc-100">
                  {formatTaka(bill.otherCharge, lang)}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-black/[0.08] dark:border-white/[0.08] flex justify-between text-sm font-semibold">
              <span className="text-zinc-900 dark:text-zinc-50">Total Payable</span>
              <span className="tabular-nums text-[#007AFF]">{formatTaka(bill.totalDue, lang)}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-2">
              Payment Channel *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    paymentMethod === m
                      ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF]"
                      : "border-black/[0.08] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              {isDigital ? "Transaction ID (TrxID / Reference) *" : "Receipt Note (Optional)"}
            </label>
            <input
              type="text"
              required={isDigital}
              value={trxId}
              onChange={(e) => setTrxId(e.target.value)}
              placeholder={
                isDigital
                  ? "e.g. BKA94X72M8"
                  : "Optional note (e.g. Handed cash to caretaker)"
              }
              className="w-full px-3 py-2 text-xs font-mono uppercase rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
            />
          </div>
        </form>

        <div className="px-5 py-3.5 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-end gap-2 bg-[#FBFBFD] dark:bg-[#18181C]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300"
          >
            {lang === "bn" ? "বাতিল" : "Cancel"}
          </button>
          <button
            type="submit"
            form="submit-trx-form"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{lang === "bn" ? "তথ্য জমা দিন" : "Submit for Verification"}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
