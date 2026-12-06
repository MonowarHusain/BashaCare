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
        <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {lang === "bn" ? "অ্যাডমিন সরঞ্জাম" : "Administration"}
        </h2>
        <section className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden">
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-[#007AFF]" />
              <div>
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Admin Utilities
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Seed/Clear Dhaka demo dataset, sync diagnostics &amp; demo credentials
                </div>
              </div>
            </div>
            {open ? (
              <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
            )}
          </button>

          {open && (
            <div className="border-t border-black/[0.08] dark:border-white/[0.08] p-4 sm:p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <Database className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {labels.demoDataTitle}
                    </h3>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Seeds 8 Auth users, 8 flats, 14 tickets, 6 notices, monthly bills, diesel logs, payroll &amp; maintenance schedules.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmAction("seed")}
                    disabled={seeding || clearing}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-50 text-white text-xs font-semibold"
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/25 bg-red-500/10 hover:bg-red-500/15 disabled:opacity-50 text-red-600 dark:text-red-400 text-xs font-semibold"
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
                <div className="p-3 rounded-lg bg-[#007AFF]/10 border border-[#007AFF]/20 text-[#007AFF] dark:text-[#0A84FF] text-xs flex items-center gap-2 font-mono">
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
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 flex items-start gap-2 text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="flex-1 font-mono break-all">{actionError}</div>
                  <button type="button" onClick={() => setActionError(null)}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {seedResult && (
                <div
                  className={`p-3 rounded-lg border flex items-start gap-2.5 text-xs ${
                    seedResult.errors.length > 0
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200"
                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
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
                      <ul className="space-y-1 font-mono text-[11px] bg-white/70 dark:bg-black/30 p-2 rounded">
                        {seedResult.errors.map((errItem, idx) => (
                          <li key={`${errItem.target}-${idx}`} className="break-all">
                            <strong>{errItem.target}</strong> [{errItem.code}]: {errItem.message}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <button type="button" onClick={() => setSeedResult(null)}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {clearResult && (
                <div
                  className={`p-3 rounded-lg border flex items-start gap-2.5 text-xs ${
                    clearResult.errors.length > 0
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200"
                      : "bg-zinc-100 dark:bg-white/[0.06] border-black/[0.08] dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200"
                  }`}
                >
                  <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="flex-1 font-mono font-semibold">
                    Cleared: {clearResult.deletedCount} • Errors: {clearResult.errors.length}
                    {clearResult.skippedCount > 0 ? ` • Skipped: ${clearResult.skippedCount}` : ""}
                  </div>
                  <button type="button" onClick={() => setClearResult(null)}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="space-y-2.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.06]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-zinc-500" />
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Demo Login Credentials
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.08] dark:border-white/[0.08] text-[11px]">
                    <span className="text-zinc-500">Password:</span>
                    <code className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                      {DEMO_PASSWORD}
                    </code>
                    <button
                      type="button"
                      onClick={() => onCopyValue("demo-pass", DEMO_PASSWORD, "Demo password copied.")}
                      className="p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                    >
                      {copiedKey === "demo-pass" ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-black/[0.08] dark:border-white/[0.08]">
                  <table className="w-full text-[11px] text-left">
                    <thead className="bg-[#FBFBFD] dark:bg-[#18181C] text-zinc-500 dark:text-zinc-400 border-b border-black/[0.08] dark:border-white/[0.08] uppercase">
                      <tr>
                        <th className="py-2 px-3">Username</th>
                        <th className="py-2 px-3">Email</th>
                        <th className="py-2 px-3">Role</th>
                        <th className="py-2 px-3">Unit</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                      {DEMO_USERS.map((u) => (
                        <tr key={u.username}>
                          <td className="py-2 px-3 font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                            <button
                              type="button"
                              onClick={() =>
                                onCopyValue(`u-${u.username}`, u.username, `Copied ${u.username}`)
                              }
                              className="inline-flex items-center gap-1 hover:text-[#007AFF]"
                            >
                              <span>{u.username}</span>
                              {copiedKey === `u-${u.username}` ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3 opacity-50" />
                              )}
                            </button>
                          </td>
                          <td className="py-2 px-3 font-mono text-zinc-500 dark:text-zinc-400">
                            {u.email}
                          </td>
                          <td className="py-2 px-3 uppercase font-medium text-zinc-700 dark:text-zinc-300">
                            {u.role}
                          </td>
                          <td className="py-2 px-3 font-mono text-zinc-700 dark:text-zinc-300">
                            {u.flatId}
                          </td>
                          <td className="py-2 px-3 uppercase text-zinc-600 dark:text-zinc-400">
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
