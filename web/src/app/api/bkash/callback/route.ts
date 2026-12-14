import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  BkashConfigError,
  BkashGatewayError,
  type BkashPaymentStatusResult,
  clearBkashTokenCache,
  executeBkashPayment,
  grantBkashToken,
  isBkashSandboxMode,
  queryBkashPayment,
  resolvePublicOrigin,
  timingSafeNonceEqual,
} from "@/lib/bkash";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { validateSettledBkashPayment } from "@/lib/bkashPolicy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function settleBillAndSession(params: {
  adminDb: FirebaseFirestore.Firestore;
  sessionRef: FirebaseFirestore.DocumentReference;
  billId: string;
  monthKey: string;
  flatNumber: string;
  trxID: string;
  uid: string;
  payerName: string;
  amount: number;
  verifiedByUid: string;
  verifiedByName: string;
  statusCode: string;
  transactionStatus: string;
}): Promise<string> {
  const {
    adminDb,
    sessionRef,
    billId,
    monthKey,
    flatNumber,
    trxID,
    uid,
    payerName,
    amount,
    verifiedByUid,
    verifiedByName,
    statusCode,
    transactionStatus,
  } = params;

  const now = Date.now();
  const cleanMonth = monthKey.replace(/[^A-Za-z0-9]/g, "") || "BILL";
  const cleanFlat =
    flatNumber.replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "UNIT";
  const trxSuffix = (trxID.slice(-4) || "0000").toUpperCase();
  const fallbackReceipt = `BC-BKASH-${cleanMonth}-${cleanFlat}-${trxSuffix}`;

  let receiptNumber = fallbackReceipt;
  if (billId) {
    const billRef = adminDb.collection("service_bills").doc(billId);
    receiptNumber = await adminDb.runTransaction(async (tx) => {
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

      tx.set(
        billRef,
        {
          status: "paid",
          paymentMethod: "bKash",
          trxId: trxID,
          paidByUid: uid || "",
          paidByName: payerName || "Resident",
          submittedAt: now,
          verifiedByUid,
          verifiedByName,
          verifiedAt: now,
          receiptNumber: existingReceipt,
        },
        { merge: true }
      );

      return existingReceipt;
    });
  }

  await sessionRef.set(
    {
      status: "completed",
      trxId: trxID,
      receiptNumber,
      amount: Number(amount) || 0,
      statusCode: statusCode || "0000",
      transactionStatus: transactionStatus || "Completed",
      completedAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  return receiptNumber;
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

function formatStepMessage(
  statusCode: string | undefined,
  statusMessage: string | undefined,
  fallback: string
): string {
  const code = (statusCode || "").trim();
  const msg = (statusMessage || "").trim() || fallback;
  return code ? `[${code}] ${msg}` : msg;
}

export async function GET(request: NextRequest) {
  const origin = resolvePublicOrigin(request);
  const sp = request.nextUrl.searchParams;
  const paymentID = (sp.get("paymentID") || "").trim();
  const callbackStatus = (sp.get("status") || "").trim().toLowerCase();
  const queryErrorCode = (sp.get("errorCode") || sp.get("statusCode") || "").trim();
  const queryErrorMessage = (
    sp.get("errorMessage") ||
    sp.get("statusMessage") ||
    sp.get("msg") ||
    sp.get("reason") ||
    ""
  ).trim();

  if (!paymentID) {
    console.error("[bKash Callback]", {
      paymentID: "",
      status: callbackStatus,
      step: "validate_params",
      details: "Missing paymentID",
    });
    return redirectResult(origin, "web", "failed", {
      message: "Missing bKash paymentID in callback.",
    });
  }

  const adminDb = getAdminDb();
  const sessionRef = adminDb.collection("bkash_payment_sessions").doc(paymentID);
  const sessionSnap = await sessionRef.get();

  if (!sessionSnap.exists) {
    console.error("[bKash Callback]", {
      paymentID,
      status: callbackStatus,
      step: "load_session",
      details: "Session document not found",
    });
    return redirectResult(origin, "web", "failed", {
      message: "Payment session not found or expired.",
    });
  }

  const session = (sessionSnap.data() || {}) as Record<string, unknown>;
  const source = session.source === "android" ? "android" : "web";
  const billId = String(session.billId ?? "").trim();
  const flatNumber = String(session.flatNumber ?? "").trim();
  const monthKey = String(session.monthKey ?? "").trim();
  const rawAmount = Number(session.amount ?? 0);
  const amount = Number.isFinite(rawAmount) ? rawAmount : 0;
  const uid = String(session.uid ?? "").trim();
  const payerName = String(
    session.payerName || `Flat ${flatNumber || "Unit"} Resident`
  ).trim();

  if (callbackStatus !== "success") {
    const outcome = callbackStatus === "cancel" ? "cancelled" : "failed";
    const gatewayReason = queryErrorMessage
      ? formatStepMessage(queryErrorCode, queryErrorMessage, "")
      : queryErrorCode
      ? `bKash error code ${queryErrorCode}`
      : "";

    const userMessage =
      outcome === "cancelled"
        ? "bKash checkout was cancelled."
        : gatewayReason
        ? `bKash returned status=${callbackStatus || "failure"} (${gatewayReason}) — check sandbox wallet balance/PIN or try alternate wallet 01929918378.`
        : `bKash returned status=${callbackStatus || "failure"} — check sandbox wallet balance/PIN or try alternate wallet 01929918378.`;

    console.error("[bKash Callback]", {
      paymentID,
      status: callbackStatus,
      step: "callback_non_success",
      details: { outcome, queryErrorCode, queryErrorMessage },
    });

    await sessionRef.set(
      {
        status: outcome,
        callbackStatus: callbackStatus || "unknown",
        callbackErrorCode: queryErrorCode,
        callbackErrorMessage: queryErrorMessage,
        errorMessage: userMessage,
        updatedAt: Date.now(),
      },
      { merge: true }
    );

    return redirectResult(origin, source, outcome, {
      billId,
      flat: flatNumber,
      amount: amount > 0 ? String(amount) : undefined,
      message: userMessage,
    });
  }

  // Idempotency guard for duplicate browser/gateway callback hits
  if (
    session.status === "completed" &&
    typeof session.trxId === "string" &&
    session.trxId.trim()
  ) {
    return redirectResult(origin, source, "success", {
      trxId: session.trxId.trim(),
      amount: amount > 0 ? String(amount) : undefined,
      flat: flatNumber,
      billId,
    });
  }

  // Server-verified Sandbox Fallback Simulator completion branch
  if (session.mode === "simulator" || paymentID.startsWith("SIM-")) {
    const providedNonce = (sp.get("simNonce") || "").trim();
    const expectedNonce = String(session.simNonce || "").trim();

    if (
      !isBkashSandboxMode() ||
      session.mode !== "simulator" ||
      !timingSafeNonceEqual(providedNonce, expectedNonce)
    ) {
      return redirectResult(origin, source, "failed", {
        billId,
        flat: flatNumber,
        message: "Invalid or unauthorized sandbox simulator callback token.",
      });
    }

    const trxID = `SIM${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    await settleBillAndSession({
      adminDb,
      sessionRef,
      billId,
      monthKey,
      flatNumber,
      trxID,
      uid,
      payerName,
      amount,
      verifiedByUid: "bkash_sandbox_simulator",
      verifiedByName: "bKash Sandbox (Fallback)",
      statusCode: "0000",
      transactionStatus: "Completed",
    });

    return redirectResult(origin, source, "success", {
      trxId: trxID,
      amount: amount > 0 ? String(amount) : "",
      flat: flatNumber,
      billId,
    });
  }

  let currentStep = "grant_token";
  try {
    let { idToken, config } = await grantBkashToken();

    currentStep = "execute";
    let paymentResult: BkashPaymentStatusResult | null = null;
    let executeErrMessage = "";

    try {
      paymentResult = await executeBkashPayment({
        idToken,
        config,
        paymentID,
      });
      if (paymentResult.httpStatus === 401) {
        clearBkashTokenCache();
        const refreshed = await grantBkashToken(true);
        idToken = refreshed.idToken;
        config = refreshed.config;
        paymentResult = await executeBkashPayment({
          idToken,
          config,
          paymentID,
        });
      }
    } catch (execErr) {
      executeErrMessage =
        execErr instanceof BkashGatewayError
          ? formatStepMessage(
              execErr.statusCode,
              execErr.statusMessage,
              execErr.message
            )
          : execErr instanceof Error
          ? execErr.message
          : "bKash execute request threw an error.";
      console.error("[bKash Callback]", {
        paymentID,
        status: callbackStatus,
        step: "execute_exception",
        details: executeErrMessage,
      });
    }

    const shouldFallbackToQuery =
      !paymentResult ||
      !paymentResult.ok ||
      !paymentResult.trxID ||
      paymentResult.statusCode === "2062";

    if (shouldFallbackToQuery) {
      if (paymentResult && !paymentResult.ok) {
        console.error("[bKash Callback]", {
          paymentID,
          status: callbackStatus,
          step: "execute_non_ok",
          details: {
            httpStatus: paymentResult.httpStatus,
            statusCode: paymentResult.statusCode,
            statusMessage: paymentResult.statusMessage,
            transactionStatus: paymentResult.transactionStatus,
          },
        });
      }

      currentStep = "query";
      try {
        const queried = await queryBkashPayment({
          idToken,
          config,
          paymentID,
        });
        if (queried.ok && queried.trxID) {
          paymentResult = queried;
        } else if (!paymentResult) {
          paymentResult = queried;
        } else if (queried.statusCode || queried.statusMessage) {
          console.error("[bKash Callback]", {
            paymentID,
            status: callbackStatus,
            step: "query_non_ok",
            details: {
              httpStatus: queried.httpStatus,
              statusCode: queried.statusCode,
              statusMessage: queried.statusMessage,
              transactionStatus: queried.transactionStatus,
            },
          });
          if (!paymentResult.statusMessage && queried.statusMessage) {
            paymentResult = queried;
          }
        }
      } catch (queryErr) {
        const queryMsg =
          queryErr instanceof Error ? queryErr.message : String(queryErr);
        console.error("[bKash Callback]", {
          paymentID,
          status: callbackStatus,
          step: "query_exception",
          details: queryMsg,
        });
      }
    }

    if (!paymentResult || !paymentResult.ok || !paymentResult.trxID) {
      const errorMessage = paymentResult
        ? formatStepMessage(
            paymentResult.statusCode,
            paymentResult.statusMessage,
            executeErrMessage || "bKash execution did not complete."
          )
        : executeErrMessage || "bKash execute & query both failed.";

      console.error("[bKash Callback]", {
        paymentID,
        status: callbackStatus,
        step: "final_verification_failed",
        details: {
          errorMessage,
          statusCode: paymentResult?.statusCode ?? "",
          transactionStatus: paymentResult?.transactionStatus ?? "",
        },
      });

      await sessionRef.set(
        {
          status: "failed",
          errorMessage,
          statusCode: paymentResult?.statusCode ?? "",
          transactionStatus: paymentResult?.transactionStatus ?? "",
          updatedAt: Date.now(),
        },
        { merge: true }
      );

      return redirectResult(origin, source, "failed", {
        billId,
        flat: flatNumber,
        message: errorMessage,
      });
    }

    currentStep = "firestore_write";
    const expectedInvoice =
      typeof session.merchantInvoiceNumber === "string"
        ? session.merchantInvoiceNumber
        : "";
    const integrity = validateSettledBkashPayment({
      expectedAmount: amount > 0 ? amount : Number(paymentResult.amount || 0),
      expectedInvoice,
      gatewayAmountRaw: paymentResult.amount,
      gatewayInvoiceRaw: paymentResult.merchantInvoiceNumber,
    });

    if (!integrity.ok) {
      console.error("[bKash Callback] Settlement integrity rejected:", {
        paymentID,
        code: integrity.code,
        reason: integrity.reason,
      });
      await sessionRef.set(
        {
          status: "failed",
          errorCode: integrity.code,
          errorMessage: integrity.reason,
          updatedAt: Date.now(),
        },
        { merge: true }
      );
      return redirectResult(origin, source, "failed", {
        billId,
        flat: flatNumber,
        message: "Gateway payment amount or invoice verification failed.",
      });
    }

    const trxID = String(paymentResult.trxID || "").trim();
    const settledAmount =
      amount > 0 ? amount : Number(paymentResult.amount || 0) || 0;

    await settleBillAndSession({
      adminDb,
      sessionRef,
      billId,
      monthKey,
      flatNumber,
      trxID,
      uid,
      payerName,
      amount: settledAmount,
      verifiedByUid: "bkash_gateway",
      verifiedByName: config.isSandbox
        ? "bKash Gateway (Sandbox)"
        : "bKash Tokenized Checkout",
      statusCode: paymentResult.statusCode || "0000",
      transactionStatus: paymentResult.transactionStatus || "Completed",
    });

    return redirectResult(origin, source, "success", {
      trxId: trxID,
      amount: amount > 0 ? String(amount) : paymentResult.amount || "",
      flat: flatNumber,
      billId,
    });
  } catch (err: unknown) {
    const errMsg =
      err instanceof BkashConfigError
        ? "bKash gateway is not configured."
        : err instanceof BkashGatewayError
        ? formatStepMessage(err.statusCode, err.statusMessage, err.message)
        : err instanceof Error
        ? err.message
        : "Unexpected error verifying bKash payment.";
    console.error("[bKash Callback]", {
      paymentID,
      status: callbackStatus,
      step: currentStep,
      details: errMsg,
    });
    try {
      await sessionRef.set(
        {
          status: "failed",
          errorMessage: errMsg,
          failedStep: currentStep,
          updatedAt: Date.now(),
        },
        { merge: true }
      );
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
