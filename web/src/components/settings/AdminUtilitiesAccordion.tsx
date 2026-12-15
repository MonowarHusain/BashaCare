"use client";

import React, { useState } from "react";
import { db } from "@/lib/firebase";
import { useToast } from "@/components/ToastProvider";
import ConfirmModal from "@/components/ConfirmModal";
import {
  clearDhakaDemoData,
  ClearDemoResult,
  DEMO_PASSWORD,
  DEMO_USERS,
  seedDhakaDemoData,
  SeedDemoProgress,
  SeedDemoResult,
} from "@/lib/seedDemoData";
import {
  AlertTriangle,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Copy,
  Database,
  Loader2,
  Shield,
  Trash2,
  Users,
  X,
} from "lucide-react";

interface AdminUtilitiesAccordionProps {
  activeBuildingId: string;
  buildingLabel: string;
  apartmentCode?: string;
  userUid: string;
  lang: "en" | "bn";
  labels: {
    demoDataTitle: string;
    seedDemoBtn: string;
    seedingDemoBtn: string;
    clearDemoBtn: string;
    clearingDemoBtn: string;
  };
  onCopyValue: (key: string, value: string, label?: string) => void;
  copiedKey: string | null;
}

export default function AdminUtilitiesAccordion({
  activeBuildingId,
  buildingLabel,
  apartmentCode,
  userUid,
  lang,
  labels,
  onCopyValue,
  copiedKey,
}: AdminUtilitiesAccordionProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"seed" | "clear" | null>(null);
  const [liveProgress, setLiveProgress] = useState<SeedDemoProgress | null>(null);
  const [seedResult, setSeedResult] = useState<SeedDemoResult | null>(null);
  const [clearResult, setClearResult] = useState<ClearDemoResult | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleSeedDemoData = async () => {
    if (seeding || clearing) return;
    if (!userUid || !activeBuildingId) {
      setActionError("Missing authenticated admin user or activeBuildingId.");
      return;
    }

    try {
      setSeeding(true);
      setActionError(null);
      setClearResult(null);
      setSeedResult(null);
      const result = await seedDhakaDemoData(db, activeBuildingId, userUid, {
        buildingName: buildingLabel,
        apartmentCode,
        onProgress: (p) => setLiveProgress(p),
      });
      setSeedResult(result);
      toast.success("Demo dataset seeded into building.");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to seed demo data.";
      setActionError(message);
      toast.error(message);
    } finally {
      setSeeding(false);
      setLiveProgress(null);
      setConfirmAction(null);
    }
  };

  const handleClearDemoData = async () => {
    if (seeding || clearing) return;
    if (!activeBuildingId) {
      setActionError("Missing activeBuildingId.");
      return;
    }

    try {
      setClearing(true);
      setActionError(null);
      setSeedResult(null);
      const result = await clearDhakaDemoData(db, activeBuildingId);
      setClearResult(result);
      toast.success(`Cleared ${result.deletedCount} demo record(s).`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to clear demo data.";
      setActionError(message);
      toast.error(message);
    } finally {
      setClearing(false);
      setConfirmAction(null);
    }
  };

  return (
    <>
      <div className="space-y-2">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-fg-muted">
          {lang === "bn" ? "অ্যাডমিন সরঞ্জাম" : "Administration"}
        </h2>
        <section className="rounded-card bg-surface-container-lowest border border-outline-variant overflow-hidden">
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="w-full min-h-touch px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/70 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-primary" />
              <div>
                <div className="text-xs font-semibold text-fg">
                  Admin Utilities
                </div>
                <div className="text-[11px] text-fg-muted">
                  Seed/Clear Dhaka demo dataset, sync diagnostics &amp; demo credentials
                </div>
              </div>
            </div>
            {open ? (
              <ChevronDown className="w-4 h-4 text-fg-muted shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-fg-muted shrink-0" />
            )}
          </button>

          {open && (
            <div className="border-t border-outline-variant p-4 sm:p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <Database className="w-4 h-4 text-warning mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-xs font-semibold text-fg">
                      {labels.demoDataTitle}
                    </h3>
                    <p className="text-[11px] text-fg-muted mt-0.5">
                      Seeds 8 Auth users, 8 flats, 14 tickets, 6 notices, monthly bills, diesel logs, payroll &amp; maintenance schedules.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmAction("seed")}
                    disabled={seeding || clearing}
                    className="min-h-touch inline-flex items-center gap-1.5 px-3.5 py-2 rounded-button bg-primary hover:bg-primary-hover disabled:opacity-50 text-on-primary text-xs font-semibold transition-colors"
                  >
                    {seeding ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Database className="w-3.5 h-3.5" />
                    )}
                    <span>{seeding ? labels.seedingDemoBtn : labels.seedDemoBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmAction("clear")}
                    disabled={seeding || clearing}
                    className="min-h-touch inline-flex items-center gap-1.5 px-3.5 py-2 rounded-button border border-danger/30 bg-danger/10 hover:bg-danger/15 disabled:opacity-50 text-danger text-xs font-semibold transition-colors"
                  >
                    {clearing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    <span>{clearing ? labels.clearingDemoBtn : labels.clearDemoBtn}</span>
                  </button>
                </div>
              </div>

              {seeding && liveProgress && (
                <div className="p-3 rounded-xl bg-primary/10 border border-primary/25 text-primary text-xs flex items-center gap-2 font-mono">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>
                    Users: {liveProgress.usersWritten}/{liveProgress.usersTotal} • Flats:{" "}
                    {liveProgress.flatsWritten}/{liveProgress.flatsTotal} • Tickets:{" "}
                    {liveProgress.ticketsWritten}/{liveProgress.ticketsTotal} • Notices:{" "}
                    {liveProgress.noticesWritten}/{liveProgress.noticesTotal}
                  </span>
                </div>
              )}

              {actionError && (
                <div className="p-3 rounded-xl bg-danger/10 border border-danger/30 text-danger flex items-start gap-2 text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="flex-1 font-mono break-all">{actionError}</div>
                  <button type="button" onClick={() => setActionError(null)} aria-label="Dismiss error">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {seedResult && (
                <div
                  className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                    seedResult.errors.length > 0
                      ? "bg-warning/10 border-warning/30 text-warning"
                      : "bg-success/10 border-success/30 text-success"
                  }`}
                >
                  <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="flex-1 space-y-1.5">
                    <div className="font-mono font-semibold">
                      Users: {seedResult.usersWritten}/{seedResult.usersTotal} • Flats:{" "}
                      {seedResult.flatsWritten}/{seedResult.flatsTotal} • Tickets:{" "}
                      {seedResult.ticketsWritten}/{seedResult.ticketsTotal} • Notices:{" "}
                      {seedResult.noticesWritten}/{seedResult.noticesTotal}
                      {seedResult.skippedLockedTickets > 0
                        ? ` • Skipped locked: ${seedResult.skippedLockedTickets}`
                        : ""}
                    </div>
                    {seedResult.errors.length > 0 && (
                      <ul className="space-y-1 font-mono text-[11px] bg-surface-container-lowest p-2 rounded">
                        {seedResult.errors.map((errItem, idx) => (
                          <li key={`${errItem.target}-${idx}`} className="break-all">
                            <strong>{errItem.target}</strong> [{errItem.code}]: {errItem.message}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <button type="button" onClick={() => setSeedResult(null)} aria-label="Dismiss seed summary">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {clearResult && (
                <div
                  className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                    clearResult.errors.length > 0
                      ? "bg-warning/10 border-warning/30 text-warning"
                      : "bg-surface-container-low border-outline-variant text-fg"
                  }`}
                >
                  <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="flex-1 font-mono font-semibold">
                    Cleared: {clearResult.deletedCount} • Errors: {clearResult.errors.length}
                    {clearResult.skippedCount > 0 ? ` • Skipped: ${clearResult.skippedCount}` : ""}
                  </div>
                  <button type="button" onClick={() => setClearResult(null)} aria-label="Dismiss clear summary">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="space-y-2.5 pt-2 border-t border-outline-variant">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-fg-muted" />
                    <span className="text-xs font-semibold text-fg">
                      Demo Login Credentials
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-container-low border border-outline-variant text-[11px]">
                    <span className="text-fg-muted">Password:</span>
                    <code className="font-mono font-semibold text-fg">
                      {DEMO_PASSWORD}
                    </code>
                    <button
                      type="button"
                      onClick={() => onCopyValue("demo-pass", DEMO_PASSWORD, "Demo password copied.")}
                      aria-label="Copy demo password"
                      className="p-0.5 text-fg-muted hover:text-fg"
                    >
                      {copiedKey === "demo-pass" ? (
                        <Check className="w-3 h-3 text-success" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-outline-variant">
                  <table className="w-full text-[11px] text-left">
                    <thead className="bg-surface-container-low text-fg-muted border-b border-outline-variant uppercase">
                      <tr>
                        <th className="py-2 px-3">Username</th>
                        <th className="py-2 px-3">Email</th>
                        <th className="py-2 px-3">Role</th>
                        <th className="py-2 px-3">Unit</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {DEMO_USERS.map((u) => (
                        <tr key={u.username}>
                          <td className="py-2 px-3 font-mono font-semibold text-fg">
                            <button
                              type="button"
                              onClick={() =>
                                onCopyValue(`u-${u.username}`, u.username, `Copied ${u.username}`)
                              }
                              className="inline-flex items-center gap-1 hover:text-primary"
                            >
                              <span>{u.username}</span>
                              {copiedKey === `u-${u.username}` ? (
                                <Check className="w-3 h-3 text-success" />
                              ) : (
                                <Copy className="w-3 h-3 opacity-50" />
                              )}
                            </button>
                          </td>
                          <td className="py-2 px-3 font-mono text-fg-muted">
                            {u.email}
                          </td>
                          <td className="py-2 px-3 uppercase font-medium text-fg">
                            {u.role}
                          </td>
                          <td className="py-2 px-3 font-mono text-fg">
                            {u.flatId}
                          </td>
                          <td className="py-2 px-3 uppercase text-fg-muted">
                            {u.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      <ConfirmModal
        open={confirmAction === "seed"}
        title="Seed Dhaka Demo Dataset?"
        description={`This will seed 8 demo auth users, 8 flats, 14 tickets, 6 notices, monthly bills, diesel logs, and preventive schedules into "${buildingLabel}" (${activeBuildingId}).`}
        confirmLabel="Seed Demo Data"
        loading={seeding}
        onConfirm={handleSeedDemoData}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmModal
        open={confirmAction === "clear"}
        title="Clear Demo Records?"
        description={`This deletes deterministic demo records from "${buildingLabel}". Locked tickets and paid service receipts are preserved.`}
        confirmLabel="Clear Demo Data"
        destructive
        loading={clearing}
        onConfirm={handleClearDemoData}
        onCancel={() => setConfirmAction(null)}
      />
    </>
  );
}
