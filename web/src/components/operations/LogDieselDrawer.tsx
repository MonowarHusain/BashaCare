"use client";

import React, { useEffect, useState } from "react";
import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { BuildingExpense } from "@/types/accounting";
import { Fuel } from "lucide-react";
import { AccessibleDialog, DialogCloseButton } from "@/components/ui/AccessibleDialog";
import { FormField, oeInputClass, oeTextareaClass } from "@/components/ui/FormField";
import { Button } from "@/components/ui/Button";

interface LogDieselDrawerProps {
  open: boolean;
  onClose: () => void;
  buildingId: string;
  userUid: string;
  userName: string;
}

function todayDateInput(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export default function LogDieselDrawer({
  open,
  onClose,
  buildingId,
  userUid,
  userName,
}: LogDieselDrawerProps) {
  const { lang } = usePreferences();
  const { toast } = useToast();

  const [dateStr, setDateStr] = useState(todayDateInput);
  const [liters, setLiters] = useState("");
  const [amount, setAmount] = useState("");
  const [generatorHours, setGeneratorHours] = useState("");
  const [pumpOrVendor, setPumpOrVendor] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDateStr(todayDateInput());
    setLiters("");
    setAmount("");
    setGeneratorHours("");
    setPumpOrVendor("");
    setNotes("");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numLiters = Number(liters) || 0;
    const numAmount = Number(amount) || 0;
    const numHours = Number(generatorHours);

    if (numLiters <= 0 || numAmount <= 0) {
      toast.error("Please enter valid positive liters and total cost.");
      return;
    }

    const parsedDate = new Date(`${dateStr}T12:00:00+06:00`).getTime() || Date.now();
    const monthKey = dateStr.slice(0, 7);

    try {
      setSubmitting(true);
      const ref = doc(collection(db, "building_expenses"));
      const payload: BuildingExpense = {
        id: ref.id,
        buildingId,
        monthKey,
        type: "diesel",
        title: `Generator Diesel Refill (${numLiters}L)`,
        amount: Math.round(numAmount),
        date: parsedDate,
        dieselLiters: numLiters,
        ...(Number.isFinite(numHours) && generatorHours.trim() !== ""
          ? { generatorHours: numHours }
          : {}),
        ...(pumpOrVendor.trim() ? { pumpOrVendor: pumpOrVendor.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        loggedByUid: userUid,
        loggedByName: userName,
        createdAt: Date.now(),
      };

      await setDoc(ref, payload);
      toast.success(
        lang === "bn" ? "ডিজেল রিফিল লগ সংরক্ষিত হয়েছে।" : "Diesel refill logged."
      );
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to log diesel refill.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AccessibleDialog
      open={open}
      onClose={onClose}
      titleId="log-diesel-title"
      variant="drawer"
      maxWidthClass="max-w-[440px]"
    >
      <div className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-icon bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <Fuel className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 id="log-diesel-title" className="text-base font-bold text-fg truncate">
              {lang === "bn" ? "ডিজেল রিফিল লগ" : "Log Diesel Refill"}
            </h3>
            <p className="text-xs text-fg-muted">
              Track liters, cost &amp; generator hour-meter burn rate
            </p>
          </div>
        </div>
        <DialogCloseButton onClick={onClose} />
      </div>

      <form
        id="log-diesel-form"
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-5 space-y-4"
      >
        <FormField id="diesel-date" label="Refill Date" required>
          <input
            id="diesel-date"
            type="date"
            required
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            className={`${oeInputClass} tabular-nums`}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField id="diesel-liters" label="Diesel Liters" required>
            <input
              id="diesel-liters"
              type="number"
              required
              step="0.1"
              min="1"
              value={liters}
              onChange={(e) => setLiters(e.target.value)}
              placeholder="e.g. 45"
              className={`${oeInputClass} tabular-nums`}
            />
          </FormField>

          <FormField id="diesel-amount" label="Total Cost (৳)" required>
            <input
              id="diesel-amount"
              type="number"
              required
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 4905"
              className={`${oeInputClass} tabular-nums`}
            />
          </FormField>
        </div>

        <FormField id="diesel-hours" label="Generator Hour-Meter Reading (hrs)">
          <input
            id="diesel-hours"
            type="number"
            step="0.1"
            min="0"
            value={generatorHours}
            onChange={(e) => setGeneratorHours(e.target.value)}
            placeholder="e.g. 1455"
            className={`${oeInputClass} tabular-nums`}
          />
        </FormField>

        <FormField id="diesel-vendor" label="Fuel Pump / Supplier">
          <input
            id="diesel-vendor"
            type="text"
            value={pumpOrVendor}
            onChange={(e) => setPumpOrVendor(e.target.value)}
            placeholder="e.g. Trust Filling Station, Banani"
            className={oeInputClass}
          />
        </FormField>

        <FormField id="diesel-notes" label="Notes (Optional)">
          <textarea
            id="diesel-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Drum transport rickshaw fare included"
            className={oeTextareaClass}
          />
        </FormField>
      </form>

      <div className="px-5 py-3.5 border-t border-outline-variant flex items-center justify-end gap-2.5 bg-surface-container-low shrink-0">
        <Button type="button" variant="outline" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" form="log-diesel-form" variant="primary" size="md" loading={submitting}>
          Save Diesel Entry
        </Button>
      </div>
    </AccessibleDialog>
  );
}
