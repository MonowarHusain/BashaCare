"use client";

import React, { useEffect, useState } from "react";
import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { MaintenanceCategory, MaintenanceSchedule } from "@/types/accounting";
import { getBdMobileError, normalizeBdMobileInput } from "@/lib/phoneValidation";
import { CalendarClock } from "lucide-react";
import { AccessibleDialog, DialogCloseButton } from "@/components/ui/AccessibleDialog";
import { FormField, oeInputClass, oeTextareaClass } from "@/components/ui/FormField";
import { Button } from "@/components/ui/Button";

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
    <AccessibleDialog
      open={open}
      onClose={onClose}
      titleId="add-schedule-title"
      variant="drawer"
      maxWidthClass="max-w-[440px]"
    >
      <div className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-icon bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 id="add-schedule-title" className="text-base font-bold text-fg truncate">
              {lang === "bn" ? "নতুন সময়সূচি যোগ করুন" : "Add Preventive Schedule"}
            </h3>
            <p className="text-xs text-fg-muted">
              Water tank, lift AMC, fire safety &amp; generator servicing
            </p>
          </div>
        </div>
        <DialogCloseButton onClick={onClose} />
      </div>

      <form
        id="add-schedule-form"
        onSubmit={handleSubmit}
        className="flex-1 overflow-y-auto p-5 space-y-4"
      >
        <FormField id="schedule-title" label="Task Title" required>
          <input
            id="schedule-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Overhead Water Tank Cleaning"
            className={oeInputClass}
          />
        </FormField>

        <div>
          <span className="block text-xs font-semibold text-fg mb-1.5">
            Category <span className="text-danger">*</span>
          </span>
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
                className={`min-h-touch py-2 px-3 rounded-button text-xs font-semibold border transition-colors ${
                  category === c.key
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-outline-variant bg-surface-container-low text-fg-muted hover:text-fg"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <FormField id="schedule-interval" label="Interval (Months)" required>
            <input
              id="schedule-interval"
              type="number"
              required
              min="1"
              max="60"
              value={intervalMonths}
              onChange={(e) => setIntervalMonths(e.target.value)}
              className={`${oeInputClass} tabular-nums`}
            />
          </FormField>

          <FormField id="schedule-last-completed" label="Last Completed" required>
            <input
              id="schedule-last-completed"
              type="date"
              required
              value={lastCompletedDate}
              onChange={(e) => setLastCompletedDate(e.target.value)}
              className={`${oeInputClass} tabular-nums`}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <FormField id="schedule-vendor-name" label="Vendor Name">
            <input
              id="schedule-vendor-name"
              type="text"
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              placeholder="e.g. CleanTech BD"
              className={oeInputClass}
            />
          </FormField>
          <FormField id="schedule-vendor-phone" label="Vendor Phone">
            <input
              id="schedule-vendor-phone"
              type="tel"
              inputMode="numeric"
              maxLength={11}
              value={vendorPhone}
              onChange={(e) => setVendorPhone(normalizeBdMobileInput(e.target.value))}
              placeholder="017XXXXXXXX"
              className={`${oeInputClass} tabular-nums`}
            />
          </FormField>
        </div>

        <FormField id="schedule-notes" label="Notes (Optional)">
          <textarea
            id="schedule-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Shut off pump valve 2 hours prior"
            className={oeTextareaClass}
          />
        </FormField>
      </form>

      <div className="px-5 py-3.5 border-t border-outline-variant flex items-center justify-end gap-2.5 bg-surface-container-low shrink-0">
        <Button type="button" variant="outline" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" form="add-schedule-form" variant="primary" size="md" loading={submitting}>
          Save Schedule
        </Button>
      </div>
    </AccessibleDialog>
  );
}
