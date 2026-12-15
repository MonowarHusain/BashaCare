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
import { CheckCircle2, Receipt } from "lucide-react";
import { AccessibleDialog, DialogCloseButton } from "@/components/ui/AccessibleDialog";
import { FormField, oeInputClass, oeSelectClass } from "@/components/ui/FormField";
import { Button } from "@/components/ui/Button";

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
    <AccessibleDialog
      open={open}
      onClose={onClose}
      titleId="generate-bills-title"
      variant="drawer"
      maxWidthClass="max-w-[520px]"
    >
      <div className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-icon bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 id="generate-bills-title" className="text-base font-bold text-fg truncate">
              {lang === "bn" ? "মাসিক সার্ভিস চার্জ বিল তৈরি" : "Generate Monthly Bills"}
            </h3>
            <p className="text-xs text-fg-muted">
              Existing paid receipts are locked and never overwritten
            </p>
          </div>
        </div>
        <DialogCloseButton onClick={onClose} />
      </div>

      <form
        id="generate-bills-form"
        onSubmit={handleGenerate}
        className="flex-1 overflow-y-auto p-5 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField id="bill-month" label="Billing Month" required>
            <select
              id="bill-month"
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              className={oeSelectClass}
            >
              {monthOptions.map((mk) => (
                <option key={mk} value={mk}>
                  {formatMonthKeyLabel(mk, lang)} ({mk})
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="bill-vacant-discount" label="Vacant Flat Discount (%)">
            <input
              id="bill-vacant-discount"
              type="number"
              min={0}
              max={100}
              value={vacantDiscountPercent}
              onChange={(e) => setVacantDiscountPercent(e.target.value)}
              className={`${oeInputClass} tabular-nums`}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <FormField id="bill-base" label="Base Service Charge (৳)" required>
            <input
              id="bill-base"
              type="number"
              required
              min={0}
              value={baseCharge}
              onChange={(e) => setBaseCharge(e.target.value)}
              className={`${oeInputClass} tabular-nums`}
            />
          </FormField>
          <FormField id="bill-wasa" label="WASA / Water Share (৳)">
            <input
              id="bill-wasa"
              type="number"
              min={0}
              value={wasaShare}
              onChange={(e) => setWasaShare(e.target.value)}
              className={`${oeInputClass} tabular-nums`}
            />
          </FormField>
          <FormField id="bill-generator" label="Generator Share (৳)">
            <input
              id="bill-generator"
              type="number"
              min={0}
              value={generatorShare}
              onChange={(e) => setGeneratorShare(e.target.value)}
              className={`${oeInputClass} tabular-nums`}
            />
          </FormField>
          <FormField id="bill-other" label="Other Charge (৳)">
            <input
              id="bill-other"
              type="number"
              min={0}
              value={otherCharge}
              onChange={(e) => setOtherCharge(e.target.value)}
              className={`${oeInputClass} tabular-nums`}
            />
          </FormField>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-fg">
              Flats Checklist ({selectedFlats.size} selected)
            </span>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={handleSelectAllUnpaid}
                className="text-primary hover:underline font-semibold"
              >
                Select All
              </button>
              <span className="text-fg-muted">•</span>
              <button
                type="button"
                onClick={() => setSelectedFlats(new Set())}
                className="text-fg-muted hover:text-fg hover:underline font-medium"
              >
                Clear
              </button>
            </div>
          </div>

          {flats.length === 0 ? (
            <div className="p-6 text-center rounded-card border border-dashed border-outline-variant text-xs text-fg-muted">
              No residential flats found yet. Add flats in /flats or approve members first.
            </div>
          ) : (
            <div className="rounded-card border border-outline-variant bg-surface-container-lowest divide-y divide-outline-variant">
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
                      isPaid ? "opacity-60 bg-success/5" : ""
                    }`}
                  >
                    <label className="flex items-center gap-2.5 min-w-0 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={isPaid}
                        checked={checked}
                        onChange={() => toggleFlat(f.flatNumber)}
                        className="w-4 h-4 rounded border-outline text-primary focus:ring-primary"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-fg tabular-nums">
                            Flat {toLocaleDigits(f.flatNumber, lang)}
                          </span>
                          {isPaid && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-success/15 text-success text-[10px] font-semibold">
                              <CheckCircle2 className="w-2.5 h-2.5" />
                              Paid (Locked)
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-fg-muted truncate max-w-[180px]">
                          {f.residentLabel}
                        </div>
                      </div>
                    </label>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        disabled={isPaid}
                        onClick={() => toggleVacant(f.flatNumber)}
                        className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors ${
                          isVacant
                            ? "border-warning/40 bg-warning/10 text-warning"
                            : "border-outline-variant text-fg-muted hover:text-fg"
                        }`}
                      >
                        {isVacant ? `Vacant (-${numDiscount}%)` : "Occupied"}
                      </button>
                      <span className="font-semibold text-fg tabular-nums min-w-[70px] text-right">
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

      <div className="px-5 py-3.5 border-t border-outline-variant flex items-center justify-end gap-2.5 bg-surface-container-low shrink-0">
        <Button type="button" variant="outline" size="md" onClick={onClose}>
          {lang === "bn" ? "বাতিল" : "Cancel"}
        </Button>
        <Button
          type="submit"
          form="generate-bills-form"
          variant="primary"
          size="md"
          disabled={selectedFlats.size === 0}
          loading={submitting}
        >
          {lang === "bn" ? "বিল প্রকাশ করুন" : `Generate ${selectedFlats.size} Bill(s)`}
        </Button>
      </div>
    </AccessibleDialog>
  );
}
