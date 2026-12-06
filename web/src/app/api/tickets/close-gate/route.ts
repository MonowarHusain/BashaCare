import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { jsonError, requireBuildingRole } from "@/lib/serverAuth";

export const runtime = "nodejs";

interface CloseGateBody {
  buildingId?: unknown;
  ticketId?: unknown;
  otp?: unknown;
  receiptPhotoUrl?: unknown;
}

function isAllowedReceiptUrl(url: string): boolean {
  const clean = url.trim();
  if (!clean) return false;
  const configuredEndpoint = (process.env.IMAGEKIT_URL_ENDPOINT || "")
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
    body = (await request.json()) as CloseGateBody;
  } catch {
    return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
  }

  const buildingId = String(body.buildingId || "").trim();
  const ticketId = String(body.ticketId || "").trim();
  if (!buildingId || !ticketId) {
    return jsonError(
      400,
      "MISSING_PARAMETERS",
      "buildingId and ticketId are required."
    );
  }

  const authResult = await requireBuildingRole(request, buildingId, [
    "admin",
    "manager",
  ]);
  if (!authResult.ok) {
    return authResult.response;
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
  if (ticket.isLocked === true) {
    return jsonError(
      409,
      "TICKET_LOCKED",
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

  const enteredOtp = typeof body.otp === "string" ? body.otp.trim() : "";
  const existingOtpVerified = ticket.otpVerified === true;
  let nextOtpVerified = existingOtpVerified;

  if (enteredOtp) {
    const expectedOtp = String(ticket.completionOtp || "").trim();
    if (!expectedOtp || enteredOtp !== expectedOtp) {
      // Persist any newly uploaded receipt photo before failing on OTP mismatch
      if (incomingReceiptUrl) {
        await ticketRef.update(updates);
      }
      return jsonError(400, "INVALID_OTP", "Incorrect 4-digit OTP.");
    }
    nextOtpVerified = true;
    updates.otpVerified = true;
    updates.otpVerifiedAt = now;
  }

  const totalCost = Number(ticket.totalCost) || 0;
  const hasReceiptGate = Boolean(nextReceiptUrl) || totalCost <= 0;
  const shouldLock = nextOtpVerified && hasReceiptGate;

  let nextStatus = String(ticket.status || "awaiting_verification");
  let nextLocked = false;

  if (shouldLock) {
    nextStatus = "completed";
    nextLocked = true;
    updates.status = "completed";
    updates.isLocked = true;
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
