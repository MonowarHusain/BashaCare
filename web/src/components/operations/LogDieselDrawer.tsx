"use client";

import React, { useEffect, useState } from "react";
import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { BuildingExpense } from "@/types/accounting";
import { Fuel, Loader2, X } from "lucide-react";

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
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-[440px] h-full bg-white dark:bg-[#141417] border-l border-black/[0.08] dark:border-white/[0.08] flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#007AFF]/10 text-[#007AFF] flex items-center justify-center">
              <Fuel className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === "bn" ? "ডিজেল রিফিল লগ" : "Log Diesel Refill"}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Track liters, cost &amp; generator hour-meter burn rate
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
          id="log-diesel-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Refill Date *
            </label>
            <input
              type="date"
              required
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Diesel Liters *
              </label>
              <input
                type="number"
                required
                step="0.1"
                min="1"
                value={liters}
                onChange={(e) => setLiters(e.target.value)}
                placeholder="e.g. 45"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Total Cost (৳) *
              </label>
              <input
                type="number"
                required
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 4905"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Generator Hour-Meter Reading (hrs)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={generatorHours}
              onChange={(e) => setGeneratorHours(e.target.value)}
              placeholder="e.g. 1455"
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Fuel Pump / Supplier
            </label>
            <input
              type="text"
              value={pumpOrVendor}
              onChange={(e) => setPumpOrVendor(e.target.value)}
              placeholder="e.g. Trust Filling Station, Banani"
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Notes (Optional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Drum transport rickshaw fare included"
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
            form="log-diesel-form"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Save Diesel Entry</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
