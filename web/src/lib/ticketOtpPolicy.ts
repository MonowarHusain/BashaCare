import crypto from "crypto";
import { FlatMembershipLike, getAssignedFlats, getRoleFlags } from "@/lib/rbac";

export const MAX_TICKET_OTP_ATTEMPTS = 5;

export interface TicketOtpAuthorizationInput {
  role?: string | null;
  isFoundingOwner?: boolean | null;
  membership: FlatMembershipLike | null | undefined;
  tenantMoveInDate?: number | null;
  ticket: {
    scope?: string | null;
    flatId?: string | null;
    createdAt?: number | null;
  };
}

/**
 * Pure RBAC check governing who may view a ticket's 4-digit completion OTP:
 * - Managers MUST NEVER view confirmation codes.
 * - Common-area tickets: Building Admin only.
 * - Flat tickets: Building Admin, assigned Flat Owner, or assigned Tenant
 *   whose createdAt >= tenantMoveInDate.
 */
export function canCallerViewTicketOtp(
  input: TicketOtpAuthorizationInput
): { allowed: true } | { allowed: false; code: "MANAGER_FORBIDDEN" | "FORBIDDEN_TICKET_OTP"; reason: string } {
  const { isAdmin, isManager, isOwner, isTenant } = getRoleFlags(
    input.role,
    input.isFoundingOwner
  );

  if (isManager) {
    return {
      allowed: false,
      code: "MANAGER_FORBIDDEN",
      reason:
        "Building Managers are never permitted to view resident repair completion codes.",
    };
  }

  const tkFlatUpper = String(input.ticket.flatId || "").trim().toUpperCase();
  const isCommon =
    String(input.ticket.scope || "").trim().toLowerCase() === "common" ||
    tkFlatUpper === "COMMON" ||
    tkFlatUpper === "COMMON AREA";

  if (isAdmin) {
    return { allowed: true };
  }

  if (isCommon) {
    return {
      allowed: false,
      code: "FORBIDDEN_TICKET_OTP",
      reason: "Common-area confirmation codes are restricted to Building Admins.",
    };
  }

  const assignedFlats = getAssignedFlats(input.membership).map((f) =>
    f.trim().toUpperCase()
  );
  if (!tkFlatUpper || !assignedFlats.includes(tkFlatUpper)) {
    return {
      allowed: false,
      code: "FORBIDDEN_TICKET_OTP",
      reason: "You may only access confirmation codes for your assigned flat.",
    };
  }

  if (isTenant && !isOwner) {
    const moveInMs = Number(input.tenantMoveInDate) || 0;
    const ticketCreatedAt = Number(input.ticket.createdAt) || 0;
    if (moveInMs > 0 && ticketCreatedAt < moveInMs) {
      return {
        allowed: false,
        code: "FORBIDDEN_TICKET_OTP",
        reason: "Tenants cannot view repair records predating their move-in date.",
      };
    }
  }

  return { allowed: true };
}

export function timingSafeEqualOtp(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a || "").trim(), "utf8");
  const bufB = Buffer.from(String(b || "").trim(), "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export type OtpVerifyEvaluation =
  | { ok: true }
  | {
      ok: false;
      code: "OTP_ATTEMPTS_EXCEEDED" | "INVALID_OTP";
      httpStatus: 429 | 400;
      message: string;
      nextAttempts: number;
      remainingAttempts: number;
    };

/**
 * Pure verification + brute-force lockout evaluation for repair completion OTPs.
 */
export function evaluateTicketOtpAttempt(params: {
  expectedOtp: string;
  enteredOtp: string;
  currentAttempts: number;
  maxAttempts?: number;
}): OtpVerifyEvaluation {
  const maxAttempts = params.maxAttempts ?? MAX_TICKET_OTP_ATTEMPTS;
  const currentAttempts = Math.max(0, Number(params.currentAttempts) || 0);

  if (currentAttempts >= maxAttempts) {
    return {
      ok: false,
      code: "OTP_ATTEMPTS_EXCEEDED",
      httpStatus: 429,
      message:
        "Too many failed OTP attempts. Please ask a Building Admin to inspect and use Admin Override.",
      nextAttempts: currentAttempts,
      remainingAttempts: 0,
    };
  }

  if (!timingSafeEqualOtp(params.expectedOtp, params.enteredOtp)) {
    const nextAttempts = currentAttempts + 1;
    return {
      ok: false,
      code: "INVALID_OTP",
      httpStatus: 400,
      message: "Incorrect 4-digit OTP.",
      nextAttempts,
      remainingAttempts: Math.max(0, maxAttempts - nextAttempts),
    };
  }

  return { ok: true };
}
