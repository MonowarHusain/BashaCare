import crypto from "crypto";
import { getAdminDb } from "@/lib/firebaseAdmin";
import {
  evaluateTicketOtpAttempt,
  MAX_TICKET_OTP_ATTEMPTS,
} from "@/lib/ticketOtpPolicy";

export const TICKET_SECRETS_COLLECTION = "ticket_secrets";

export function generateFourDigitOtp(): string {
  return String(crypto.randomInt(1000, 10000));
}

export function hashTicketOtp(otp: string): string {
  return crypto.createHash("sha256").update(String(otp).trim(), "utf8").digest("hex");
}

/**
 * Ensures a protected OTP record exists in `ticket_secrets/{ticketId}` using Admin SDK.
 * Preserves any existing secret or migrates a legacy `tickets.completionOtp` when sealing.
 */
export async function ensureTicketSecretProvisioned(params: {
  ticketId: string;
  buildingId: string;
  flatId: string;
  createdBy: string;
  legacyTicketOtp?: string;
  preferredOtp?: string;
}): Promise<{ completionOtp: string; source: "existing" | "migrated" | "generated" }> {
  const adminDb = getAdminDb();
  const secretRef = adminDb.collection(TICKET_SECRETS_COLLECTION).doc(params.ticketId);
  const existingSnap = await secretRef.get();

  if (existingSnap.exists) {
    const existingOtp = String(existingSnap.data()?.completionOtp || "").trim();
    if (existingOtp) {
      return { completionOtp: existingOtp, source: "existing" };
    }
  }

  const cleanLegacy = String(params.legacyTicketOtp || "").trim();
  const cleanPreferred =
    params.preferredOtp && /^\d{4}$/.test(params.preferredOtp.trim())
      ? params.preferredOtp.trim()
      : "";

  const chosenOtp = cleanLegacy || cleanPreferred || generateFourDigitOtp();
  const now = Date.now();

  await secretRef.set(
    {
      ticketId: params.ticketId,
      buildingId: params.buildingId,
      flatId: params.flatId,
      completionOtp: chosenOtp,
      otpHash: hashTicketOtp(chosenOtp),
      attempts: 0,
      maxAttempts: MAX_TICKET_OTP_ATTEMPTS,
      createdBy: params.createdBy,
      createdAt: existingSnap.exists
        ? Number(existingSnap.data()?.createdAt) || now
        : now,
      updatedAt: now,
    },
    { merge: true }
  );

  return {
    completionOtp: chosenOtp,
    source: cleanLegacy ? "migrated" : "generated",
  };
}

/**
 * Verifies a submitted 4-digit OTP against `ticket_secrets/{ticketId}` first,
 * falling back cleanly to legacy `tickets.completionOtp` for pre-migration / offline Android tickets
 * while tracking wrong attempts server-side in `ticket_secrets/{ticketId}`.
 */
export async function verifyAndConsumeTicketOtp(params: {
  ticketId: string;
  buildingId: string;
  flatId: string;
  createdBy: string;
  enteredOtp: string;
  legacyTicketOtp?: string;
}): Promise<
  | { ok: true }
  | {
      ok: false;
      httpStatus: 400 | 429;
      code: "INVALID_OTP" | "OTP_ATTEMPTS_EXCEEDED";
      message: string;
    }
> {
  const adminDb = getAdminDb();
  const secretRef = adminDb.collection(TICKET_SECRETS_COLLECTION).doc(params.ticketId);
  const secretSnap = await secretRef.get();
  const secretData = secretSnap.exists ? secretSnap.data() || {} : {};

  const secretOtp = String(secretData.completionOtp || "").trim();
  const legacyOtp = String(params.legacyTicketOtp || "").trim();
  const expectedOtp = secretOtp || legacyOtp;

  const currentAttempts = Number(secretData.attempts) || 0;
  const maxAttempts = Number(secretData.maxAttempts) || MAX_TICKET_OTP_ATTEMPTS;

  const evaluation = evaluateTicketOtpAttempt({
    expectedOtp,
    enteredOtp: params.enteredOtp,
    currentAttempts,
    maxAttempts,
  });

  const now = Date.now();

  if (!evaluation.ok) {
    if (evaluation.code === "INVALID_OTP" && expectedOtp) {
      await secretRef.set(
        {
          ticketId: params.ticketId,
          buildingId: params.buildingId,
          flatId: params.flatId,
          ...(secretOtp ? {} : { completionOtp: expectedOtp, otpHash: hashTicketOtp(expectedOtp) }),
          attempts: evaluation.nextAttempts,
          maxAttempts,
          lastFailedAt: now,
          updatedAt: now,
        },
        { merge: true }
      );
    }

    return {
      ok: false,
      httpStatus: evaluation.httpStatus,
      code: evaluation.code,
      message: evaluation.message,
    };
  }

  await secretRef.set(
    {
      ticketId: params.ticketId,
      buildingId: params.buildingId,
      flatId: params.flatId,
      verifiedAt: now,
      attempts: 0,
      updatedAt: now,
    },
    { merge: true }
  );

  return { ok: true };
}
