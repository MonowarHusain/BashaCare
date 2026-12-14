import { NextRequest, NextResponse } from "next/server";
import { isBkashSandboxMode, timingSafeNonceEqual } from "@/lib/bkash";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { jsonError } from "@/lib/serverAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isBkashSandboxMode()) {
    return jsonError(403, "SIMULATOR_DISABLED", "Sandbox simulator is unavailable.");
  }

  const sp = request.nextUrl.searchParams;
  const paymentID = (sp.get("paymentID") || "").trim();
  const simNonce = (sp.get("simNonce") || "").trim();

  if (!paymentID || !simNonce) {
    return jsonError(400, "MISSING_PARAMS", "paymentID and simNonce are required.");
  }

  const adminDb = getAdminDb();
  const snap = await adminDb
    .collection("bkash_payment_sessions")
    .doc(paymentID)
    .get();

  if (!snap.exists) {
    return jsonError(404, "SESSION_NOT_FOUND", "Payment session not found.");
  }

  const session = (snap.data() || {}) as Record<string, unknown>;
  const expectedNonce = String(session.simNonce || "").trim();

  if (
    session.mode !== "simulator" ||
    !timingSafeNonceEqual(simNonce, expectedNonce)
  ) {
    return jsonError(403, "INVALID_NONCE", "Invalid simulator checkout token.");
  }

  return NextResponse.json(
    {
      paymentID,
      billId: String(session.billId || ""),
      buildingName: String(session.buildingName || "BashaCare Building"),
      flatNumber: String(session.flatNumber || ""),
      monthKey: String(session.monthKey || ""),
      amount: Number(session.amount || 0),
      merchantInvoiceNumber: String(session.merchantInvoiceNumber || ""),
      payerName: String(session.payerName || ""),
      status: String(session.status || "initiated"),
      fallbackReason: String(session.fallbackReason || ""),
      source: session.source === "android" ? "android" : "web",
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
