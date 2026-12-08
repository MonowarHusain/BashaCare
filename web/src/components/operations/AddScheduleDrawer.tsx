"use client";

import React, { useEffect, useState } from "react";
import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { MaintenanceCategory, MaintenanceSchedule } from "@/types/accounting";
import { getBdMobileError, normalizeBdMobileInput } from "@/lib/phoneValidation";
import { CalendarClock, Loader2, X } from "lucide-react";

interface AddScheduleDrawerProps {
  open: boolean;
  onClose: () => void;
  buildingId: string;
}

export function addMonthsToTimestamp(ms: number, months: number): number {
  const d = new Date(ms);
  d.setMonth(d.getMonth() + months);
  return d.getTime();
}

export default function AddScheduleDrawer({
  open,
  onClose,
  buildingId,
}: AddScheduleDrawerProps) {
  const { lang } = usePreferences();
  const { toast } = useToast();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<MaintenanceCategory>("water_tank");
  const [intervalMonths, setIntervalMonths] = useState("6");
  const [lastCompletedDate, setLastCompletedDate] = useState(() =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date())
  );
  const [vendorName, setVendorName] = useState("");
  const [vendorPhone, setVendorPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setCategory("water_tank");
    setIntervalMonths("6");
    setVendorName("");
    setVendorPhone("");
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
    const months = Math.max(1, Number(intervalMonths) || 1);
    if (!title.trim()) {
      toast.error("Please enter a schedule title.");
      return;
    }
    const vendorPhoneError = getBdMobileError(vendorPhone, lang, false);
    if (vendorPhoneError) {
      toast.error(vendorPhoneError);
      return;
    }
    const normalizedVendorPhone = vendorPhone.trim()
      ? normalizeBdMobileInput(vendorPhone)
      : "";

    const lastMs =
      new Date(`${lastCompletedDate}T12:00:00+06:00`).getTime() || Date.now();
    const nextMs = addMonthsToTimestamp(lastMs, months);

    try {
      setSubmitting(true);
      const ref = doc(collection(db, "maintenance_schedules"));
      const payload: MaintenanceSchedule = {
        id: ref.id,
        buildingId,
        title: title.trim(),
        category,
        intervalMonths: months,
        lastCompletedAt: lastMs,
        nextDueAt: nextMs,
        ...(vendorName.trim() ? { vendorName: vendorName.trim() } : {}),
        ...(normalizedVendorPhone ? { vendorPhone: normalizedVendorPhone } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        updatedAt: Date.now(),
      };

      await setDoc(ref, payload);
      toast.success(
        lang === "bn" ? "রক্ষণাবেক্ষণ সময়সূচি যোগ হয়েছে।" : "Maintenance schedule added."
      );
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save schedule.");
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
              <CalendarClock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {lang === "bn" ? "নতুন সময়সূচি যোগ করুন" : "Add Preventive Schedule"}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Water tank, lift AMC, fire safety &amp; generator servicing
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
          id="add-schedule-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Task Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Overhead Water Tank Cleaning"
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Category *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { key: "water_tank", label: "Water Tank" },
                  { key: "lift", label: "Lift Service" },
                  { key: "generator", label: "Generator" },
                  { key: "fire_safety", label: "Fire Safety" },
                  { key: "general", label: "General" },
                ] as { key: MaintenanceCategory; label: string }[]
              ).map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCategory(c.key)}
                  className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                    category === c.key
                      ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF]"
                      : "border-black/[0.08] dark:border-white/[0.08] text-zinc-600 dark:text-zinc-300"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Interval (Months) *
              </label>
              <input
                type="number"
                required
                min="1"
                max="60"
                value={intervalMonths}
                onChange={(e) => setIntervalMonths(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Last Completed *
              </label>
              <input
                type="date"
                required
                value={lastCompletedDate}
                onChange={(e) => setLastCompletedDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Vendor Name
              </label>
              <input
                type="text"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="e.g. CleanTech BD"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Vendor Phone
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={11}
                value={vendorPhone}
                onChange={(e) => setVendorPhone(normalizeBdMobileInput(e.target.value))}
                placeholder="017XXXXXXXX"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Notes (Optional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Shut off pump valve 2 hours prior"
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
            form="add-schedule-form"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Save Schedule</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
