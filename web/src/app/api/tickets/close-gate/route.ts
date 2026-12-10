import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isTicketFinalized } from "@/lib/constants";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { jsonError, requireBuildingRole } from "@/lib/serverAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type CloseGateMode = "mark_work_done" | "verify_otp" | "admin_override";

interface CloseGateBody {
  buildingId?: unknown;
  ticketId?: unknown;
  mode?: unknown;
  otp?: unknown;
  receiptPhotoUrl?: unknown;
  overrideReason?: unknown;
  note?: unknown;
  description?: unknown;
  waiveReceipt?: unknown;
}

function timingSafeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isAllowedReceiptUrl(url: string): boolean {
  const clean = url.trim();
  if (!clean || clean.length > 1000) return false;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== "https:") return false;
  } catch {
    return false;
  }
  const configuredEndpoint = (
    process.env.IMAGEKIT_URL_ENDPOINT ||
    process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  if (configuredEndpoint && clean.startsWith(configuredEndpoint)) {
    return true;
  }
  return clean.startsWith("https://ik.imagekit.io/");
}

export async function POST(request: NextRequest) {
  let body: CloseGateBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
    }
    body = parsed as CloseGateBody;
  } catch {
    return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
  }

  const buildingId = typeof body.buildingId === "string" ? body.buildingId.trim() : "";
  const ticketId = typeof body.ticketId === "string" ? body.ticketId.trim() : "";
  if (!buildingId || !ticketId || buildingId.length > 128 || ticketId.length > 128) {
    return jsonError(
      400,
      "MISSING_PARAMETERS",
      "Valid buildingId and ticketId are required."
    );
  }

  if (
    (typeof body.note === "string" && body.note.trim().length > 1000) ||
    (typeof body.description === "string" && body.description.trim().length > 2000)
  ) {
    return jsonError(400, "INPUT_TOO_LONG", "Note or description exceeds maximum allowed length.");
  }

  const authResult = await requireBuildingRole(request, buildingId, [
    "admin",
    "manager",
  ]);
  if (!authResult.ok) {
    return authResult.response;
  }

  const rawMode =
    typeof body.mode === "string" ? (body.mode.trim() as CloseGateMode | "") : "";
  if (
    rawMode !== "" &&
    rawMode !== "mark_work_done" &&
    rawMode !== "verify_otp" &&
    rawMode !== "admin_override"
  ) {
    return jsonError(400, "INVALID_MODE", "Unsupported closure mode.");
  }

  if (rawMode === "admin_override" && !authResult.caller.roleFlags.isAdmin) {
    return jsonError(
      403,
      "ADMIN_ONLY",
      "Forbidden: Only a Building Admin can force-close via override."
    );
  }

  const adminDb = getAdminDb();
  const ticketRef = adminDb.collection("tickets").doc(ticketId);
  const ticketSnap = await ticketRef.get();
  if (!ticketSnap.exists) {
    return jsonError(404, "TICKET_NOT_FOUND", "Ticket not found.");
  }

  const ticket = (ticketSnap.data() ?? {}) as Record<string, unknown>;
  if (String(ticket.buildingId || "").trim() !== buildingId) {
    return jsonError(
      403,
      "FORBIDDEN_BUILDING",
      "Ticket does not belong to this building."
    );
  }
  if (
    isTicketFinalized(
      typeof ticket.status === "string" ? ticket.status : undefined,
      ticket.isLocked === true
    )
  ) {
    return jsonError(
      409,
      "TICKET_ALREADY_LOCKED",
      "This ticket is already permanently locked."
    );
  }

  const incomingReceiptUrl =
    typeof body.receiptPhotoUrl === "string" ? body.receiptPhotoUrl.trim() : "";
  if (incomingReceiptUrl && !isAllowedReceiptUrl(incomingReceiptUrl)) {
    return jsonError(
      400,
      "INVALID_RECEIPT_URL",
      "Receipt photo URL must be a valid ImageKit URL."
    );
  }

  const now = Date.now();
  const updates: Record<string, unknown> = { updatedAt: now };

  const existingReceiptUrl =
    typeof ticket.receiptPhotoUrl === "string"
      ? ticket.receiptPhotoUrl.trim()
      : "";
  const nextReceiptUrl = incomingReceiptUrl || existingReceiptUrl;
  let nextReceiptVerificationStatus: "unverified" | "verified" | "none" =
    ticket.receiptVerificationStatus === "verified" ||
    ticket.receiptVerificationStatus === "unverified" ||
    ticket.receiptVerificationStatus === "none"
      ? ticket.receiptVerificationStatus
      : nextReceiptUrl
      ? "unverified"
      : "none";

  if (incomingReceiptUrl) {
    updates.receiptPhotoUrl = incomingReceiptUrl;
    updates.receiptUploadedAt = now;
    updates.receiptVerificationStatus = "unverified";
    nextReceiptVerificationStatus = "unverified";
  }

  const totalCost = Number(ticket.totalCost) || 0;
  const enteredOtp = typeof body.otp === "string" ? body.otp.trim() : "";
  if (enteredOtp.length > 16) {
    return jsonError(400, "INVALID_OTP", "OTP format is invalid.");
  }
  const existingOtpVerified = ticket.otpVerified === true;

  // Mode 1: Non-blocking work_done handoff without locking or requiring OTP
  if (rawMode === "mark_work_done") {
    updates.status = "work_done";
    updates.workDoneAt = now;
    updates.workDoneBy = authResult.caller.uid;
    updates.isLocked = false;
    await ticketRef.update(updates);

    return NextResponse.json({
      status: "work_done",
      isLocked: false,
      otpVerified: existingOtpVerified,
      receiptPhotoUrl: nextReceiptUrl || null,
      receiptVerificationStatus: nextReceiptVerificationStatus,
      workDoneAt: now,
      workDoneBy: authResult.caller.uid,
    });
  }

  // Mode 3: Admin Override Force-Close (audited)
  if (rawMode === "admin_override") {
    const overrideReason =
      typeof body.overrideReason === "string" ? body.overrideReason.trim() : "";
    if (overrideReason.length < 4) {
      return jsonError(
        400,
        "OVERRIDE_REASON_REQUIRED",
        "Override reason must be at least 4 characters."
      );
    }
    if (overrideReason.length > 500) {
      return jsonError(
        400,
        "OVERRIDE_REASON_TOO_LONG",
        "Override reason must be 500 characters or fewer."
      );
    }

    const waiveReceipt = body.waiveReceipt === true;
    if (totalCost > 0 && !nextReceiptUrl && !waiveReceipt) {
      return jsonError(
        400,
        "RECEIPT_REQUIRED",
        "Vendor receipt photo is required when total cost exceeds ৳0 unless waived."
      );
    }

    updates.status = "closed";
    updates.isLocked = true;
    updates.closureMethod = "admin_override";
    updates.overrideReason = overrideReason;
    updates.waiveReceipt = waiveReceipt;
    updates.closedAt = now;
    updates.closedBy = authResult.caller.uid;
    updates.completedAt = now;
    if (!nextReceiptUrl) {
      nextReceiptVerificationStatus = "none";
      updates.receiptVerificationStatus = "none";
    }

    await ticketRef.update(updates);

    return NextResponse.json({
      status: "closed",
      isLocked: true,
      closureMethod: "admin_override",
      overrideReason,
      waiveReceipt,
      closedAt: now,
      closedBy: authResult.caller.uid,
      otpVerified: existingOtpVerified,
      receiptPhotoUrl: nextReceiptUrl || null,
      receiptVerificationStatus: nextReceiptVerificationStatus,
    });
  }

  // Mode 2: Standard in-app 4-digit OTP verification closure
  if (rawMode === "verify_otp") {
    if (totalCost > 0 && !nextReceiptUrl) {
      return jsonError(
        400,
        "RECEIPT_REQUIRED",
        "Vendor receipt photo is required before closing when total cost exceeds ৳0."
      );
    }

    const expectedOtp = String(ticket.completionOtp || "").trim();
    if (!enteredOtp || !expectedOtp || !timingSafeEqualText(enteredOtp, expectedOtp)) {
      if (incomingReceiptUrl) {
        await ticketRef.update(updates);
      }
      return jsonError(400, "INVALID_OTP", "Incorrect 4-digit OTP.");
    }

    updates.otpVerified = true;
    updates.otpVerifiedAt = now;
    updates.status = "closed";
    updates.isLocked = true;
    updates.closureMethod = "otp";
    updates.closedAt = now;
    updates.closedBy = authResult.caller.uid;
    updates.completedAt = now;
    if (totalCost <= 0 && !nextReceiptUrl) {
      nextReceiptVerificationStatus = "none";
      updates.receiptVerificationStatus = "none";
    }

    await ticketRef.update(updates);

    return NextResponse.json({
      status: "closed",
      isLocked: true,
      closureMethod: "otp",
      closedAt: now,
      closedBy: authResult.caller.uid,
      otpVerified: true,
      receiptPhotoUrl: nextReceiptUrl || null,
      receiptVerificationStatus: nextReceiptVerificationStatus,
    });
  }

  // Receipt-only or legacy dual-gate call when `mode` is omitted
  let nextOtpVerified = existingOtpVerified;
  if (enteredOtp) {
    const expectedOtp = String(ticket.completionOtp || "").trim();
    if (!expectedOtp || !timingSafeEqualText(enteredOtp, expectedOtp)) {
      if (incomingReceiptUrl) {
        await ticketRef.update(updates);
      }
      return jsonError(400, "INVALID_OTP", "Incorrect 4-digit OTP.");
    }
    nextOtpVerified = true;
    updates.otpVerified = true;
    updates.otpVerifiedAt = now;
  }

  const hasReceiptGate = Boolean(nextReceiptUrl) || totalCost <= 0;
  const shouldLock = nextOtpVerified && hasReceiptGate;

  let nextStatus = String(ticket.status || "awaiting_verification");
  let nextLocked = false;

  if (shouldLock) {
    nextStatus = "closed";
    nextLocked = true;
    updates.status = "closed";
    updates.isLocked = true;
    updates.closureMethod = "otp";
    updates.closedAt = now;
    updates.closedBy = authResult.caller.uid;
    updates.completedAt = now;
    if (totalCost <= 0 && !nextReceiptUrl) {
      nextReceiptVerificationStatus = "none";
      updates.receiptVerificationStatus = "none";
    }
  } else {
    updates.isLocked = false;
  }

  await ticketRef.update(updates);

  return NextResponse.json({
    status: nextStatus,
    isLocked: nextLocked,
    otpVerified: nextOtpVerified,
    receiptPhotoUrl: nextReceiptUrl || null,
    receiptVerificationStatus: nextReceiptVerificationStatus,
  });
}
