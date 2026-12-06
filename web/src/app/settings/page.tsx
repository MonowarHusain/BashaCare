"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { getRoleFlags } from "@/lib/rbac";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import AppShell from "@/components/AppShell";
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
  Building2,
  Check,
  CheckCircle,
  Copy,
  Database,
  KeyRound,
  Loader2,
  Shield,
  Trash2,
  Users,
  X,
} from "lucide-react";

export default function SettingsPage() {
  const router = useRouter();
  const {
    user,
    profile,
    activeBuildingId,
    activeMembership,
    loading: authLoading,
    isEmailVerified,
  } = useAuth();
  const { t } = useI18n();
  const { theme, lang, textScale, setTheme, setLang, setTextScale } = usePreferences();
  const { toast } = useToast();

  const [seeding, setSeeding] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"seed" | "clear" | null>(null);
  const [liveProgress, setLiveProgress] = useState<SeedDemoProgress | null>(null);
  const [seedResult, setSeedResult] = useState<SeedDemoResult | null>(null);
  const [clearResult, setClearResult] = useState<ClearDemoResult | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const { isAdmin, normalizedRole: activeRole } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );
  const isAuthorized = isAdmin;

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push("/login");
      } else if (!isEmailVerified) {
        router.push("/verify-email");
      } else if (profile?.mustChangePassword) {
        router.push("/complete-profile");
      } else if (!activeMembership || activeMembership.status !== "approved") {
        router.push("/onboarding");
      } else if (!isAuthorized) {
        router.push("/dashboard");
      }
    }
  }, [user, profile?.mustChangePassword, authLoading, isEmailVerified, activeMembership, isAuthorized, router]);

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleSeedDemoData = async () => {
    if (seeding || clearing) return;
    if (!user?.uid || !activeBuildingId) {
      setActionError("Missing authenticated admin/manager user or activeBuildingId.");
      return;
    }

    try {
      setSeeding(true);
      setActionError(null);
      setClearResult(null);
      setSeedResult(null);
      const result = await seedDhakaDemoData(db, activeBuildingId, user.uid, {
        buildingName: activeMembership?.buildingName,
        apartmentCode: activeMembership?.apartmentCode,
        onProgress: (p) => setLiveProgress(p),
      });
      setSeedResult(result);
      toast.success("Demo dataset seeded into building.");
    } catch (err: unknown) {
      console.error("Failed to seed demo data:", err);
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
      console.error("Failed to clear demo data:", err);
      const message = err instanceof Error ? err.message : "Failed to clear demo data.";
      setActionError(message);
      toast.error(message);
    } finally {
      setClearing(false);
      setConfirmAction(null);
    }
  };

  if (authLoading || !user || !isAuthorized || profile?.mustChangePassword) {
    return (
      <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#007AFF]" />
      </div>
    );
  }

  const buildingLabel = activeMembership?.buildingName || activeBuildingId;

  return (
    <AppShell title={t("settingsTitle")} subtitle={t("settingsSubtitle")}>
      <div className="max-w-5xl space-y-6">
        {/* Appearance & Preferences Card */}
        <section className="bg-white dark:bg-[#141417] rounded-xl border border-slate-200 dark:border-[#26262c] p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              Appearance &amp; Preferences
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Saved locally for your browser workspace
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-lg border border-slate-200 dark:border-[#26262c] space-y-2">
              <div className="font-semibold text-slate-700 dark:text-zinc-300">Theme</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  className={`py-1.5 rounded-md font-semibold border ${
                    theme === "light"
                      ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                      : "border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400"
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  className={`py-1.5 rounded-md font-semibold border ${
                    theme === "dark"
                      ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                      : "border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400"
                  }`}
                >
                  Dark
                </button>
              </div>
            </div>
            <div className="p-3 rounded-lg border border-slate-200 dark:border-[#26262c] space-y-2">
              <div className="font-semibold text-slate-700 dark:text-zinc-300">Language</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`py-1.5 rounded-md font-semibold border ${
                    lang === "en"
                      ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                      : "border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLang("bn")}
                  className={`py-1.5 rounded-md font-semibold border ${
                    lang === "bn"
                      ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                      : "border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400"
                  }`}
                >
                  বাংলা
                </button>
              </div>
            </div>
            <div className="p-3 rounded-lg border border-slate-200 dark:border-[#26262c] space-y-2">
              <div className="font-semibold text-slate-700 dark:text-zinc-300">Text Size</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setTextScale("standard")}
                  className={`py-1.5 rounded-md font-semibold border ${
                    textScale === "standard"
                      ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                      : "border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400"
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  onClick={() => setTextScale("large")}
                  className={`py-1.5 rounded-md font-semibold border ${
                    textScale === "large"
                      ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]"
                      : "border-slate-200 dark:border-[#26262c] text-slate-600 dark:text-zinc-400"
                  }`}
                >
                  Large
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Card 1: Building Details */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-slate-100 border border-slate-200 text-sky-700">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {t("buildingDetailsTitle")}
              </h2>
              <p className="text-xs text-slate-500">
                {t("buildingDetailsSubtitle")}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {t("buildingName")}
              </div>
              <div className="text-sm font-bold text-slate-900 mt-1">
                {activeMembership?.buildingName || "—"}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {t("apartmentCode")}
              </div>
              <div className="text-sm font-black font-mono text-sky-800 mt-1">
                {activeMembership?.apartmentCode || "—"}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {t("buildingIdLabel")}
              </div>
              <div className="text-xs font-semibold font-mono text-slate-800 mt-1 break-all">
                {activeBuildingId || "UNSET"}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {t("currentRoleLabel")}
              </div>
              <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 uppercase">
                <Shield className="w-3 h-3" />
                <span>
                  {activeRole === "admin"
                    ? t("roleAdmin")
                    : activeRole === "manager"
                    ? t("roleManager")
                    : activeRole}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Card 2: Demo & Testing Data */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 shrink-0">
                <Database className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {t("demoDataTitle")}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Seeds 8 Firebase Auth users, 8 flats, 14 tickets across all statuses, and 6 EN/বাংলা notices into this building.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmAction("seed")}
                disabled={seeding || clearing}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#007AFF] hover:bg-[#0062cc] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition-all"
              >
                {seeding ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Database className="w-4 h-4" />
                )}
                <span>{seeding ? t("seedingDemoBtn") : t("seedDemoBtn")}</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmAction("clear")}
                disabled={seeding || clearing}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed text-red-700 text-xs font-bold transition-all"
              >
                {clearing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>{clearing ? t("clearingDemoBtn") : t("clearDemoBtn")}</span>
              </button>
            </div>
          </div>

          {/* Live Seeding Progress Banner */}
          {seeding && liveProgress && (
            <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs flex items-center gap-2.5 font-mono">
              <Loader2 className="w-4 h-4 animate-spin text-sky-700 shrink-0" />
              <span>
                Seeding live progress — Users: {liveProgress.usersWritten}/{liveProgress.usersTotal} • Flats:{" "}
                {liveProgress.flatsWritten}/{liveProgress.flatsTotal} • Tickets:{" "}
                {liveProgress.ticketsWritten}/{liveProgress.ticketsTotal} • Notices:{" "}
                {liveProgress.noticesWritten}/{liveProgress.noticesTotal}
              </span>
            </div>
          )}

          {/* Action Fatal Error Banner */}
          {actionError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-start gap-2.5 text-xs">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-mono break-all">{actionError}</div>
              <button
                type="button"
                onClick={() => setActionError(null)}
                className="p-0.5 text-red-600 hover:text-red-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Inline Seed Result Banner */}
          {seedResult && (
            <div
              className={`p-4 rounded-xl border flex items-start gap-3 text-xs ${
                seedResult.errors.length > 0
                  ? "bg-amber-50 border-amber-300 text-amber-950"
                  : "bg-emerald-50 border-emerald-300 text-emerald-950"
              }`}
            >
              {seedResult.errors.length > 0 ? (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 space-y-2">
                <div className="font-bold font-mono">
                  Users: {seedResult.usersWritten}/{seedResult.usersTotal} • Flats:{" "}
                  {seedResult.flatsWritten}/{seedResult.flatsTotal} • Tickets:{" "}
                  {seedResult.ticketsWritten}/{seedResult.ticketsTotal} • Notices:{" "}
                  {seedResult.noticesWritten}/{seedResult.noticesTotal}
                  {seedResult.skippedLockedTickets > 0
                    ? ` • Skipped locked: ${seedResult.skippedLockedTickets}`
                    : ""}
                </div>
                {seedResult.errors.length > 0 && (
                  <ul className="space-y-1 font-mono text-[11px] text-red-800 bg-white p-2.5 rounded-lg border border-red-200">
                    {seedResult.errors.map((errItem, idx) => (
                      <li key={`${errItem.target}-${idx}`} className="break-all">
                        <strong>{errItem.target}</strong> [{errItem.code}]: {errItem.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSeedResult(null)}
                className="p-0.5 opacity-70 hover:opacity-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Inline Clear Result Banner */}
          {clearResult && (
            <div
              className={`p-4 rounded-xl border flex items-start gap-3 text-xs ${
                clearResult.errors.length > 0
                  ? "bg-amber-50 border-amber-300 text-amber-950"
                  : "bg-slate-50 border-slate-300 text-slate-900"
              }`}
            >
              <CheckCircle className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2">
                <div className="font-bold font-mono">
                  Cleared: {clearResult.deletedCount} • Errors: {clearResult.errors.length}
                  {clearResult.skippedCount > 0 ? ` • Skipped: ${clearResult.skippedCount}` : ""}
                </div>
                {clearResult.errors.length > 0 && (
                  <ul className="space-y-1 font-mono text-[11px] text-red-800 bg-white p-2.5 rounded-lg border border-red-200">
                    {clearResult.errors.map((errItem, idx) => (
                      <li key={`${errItem.target}-${idx}`} className="break-all">
                        <strong>{errItem.target}</strong> [{errItem.code}]: {errItem.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <button
                type="button"
                onClick={() => setClearResult(null)}
                className="p-0.5 opacity-70 hover:opacity-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>

        {/* Card 3: Copyable Demo Login Credentials Table */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-slate-100 border border-slate-200 text-sky-700">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Demo Login Credentials
                </h2>
                <p className="text-xs text-slate-500">
                  Sign in via username or email on Web or Android using the shared demo password.
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <KeyRound className="w-3.5 h-3.5 text-sky-700" />
              <span className="text-slate-500 font-semibold">Password:</span>
              <code className="font-mono font-bold text-slate-900">{DEMO_PASSWORD}</code>
              <button
                type="button"
                onClick={() => handleCopy("password", DEMO_PASSWORD)}
                className="p-1 rounded hover:bg-slate-200 text-slate-600"
                title="Copy Password"
              >
                {copiedKey === "password" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Username</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Unit</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {DEMO_USERS.map((u) => (
                  <tr key={u.username} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono font-bold text-sky-900 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <span>{u.username}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(`user-${u.username}`, u.username)}
                          className="p-0.5 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-700"
                          title="Copy Username"
                        >
                          {copiedKey === `user-${u.username}` ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <span>{u.email}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(`email-${u.username}`, u.email)}
                          className="p-0.5 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-700"
                          title="Copy Email"
                        >
                          {copiedKey === `email-${u.username}` ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                      {u.fullName}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                      {u.flatId}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          u.status === "approved"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <ConfirmModal
        open={confirmAction === "seed"}
        title="Seed Dhaka Demo Dataset?"
        description={`This will seed 8 demo auth users, 8 flats, 14 tickets, and 6 notices into "${buildingLabel}" (${activeBuildingId}).`}
        confirmLabel="Seed Demo Data"
        loading={seeding}
        onConfirm={handleSeedDemoData}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmModal
        open={confirmAction === "clear"}
        title="Clear Demo Records?"
        description={`This deletes deterministic demo_*_${activeBuildingId} tickets, notices, and join requests from "${buildingLabel}". Real non-demo records are never touched.`}
        confirmLabel="Clear Demo Data"
        destructive
        loading={clearing}
        onConfirm={handleClearDemoData}
        onCancel={() => setConfirmAction(null)}
      />
    </AppShell>
  );
}
