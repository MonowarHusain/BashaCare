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
  Loader2,
  Mail,
  Send,
  Users,
  X,
} from "lucide-react";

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
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#007AFF]/10 text-[#007AFF] flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Send NRB Owner Monthly Digest
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {buildingName} • Personalized Resend batch statements for all flat owners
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

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="sm:w-56">
              <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                Statement Month
              </label>
              <select
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100"
              >
                {monthOptions.map((mk) => (
                  <option key={mk} value={mk}>
                    {formatMonthKeyLabel(mk, lang)} ({mk})
                  </option>
                ))}
              </select>
            </div>

            {latestLogForMonth && (
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] rounded-lg px-3 py-2">
                Last sent ({formatMonthKeyLabel(latestLogForMonth.monthKey, lang)}):{" "}
                <strong className="text-zinc-800 dark:text-zinc-200">
                  {formatShortDate(latestLogForMonth.sentAt, lang)}
                </strong>{" "}
                to {toLocaleDigits(latestLogForMonth.recipientCount, lang)} owner(s)
              </div>
            )}
          </div>

          {loadingPreview ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#007AFF] mb-2" />
              <span>Preparing building balance sheet &amp; recipient preview...</span>
            </div>
          ) : previewError ? (
            <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-xs">
              {previewError}
            </div>
          ) : preview ? (
            <div className="space-y-4">
              {/* Recipients summary */}
              <div className="rounded-xl bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                    <Users className="w-3.5 h-3.5 text-[#007AFF]" />
                    <span>
                      Recipients ({toLocaleDigits(preview.recipientCount, lang)} approved owners)
                    </span>
                  </span>
                </div>
                {preview.recipients.length === 0 ? (
                  <p className="text-xs text-amber-600">
                    No approved owners/admins with valid emails found in this building.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {preview.recipients.map((r) => (
                      <span
                        key={r.email}
                        className="px-2 py-0.5 rounded-md bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] text-[11px] text-zinc-700 dark:text-zinc-300"
                      >
                        {r.name}
                        {r.flats.length > 0 ? ` (${r.flats.join(", ")})` : ""}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Balance Sheet Summary */}
              <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.06] text-xs">
                <div className="px-4 py-2.5 flex justify-between">
                  <span className="text-zinc-500">Service Charge Collected (+)</span>
                  <span className="font-semibold text-emerald-600 tabular-nums">
                    {formatTaka(preview.summary.totalServiceCollected, lang)}
                  </span>
                </div>
                <div className="px-4 py-2.5 flex justify-between">
                  <span className="text-zinc-500">Locked Repairs (−)</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {formatTaka(preview.summary.totalLockedRepairs, lang)}
                  </span>
                </div>
                <div className="px-4 py-2.5 flex justify-between">
                  <span className="text-zinc-500">Generator Diesel (−)</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {formatTaka(preview.summary.totalDieselCost, lang)}
                  </span>
                </div>
                <div className="px-4 py-2.5 flex justify-between">
                  <span className="text-zinc-500">Staff Salaries &amp; Overheads (−)</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {formatTaka(preview.summary.totalStaffAndOverheads, lang)}
                  </span>
                </div>
                <div className="px-4 py-3 flex justify-between bg-[#FBFBFD] dark:bg-[#18181C] font-semibold">
                  <span className="text-zinc-900 dark:text-zinc-50">Net Monthly Balance</span>
                  <span
                    className={`tabular-nums ${
                      preview.summary.netBalance >= 0 ? "text-emerald-600" : "text-red-600"
                    }`}
                  >
                    {formatTaka(preview.summary.netBalance, lang)}
                  </span>
                </div>
              </div>

              {/* Collapsible HTML Preview */}
              <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowHtmlPreview((prev) => !prev)}
                  className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-[#FBFBFD] dark:bg-[#18181C]"
                >
                  <span>Sample Owner Email Preview</span>
                  {showHtmlPreview ? (
                    <ChevronDown className="w-4 h-4 text-zinc-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-zinc-400" />
                  )}
                </button>
                {showHtmlPreview && (
                  <iframe
                    title="NRB Digest Email Preview"
                    srcDoc={preview.sampleHtml}
                    sandbox=""
                    className="w-full h-80 bg-white border-t border-black/[0.08] dark:border-white/[0.08]"
                  />
                )}
              </div>
            </div>
          ) : null}
        </div>

        <div className="px-5 py-3.5 border-t border-black/[0.08] dark:border-white/[0.08] flex items-center justify-end gap-2 bg-[#FBFBFD] dark:bg-[#18181C]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={sending || loadingPreview || !preview || preview.recipientCount === 0}
            onClick={handleSendLive}
            className="px-4 py-2 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {sending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span>
              Send Statements to {preview ? preview.recipientCount : 0} Owner(s)
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
