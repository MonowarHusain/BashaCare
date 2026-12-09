import type {
  BillStatus,
  ExpenseType,
  PaymentMethod,
  ReceiptVerificationStatus,
} from "@/lib/constants";
import type { TicketRecord } from "@/lib/exportUtils";
import { calculateServiceBillTotal } from "@/lib/domainMath";

export type { PaymentMethod, ReceiptVerificationStatus };
export type Ticket = TicketRecord;
export type ServiceBillStatus = BillStatus;
export type BuildingExpenseType = ExpenseType;

export interface ServiceBill {
  id: string;
  buildingId: string;
  monthKey: string;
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

export type AuthMethod = "email" | "phone_otp";

export interface Invitation {
  id: string;
  buildingId: string;
  apartmentCode?: string;
  buildingName?: string;
  email?: string;
  phone: string;
  fullName: string;
  role: "admin" | "manager" | "owner" | "tenant";
  flatId: string;
  flatIds?: string[];
  authMethod?: AuthMethod;
  status: "pending" | "accepted" | "cancelled";
  invitedBy: string;
  createdAt: number;
  acceptedAt?: number;
}

export const computeServiceBillTotal = calculateServiceBillTotal;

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
