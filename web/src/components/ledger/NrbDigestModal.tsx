"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { formatShortDate, formatTaka, toLocaleDigits } from "@/lib/formatters";
import {
  CommitteeBalanceSummary,
  DigestLog,
  formatMonthKeyLabel,
  getRecentMonthKeys,
} from "@/types/accounting";
import {
  ChevronDown,
  ChevronRight,
  Mail,
  Send,
  Users,
} from "lucide-react";
import { AccessibleDialog, DialogCloseButton } from "@/components/ui/AccessibleDialog";
import { FormField, oeSelectClass } from "@/components/ui/FormField";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Button } from "@/components/ui/Button";

interface DigestPreviewResponse {
  dryRun: true;
  recipientCount: number;
  recipients: { name: string; email: string; flats: string[] }[];
  summary: CommitteeBalanceSummary;
  sampleHtml: string;
}

interface NrbDigestModalProps {
  open: boolean;
  onClose: () => void;
  buildingId: string;
  buildingName: string;
  defaultMonthKey: string;
}

export default function NrbDigestModal({
  open,
  onClose,
  buildingId,
  buildingName,
  defaultMonthKey,
}: NrbDigestModalProps) {
  const { user } = useAuth();
  const { lang } = usePreferences();
  const { toast } = useToast();

  const [monthKey, setMonthKey] = useState(defaultMonthKey);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [preview, setPreview] = useState<DigestPreviewResponse | null>(null);
  const [showHtmlPreview, setShowHtmlPreview] = useState(false);
  const [digestLogs, setDigestLogs] = useState<DigestLog[]>([]);

  const monthOptions = useMemo(() => {
    const recent = getRecentMonthKeys(6);
    if (defaultMonthKey && !recent.includes(defaultMonthKey)) {
      return [defaultMonthKey, ...recent];
    }
    return recent;
  }, [defaultMonthKey]);

  useEffect(() => {
    if (open) {
      setMonthKey(defaultMonthKey);
      setShowHtmlPreview(false);
    }
  }, [open, defaultMonthKey]);

  // Listen to digest_logs (Admin only per Firestore rules)
  useEffect(() => {
    if (!open || !buildingId) return;
    const unsub = onSnapshot(
      query(collection(db, "digest_logs"), where("buildingId", "==", buildingId)),
      (snap) => {
        const list: DigestLog[] = [];
        snap.forEach((d) => {
          const data = d.data() as DigestLog;
          list.push({ ...data, id: d.id });
        });
        list.sort((a, b) => (b.sentAt || 0) - (a.sentAt || 0));
        setDigestLogs(list);
      },
      () => {
        setDigestLogs([]);
      }
    );
    return () => unsub();
  }, [open, buildingId]);

  const fetchPreview = useCallback(async () => {
    if (!open || !user || !buildingId || !monthKey) return;
    try {
      setLoadingPreview(true);
      setPreviewError(null);
      const token = await user.getIdToken();
      const res = await fetch("/api/send-monthly-digest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          buildingId,
          monthKey,
          dryRun: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPreviewError(data?.error || "Failed to load digest preview.");
        setPreview(null);
        return;
      }
      setPreview(data as DigestPreviewResponse);
    } catch (err: unknown) {
      setPreviewError(err instanceof Error ? err.message : "Network error loading preview.");
      setPreview(null);
    } finally {
      setLoadingPreview(false);
    }
  }, [open, user, buildingId, monthKey]);

  useEffect(() => {
    fetchPreview();
  }, [fetchPreview]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const latestLogForMonth = digestLogs.find((l) => l.monthKey === monthKey) || digestLogs[0];

  const handleSendLive = async () => {
    if (!user || !buildingId || !monthKey || !preview || preview.recipientCount === 0) return;
    try {
      setSending(true);
      const token = await user.getIdToken();
      const res = await fetch("/api/send-monthly-digest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          buildingId,
          monthKey,
          dryRun: false,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.error || "Failed to send monthly digest emails.");
        return;
      }

      toast.success(
        `Monthly financial digest dispatched to ${data.recipientCount} owner(s) for ${formatMonthKeyLabel(
          monthKey,
          lang
        )}.`
      );
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Network error while sending digest.");
    } finally {
      setSending(false);
    }
  };

  return (
    <AccessibleDialog
      open={open}
      onClose={onClose}
      titleId="nrb-digest-title"
      maxWidthClass="max-w-2xl"
      className="max-h-[90vh] flex flex-col overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-icon bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 id="nrb-digest-title" className="text-base font-bold text-fg truncate">
              Send NRB Owner Monthly Digest
            </h3>
            <p className="text-xs text-fg-muted truncate">
              {buildingName} • Personalized Resend batch statements for all flat owners
            </p>
          </div>
        </div>
        <DialogCloseButton onClick={onClose} />
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="sm:w-56">
            <FormField id="digest-month" label="Statement Month">
              <select
                id="digest-month"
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
          </div>

          {latestLogForMonth && (
            <div className="text-xs text-fg-muted bg-surface-container-low border border-outline-variant rounded-xl px-3 py-2">
              Last sent ({formatMonthKeyLabel(latestLogForMonth.monthKey, lang)}):{" "}
              <strong className="text-fg">
                {formatShortDate(latestLogForMonth.sentAt, lang)}
              </strong>{" "}
              to {toLocaleDigits(latestLogForMonth.recipientCount, lang)} owner(s)
            </div>
          )}
        </div>

        {loadingPreview ? (
          <StatusBanner
            variant="loading"
            message="Preparing building balance sheet & recipient preview..."
          />
        ) : previewError ? (
          <StatusBanner variant="error" message={previewError} />
        ) : preview ? (
          <div className="space-y-4">
            {/* Recipients summary */}
            <div className="rounded-card bg-surface-container-low border border-outline-variant p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-fg">
                  <Users className="w-4 h-4 text-primary" />
                  <span>
                    Recipients ({toLocaleDigits(preview.recipientCount, lang)} approved owners)
                  </span>
                </span>
              </div>
              {preview.recipients.length === 0 ? (
                <p className="text-xs text-warning">
                  No approved owners/admins with valid emails found in this building.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {preview.recipients.map((r) => (
                    <span
                      key={r.email}
                      className="px-2.5 py-0.5 rounded-pill bg-surface-container-lowest border border-outline-variant text-[11px] text-fg"
                    >
                      {r.name}
                      {r.flats.length > 0 ? ` (${r.flats.join(", ")})` : ""}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Balance Sheet Summary */}
            <div className="rounded-card border border-outline-variant bg-surface-container-lowest divide-y divide-outline-variant text-xs overflow-hidden">
              <div className="px-4 py-2.5 flex justify-between">
                <span className="text-fg-muted">Service Charge Collected (+)</span>
                <span className="font-semibold text-success tabular-nums">
                  {formatTaka(preview.summary.totalServiceCollected, lang)}
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between">
                <span className="text-fg-muted">Locked Repairs (−)</span>
                <span className="font-medium text-fg tabular-nums">
                  {formatTaka(preview.summary.totalLockedRepairs, lang)}
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between">
                <span className="text-fg-muted">Generator Diesel (−)</span>
                <span className="font-medium text-fg tabular-nums">
                  {formatTaka(preview.summary.totalDieselCost, lang)}
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between">
                <span className="text-fg-muted">Staff Salaries &amp; Overheads (−)</span>
                <span className="font-medium text-fg tabular-nums">
                  {formatTaka(preview.summary.totalStaffAndOverheads, lang)}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between bg-surface-container-low font-semibold">
                <span className="text-fg">Net Monthly Balance</span>
                <span
                  className={`tabular-nums ${
                    preview.summary.netBalance >= 0 ? "text-success" : "text-danger"
                  }`}
                >
                  {formatTaka(preview.summary.netBalance, lang)}
                </span>
              </div>
            </div>

            {/* Collapsible HTML Preview */}
            <div className="rounded-card border border-outline-variant overflow-hidden">
              <button
                type="button"
                onClick={() => setShowHtmlPreview((prev) => !prev)}
                className="w-full min-h-touch px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-fg bg-surface-container-low hover:bg-surface-container-high transition-colors"
              >
                <span>Sample Owner Email Preview</span>
                {showHtmlPreview ? (
                  <ChevronDown className="w-4 h-4 text-fg-muted" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-fg-muted" />
                )}
              </button>
              {showHtmlPreview && (
                <iframe
                  title="NRB Digest Email Preview"
                  srcDoc={preview.sampleHtml}
                  sandbox=""
                  className="w-full h-80 bg-white border-t border-outline-variant"
                />
              )}
            </div>
          </div>
        ) : null}
      </div>

      <div className="px-5 py-3.5 border-t border-outline-variant flex items-center justify-end gap-2.5 bg-surface-container-low shrink-0">
        <Button type="button" variant="outline" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="primary"
          size="md"
          disabled={loadingPreview || !preview || preview.recipientCount === 0}
          loading={sending}
          leftIcon={<Send className="w-4 h-4" />}
          onClick={handleSendLive}
        >
          Send Statements to {preview ? preview.recipientCount : 0} Owner(s)
        </Button>
      </div>
    </AccessibleDialog>
  );
}
