/**
 * Canonical financial thresholds & domain union types shared across BashaCare Web & APIs.
 */

/** Estimates exceeding this amount (BDT) require Flat Owner or Admin approval unless emergency-overridden. */
export const APPROVAL_THRESHOLD_BDT = 2000;

/** Maximum petty cash disbursement (BDT) allowed per maintenance ticket without committee fund approval. */
export const PETTY_CASH_CAP_BDT = 500;

/** Default discount percentage applied to Base Service Charge when a flat is marked Vacant. */
export const DEFAULT_VACANT_DISCOUNT_PCT = 40;

/** Maximum issue ("Before") photos allowed per ticket (uploadable by owner, tenant, manager, or admin). */
export const MAX_ISSUE_PHOTOS_PER_TICKET = 3;

/** Maximum proof-of-work ("After") photos allowed per ticket (uploadable by manager or admin). */
export const MAX_PROOF_PHOTOS_PER_TICKET = 2;

/** Maximum vendor receipt / cash memo photos allowed per ticket. */
export const MAX_RECEIPT_PHOTOS_PER_TICKET = 2;

/** Maximum total photos allowed per ticket (3 issue + 2 proof + 2 receipts). */
export const MAX_TOTAL_PHOTOS_PER_TICKET = 7;

export type ReceiptVerificationStatus = "unverified" | "verified" | "none";

export type UserRole = "admin" | "manager" | "owner" | "tenant";

export const ALLOWED_USER_ROLES: ReadonlySet<UserRole> = new Set<UserRole>([
  "admin",
  "manager",
  "owner",
  "tenant",
]);

export type TicketClosureMethod = "otp" | "admin_override";

export type TicketStatus =
  | "open"
  | "awaiting_approval"
  | "pending_approval"
  | "in_progress"
  | "awaiting_verification"
  | "work_done"
  | "completed"
  | "closed"
  | "rejected";

export function isTicketFinalized(
  status?: string,
  isLocked?: boolean
): boolean {
  return Boolean(isLocked || status === "completed" || status === "closed");
}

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
