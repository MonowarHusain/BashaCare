"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { formatShortDate, formatTaka, toLocaleDigits } from "@/lib/formatters";
import { getRoleFlags } from "@/lib/rbac";
import {
  BuildingExpense,
  formatMonthKeyLabel,
  getRecentMonthKeys,
  MaintenanceSchedule,
} from "@/types/accounting";
import AppShell from "@/components/AppShell";
import ConfirmModal from "@/components/ConfirmModal";
import LogDieselDrawer from "@/components/operations/LogDieselDrawer";
import LogExpenseDrawer from "@/components/operations/LogExpenseDrawer";
import AddScheduleDrawer, {
  addMonthsToTimestamp,
} from "@/components/operations/AddScheduleDrawer";
import {
  CalendarClock,
  CheckCircle2,
  Copy,
  Fuel,
  Loader2,
  Megaphone,
  Phone,
  Plus,
  ReceiptText,
  Trash2,
} from "lucide-react";

type OperationsTab = "diesel" | "payroll" | "schedules";

function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = (monthKey || "").split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return monthKey;
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function OperationsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile, activeBuildingId, activeMembership, loading: authLoading, isEmailVerified } =
    useAuth();
  const { lang } = usePreferences();
  const { toast } = useToast();

  const { isAdmin, isTenant, isManagerOrAdmin } = getRoleFlags(
    activeMembership?.role || profile?.role,
    activeMembership?.isFoundingOwner
  );

  const [activeTab, setActiveTab] = useState<OperationsTab>(isTenant ? "schedules" : "diesel");
  const defaultMonthKey = useMemo(() => getRecentMonthKeys(1)[0], []);
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonthKey);

  const [expenses, setExpenses] = useState<BuildingExpense[]>([]);
  const [schedules, setSchedules] = useState<MaintenanceSchedule[]>([]);
  const [loadingExpenses, setLoadingExpenses] = useState(true);
  const [loadingSchedules, setLoadingSchedules] = useState(true);

  const [dieselDrawerOpen, setDieselDrawerOpen] = useState(false);
  const [expenseDrawerOpen, setExpenseDrawerOpen] = useState(false);
  const [scheduleDrawerOpen, setScheduleDrawerOpen] = useState(false);

  const [deleteExpenseTarget, setDeleteExpenseTarget] = useState<BuildingExpense | null>(null);
  const [deleteScheduleTarget, setDeleteScheduleTarget] = useState<MaintenanceSchedule | null>(null);
  const [completeScheduleTarget, setCompleteScheduleTarget] =
    useState<MaintenanceSchedule | null>(null);
  const [noticeScheduleTarget, setNoticeScheduleTarget] =
    useState<MaintenanceSchedule | null>(null);
  const [copyPayrollConfirmOpen, setCopyPayrollConfirmOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Tenants are strictly restricted to Preventive Maintenance Schedules
  useEffect(() => {
    if (isTenant && activeTab !== "schedules") {
      setActiveTab("schedules");
    }
  }, [isTenant, activeTab]);

  // Deep link ?log=diesel
  useEffect(() => {
    if (searchParams.get("log") === "diesel" && isManagerOrAdmin && !authLoading) {
      setActiveTab("diesel");
      setDieselDrawerOpen(true);
    }
  }, [searchParams, isManagerOrAdmin, authLoading]);

  // Auth Guard
  useEffect(() => {
    if (!authLoading) {
      if (!user) router.push("/login");
      else if (!isEmailVerified) router.push("/verify-email");
      else if (profile?.mustChangePassword) router.push("/complete-profile");
      else if (!activeMembership || activeMembership.status !== "approved") {
        router.push("/onboarding");
      }
    }
  }, [user, profile?.mustChangePassword, authLoading, isEmailVerified, activeMembership, router]);

  // Subscribe to building_expenses (Admin / Manager / Owner only; strictly skip for Tenant)
  useEffect(() => {
    if (
      !activeBuildingId ||
      !user ||
      !activeMembership ||
      activeMembership.status !== "approved" ||
      isTenant
    ) {
      setExpenses([]);
      setLoadingExpenses(false);
      return;
    }

    setLoadingExpenses(true);
    const unsub = onSnapshot(
      query(collection(db, "building_expenses"), where("buildingId", "==", activeBuildingId)),
      (snap) => {
        const list: BuildingExpense[] = [];
        snap.forEach((d) => {
          const data = d.data() as BuildingExpense;
          list.push({
            ...data,
            id: d.id,
            amount: Number(data.amount) || 0,
            dieselLiters: data.dieselLiters != null ? Number(data.dieselLiters) : undefined,
            generatorHours: data.generatorHours != null ? Number(data.generatorHours) : undefined,
          });
        });
        list.sort((a, b) => b.date - a.date);
        setExpenses(list);
        setLoadingExpenses(false);
      },
      (err) => {
        console.error("Failed to subscribe to building_expenses:", err);
        setLoadingExpenses(false);
      }
    );

    return () => unsub();
  }, [activeBuildingId, user, activeMembership, isTenant]);

  // Subscribe to maintenance_schedules (All approved members)
  useEffect(() => {
    if (!activeBuildingId || !user || !activeMembership || activeMembership.status !== "approved") {
      setSchedules([]);
      setLoadingSchedules(false);
      return;
    }

    setLoadingSchedules(true);
    const unsub = onSnapshot(
      query(collection(db, "maintenance_schedules"), where("buildingId", "==", activeBuildingId)),
      (snap) => {
        const list: MaintenanceSchedule[] = [];
        snap.forEach((d) => {
          const data = d.data() as MaintenanceSchedule;
          list.push({
            ...data,
            id: d.id,
            intervalMonths: Number(data.intervalMonths) || 1,
            lastCompletedAt: Number(data.lastCompletedAt) || 0,
            nextDueAt: Number(data.nextDueAt) || 0,
          });
        });
        list.sort((a, b) => a.nextDueAt - b.nextDueAt);
        setSchedules(list);
        setLoadingSchedules(false);
      },
      (err) => {
        console.error("Failed to subscribe to maintenance_schedules:", err);
        setLoadingSchedules(false);
      }
    );

    return () => unsub();
  }, [activeBuildingId, user, activeMembership]);

  // Diesel Calculations & Consecutive Burn Rate
  const dieselLogsDesc = useMemo(
    () => expenses.filter((e) => e.type === "diesel").sort((a, b) => b.date - a.date),
    [expenses]
  );

  const dieselDerived = useMemo(() => {
    const asc = [...dieselLogsDesc].sort((a, b) => a.date - b.date);
    const deltaById: Record<string, { deltaHrs: number; lPerHr: number } | null> = {};

    let prevWithHours: BuildingExpense | null = null;
    let totalBurnLiters = 0;
    let totalBurnHours = 0;

    for (const entry of asc) {
      const hasHours =
        typeof entry.generatorHours === "number" && Number.isFinite(entry.generatorHours);
      if (hasHours && prevWithHours && prevWithHours.generatorHours !== undefined) {
        const deltaHrs = entry.generatorHours! - prevWithHours.generatorHours;
        const liters = Number(entry.dieselLiters) || 0;
        if (deltaHrs > 0 && liters > 0) {
          deltaById[entry.id] = { deltaHrs, lPerHr: liters / deltaHrs };
          totalBurnLiters += liters;
          totalBurnHours += deltaHrs;
        } else {
          deltaById[entry.id] = null;
        }
      } else {
        deltaById[entry.id] = null;
      }
      if (hasHours) {
        prevWithHours = entry;
      }
    }

    const totalSpend = dieselLogsDesc.reduce((s, e) => s + e.amount, 0);
    const totalLiters = dieselLogsDesc.reduce((s, e) => s + (e.dieselLiters || 0), 0);
    const avgCostPerLiter = totalLiters > 0 ? Math.round(totalSpend / totalLiters) : 0;
    const avgBurnRate = totalBurnHours > 0 ? totalBurnLiters / totalBurnHours : 0;

    return { deltaById, totalSpend, totalLiters, avgCostPerLiter, avgBurnRate };
  }, [dieselLogsDesc]);

  // Month Pills & Payroll Expenses
  const monthPills = useMemo(() => {
    const set = new Set<string>(getRecentMonthKeys(4));
    for (const e of expenses) {
      if (e.type !== "diesel" && e.monthKey) set.add(e.monthKey);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [expenses]);

  const payrollForMonth = useMemo(
    () => expenses.filter((e) => e.type !== "diesel" && e.monthKey === selectedMonth),
    [expenses, selectedMonth]
  );

  const payrollTotals = useMemo(() => {
    let staff = 0;
    let liftAmc = 0;
    let utilities = 0;
    for (const e of payrollForMonth) {
      if (e.type === "staff_salary") staff += e.amount;
      else if (e.type === "lift_amc") liftAmc += e.amount;
      else utilities += e.amount;
    }
    return { staff, liftAmc, utilities };
  }, [payrollForMonth]);

  const prevMonthKey = useMemo(() => getPreviousMonthKey(selectedMonth), [selectedMonth]);

  const copyablePrevExpenses = useMemo(() => {
    const existingTitles = new Set(payrollForMonth.map((e) => e.title.trim().toLowerCase()));
    return expenses.filter(
      (e) =>
        e.monthKey === prevMonthKey &&
        (e.type === "staff_salary" || e.type === "lift_amc") &&
        !existingTitles.has(e.title.trim().toLowerCase())
    );
  }, [expenses, prevMonthKey, payrollForMonth]);

  const handleCopyPreviousPayroll = async () => {
    if (!user || !activeBuildingId || !isManagerOrAdmin || copyablePrevExpenses.length === 0) {
      setCopyPayrollConfirmOpen(false);
      return;
    }
    try {
      setActionLoading(true);
      const batch = writeBatch(db);
      const now = Date.now();
      const targetDate =
        new Date(`${selectedMonth}-05T12:00:00+06:00`).getTime() || now;

      for (const item of copyablePrevExpenses) {
        const ref = doc(collection(db, "building_expenses"));
        const payload: BuildingExpense = {
          id: ref.id,
          buildingId: activeBuildingId,
          monthKey: selectedMonth,
          type: item.type,
          title: item.title,
          amount: item.amount,
          date: targetDate,
          ...(item.staffRole ? { staffRole: item.staffRole } : {}),
          ...(item.pumpOrVendor ? { pumpOrVendor: item.pumpOrVendor } : {}),
          ...(item.notes ? { notes: item.notes } : {}),
          loggedByUid: user.uid,
          loggedByName:
            profile?.fullName || user.displayName || profile?.username || "Committee",
          createdAt: now,
        };
        batch.set(ref, payload);
      }

      await batch.commit();
      toast.success(
        `Copied ${copyablePrevExpenses.length} recurring item(s) into ${formatMonthKeyLabel(
          selectedMonth,
          lang
        )}.`
      );
      setCopyPayrollConfirmOpen(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to copy previous month payroll.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteExpense = async () => {
    if (!isAdmin || !deleteExpenseTarget) return;
    try {
      setActionLoading(true);
      await deleteDoc(doc(db, "building_expenses", deleteExpenseTarget.id));
      toast.success("Expense deleted.");
      setDeleteExpenseTarget(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to delete expense.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCompleteSchedule = async () => {
    if (!isManagerOrAdmin || !completeScheduleTarget) return;
    try {
      setActionLoading(true);
      const now = Date.now();
      const nextDue = addMonthsToTimestamp(now, completeScheduleTarget.intervalMonths);
      await updateDoc(doc(db, "maintenance_schedules", completeScheduleTarget.id), {
        lastCompletedAt: now,
        nextDueAt: nextDue,
        updatedAt: now,
      });
      toast.success(
        `${completeScheduleTarget.title} marked completed! Next due: ${formatShortDate(nextDue, lang)}`
      );
      setCompleteScheduleTarget(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update schedule.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteSchedule = async () => {
    if (!isManagerOrAdmin || !deleteScheduleTarget) return;
    try {
      setActionLoading(true);
      await deleteDoc(doc(db, "maintenance_schedules", deleteScheduleTarget.id));
      toast.success("Maintenance schedule removed.");
      setDeleteScheduleTarget(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to delete schedule.");
    } finally {
      setActionLoading(false);
    }
  };

  const handlePostNoticeForSchedule = async () => {
    if (!user || !activeBuildingId || !isManagerOrAdmin || !noticeScheduleTarget) return;
    try {
      setActionLoading(true);
      const ref = doc(collection(db, "notices"));
      const dueStr = formatShortDate(noticeScheduleTarget.nextDueAt, "en");
      const titleText = `Scheduled ${noticeScheduleTarget.title}`;
      const bodyText = `Dear residents, preventive maintenance for "${noticeScheduleTarget.title}" is scheduled around ${dueStr}.${
        noticeScheduleTarget.category === "water_tank"
          ? " Please store sufficient water in advance as the main pump/supply may be paused temporarily."
          : ""
      }${noticeScheduleTarget.vendorName ? `\nVendor: ${noticeScheduleTarget.vendorName}` : ""}`;

      await setDoc(ref, {
        id: ref.id,
        buildingId: activeBuildingId,
        title: titleText,
        body: bodyText,
        priority: "urgent",
        category:
          noticeScheduleTarget.category === "water_tank" ? "Water/Utility" : "Maintenance",
        createdBy: user.uid,
        createdAt: Date.now(),
      });
      toast.success("Urgent resident notice published to Notice Board.");
      setNoticeScheduleTarget(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to publish notice.");
    } finally {
      setActionLoading(false);
    }
  };

  if (
    authLoading ||
    !user ||
    !isEmailVerified ||
    profile?.mustChangePassword ||
    !activeMembership ||
    activeMembership.status !== "approved"
  ) {
    return (
      <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#007AFF]" />
      </div>
    );
  }

  const userName = profile?.fullName || user.displayName || profile?.username || "Committee";

  const availableTabs: { key: OperationsTab; label: string; icon: React.ReactNode }[] = [
    ...(!isTenant
      ? [
          {
            key: "diesel" as const,
            label: lang === "bn" ? "জেনারেটর ডিজেল" : "Generator Diesel Log",
            icon: <Fuel className="w-3.5 h-3.5" />,
          },
          {
            key: "payroll" as const,
            label: lang === "bn" ? "বেতন ও স্থায়ী খরচ" : "Staff Payroll & Overheads",
            icon: <ReceiptText className="w-3.5 h-3.5" />,
          },
        ]
      : []),
    {
      key: "schedules" as const,
      label: lang === "bn" ? "রক্ষণাবেক্ষণ সময়সূচি" : "Preventive Schedules",
      icon: <CalendarClock className="w-3.5 h-3.5" />,
    },
  ];

  const getScheduleCountdown = (nextDueAt: number) => {
    const days = Math.ceil((nextDueAt - Date.now()) / (24 * 60 * 60 * 1000));
    if (days < 0) {
      return {
        label: `Overdue ${toLocaleDigits(Math.abs(days), lang)}d`,
        cls: "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/25",
      };
    }
    if (days <= 14) {
      return {
        label: days === 0 ? "Due Today" : `Due in ${toLocaleDigits(days, lang)}d`,
        cls: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25",
      };
    }
    return {
      label: `On Track (${toLocaleDigits(days, lang)}d)`,
      cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
    };
  };

  return (
    <AppShell
      title={lang === "bn" ? "ভবন পরিচালনা ও রক্ষণাবেক্ষণ" : "Building Operations"}
      subtitle={
        isTenant
          ? "Preventive maintenance calendar & scheduled utility services"
          : "Generator diesel burn tracking, staff payroll & preventive maintenance"
      }
    >
      <div className="space-y-5">
        {/* Tabs + Primary Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {availableTabs.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
                    active
                      ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent"
                      : "bg-white dark:bg-[#141417] text-zinc-600 dark:text-zinc-300 border-black/[0.08] dark:border-white/[0.08] hover:bg-zinc-50 dark:hover:bg-white/[0.04]"
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {isManagerOrAdmin && (
            <div className="flex items-center gap-2 shrink-0">
              {activeTab === "diesel" && (
                <button
                  type="button"
                  onClick={() => setDieselDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  <span>Log Diesel Refill</span>
                </button>
              )}

              {activeTab === "payroll" && (
                <>
                  {copyablePrevExpenses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCopyPayrollConfirmOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#141417] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.04] text-xs font-medium"
                    >
                      <Copy className="w-3.5 h-3.5 text-[#007AFF]" />
                      <span>Copy {formatMonthKeyLabel(prevMonthKey, lang)} Payroll</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setExpenseDrawerOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Log Expense</span>
                  </button>
                </>
              )}

              {activeTab === "schedules" && (
                <button
                  type="button"
                  onClick={() => setScheduleDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Schedule</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* TAB 1: Generator Diesel Log */}
        {activeTab === "diesel" && !isTenant && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
                <div className="text-[11px] font-medium text-zinc-500">Total Diesel Spend</div>
                <div className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tabular-nums mt-1">
                  {formatTaka(dieselDerived.totalSpend, lang)}
                </div>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
                <div className="text-[11px] font-medium text-zinc-500">Total Liters Purchased</div>
                <div className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tabular-nums mt-1">
                  {toLocaleDigits(dieselDerived.totalLiters.toFixed(1).replace(/\.0$/, ""), lang)} L
                </div>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
                <div className="text-[11px] font-medium text-zinc-500">Avg Cost / Liter</div>
                <div className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tabular-nums mt-1">
                  {dieselDerived.avgCostPerLiter > 0
                    ? `${formatTaka(dieselDerived.avgCostPerLiter, lang)}/L`
                    : "—"}
                </div>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
                <div className="text-[11px] font-medium text-zinc-500">Avg Fuel Burn</div>
                <div className="text-xl font-bold text-[#007AFF] tabular-nums mt-1">
                  {dieselDerived.avgBurnRate > 0
                    ? `${dieselDerived.avgBurnRate.toFixed(2)} L/hr`
                    : "—"}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden">
              {loadingExpenses ? (
                <div className="p-8 text-center text-xs text-zinc-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#007AFF] mb-2" />
                  <span>Loading generator diesel logs...</span>
                </div>
              ) : dieselLogsDesc.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <Fuel className="w-7 h-7 text-zinc-400 mx-auto" />
                  <div className="text-xs font-medium text-zinc-500">
                    No diesel refills logged yet.
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-black/[0.08] dark:border-white/[0.08] bg-[#FBFBFD] dark:bg-[#18181C] text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-4">Pump / Vendor</th>
                        <th className="py-2.5 px-4 text-right">Liters</th>
                        <th className="py-2.5 px-4 text-right">Hour-Meter</th>
                        <th className="py-2.5 px-4 text-right">Burn Rate</th>
                        <th className="py-2.5 px-4 text-right">Cost</th>
                        {isAdmin && <th className="py-2.5 px-4 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                      {dieselLogsDesc.map((entry) => {
                        const burn = dieselDerived.deltaById[entry.id];
                        return (
                          <tr
                            key={entry.id}
                            className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                          >
                            <td className="py-3 px-4 tabular-nums font-medium text-zinc-900 dark:text-zinc-100">
                              {formatShortDate(entry.date, lang)}
                              <div className="text-[11px] text-zinc-400">
                                By {entry.loggedByName}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-zinc-800 dark:text-zinc-200">
                                {entry.pumpOrVendor || "Fuel Station"}
                              </div>
                              {entry.notes && (
                                <div className="text-[11px] text-zinc-400">{entry.notes}</div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums font-semibold">
                              {toLocaleDigits(entry.dieselLiters || 0, lang)} L
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums font-mono text-zinc-700 dark:text-zinc-300">
                              {entry.generatorHours != null ? `${entry.generatorHours}h` : "—"}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums">
                              {burn ? (
                                <span className="px-2 py-0.5 rounded bg-[#007AFF]/10 text-[#007AFF] text-[11px] font-medium">
                                  {burn.lPerHr.toFixed(2)} L/hr ({burn.deltaHrs}h)
                                </span>
                              ) : (
                                <span className="text-zinc-400">Baseline</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums font-semibold text-zinc-900 dark:text-zinc-50">
                              {formatTaka(entry.amount, lang)}
                            </td>
                            {isAdmin && (
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => setDeleteExpenseTarget(entry)}
                                  className="p-1.5 rounded hover:bg-red-500/10 text-zinc-400 hover:text-red-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Staff Payroll & Fixed Overheads */}
        {activeTab === "payroll" && !isTenant && (
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {monthPills.map((mk) => (
                <button
                  key={mk}
                  type="button"
                  onClick={() => setSelectedMonth(mk)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap ${
                    selectedMonth === mk
                      ? "border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF] dark:text-[#0A84FF]"
                      : "border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#141417] text-zinc-600 dark:text-zinc-300"
                  }`}
                >
                  {formatMonthKeyLabel(mk, lang)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
                <div className="text-[11px] font-medium text-zinc-500">Staff Salaries</div>
                <div className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tabular-nums mt-1">
                  {formatTaka(payrollTotals.staff, lang)}
                </div>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
                <div className="text-[11px] font-medium text-zinc-500">Lift AMC</div>
                <div className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tabular-nums mt-1">
                  {formatTaka(payrollTotals.liftAmc, lang)}
                </div>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4">
                <div className="text-[11px] font-medium text-zinc-500">
                  Common Utilities &amp; Other
                </div>
                <div className="text-xl font-bold text-zinc-900 dark:text-zinc-50 tabular-nums mt-1">
                  {formatTaka(payrollTotals.utilities, lang)}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] overflow-hidden">
              {loadingExpenses ? (
                <div className="p-8 text-center text-xs text-zinc-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#007AFF] mb-2" />
                  <span>Loading fixed overheads...</span>
                </div>
              ) : payrollForMonth.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <ReceiptText className="w-7 h-7 text-zinc-400 mx-auto" />
                  <div className="text-xs font-medium text-zinc-500">
                    No staff salaries or fixed overheads logged for{" "}
                    {formatMonthKeyLabel(selectedMonth, lang)}.
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-black/[0.08] dark:border-white/[0.08] bg-[#FBFBFD] dark:bg-[#18181C] text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        <th className="py-2.5 px-4">Item / Staff</th>
                        <th className="py-2.5 px-4">Category</th>
                        <th className="py-2.5 px-4">Role / Vendor</th>
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-4 text-right">Amount</th>
                        {isAdmin && <th className="py-2.5 px-4 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                      {payrollForMonth.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                        >
                          <td className="py-3 px-4">
                            <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {item.title}
                            </div>
                            {item.notes && (
                              <div className="text-[11px] text-zinc-400">{item.notes}</div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300 text-[11px] font-medium capitalize">
                              {item.type.replace("_", " ")}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300">
                            {item.staffRole || item.pumpOrVendor || "—"}
                          </td>
                          <td className="py-3 px-4 tabular-nums text-zinc-500">
                            {formatShortDate(item.date, lang)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums font-semibold text-zinc-900 dark:text-zinc-50">
                            {formatTaka(item.amount, lang)}
                          </td>
                          {isAdmin && (
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setDeleteExpenseTarget(item)}
                                className="p-1.5 rounded hover:bg-red-500/10 text-zinc-400 hover:text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Preventive Maintenance Schedules */}
        {activeTab === "schedules" && (
          <div>
            {loadingSchedules ? (
              <div className="p-8 text-center text-xs text-zinc-500">
                <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#007AFF] mb-2" />
                <span>Loading preventive maintenance schedules...</span>
              </div>
            ) : schedules.length === 0 ? (
              <div className="p-10 rounded-xl border border-dashed border-black/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#141417] text-center space-y-2">
                <CalendarClock className="w-7 h-7 text-zinc-400 mx-auto" />
                <div className="text-xs font-medium text-zinc-500">
                  No preventive maintenance schedules added yet.
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {schedules.map((sched) => {
                  const countdown = getScheduleCountdown(sched.nextDueAt);
                  return (
                    <div
                      key={sched.id}
                      className="rounded-xl bg-white dark:bg-[#141417] border border-black/[0.08] dark:border-white/[0.08] p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                              {sched.title}
                            </h3>
                            <span className="text-[11px] text-zinc-500 capitalize">
                              {sched.category.replace("_", " ")} • Every{" "}
                              {toLocaleDigits(sched.intervalMonths, lang)} month(s)
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 tabular-nums ${countdown.cls}`}
                          >
                            {countdown.label}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs p-2.5 rounded-lg bg-[#FBFBFD] dark:bg-[#0B0B0D] border border-black/[0.06] dark:border-white/[0.06]">
                          <div>
                            <div className="text-[10px] text-zinc-400 uppercase">Last Completed</div>
                            <div className="font-medium text-zinc-800 dark:text-zinc-200 tabular-nums">
                              {formatShortDate(sched.lastCompletedAt, lang)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-zinc-400 uppercase">Next Due</div>
                            <div className="font-semibold text-zinc-900 dark:text-zinc-50 tabular-nums">
                              {formatShortDate(sched.nextDueAt, lang)}
                            </div>
                          </div>
                        </div>

                        {(sched.vendorName || sched.vendorPhone) && (
                          <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-300">
                            <span>Vendor: {sched.vendorName || "Assigned Vendor"}</span>
                            {sched.vendorPhone && (
                              <a
                                href={`tel:${sched.vendorPhone}`}
                                className="inline-flex items-center gap-1 text-[#007AFF] hover:underline tabular-nums"
                              >
                                <Phone className="w-3 h-3" />
                                {sched.vendorPhone}
                              </a>
                            )}
                          </div>
                        )}
                      </div>

                      {isManagerOrAdmin && (
                        <div className="pt-2.5 border-t border-black/[0.06] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setCompleteScheduleTarget(sched)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Mark Completed</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setNoticeScheduleTarget(sched)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05] text-[11px] font-medium"
                            >
                              <Megaphone className="w-3 h-3 text-[#007AFF]" />
                              <span>Post Resident Notice</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setDeleteScheduleTarget(sched)}
                            className="p-1.5 rounded hover:bg-red-500/10 text-zinc-400 hover:text-red-600"
                            title="Delete Schedule"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Drawers */}
      {isManagerOrAdmin && (
        <>
          <LogDieselDrawer
            open={dieselDrawerOpen}
            onClose={() => setDieselDrawerOpen(false)}
            buildingId={activeBuildingId}
            userUid={user.uid}
            userName={userName}
          />
          <LogExpenseDrawer
            open={expenseDrawerOpen}
            onClose={() => setExpenseDrawerOpen(false)}
            buildingId={activeBuildingId}
            defaultMonthKey={selectedMonth}
            userUid={user.uid}
            userName={userName}
          />
          <AddScheduleDrawer
            open={scheduleDrawerOpen}
            onClose={() => setScheduleDrawerOpen(false)}
            buildingId={activeBuildingId}
          />
        </>
      )}

      {/* Confirmation Modals */}
      <ConfirmModal
        open={copyPayrollConfirmOpen}
        title="Copy Previous Month's Payroll?"
        description={`Duplicate ${copyablePrevExpenses.length} recurring staff salary & Lift AMC item(s) from ${formatMonthKeyLabel(
          prevMonthKey,
          lang
        )} into ${formatMonthKeyLabel(selectedMonth, lang)}?`}
        confirmLabel="Copy Recurring Items"
        loading={actionLoading}
        onConfirm={handleCopyPreviousPayroll}
        onCancel={() => setCopyPayrollConfirmOpen(false)}
      />

      <ConfirmModal
        open={Boolean(deleteExpenseTarget)}
        title="Delete Expense Entry?"
        description={
          deleteExpenseTarget
            ? `Permanently delete "${deleteExpenseTarget.title}" (${formatTaka(
                deleteExpenseTarget.amount,
                lang
              )})?`
            : ""
        }
        confirmLabel="Delete"
        destructive
        loading={actionLoading}
        onConfirm={handleDeleteExpense}
        onCancel={() => setDeleteExpenseTarget(null)}
      />

      <ConfirmModal
        open={Boolean(completeScheduleTarget)}
        title="Mark Maintenance Completed?"
        description={
          completeScheduleTarget
            ? `Mark "${completeScheduleTarget.title}" completed today and advance the next due date by ${completeScheduleTarget.intervalMonths} month(s)?`
            : ""
        }
        confirmLabel="Mark Completed"
        loading={actionLoading}
        onConfirm={handleCompleteSchedule}
        onCancel={() => setCompleteScheduleTarget(null)}
      />

      <ConfirmModal
        open={Boolean(noticeScheduleTarget)}
        title="Publish Resident Maintenance Notice?"
        description={
          noticeScheduleTarget
            ? `Post an Urgent announcement on the Notice Board alerting all residents about "${noticeScheduleTarget.title}"?`
            : ""
        }
        confirmLabel="Publish Urgent Notice"
        loading={actionLoading}
        onConfirm={handlePostNoticeForSchedule}
        onCancel={() => setNoticeScheduleTarget(null)}
      />

      <ConfirmModal
        open={Boolean(deleteScheduleTarget)}
        title="Delete Schedule?"
        description={
          deleteScheduleTarget
            ? `Remove "${deleteScheduleTarget.title}" from preventive maintenance schedules?`
            : ""
        }
        confirmLabel="Delete"
        destructive
        loading={actionLoading}
        onConfirm={handleDeleteSchedule}
        onCancel={() => setDeleteScheduleTarget(null)}
      />
    </AppShell>
  );
}

export default function OperationsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBFD] dark:bg-[#0B0B0D] flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#007AFF]" />
        </div>
      }
    >
      <OperationsPageContent />
    </Suspense>
  );
}
