import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { getRoleFlags } from "@/lib/rbac";
import { jsonError, requireBuildingRole } from "@/lib/serverAuth";
import { canCallerViewTicketOtp } from "@/lib/ticketOtpPolicy";
import {
  ensureTicketSecretProvisioned,
  TICKET_SECRETS_COLLECTION,
} from "@/lib/ticketOtpServer";

export const runtime = "nodejs";

/**
 * POST /api/tickets/otp
 * Provisions or seals a 4-digit completion OTP inside server-only `ticket_secrets/{ticketId}`.
 * Does NOT echo the plaintext OTP in the response body (so Managers never learn the code).
 */
export async function POST(request: NextRequest) {
  let body: {
    ticketId?: unknown;
    buildingId?: unknown;
    initialOtp?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
  }

  const ticketId = typeof body.ticketId === "string" ? body.ticketId.trim() : "";
  if (!ticketId) {
    return jsonError(400, "MISSING_TICKET_ID", "ticketId is required.");
  }

  const adminDb = getAdminDb();
  const ticketSnap = await adminDb.collection("tickets").doc(ticketId).get();
  if (!ticketSnap.exists) {
    return jsonError(404, "TICKET_NOT_FOUND", "Maintenance ticket not found.");
  }

  const ticket = ticketSnap.data() || {};
  const buildingId = String(ticket.buildingId || body.buildingId || "").trim();
  const authResult = await requireBuildingRole(request, buildingId, [
    "admin",
    "manager",
    "owner",
    "tenant",
  ]);
  if (!authResult.ok) return authResult.response;

  const isCreator = String(ticket.createdBy || "") === authResult.caller.uid;
  const preferredOtp =
    isCreator && typeof body.initialOtp === "string" ? body.initialOtp : undefined;

  const result = await ensureTicketSecretProvisioned({
    ticketId,
    buildingId,
    flatId: String(ticket.flatId || ""),
    createdBy: String(ticket.createdBy || authResult.caller.uid),
    legacyTicketOtp: String(ticket.completionOtp || ""),
    preferredOtp,
  });

  await ticketSnap.ref.set(
    {
      otpSealed: true,
      updatedAt: Date.now(),
    },
    { merge: true }
  );

  return NextResponse.json(
    {
      sealed: true,
      ticketId,
      source: result.source,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/**
 * GET /api/tickets/otp?ticketId=...
 * Returns the 4-digit completion OTP strictly to authorized residents (`owner`/`tenant` on own flat)
 * or `admin`. Explicitly returns 403 for `manager` and unauthorized callers.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return jsonError(401, "MISSING_AUTH_TOKEN", "Missing Bearer token.");
  }

  const idToken = authHeader.slice("Bearer ".length).trim();
  if (!idToken) {
    return jsonError(401, "EMPTY_AUTH_TOKEN", "Empty Bearer token.");
  }

  const ticketId = (request.nextUrl.searchParams.get("ticketId") || "").trim();
  if (!ticketId) {
    return jsonError(400, "MISSING_TICKET_ID", "ticketId query param is required.");
  }

  let callerUid = "";
  try {
    const decoded = await getAdminAuth().verifyIdToken(idToken);
    callerUid = decoded.uid;
  } catch {
    return jsonError(401, "INVALID_AUTH_TOKEN", "Invalid or expired Firebase ID token.");
  }

  const adminDb = getAdminDb();
  const [ticketSnap, callerSnap] = await Promise.all([
    adminDb.collection("tickets").doc(ticketId).get(),
    adminDb.collection("users").doc(callerUid).get(),
  ]);

  if (!ticketSnap.exists) {
    return jsonError(404, "TICKET_NOT_FOUND", "Maintenance ticket not found.");
  }
  if (!callerSnap.exists) {
    return jsonError(403, "CALLER_NOT_FOUND", "Caller profile not found.");
  }

  const ticket = ticketSnap.data() || {};
  const buildingId = String(ticket.buildingId || "").trim();
  const userData = (callerSnap.data() || {}) as Record<string, unknown>;
  const memberships = userData.memberships as
    | Record<string, Record<string, unknown>>
    | undefined;
  const membership = memberships?.[buildingId];

  if (
    !membership ||
    String(membership.status || "").trim().toLowerCase() !== "approved"
  ) {
    return jsonError(
      403,
      "FORBIDDEN_NOT_APPROVED",
      "Forbidden: not an approved member of this building."
    );
  }

  const roleFlags = getRoleFlags(
    membership.role as string | undefined,
    membership.isFoundingOwner as boolean | undefined
  );

  // Resolve tenant move-in cutoff from membership and flat document if applicable
  let effectiveMoveInMs = Number(membership.tenantMoveInDate) || 0;
  const flatIdUpper = String(ticket.flatId || "").trim().toUpperCase();
  if (roleFlags.isTenant && flatIdUpper && flatIdUpper !== "COMMON") {
    const flatSnap = await adminDb
      .collection("flats")
      .doc(`${buildingId}_${flatIdUpper}`)
      .get();
    if (flatSnap.exists) {
      const flatMoveMs = Number(flatSnap.data()?.tenantMoveInDate) || 0;
      if (flatMoveMs > effectiveMoveInMs) effectiveMoveInMs = flatMoveMs;
    }
  }

  const authCheck = canCallerViewTicketOtp({
    role: roleFlags.normalizedRole,
    isFoundingOwner: Boolean(membership.isFoundingOwner),
    membership: membership as { flatId?: string; flatIds?: string[] },
    tenantMoveInDate: effectiveMoveInMs,
    ticket: {
      scope: ticket.scope as string | undefined,
      flatId: ticket.flatId as string | undefined,
      createdAt: Number(ticket.createdAt) || 0,
    },
  });

  if (!authCheck.allowed) {
    return jsonError(403, authCheck.code, authCheck.reason);
  }

  const secretSnap = await adminDb
    .collection(TICKET_SECRETS_COLLECTION)
    .doc(ticketId)
    .get();

  const secretOtp = secretSnap.exists
    ? String(secretSnap.data()?.completionOtp || "").trim()
    : "";

  if (secretOtp) {
    return NextResponse.json(
      { ticketId, completionOtp: secretOtp, source: "ticket_secrets" },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const legacyOtp = String(ticket.completionOtp || "").trim();
  if (legacyOtp) {
    // Seal legacy Android/pre-migration OTP into protected store without removing legacy field yet
    await ensureTicketSecretProvisioned({
      ticketId,
      buildingId,
      flatId: String(ticket.flatId || ""),
      createdBy: String(ticket.createdBy || ""),
      legacyTicketOtp: legacyOtp,
    });
    return NextResponse.json(
      { ticketId, completionOtp: legacyOtp, source: "legacy_migrated" },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  return jsonError(
    404,
    "OTP_NOT_READY",
    "Completion confirmation code has not been provisioned yet for this ticket."
  );
}
