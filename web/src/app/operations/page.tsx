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
import { Card } from "@/components/ui/Card";
import { FinancialAmount } from "@/components/ui/FinancialAmount";
import { EmptyStateCard } from "@/components/ui/EmptyStateCard";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Button } from "@/components/ui/Button";
import DieselLogSection from "@/components/operations/DieselLogSection";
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

  const [activeTab, setActiveTab] = useState<OperationsTab>("diesel");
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

  // Tenants are strictly restricted to Preventive Maintenance Schedules once auth resolves
  useEffect(() => {
    if (!authLoading && isTenant && activeTab !== "schedules") {
      setActiveTab("schedules");
    }
  }, [authLoading, isTenant, activeTab]);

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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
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
        cls: "bg-danger/10 text-danger border-danger/30",
      };
    }
    if (days <= 14) {
      return {
        label: days === 0 ? "Due Today" : `Due in ${toLocaleDigits(days, lang)}d`,
        cls: "bg-warning/10 text-warning border-warning/30",
      };
    }
    return {
      label: `On Track (${toLocaleDigits(days, lang)}d)`,
      cls: "bg-success/10 text-success border-success/30",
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
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {availableTabs.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`min-h-touch inline-flex items-center gap-1.5 px-3.5 py-2 rounded-pill text-xs font-semibold border whitespace-nowrap transition-colors ${
                    active
                      ? "bg-primary text-on-primary border-transparent"
                      : "bg-surface-container-lowest text-fg-muted border-outline-variant hover:text-fg hover:bg-surface-container-high"
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {isManagerOrAdmin && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeTab === "diesel" && (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => setDieselDrawerOpen(true)}
                >
                  Log Diesel Refill
                </Button>
              )}

              {activeTab === "payroll" && (
                <>
                  {copyablePrevExpenses.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      leftIcon={<Copy className="w-4 h-4 text-primary" />}
                      onClick={() => setCopyPayrollConfirmOpen(true)}
                    >
                      Copy {formatMonthKeyLabel(prevMonthKey, lang)} Payroll
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    leftIcon={<Plus className="w-4 h-4" />}
                    onClick={() => setExpenseDrawerOpen(true)}
                  >
                    Log Expense
                  </Button>
                </>
              )}

              {activeTab === "schedules" && (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => setScheduleDrawerOpen(true)}
                >
                  Add Schedule
                </Button>
              )}
            </div>
          )}
        </div>

        {/* TAB 1: Generator Diesel Log */}
        {activeTab === "diesel" && !isTenant && (
          <DieselLogSection
            expenses={expenses}
            loading={loadingExpenses}
            isAdmin={isAdmin}
            lang={lang}
            onDeleteRequest={setDeleteExpenseTarget}
          />
        )}

        {/* TAB 2: Staff Payroll & Fixed Overheads */}
        {activeTab === "payroll" && !isTenant && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {monthPills.map((mk) => (
                <button
                  key={mk}
                  type="button"
                  onClick={() => setSelectedMonth(mk)}
                  className={`min-h-touch px-3.5 py-1.5 rounded-pill text-xs font-semibold border whitespace-nowrap transition-colors ${
                    selectedMonth === mk
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-outline-variant bg-surface-container-lowest text-fg-muted hover:text-fg"
                  }`}
                >
                  {formatMonthKeyLabel(mk, lang)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Card padding="md">
                <div className="text-xs font-medium text-fg-muted">Staff Salaries</div>
                <FinancialAmount amount={payrollTotals.staff} lang={lang} size="lg" className="mt-1 text-fg" />
              </Card>
              <Card padding="md">
                <div className="text-xs font-medium text-fg-muted">Lift AMC</div>
                <FinancialAmount amount={payrollTotals.liftAmc} lang={lang} size="lg" className="mt-1 text-fg" />
              </Card>
              <Card padding="md">
                <div className="text-xs font-medium text-fg-muted">
                  Common Utilities &amp; Other
                </div>
                <FinancialAmount amount={payrollTotals.utilities} lang={lang} size="lg" className="mt-1 text-fg" />
              </Card>
            </div>

            {loadingExpenses ? (
              <StatusBanner variant="loading" message="Loading fixed overheads..." />
            ) : payrollForMonth.length === 0 ? (
              <EmptyStateCard
                icon={<ReceiptText className="w-6 h-6" />}
                title={`No staff salaries or overheads for ${formatMonthKeyLabel(selectedMonth, lang)}.`}
                description="Log payroll, lift AMC, or utility overheads for this month."
              />
            ) : (
              <Card padding="none" className="overflow-hidden">
                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-outline-variant">
                  {payrollForMonth.map((item) => (
                    <div key={item.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-fg">{item.title}</div>
                          <div className="text-xs text-fg-muted">
                            {item.staffRole || item.pumpOrVendor || "—"} • {formatShortDate(item.date, lang)}
                          </div>
                        </div>
                        <FinancialAmount amount={item.amount} lang={lang} size="md" className="text-fg shrink-0" />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-pill bg-surface-container-high text-fg-muted text-[11px] font-medium capitalize">
                          {item.type.replace("_", " ")}
                        </span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleteExpenseTarget(item)}
                            aria-label="Delete expense"
                            className="min-h-touch min-w-[44px] inline-flex items-center justify-center rounded-button hover:bg-danger/10 text-fg-muted hover:text-danger transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      {item.notes && <div className="text-xs text-fg-muted">{item.notes}</div>}
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-outline-variant bg-surface-container-low text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                        <th className="py-3 px-4">Item / Staff</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Role / Vendor</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        {isAdmin && <th className="py-3 px-4 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {payrollForMonth.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-surface-container-low/60 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="font-semibold text-fg">
                              {item.title}
                            </div>
                            {item.notes && (
                              <div className="text-[11px] text-fg-muted">{item.notes}</div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-pill bg-surface-container-high text-fg-muted text-[11px] font-medium capitalize">
                              {item.type.replace("_", " ")}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-fg-muted">
                            {item.staffRole || item.pumpOrVendor || "—"}
                          </td>
                          <td className="py-3 px-4 tabular-nums text-fg-muted">
                            {formatShortDate(item.date, lang)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums font-semibold text-fg">
                            {formatTaka(item.amount, lang)}
                          </td>
                          {isAdmin && (
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setDeleteExpenseTarget(item)}
                                aria-label="Delete expense"
                                className="p-2 rounded-button hover:bg-danger/10 text-fg-muted hover:text-danger transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>
        )}

        {/* TAB 3: Preventive Maintenance Schedules */}
        {activeTab === "schedules" && (
          <div>
            {loadingSchedules ? (
              <StatusBanner variant="loading" message="Loading preventive maintenance schedules..." />
            ) : schedules.length === 0 ? (
              <EmptyStateCard
                icon={<CalendarClock className="w-6 h-6" />}
                title="No preventive maintenance schedules added yet."
                description="Add recurring water tank, lift, fire safety, or generator tasks."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {schedules.map((sched) => {
                  const countdown = getScheduleCountdown(sched.nextDueAt);
                  return (
                    <Card key={sched.id} padding="md" className="flex flex-col justify-between gap-3">
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-fg">
                              {sched.title}
                            </h3>
                            <span className="text-xs text-fg-muted capitalize">
                              {sched.category.replace("_", " ")} • Every{" "}
                              {toLocaleDigits(sched.intervalMonths, lang)} month(s)
                            </span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-pill text-[11px] font-semibold border shrink-0 tabular-nums ${countdown.cls}`}
                          >
                            {countdown.label}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs p-3 rounded-xl bg-surface-container-low border border-outline-variant">
                          <div>
                            <div className="text-[10px] text-fg-muted uppercase">Last Completed</div>
                            <div className="font-medium text-fg tabular-nums">
                              {formatShortDate(sched.lastCompletedAt, lang)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-fg-muted uppercase">Next Due</div>
                            <div className="font-semibold text-fg tabular-nums">
                              {formatShortDate(sched.nextDueAt, lang)}
                            </div>
                          </div>
                        </div>

                        {(sched.vendorName || sched.vendorPhone) && (
                          <div className="flex items-center justify-between text-xs text-fg-muted">
                            <span>Vendor: {sched.vendorName || "Assigned Vendor"}</span>
                            {sched.vendorPhone && (
                              <a
                                href={`tel:${sched.vendorPhone}`}
                                className="inline-flex items-center gap-1 text-primary font-semibold hover:underline tabular-nums"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                {sched.vendorPhone}
                              </a>
                            )}
                          </div>
                        )}
                      </div>

                      {isManagerOrAdmin && (
                        <div className="pt-2.5 border-t border-outline-variant flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                              onClick={() => setCompleteScheduleTarget(sched)}
                            >
                              Mark Completed
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              leftIcon={<Megaphone className="w-3.5 h-3.5 text-primary" />}
                              onClick={() => setNoticeScheduleTarget(sched)}
                            >
                              Post Notice
                            </Button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setDeleteScheduleTarget(sched)}
                            aria-label="Delete schedule"
                            className="min-h-touch min-w-[44px] inline-flex items-center justify-center rounded-button hover:bg-danger/10 text-fg-muted hover:text-danger transition-colors"
                            title="Delete Schedule"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </Card>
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
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-primary" />
        </div>
      }
    >
      <OperationsPageContent />
    </Suspense>
  );
}
