export type PaymentMethod = "bKash" | "Nagad" | "Rocket" | "Bank" | "Cash" | "";

export type ServiceBillStatus = "unpaid" | "submitted" | "paid";

export interface ServiceBill {
  id: string;
  buildingId: string;
  monthKey: string; // YYYY-MM e.g. "2026-12"
  flatNumber: string;
  baseCharge: number;
  wasaShare: number;
  generatorShare: number;
  otherCharge: number;
  isVacant: boolean;
  vacantDiscountPercent: number;
  totalDue: number;
  status: ServiceBillStatus;
  paymentMethod: PaymentMethod;
  trxId: string;
  paidByUid: string;
  paidByName: string;
  submittedAt: number | null;
  verifiedByUid: string;
  verifiedByName: string;
  verifiedAt: number | null;
  receiptNumber: string;
  createdAt: number;
}

export type BuildingExpenseType =
  | "diesel"
  | "staff_salary"
  | "lift_amc"
  | "utility"
  | "other";

export interface BuildingExpense {
  id: string;
  buildingId: string;
  monthKey: string; // YYYY-MM
  type: BuildingExpenseType;
  title: string;
  amount: number;
  date: number;
  dieselLiters?: number;
  generatorHours?: number;
  pumpOrVendor?: string;
  staffRole?: string;
  notes?: string;
  loggedByUid: string;
  loggedByName: string;
  createdAt: number;
}

export type MaintenanceCategory =
  | "water_tank"
  | "lift"
  | "generator"
  | "fire_safety"
  | "general";

export interface MaintenanceSchedule {
  id: string;
  buildingId: string;
  title: string;
  category: MaintenanceCategory;
  intervalMonths: number;
  lastCompletedAt: number;
  nextDueAt: number;
  vendorName?: string;
  vendorPhone?: string;
  notes?: string;
  updatedAt: number;
}

export interface CommitteeBalanceSummary {
  monthKey: string;
  totalServiceBilled: number;
  totalServiceCollected: number;
  unpaidFlatsCount: number;
  totalLockedRepairs: number;
  totalDieselCost: number;
  totalStaffAndOverheads: number;
  totalExpenses: number;
  netBalance: number;
}

export interface DigestLog {
  id: string;
  buildingId: string;
  monthKey: string;
  recipientCount: number;
  sentByUid: string;
  sentByName: string;
  sentAt: number;
  summary: CommitteeBalanceSummary;
}

/**
 * Compute monthly service bill total with optional vacant flat percentage discount
 * applied to the base service charge.
 */
export function computeServiceBillTotal(params: {
  baseCharge: number;
  wasaShare: number;
  generatorShare: number;
  otherCharge: number;
  isVacant: boolean;
  vacantDiscountPercent: number;
}): number {
  const base = Math.max(0, Number(params.baseCharge) || 0);
  const wasa = Math.max(0, Number(params.wasaShare) || 0);
  const gen = Math.max(0, Number(params.generatorShare) || 0);
  const other = Math.max(0, Number(params.otherCharge) || 0);
  const discPct = params.isVacant
    ? Math.min(100, Math.max(0, Number(params.vacantDiscountPercent) || 0))
    : 0;
  const effectiveBase = Math.round(base * (1 - discPct / 100));
  return Math.round(effectiveBase + wasa + gen + other);
}

/**
 * Format YYYY-MM month key into readable label (e.g. "Dec 2026").
 */
export function formatMonthKeyLabel(monthKey: string, lang: "en" | "bn" = "en"): string {
  const [yStr, mStr] = (monthKey || "").split("-");
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(monthIdx) || monthIdx < 0 || monthIdx > 11) {
    return monthKey;
  }
  const d = new Date(year, monthIdx, 1);
  return d.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-US", {
    month: "short",
    year: "numeric",
  });
}

/**
 * Return current YYYY-MM string plus N previous months.
 */
export function getRecentMonthKeys(count = 6, baseDate = new Date()): string[] {
  const keys: string[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    keys.push(`${yyyy}-${mm}`);
  }
  return keys;
}
