import { NextRequest, NextResponse } from "next/server";
import { getAssignedFlats } from "@/lib/domainMath";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { jsonError, requireBuildingRole } from "@/lib/serverAuth";

export const runtime = "nodejs";

interface VerifyReceiptBody {
  buildingId?: unknown;
  ticketId?: unknown;
}

export async function POST(request: NextRequest) {
  let body: VerifyReceiptBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
    }
    body = parsed as VerifyReceiptBody;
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

  // Strictly block managers from self-verifying receipts
  const authResult = await requireBuildingRole(request, buildingId, [
    "admin",
    "owner",
    "tenant",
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

  if (!authResult.caller.roleFlags.isAdmin) {
    const ticketFlat = String(ticket.flatId || "")
      .trim()
      .toUpperCase();
    const assignedFlats = getAssignedFlats(authResult.caller.membership);
    if (!ticketFlat || !assignedFlats.includes(ticketFlat)) {
      return jsonError(
        403,
        "FORBIDDEN_FLAT",
        "Owners and tenants may only verify receipts for their own assigned flat."
      );
    }
  }

  const receiptList = Array.isArray(ticket.receiptPhotoUrls)
    ? ticket.receiptPhotoUrls
        .map((u) => String(u || "").trim())
        .filter(Boolean)
    : [];
  const receiptPhotoUrl =
    receiptList[0] ||
    (typeof ticket.receiptPhotoUrl === "string"
      ? ticket.receiptPhotoUrl.trim()
      : "");
  if (!receiptPhotoUrl) {
    return jsonError(
      400,
      "MISSING_RECEIPT",
      "Cannot verify receipt before a receipt photo has been uploaded."
    );
  }

  const verifiedAt = Date.now();
  const verifiedByName =
    authResult.caller.displayName || authResult.caller.email || "Verified Member";

  await ticketRef.update({
    receiptVerificationStatus: "verified",
    receiptVerifiedByUid: authResult.caller.uid,
    receiptVerifiedByName: verifiedByName,
    receiptVerifiedAt: verifiedAt,
    updatedAt: verifiedAt,
  });

  return NextResponse.json({
    receiptVerificationStatus: "verified",
    verifiedByName,
    verifiedAt,
  });
}
