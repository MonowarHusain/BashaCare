"use client";

import React, { useEffect, useState } from "react";
import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { BuildingExpense, BuildingExpenseType } from "@/types/accounting";
import { ReceiptText } from "lucide-react";
import { AccessibleDialog, DialogCloseButton } from "@/components/ui/AccessibleDialog";
import { FormField, oeInputClass, oeTextareaClass } from "@/components/ui/FormField";
import { Button } from "@/components/ui/Button";

interface LogExpenseDrawerProps {
  open: boolean;
  onClose: () => void;
  buildingId: string;
  defaultMonthKey: string;
  userUid: string;
  userName: string;
}

export default function LogExpenseDrawer({
  open,
  onClose,
  buildingId,
  defaultMonthKey,
  userUid,
  userName,
}: LogExpenseDrawerProps) {
  const { lang } = usePreferences();
  const { toast } = useToast();

  const [type, setType] = useState<Exclude<BuildingExpenseType, "diesel">>("staff_salary");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [dateStr, setDateStr] = useState(`${defaultMonthKey}-05`);
  const [staffRole, setStaffRole] = useState("");
  const [vendor, setVendor] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setType("staff_salary");
    setTitle("");
    setAmount("");
    setDateStr(`${defaultMonthKey}-05`);
    setStaffRole("");
    setVendor("");
    setNotes("");
  }, [open, defaultMonthKey]);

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
    const numAmount = Number(amount) || 0;
    if (!title.trim() || numAmount <= 0) {
      toast.error("Please enter a title and positive amount.");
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
        type,
        title: title.trim(),
        amount: Math.round(numAmount),
        date: parsedDate,
        ...(staffRole.trim() ? { staffRole: staffRole.trim() } : {}),
        ...(vendor.trim() ? { pumpOrVendor: vendor.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        loggedByUid: userUid,
        loggedByName: userName,
        createdAt: Date.now(),
      };

      await setDoc(ref, payload);
      toast.success(
        lang === "bn" ? "অপারেটিং খরচ সংরক্ষিত হয়েছে।" : "Building operating expense logged."
      );
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save expense.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AccessibleDialog
      open={open}
      onClose={onClose}
      titleId="log-expense-title"
      variant="drawer"
      maxWidthClass="max-w-[440px]"
    >
      <div className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-icon bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <ReceiptText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 id="log-expense-title" className="text-base font-bold text-fg truncate">
              {lang === "bn" ? "কর্মী বেতন ও স্থায়ী খরচ লগ" : "Log Staff / Overhead Expense"}
            </h3>
            <p className="text-xs text-fg-muted">
              Staff salaries, Lift AMC &amp; common utilities
            </p>
          </div>
        </div>
        <DialogCloseButton onClick={onClose} />
      </div>

      <form
        id="log-expense-form"
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-5 space-y-4"
      >
        <div>
          <span className="block text-xs font-semibold text-fg mb-1.5">
            Expense Category <span className="text-danger">*</span>
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { key: "staff_salary", label: "Staff Salary" },
                { key: "lift_amc", label: "Lift AMC" },
                { key: "utility", label: "Common Utility" },
                { key: "other", label: "Other Overhead" },
              ] as { key: Exclude<BuildingExpenseType, "diesel">; label: string }[]
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setType(item.key)}
                className={`min-h-touch py-2 px-3 rounded-button text-xs font-semibold border transition-colors ${
                  type === item.key
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-outline-variant bg-surface-container-low text-fg-muted hover:text-fg"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <FormField id="expense-title" label="Expense Title" required>
          <input
            id="expense-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Darowan Monthly Salary — Md. Jalal"
            className={oeInputClass}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField id="expense-amount" label="Amount (৳)" required>
            <input
              id="expense-amount"
              type="number"
              required
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="14000"
              className={`${oeInputClass} tabular-nums`}
            />
          </FormField>

          <FormField id="expense-date" label="Date" required>
            <input
              id="expense-date"
              type="date"
              required
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className={`${oeInputClass} tabular-nums`}
            />
          </FormField>
        </div>

        {type === "staff_salary" ? (
          <FormField id="expense-role" label="Staff Role (e.g. Darowan, Caretaker, Cleaner)">
            <input
              id="expense-role"
              type="text"
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value)}
              placeholder="e.g. Night Security Guard (Darowan)"
              className={oeInputClass}
            />
          </FormField>
        ) : (
          <FormField id="expense-vendor" label="Vendor / Utility Provider">
            <input
              id="expense-vendor"
              type="text"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder="e.g. Sigma Lift Service / DESCO"
              className={oeInputClass}
            />
          </FormField>
        )}

        <FormField id="expense-notes" label="Notes (Optional)">
          <textarea
            id="expense-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Paid via bKash or Cash voucher #12"
            className={oeTextareaClass}
          />
        </FormField>
      </form>

      <div className="px-5 py-3.5 border-t border-outline-variant flex items-center justify-end gap-2.5 bg-surface-container-low shrink-0">
        <Button type="button" variant="outline" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" form="log-expense-form" variant="primary" size="md" loading={submitting}>
          Save Expense
        </Button>
      </div>
    </AccessibleDialog>
  );
}
