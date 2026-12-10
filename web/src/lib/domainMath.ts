import {
  APPROVAL_THRESHOLD_BDT,
  DEFAULT_VACANT_DISCOUNT_PCT,
  PETTY_CASH_CAP_BDT,
  isTicketFinalized,
} from "@/lib/constants";
import type {
  BuildingExpense,
  CommitteeBalanceSummary,
  ServiceBill,
} from "@/types/accounting";

export interface FlatMembershipLike {
  flatId?: string | null;
  flatIds?: string[] | null;
}

/**
 * Returns unique, non-empty uppercase flat identifiers assigned to a membership.
 * Falls back to `[flatId]` for backward compatibility with single-flat documents.
 */
export function getAssignedFlats(membership?: FlatMembershipLike | null): string[] {
  if (!membership) return [];
  const rawList = Array.isArray(membership.flatIds) ? membership.flatIds : [];
  const uniqueFromArray = Array.from(
    new Set(
      rawList
        .map((item) => String(item || "").trim().toUpperCase())
        .filter((item) => item.length > 0)
    )
  );
  if (uniqueFromArray.length > 0) {
    return uniqueFromArray;
  }
  const fallbackSingle = String(membership.flatId || "").trim().toUpperCase();
  return fallbackSingle ? [fallbackSingle] : [];
}

export interface ServiceBillCalculationInput {
  baseCharge: number;
  wasaShare?: number;
  generatorShare?: number;
  otherCharge?: number;
  isVacant?: boolean;
  vacantDiscountPercent?: number;
}

/**
 * Computes monthly service bill total with optional vacant-flat percentage discount
 * applied solely to the base service charge.
 */
export function calculateServiceBillTotal(params: ServiceBillCalculationInput): number {
  const base = Math.max(0, Number(params.baseCharge) || 0);
  const wasa = Math.max(0, Number(params.wasaShare) || 0);
  const gen = Math.max(0, Number(params.generatorShare) || 0);
  const other = Math.max(0, Number(params.otherCharge) || 0);
  const discPct = params.isVacant
    ? Math.min(
        100,
        Math.max(
          0,
          Number(params.vacantDiscountPercent ?? DEFAULT_VACANT_DISCOUNT_PCT) || 0
        )
      )
    : 0;
  const effectiveBase = Math.round(base * (1 - discPct / 100));
  return Math.round(effectiveBase + wasa + gen + other);
}

/**
 * Returns true if the repair cost triggers Flat Owner / Admin approval (> ৳2,000)
 * and has not been bypassed via an emergency override.
 */
export function requiresOwnerApproval(
  totalCost: number,
  isEmergencyOverride = false
): boolean {
  if (isEmergencyOverride) return false;
  return (Number(totalCost) || 0) > APPROVAL_THRESHOLD_BDT;
}

/**
 * Returns true if petty cash cost respects the strict ৳500 ceiling.
 */
export function isPettyCashWithinCap(pettyCashCost: number): boolean {
  const val = Number(pettyCashCost) || 0;
  return val >= 0 && val <= PETTY_CASH_CAP_BDT;
}

export interface DieselBurnSegment {
  deltaHrs: number;
  lPerHr: number;
}

export interface DieselBurnSummary {
  avgBurnRateLph: number;
  totalLiters: number;
  totalSpend: number;
  avgCostPerLiter: number;
  deltaById: Record<string, DieselBurnSegment | null>;
}

/**
 * Calculates generator diesel burn rate (L/hr) across chronological hour-meter entries.
 * Guards against non-positive hour deltas and division by zero.
 */
export function calculateDieselBurnRateLph(
  expenses: readonly BuildingExpense[]
): DieselBurnSummary {
  const dieselEntries = expenses.filter((e) => e.type === "diesel");
  const asc = [...dieselEntries].sort((a, b) => {
    const aH = a.generatorHours;
    const bH = b.generatorHours;
    if (a.date !== b.date) return a.date - b.date;
    if (typeof aH === "number" && typeof bH === "number") return aH - bH;
    return 0;
  });

  const deltaById: Record<string, DieselBurnSegment | null> = {};
  let prevWithHours: BuildingExpense | null = null;
  let totalBurnLiters = 0;
  let totalBurnHours = 0;

  for (const entry of asc) {
    const hasHours =
      typeof entry.generatorHours === "number" &&
      Number.isFinite(entry.generatorHours);
    if (
      hasHours &&
      prevWithHours &&
      typeof prevWithHours.generatorHours === "number"
    ) {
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

  const totalSpend = dieselEntries.reduce(
    (sum, e) => sum + (Number(e.amount) || 0),
    0
  );
  const totalLiters = dieselEntries.reduce(
    (sum, e) => sum + (Number(e.dieselLiters) || 0),
    0
  );
  const avgCostPerLiter =
    totalLiters > 0 ? Math.round(totalSpend / totalLiters) : 0;
  const avgBurnRateLph =
    totalBurnHours > 0 ? totalBurnLiters / totalBurnHours : 0;

  return {
    avgBurnRateLph,
    totalLiters,
    totalSpend,
    avgCostPerLiter,
    deltaById,
  };
}

export interface TicketLikeForMath {
  flatId?: string;
  scope?: string;
  status?: string;
  isLocked?: boolean;
  totalCost?: number;
  estimatedCost?: number;
  partsCost?: number;
  laborCost?: number;
  mozuriCost?: number;
  pettyCashCost?: number;
  createdAt?: number;
  completedAt?: number;
}

export function resolveTicketCost(ticket: TicketLikeForMath): number {
  const direct = Number(ticket.totalCost) || 0;
  if (direct > 0) return direct;
  const breakdown =
    (Number(ticket.partsCost) || 0) +
    (Number(ticket.laborCost ?? ticket.mozuriCost) || 0) +
    (Number(ticket.pettyCashCost) || 0);
  if (breakdown > 0) return breakdown;
  return Number(ticket.estimatedCost) || 0;
}

/**
 * Enforces tenant move-in cutoff privacy on flat-level tickets while keeping common-area tickets visible.
 */
export function isTicketVisibleToTenant(
  ticket: TicketLikeForMath,
  tenantMoveInDate: number
): boolean {
  const flatUpper = String(ticket.flatId || "").trim().toUpperCase();
  const isCommon =
    ticket.scope?.toLowerCase() === "common" || flatUpper === "COMMON";
  if (isCommon) return true;
  if (tenantMoveInDate > 0 && (Number(ticket.createdAt) || 0) < tenantMoveInDate) {
    return false;
  }
  return true;
}

export function calculateCommitteeCashflow(params: {
  bills: readonly ServiceBill[];
  tickets: readonly TicketLikeForMath[];
  expenses: readonly BuildingExpense[];
  monthKey?: string;
}): CommitteeBalanceSummary {
  const { bills, tickets, expenses, monthKey = "ALL" } = params;

  const totalServiceBilled = bills.reduce(
    (s, b) => s + (Number(b.totalDue) || 0),
    0
  );
  const totalServiceCollected = bills
    .filter((b) => b.status === "paid")
    .reduce((s, b) => s + (Number(b.totalDue) || 0), 0);
  const unpaidFlatsCount = bills.filter((b) => b.status !== "paid").length;

  const totalLockedRepairs = tickets
    .filter((t) => isTicketFinalized(t.status, t.isLocked))
    .reduce((s, t) => s + resolveTicketCost(t), 0);

  const totalDieselCost = expenses
    .filter((e) => e.type === "diesel")
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalStaffAndOverheads = expenses
    .filter((e) => e.type !== "diesel")
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);

  const totalExpenses =
    totalLockedRepairs + totalDieselCost + totalStaffAndOverheads;

  return {
    monthKey,
    totalServiceBilled,
    totalServiceCollected,
    unpaidFlatsCount,
    totalLockedRepairs,
    totalDieselCost,
    totalStaffAndOverheads,
    totalExpenses,
    netBalance: totalServiceCollected - totalExpenses,
  };
}
