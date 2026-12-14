import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  BkashConfigError,
  BkashGatewayError,
  clearBkashTokenCache,
  createBkashPayment,
  getBkashConfig,
  grantBkashToken,
  isBkashForceSimulator,
  isBkashSandboxMode,
  isBkashUpstreamFailure,
  resolvePublicOrigin,
} from "@/lib/bkash";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import { jsonError } from "@/lib/serverAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CreateBkashBody {
  billId?: unknown;
  source?: unknown;
  forceSimulator?: unknown;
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

  const origin = resolvePublicOrigin(request);
  const callbackURL = `${origin}/api/bkash/callback`;
  const buildingName = String(membership.buildingName || "").trim();

  // Validate environment consistency upfront even before token grant
  let isSandbox = false;
  try {
    const cfg = getBkashConfig();
    isSandbox = cfg.isSandbox && isBkashSandboxMode();
  } catch (envErr) {
    if (envErr instanceof BkashConfigError) {
      // Allow sandbox simulator fallback checks if credentials are unset ONLY in sandbox mode
      isSandbox = isBkashSandboxMode();
      if (!isSandbox) {
        return jsonError(503, "BKASH_NOT_CONFIGURED", envErr.message);
      }
    }
  }

  let useSimulator =
    isSandbox && (isBkashForceSimulator() || body.forceSimulator === true);
  let fallbackReason = "";

  if (!useSimulator) {
    try {
      let { idToken: bkashToken, config } = await grantBkashToken();
      let created;
      try {
        created = await createBkashPayment({
          idToken: bkashToken,
          config,
          amount: totalDue,
          merchantInvoiceNumber,
          payerReference,
          callbackURL,
        });
      } catch (firstCreateErr) {
        if (
          firstCreateErr instanceof BkashGatewayError &&
          firstCreateErr.httpStatus === 401
        ) {
          clearBkashTokenCache();
          const refreshed = await grantBkashToken(true);
          bkashToken = refreshed.idToken;
          config = refreshed.config;
          created = await createBkashPayment({
            idToken: bkashToken,
            config,
            amount: totalDue,
            merchantInvoiceNumber,
            payerReference,
            callbackURL,
          });
        } else {
          throw firstCreateErr;
        }
      }

      await adminDb
        .collection("bkash_payment_sessions")
        .doc(created.paymentID)
        .set(
          {
            paymentID: created.paymentID,
            billId: billId || "",
            buildingId: buildingId || "",
            buildingName: buildingName || "",
            flatNumber: flatNumber || "",
            monthKey: monthKey || "",
            amount: Number(totalDue) || 0,
            uid: callerUid || "",
            payerName: payerName || "Resident",
            source: source === "android" ? "android" : "web",
            merchantInvoiceNumber,
            mode: "live",
            status: "initiated",
            callbackURL,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
          { merge: true }
        );

      return NextResponse.json(
        {
          paymentID: created.paymentID,
          bkashURL: created.bkashURL,
          sandbox: config.isSandbox,
          mode: "live",
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    } catch (err: unknown) {
      if (isSandbox && isBkashUpstreamFailure(err)) {
        useSimulator = true;
        fallbackReason =
          err instanceof Error
            ? err.message
            : "bKash sandbox upstream unreachable";
        console.warn("[bKash Create] Auto-falling back to sandbox simulator:", {
          billId,
          fallbackReason,
        });
      } else {
        if (err instanceof BkashConfigError) {
          return jsonError(503, "BKASH_NOT_CONFIGURED", err.message);
        }
        if (err instanceof BkashGatewayError) {
          console.error("[bKash Create]", {
            billId,
            httpStatus: err.httpStatus,
            statusCode: err.statusCode,
            statusMessage: err.statusMessage,
          });
          const detail = err.statusCode
            ? `${err.statusMessage} (code ${err.statusCode})`
            : err.statusMessage;
          return jsonError(502, "BKASH_GATEWAY_ERROR", detail);
        }
        const msg =
          err instanceof Error
            ? err.message
            : "Failed to initiate bKash checkout.";
        console.error("[bKash Create Error]", { billId, msg });
        return jsonError(502, "BKASH_GATEWAY_ERROR", msg);
      }
    }
  }

  // Server-backed Sandbox Fallback Checkout (for locked wallets / upstream timeouts)
  const paymentID =
    "SIM-" + crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase();
  const simNonce = crypto.randomBytes(16).toString("hex");
  const now = Date.now();

  await adminDb
    .collection("bkash_payment_sessions")
    .doc(paymentID)
    .set(
      {
        paymentID,
        billId: billId || "",
        buildingId: buildingId || "",
        buildingName: buildingName || "",
        flatNumber: flatNumber || "",
        monthKey: monthKey || "",
        amount: Number(totalDue) || 0,
        uid: callerUid || "",
        payerName: payerName || "Resident",
        source: source === "android" ? "android" : "web",
        merchantInvoiceNumber,
        mode: "simulator",
        simNonce,
        fallbackReason: fallbackReason || "",
        status: "initiated",
        callbackURL,
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );

  const bkashURL = `${origin}/bkash-sandbox-checkout?paymentID=${encodeURIComponent(
    paymentID
  )}&simNonce=${encodeURIComponent(simNonce)}`;

  return NextResponse.json(
    {
      paymentID,
      bkashURL,
      sandbox: true,
      mode: "simulator",
      fallbackReason: fallbackReason || undefined,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
