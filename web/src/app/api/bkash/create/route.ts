import { NextRequest, NextResponse } from "next/server";
import {
  BkashConfigError,
  createBkashPayment,
  grantBkashToken,
} from "@/lib/bkash";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import { jsonError } from "@/lib/serverAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CreateBkashBody {
  billId?: unknown;
  source?: unknown;
}

function resolvePublicOrigin(request: NextRequest): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || "")
    .trim()
    .replace(/\/+$/, "");
  if (configured) {
    if (
      configured.startsWith("http://") &&
      !configured.includes("localhost") &&
      !configured.includes("127.0.0.1")
    ) {
      return `https://${configured.slice("http://".length)}`;
    }
    return configured;
  }

  const origin = request.nextUrl.origin.replace(/\/+$/, "");
  if (
    origin.startsWith("http://") &&
    !origin.includes("localhost") &&
    !origin.includes("127.0.0.1")
  ) {
    return `https://${origin.slice("http://".length)}`;
  }
  return origin;
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return jsonError(
      401,
      "MISSING_AUTH_TOKEN",
      "Missing or invalid Authorization Bearer token."
    );
  }
  const idToken = authHeader.slice("Bearer ".length).trim();
  if (!idToken) {
    return jsonError(401, "EMPTY_AUTH_TOKEN", "Empty Bearer token.");
  }

  let body: CreateBkashBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
    }
    body = parsed as CreateBkashBody;
  } catch {
    return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
  }

  const billId = typeof body.billId === "string" ? body.billId.trim() : "";
  if (!billId || billId.length > 160) {
    return jsonError(400, "MISSING_BILL_ID", "A valid billId is required.");
  }
  const source: "web" | "android" =
    body.source === "android" ? "android" : "web";

  const adminAuth = getAdminAuth();
  const adminDb = getAdminDb();

  let callerUid = "";
  let callerEmail = "";
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    callerUid = decoded.uid;
    callerEmail = String(decoded.email || "");
  } catch {
    return jsonError(
      401,
      "INVALID_AUTH_TOKEN",
      "Unauthorized: invalid or expired Firebase ID token."
    );
  }

  const billSnap = await adminDb.collection("service_bills").doc(billId).get();
  if (!billSnap.exists) {
    return jsonError(404, "BILL_NOT_FOUND", "Service bill not found.");
  }

  const bill = (billSnap.data() || {}) as Record<string, unknown>;
  const buildingId = String(bill.buildingId || "").trim();
  const flatNumber = String(bill.flatNumber || "").trim().toUpperCase();
  const monthKey = String(bill.monthKey || "").trim();
  const totalDue = Number(bill.totalDue || 0);
  const billStatus = String(bill.status || "").trim().toLowerCase();

  if (billStatus === "paid") {
    return jsonError(
      409,
      "BILL_ALREADY_PAID",
      "This service bill is already marked Paid."
    );
  }
  if (!Number.isFinite(totalDue) || totalDue <= 0) {
    return jsonError(
      400,
      "INVALID_AMOUNT",
      "Bill totalDue must be greater than 0 BDT."
    );
  }
  if (!buildingId) {
    return jsonError(
      400,
      "INVALID_BILL",
      "Service bill is missing buildingId."
    );
  }

  const userSnap = await adminDb.collection("users").doc(callerUid).get();
  if (!userSnap.exists) {
    return jsonError(403, "CALLER_NOT_FOUND", "Caller user profile not found.");
  }
  const userData = (userSnap.data() || {}) as Record<string, unknown>;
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
      "Forbidden: you are not an approved member of this building."
    );
  }

  const roleFlags = getRoleFlags(
    membership.role as string | undefined,
    membership.isFoundingOwner as boolean | undefined
  );

  if (!roleFlags.isManagerOrAdmin) {
    const assigned = getAssignedFlats(membership).map((f) =>
      f.trim().toUpperCase()
    );
    if (!flatNumber || !assigned.includes(flatNumber)) {
      return jsonError(
        403,
        "FORBIDDEN_FLAT",
        "Forbidden: you can only pay bills assigned to your own flat."
      );
    }
  }

  const payerName = String(
    userData.fullName ||
      userData.username ||
      userData.email ||
      callerEmail ||
      `Flat ${flatNumber} Resident`
  ).trim();

  const rawPhone = String(userData.phone || "").replace(/\D/g, "");
  const payerReference =
    rawPhone.length >= 11 ? rawPhone.slice(-11) : "01700000000";

  const cleanMonth = monthKey.replace(/[^A-Za-z0-9]/g, "") || "BILL";
  const cleanFlat = flatNumber.replace(/[^A-Za-z0-9]/g, "") || "UNIT";
  const suffix = Date.now().toString().slice(-6);
  const merchantInvoiceNumber = `BC-${cleanMonth}-${cleanFlat}-${suffix}`.slice(
    0,
    45
  );

  const callbackURL = `${resolvePublicOrigin(request)}/api/bkash/callback`;

  try {
    const { idToken: bkashToken, config } = await grantBkashToken();
    const created = await createBkashPayment({
      idToken: bkashToken,
      config,
      amount: totalDue,
      merchantInvoiceNumber,
      payerReference,
      callbackURL,
    });

    await adminDb
      .collection("bkash_payment_sessions")
      .doc(created.paymentID)
      .set({
        paymentID: created.paymentID,
        billId,
        buildingId,
        flatNumber,
        monthKey,
        amount: totalDue,
        uid: callerUid,
        payerName,
        source,
        merchantInvoiceNumber,
        status: "initiated",
        createdAt: Date.now(),
      });

    return NextResponse.json(
      {
        paymentID: created.paymentID,
        bkashURL: created.bkashURL,
        sandbox: config.isSandbox,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    if (err instanceof BkashConfigError) {
      return jsonError(503, "BKASH_NOT_CONFIGURED", err.message);
    }
    const msg =
      err instanceof Error
        ? err.message
        : "Failed to initiate bKash checkout.";
    console.error("[bKash Create Error]", msg);
    return jsonError(502, "BKASH_GATEWAY_ERROR", msg);
  }
}
