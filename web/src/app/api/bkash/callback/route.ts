import { NextRequest, NextResponse } from "next/server";
import {
  BkashConfigError,
  executeBkashPayment,
  grantBkashToken,
  queryBkashPayment,
} from "@/lib/bkash";
import { getAdminDb } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

function redirectResult(
  origin: string,
  source: string,
  outcome: "success" | "failed" | "cancelled",
  params: Record<string, string | number | undefined> = {}
): NextResponse {
  const path = source === "android" ? "/bkash-return" : "/billing";
  const url = new URL(`${origin}${path}`);
  if (source === "android") {
    url.searchParams.set("status", outcome);
  } else {
    url.searchParams.set("bkashStatus", outcome);
  }
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && String(val).trim() !== "") {
      url.searchParams.set(key, String(val).trim());
    }
  }
  return NextResponse.redirect(url, { status: 302 });
}

export async function GET(request: NextRequest) {
  const origin = resolvePublicOrigin(request);
  const paymentID = (
    request.nextUrl.searchParams.get("paymentID") || ""
  ).trim();
  const callbackStatus = (
    request.nextUrl.searchParams.get("status") || ""
  )
    .trim()
    .toLowerCase();

  if (!paymentID) {
    return redirectResult(origin, "web", "failed", {
      message: "Missing bKash paymentID in callback.",
    });
  }

  const adminDb = getAdminDb();
  const sessionRef = adminDb.collection("bkash_payment_sessions").doc(paymentID);
  const sessionSnap = await sessionRef.get();

  if (!sessionSnap.exists) {
    return redirectResult(origin, "web", "failed", {
      message: "Payment session not found or expired.",
    });
  }

  const session = (sessionSnap.data() || {}) as Record<string, unknown>;
  const source = session.source === "android" ? "android" : "web";
  const billId = String(session.billId || "").trim();
  const flatNumber = String(session.flatNumber || "").trim();
  const monthKey = String(session.monthKey || "").trim();
  const amount = Number(session.amount || 0);
  const uid = String(session.uid || "").trim();
  const payerName = String(
    session.payerName || `Flat ${flatNumber} Resident`
  ).trim();

  if (callbackStatus !== "success") {
    const outcome = callbackStatus === "cancel" ? "cancelled" : "failed";
    await sessionRef.update({
      status: outcome,
      callbackStatus,
      updatedAt: Date.now(),
    });
    return redirectResult(origin, source, outcome, {
      billId,
      flat: flatNumber,
      amount: amount > 0 ? String(amount) : undefined,
      message:
        outcome === "cancelled"
          ? "bKash checkout was cancelled."
          : "bKash payment failed or was declined.",
    });
  }

  // Idempotency guard for duplicate browser/gateway callback hits
  if (session.status === "completed" && typeof session.trxId === "string" && session.trxId) {
    return redirectResult(origin, source, "success", {
      trxId: session.trxId,
      amount: amount > 0 ? String(amount) : undefined,
      flat: flatNumber,
      billId,
    });
  }

  try {
    const { idToken, config } = await grantBkashToken();
    let paymentResult = await executeBkashPayment({
      idToken,
      config,
      paymentID,
    });

    if (!paymentResult.ok) {
      try {
        const queried = await queryBkashPayment({
          idToken,
          config,
          paymentID,
        });
        if (queried.ok) {
          paymentResult = queried;
        } else if (!paymentResult.statusMessage && queried.statusMessage) {
          paymentResult = queried;
        }
      } catch (queryErr) {
        console.warn("[bKash Query Fallback Error]", queryErr);
      }
    }

    if (!paymentResult.ok || !paymentResult.trxID) {
      const errorMessage =
        paymentResult.statusMessage || "bKash execution did not complete.";
      await sessionRef.update({
        status: "failed",
        errorMessage,
        statusCode: paymentResult.statusCode,
        transactionStatus: paymentResult.transactionStatus,
        updatedAt: Date.now(),
      });
      return redirectResult(origin, source, "failed", {
        billId,
        flat: flatNumber,
        message: errorMessage,
      });
    }

    const now = Date.now();
    const trxID = paymentResult.trxID;
    const cleanMonth = monthKey.replace(/[^A-Za-z0-9]/g, "") || "BILL";
    const cleanFlat = flatNumber.replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "UNIT";
    const trxSuffix = trxID.slice(-4).toUpperCase();
    const fallbackReceipt = `BC-BKASH-${cleanMonth}-${cleanFlat}-${trxSuffix}`;

    const billRef = adminDb.collection("service_bills").doc(billId);
    const receiptNumber = await adminDb.runTransaction(async (tx) => {
      const billSnap = await tx.get(billRef);
      if (!billSnap.exists) {
        return fallbackReceipt;
      }
      const existingData = (billSnap.data() || {}) as Record<string, unknown>;
      const existingReceipt =
        typeof existingData.receiptNumber === "string" &&
        existingData.receiptNumber.trim()
          ? existingData.receiptNumber.trim()
          : fallbackReceipt;

      if (existingData.status === "paid" && existingData.trxId) {
        return existingReceipt;
      }

      tx.update(billRef, {
        status: "paid",
        paymentMethod: "bKash",
        trxId: trxID,
        paidByUid: uid,
        paidByName: payerName,
        submittedAt: now,
        verifiedByUid: "bkash_gateway",
        verifiedByName: "bKash Gateway (Sandbox)",
        verifiedAt: now,
        receiptNumber: existingReceipt,
      });

      return existingReceipt;
    });

    await sessionRef.update({
      status: "completed",
      trxId: trxID,
      receiptNumber,
      completedAt: now,
      updatedAt: now,
    });

    return redirectResult(origin, source, "success", {
      trxId: trxID,
      amount: amount > 0 ? String(amount) : paymentResult.amount,
      flat: flatNumber,
      billId,
    });
  } catch (err: unknown) {
    const errMsg =
      err instanceof BkashConfigError
        ? "bKash gateway is not configured."
        : err instanceof Error
        ? err.message
        : "Unexpected error verifying bKash payment.";
    console.error("[bKash Callback Error]", errMsg);
    try {
      await sessionRef.update({
        status: "failed",
        errorMessage: errMsg,
        updatedAt: Date.now(),
      });
    } catch {
      // ignore secondary log error
    }
    return redirectResult(origin, source, "failed", {
      billId,
      flat: flatNumber,
      message: errMsg,
    });
  }
}
