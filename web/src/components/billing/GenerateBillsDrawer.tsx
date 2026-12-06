"use client";

import React, { useEffect, useMemo, useState } from "react";
import { doc, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { formatTaka, toLocaleDigits } from "@/lib/formatters";
import {
  computeServiceBillTotal,
  formatMonthKeyLabel,
  getRecentMonthKeys,
  ServiceBill,
} from "@/types/accounting";
import { CheckCircle2, Loader2, Receipt, X } from "lucide-react";

export interface BillingFlatOption {
  flatNumber: string;
  residentLabel: string;
  isOccupied: boolean;
}

interface GenerateBillsDrawerProps {
  open: boolean;
  onClose: () => void;
  buildingId: string;
  defaultMonthKey: string;
  flats: BillingFlatOption[];
  existingBillsForMonth: (monthKey: string) => Record<string, ServiceBill>;
}

export default function GenerateBillsDrawer({
  open,
  onClose,
  buildingId,
  defaultMonthKey,
  flats,
  existingBillsForMonth,
}: GenerateBillsDrawerProps) {
  const { lang } = usePreferences();
  const { toast } = useToast();

  const [monthKey, setMonthKey] = useState(defaultMonthKey);
  const [baseCharge, setBaseCharge] = useState("4500");
  const [wasaShare, setWasaShare] = useState("0");
  const [generatorShare, setGeneratorShare] = useState("0");
  const [otherCharge, setOtherCharge] = useState("0");
  const [vacantDiscountPercent, setVacantDiscountPercent] = useState("40");

  const [selectedFlats, setSelectedFlats] = useState<Set<string>>(new Set());
  const [vacantFlats, setVacantFlats] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);

  const monthOptions = useMemo(() => {
    const recent = getRecentMonthKeys(6);
    if (!recent.includes(defaultMonthKey) && defaultMonthKey) {
      return [defaultMonthKey, ...recent];
    }
    return recent;
  }, [defaultMonthKey]);

  const existingByFlat = useMemo(
    () => existingBillsForMonth(monthKey),
    [existingBillsForMonth, monthKey]
  );

  useEffect(() => {
    if (!open) return;
    setMonthKey(defaultMonthKey);
    const nextSelected = new Set<string>();
    const nextVacant = new Set<string>();
    const currentExisting = existingBillsForMonth(defaultMonthKey);
    for (const f of flats) {
      if (currentExisting[f.flatNumber]?.status !== "paid") {
        nextSelected.add(f.flatNumber);
      }
      if (currentExisting[f.flatNumber]?.isVacant || !f.isOccupied) {
        nextVacant.add(f.flatNumber);
      }
    }
    setSelectedFlats(nextSelected);
    setVacantFlats(nextVacant);
  }, [open, defaultMonthKey, flats, existingBillsForMonth]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const numBase = Math.max(0, Number(baseCharge) || 0);
  const numWasa = Math.max(0, Number(wasaShare) || 0);
  const numGen = Math.max(0, Number(generatorShare) || 0);
  const numOther = Math.max(0, Number(otherCharge) || 0);
  const numDiscount = Math.min(100, Math.max(0, Number(vacantDiscountPercent) || 0));

  const toggleFlat = (flatNumber: string) => {
    if (existingByFlat[flatNumber]?.status === "paid") return;
    setSelectedFlats((prev) => {
      const next = new Set(prev);
      if (next.has(flatNumber)) next.delete(flatNumber);
      else next.add(flatNumber);
      return next;
    });
  };

  const toggleVacant = (flatNumber: string) => {
    setVacantFlats((prev) => {
      const next = new Set(prev);
      if (next.has(flatNumber)) next.delete(flatNumber);
      else next.add(flatNumber);
      return next;
    });
  };

  const handleSelectAllUnpaid = () => {
    const next = new Set<string>();
    for (const f of flats) {
      if (existingByFlat[f.flatNumber]?.status !== "paid") {
        next.add(f.flatNumber);
      }
    }
    setSelectedFlats(next);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buildingId || !monthKey) return;

    const targetFlats = flats.filter(
      (f) => selectedFlats.has(f.flatNumber) && existingByFlat[f.flatNumber]?.status !== "paid"
    );

    if (targetFlats.length === 0) {
      toast.error(
        lang === "bn"
          ? "বিল তৈরির জন্য অন্তত একটি অপরিশোধিত ফ্ল্যাট নির্বাচন করুন।"
          : "Select at least one unpaid flat to generate bills."
      );
      return;
    }

    try {
      setSubmitting(true);
      const now = Date.now();
      const batch = writeBatch(db);
      let skippedPaid = 0;

      for (const f of targetFlats) {
        if (existingByFlat[f.flatNumber]?.status === "paid") {
          skippedPaid += 1;
          continue;
        }
        const isVacant = vacantFlats.has(f.flatNumber);
        const totalDue = computeServiceBillTotal({
          baseCharge: numBase,
          wasaShare: numWasa,
          generatorShare: numGen,
          otherCharge: numOther,
          isVacant,
          vacantDiscountPercent: numDiscount,
        });

        const docId = `${buildingId}_${monthKey}_${f.flatNumber}`;
        const prevBill = existingByFlat[f.flatNumber];

        const payload: ServiceBill = {
          id: docId,
          buildingId,
          monthKey,
          flatNumber: f.flatNumber,
          baseCharge: numBase,
          wasaShare: numWasa,
          generatorShare: numGen,
          otherCharge: numOther,
          isVacant,
          vacantDiscountPercent: isVacant ? numDiscount : 0,
          totalDue,
          status: prevBill?.status === "submitted" ? "submitted" : "unpaid",
          paymentMethod: prevBill?.paymentMethod || "",
          trxId: prevBill?.trxId || "",
          paidByUid: prevBill?.paidByUid || "",
          paidByName: prevBill?.paidByName || "",
          submittedAt: prevBill?.submittedAt ?? null,
          verifiedByUid: "",
          verifiedByName: "",
          verifiedAt: null,
          receiptNumber: "",
          createdAt: prevBill?.createdAt || now,
        };

        batch.set(doc(db, "service_bills", docId), payload);
      }

      await batch.commit();
      toast.success(
        lang === "bn"
          ? `${toLocaleDigits(targetFlats.length, "bn")}টি ফ্ল্যাটের বিল তৈরি হয়েছে।`
          : `Generated ${targetFlats.length} service bill(s) for ${formatMonthKeyLabel(monthKey, "en")}${
              skippedPaid > 0 ? ` (${skippedPaid} paid skipped)` : ""
            }.`
      );
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to generate bills.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-[520px] h-full bg-white dark:bg-[#141417] border-l border-black/[0.08] dark:border-white/[0.08] flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#007AFF]/10 text-[#007AFF] flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === "bn" ? "মাসিক সার্ভিস চার্জ বিল তৈরি" : "Generate Monthly Bills"}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Existing paid receipts are locked and never overwritten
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
          id="generate-bills-form"
          onSubmit={handleGenerate}
          className="flex-1 overflow-y-auto p-5 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Billing Month *
              </label>
              <select
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
              >
                {monthOptions.map((mk) => (
                  <option key={mk} value={mk}>
                    {formatMonthKeyLabel(mk, lang)} ({mk})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Vacant Flat Discount (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={vacantDiscountPercent}
                onChange={(e) => setVacantDiscountPercent(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Base Service Charge (৳) *
              </label>
              <input
                type="number"
                required
                min={0}
                value={baseCharge}
                onChange={(e) => setBaseCharge(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                WASA / Water Share (৳)
              </label>
              <input
                type="number"
                min={0}
                value={wasaShare}
                onChange={(e) => setWasaShare(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Generator Share (৳)
              </label>
              <input
                type="number"
                min={0}
                value={generatorShare}
                onChange={(e) => setGeneratorShare(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Other Charge (৳)
              </label>
              <input
                type="number"
                min={0}
                value={otherCharge}
                onChange={(e) => setOtherCharge(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Flats Checklist ({selectedFlats.size} selected)
              </span>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={handleSelectAllUnpaid}
                  className="text-[#007AFF] hover:underline font-medium"
                >
                  Select All
                </button>
                <span className="text-zinc-300 dark:text-zinc-700">•</span>
                <button
                  type="button"
                  onClick={() => setSelectedFlats(new Set())}
                  className="text-zinc-500 hover:underline font-medium"
                >
                  Clear
                </button>
              </div>
            </div>

            {flats.length === 0 ? (
              <div className="p-6 text-center rounded-xl border border-dashed border-black/[0.1] dark:border-white/[0.1] text-xs text-zinc-500">
                No residential flats found yet. Add flats in /flats or approve members first.
              </div>
            ) : (
              <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                {flats.map((f) => {
                  const existing = existingByFlat[f.flatNumber];
                  const isPaid = existing?.status === "paid";
                  const checked = selectedFlats.has(f.flatNumber);
                  const isVacant = vacantFlats.has(f.flatNumber);
                  const previewTotal = computeServiceBillTotal({
                    baseCharge: numBase,
                    wasaShare: numWasa,
                    generatorShare: numGen,
                    otherCharge: numOther,
                    isVacant,
                    vacantDiscountPercent: numDiscount,
                  });

                  return (
                    <div
                      key={f.flatNumber}
                      className={`px-3 py-2.5 flex items-center justify-between gap-2 text-xs ${
                        isPaid ? "opacity-60 bg-emerald-500/5" : ""
                      }`}
                    >
                      <label className="flex items-center gap-2.5 min-w-0 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={isPaid}
                          checked={checked}
                          onChange={() => toggleFlat(f.flatNumber)}
                          className="rounded border-zinc-300 text-[#007AFF] focus:ring-[#007AFF]"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                              Flat {toLocaleDigits(f.flatNumber, lang)}
                            </span>
                            {isPaid && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-medium">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                Paid (Locked)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate max-w-[180px]">
                            {f.residentLabel}
                          </div>
                        </div>
                      </label>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          disabled={isPaid}
                          onClick={() => toggleVacant(f.flatNumber)}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-medium border transition-colors ${
                            isVacant
                              ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                              : "border-black/[0.08] dark:border-white/[0.08] text-zinc-500 dark:text-zinc-400"
                          }`}
                        >
                          {isVacant ? `Vacant (-${numDiscount}%)` : "Occupied"}
                        </button>
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums min-w-[70px] text-right">
                          {isPaid
                            ? formatTaka(existing.totalDue, lang)
                            : formatTaka(previewTotal, lang)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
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
            form="generate-bills-form"
            disabled={submitting || selectedFlats.size === 0}
            className="px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>
              {lang === "bn" ? "বিল প্রকাশ করুন" : `Generate ${selectedFlats.size} Bill(s)`}
            </span>
          </button>
        </div>
      </aside>
    </div>
  );
}
