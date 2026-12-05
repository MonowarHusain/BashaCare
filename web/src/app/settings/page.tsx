"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import Navbar from "@/components/Navbar";
import {
  clearDhakaDemoData,
  ClearDemoResult,
  seedDhakaDemoData,
  SeedDemoResult,
} from "@/lib/seedDemoData";
import {
  AlertTriangle,
  Building2,
  CheckCircle,
  Database,
  Loader2,
  Settings,
  Shield,
  Trash2,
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

  const [seeding, setSeeding] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [seedResult, setSeedResult] = useState<SeedDemoResult | null>(null);
  const [clearResult, setClearResult] = useState<ClearDemoResult | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const activeRole = (activeMembership?.role || profile?.role || "").toLowerCase();
  const isAuthorized = ["admin", "manager"].includes(activeRole);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push("/login");
      } else if (!isEmailVerified) {
        router.push("/verify-email");
      } else if (!activeMembership || activeMembership.status !== "approved") {
        router.push("/onboarding");
      } else if (!isAuthorized) {
        router.push("/dashboard");
      }
    }
  }, [user, authLoading, isEmailVerified, activeMembership, isAuthorized, router]);

  const handleSeedDemoData = async () => {
    if (seeding || clearing) return;
    if (!user?.uid || !activeBuildingId) {
      setActionError("Missing authenticated admin/manager user or activeBuildingId.");
      return;
    }

    const buildingLabel = activeMembership?.buildingName || activeBuildingId;
    const confirmed = window.confirm(
      `Seed realistic Dhaka demo data (3 flats, 6 tickets, 3 notices) into "${buildingLabel}" (${activeBuildingId})?`
    );
    if (!confirmed) return;

    try {
      setSeeding(true);
      setActionError(null);
      setClearResult(null);
      const result = await seedDhakaDemoData(db, activeBuildingId, user.uid);
      setSeedResult(result);
    } catch (err: unknown) {
      console.error("Failed to seed demo data:", err);
      const message = err instanceof Error ? err.message : "Failed to seed demo data.";
      setActionError(message);
    } finally {
      setSeeding(false);
    }
  };

  const handleClearDemoData = async () => {
    if (seeding || clearing) return;
    if (!activeBuildingId) {
      setActionError("Missing activeBuildingId.");
      return;
    }

    const buildingLabel = activeMembership?.buildingName || activeBuildingId;
    const confirmed = window.confirm(
      `Delete deterministic demo_*_${activeBuildingId} tickets and notices from "${buildingLabel}"? Already-locked tickets will be skipped safely.`
    );
    if (!confirmed) return;

    try {
      setClearing(true);
      setActionError(null);
      setSeedResult(null);
      const result = await clearDhakaDemoData(db, activeBuildingId);
      setClearResult(result);
    } catch (err: unknown) {
      console.error("Failed to clear demo data:", err);
      const message = err instanceof Error ? err.message : "Failed to clear demo data.";
      setActionError(message);
    } finally {
      setClearing(false);
    }
  };

  if (authLoading || !user || !isAuthorized) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-sky-700" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
      <Navbar />

      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 py-8 w-full space-y-6">
        {/* Page Header */}
        <div className="pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-700 text-white">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                {t("settingsTitle")}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 font-medium">
                {t("settingsSubtitle")}
              </p>
            </div>
          </div>
        </div>

        {/* Card 1: Building Details */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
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
                  {t("demoDataSubtitle")}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSeedDemoData}
                disabled={seeding || clearing}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition-all"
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
                onClick={handleClearDemoData}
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

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 font-mono space-y-1">
            <div>• Flats: 4A, 5B (tenantMoveInDate: 1761955200000), 6A</div>
            <div>
              • Tickets: demo_t1..demo_t6 (open, awaiting_approval ৳3,550, emergency ৳4,200, OTP 7314 ৳1,750, completed ৳700, Oct 15 historical ৳1,500)
            </div>
            <div>• Notices: demo_n1..demo_n3 (Tank cleaning, লিফট সার্ভিসিং নোটিশ, Service charge)</div>
          </div>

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
                  Flats: {seedResult.flatsWritten}/{seedResult.flatsTotal} • Tickets:{" "}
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
                  Cleared: {clearResult.deletedCount} • Skipped/Blocked: {clearResult.skippedCount}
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
      </main>
    </div>
  );
}
