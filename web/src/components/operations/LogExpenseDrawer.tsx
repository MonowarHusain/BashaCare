"use client";

import React, { useEffect, useState } from "react";
import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { BuildingExpense, BuildingExpenseType } from "@/types/accounting";
import { Loader2, ReceiptText, X } from "lucide-react";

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
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-[440px] h-full bg-white dark:bg-[#141417] border-l border-black/[0.08] dark:border-white/[0.08] flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#007AFF]/10 text-[#007AFF] flex items-center justify-center">
              <ReceiptText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === "bn" ? "কর্মী বেতন ও স্থায়ী খরচ লগ" : "Log Staff / Overhead Expense"}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Staff salaries, Lift AMC &amp; common utilities
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          id="log-expense-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Expense Category *
            </label>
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
                  className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                    type === item.key
                      ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF]"
                      : "border-black/[0.08] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Expense Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Darowan Monthly Salary — Md. Jalal"
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Amount (৳) *
              </label>
              <input
                type="number"
                required
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="14000"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Date *
              </label>
              <input
                type="date"
                required
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums"
              />
            </div>
          </div>

          {type === "staff_salary" ? (
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Staff Role (e.g. Darowan, Caretaker, Cleaner)
              </label>
              <input
                type="text"
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value)}
                placeholder="e.g. Night Security Guard (Darowan)"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Vendor / Utility Provider
              </label>
              <input
                type="text"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="e.g. Sigma Lift Service / DESCO"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Notes (Optional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Paid via bKash or Cash voucher #12"
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100"
            />
          </div>
        </form>

        <div className="px-5 py-3.5 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-end gap-2 bg-[#FBFBFD] dark:bg-[#18181C]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="log-expense-form"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Save Expense</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
