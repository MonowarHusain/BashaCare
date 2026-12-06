/**
 * Canonical financial thresholds & domain union types shared across BashaCare Web & APIs.
 */

/** Estimates exceeding this amount (BDT) require Flat Owner or Admin approval unless emergency-overridden. */
export const APPROVAL_THRESHOLD_BDT = 2000;

/** Maximum petty cash disbursement (BDT) allowed per maintenance ticket without committee fund approval. */
export const PETTY_CASH_CAP_BDT = 500;

/** Default discount percentage applied to Base Service Charge when a flat is marked Vacant. */
export const DEFAULT_VACANT_DISCOUNT_PCT = 40;

export type UserRole = "admin" | "manager" | "owner" | "tenant";

export const ALLOWED_USER_ROLES: ReadonlySet<UserRole> = new Set<UserRole>([
  "admin",
  "manager",
  "owner",
  "tenant",
]);

export type TicketStatus =
  | "open"
  | "awaiting_approval"
  | "pending_approval"
  | "in_progress"
  | "awaiting_verification"
  | "completed"
  | "rejected";

export type BillStatus = "unpaid" | "submitted" | "paid";

export type ExpenseType =
  | "diesel"
  | "staff_salary"
  | "lift_amc"
  | "utility"
  | "other";

export type PaymentMethod = "bKash" | "Nagad" | "Rocket" | "Bank" | "Cash" | "";

export const ALLOWED_PAYMENT_METHODS: ReadonlySet<PaymentMethod> =
  new Set<PaymentMethod>(["bKash", "Nagad", "Rocket", "Bank", "Cash", ""]);
