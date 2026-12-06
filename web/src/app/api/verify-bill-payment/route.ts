import { NextRequest, NextResponse } from "next/server";
import { randomInt } from "crypto";
import { Resend } from "resend";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import { formatMonthKeyLabel, PaymentMethod, ServiceBill } from "@/types/accounting";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ALLOWED_METHODS = new Set<PaymentMethod>([
  "bKash",
  "Nagad",
  "Rocket",
  "Bank",
  "Cash",
  "",
]);

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatTakaPlain(amount: number): string {
  return `৳ ${Math.round(Number(amount) || 0).toLocaleString("en-US")}`;
}

function generateReceiptNumber(monthKey: string, flatNumber: string): string {
  const cleanMonth = (monthKey || "").replace(/[^0-9]/g, "") || "000000";
  const cleanFlat = (flatNumber || "UNIT").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  const suffix = String(randomInt(1000, 9999));
  return `BC-${cleanMonth}-${cleanFlat}-${suffix}`;
}

function buildReceiptHtml(params: {
  buildingName: string;
  monthLabel: string;
  flatNumber: string;
  receiptNumber: string;
  paymentMethod: string;
  trxId: string;
  paidByName: string;
  verifiedByName: string;
  verifiedAtMs: number;
  baseCharge: number;
  wasaShare: number;
  generatorShare: number;
  otherCharge: number;
  isVacant: boolean;
  vacantDiscountPercent: number;
  totalDue: number;
}): string {
  const bName = escapeHtml(params.buildingName);
  const monthLabel = escapeHtml(params.monthLabel);
  const flat = escapeHtml(params.flatNumber);
  const receiptNo = escapeHtml(params.receiptNumber);
  const method = escapeHtml(params.paymentMethod || "Cash");
  const trx = escapeHtml(params.trxId || "—");
  const paidBy = escapeHtml(params.paidByName || "Resident");
  const verifiedBy = escapeHtml(params.verifiedByName || "Committee");
  const paidDate = new Date(params.verifiedAtMs).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const discountAmount = params.isVacant
    ? Math.round(params.baseCharge * (params.vacantDiscountPercent / 100))
    : 0;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>BashaCare Payment Receipt ${receiptNo}</title>
</head>
<body style="margin:0;padding:0;background-color:#FBFBFD;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181B;">
  <div style="max-width:560px;margin:28px auto;padding:0 16px;">
    <div style="background:#FFFFFF;border:1px solid #E4E4E7;border-radius:12px;overflow:hidden;">
      <div style="padding:20px 24px;border-bottom:1px solid #E4E4E7;background:#FBFBFD;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#007AFF;">Official Payment Receipt</div>
            <div style="font-size:18px;font-weight:700;color:#18181B;margin-top:2px;">${bName}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px;color:#71717A;">Receipt No</div>
            <div style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;font-weight:700;color:#18181B;">${receiptNo}</div>
          </div>
        </div>
      </div>

      <div style="padding:24px;">
        <p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#3F3F46;">
          Monthly service charge payment for <strong>Flat ${flat}</strong> (${monthLabel}) has been verified and recorded.
        </p>

        <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:18px;background:#FBFBFD;border:1px solid #E4E4E7;border-radius:8px;">
          <tr>
            <td style="padding:8px 12px;color:#71717A;border-bottom:1px solid #F4F4F5;">Flat / Unit</td>
            <td style="padding:8px 12px;text-align:right;font-weight:700;border-bottom:1px solid #F4F4F5;">${flat}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px;color:#71717A;border-bottom:1px solid #F4F4F5;">Billing Period</td>
            <td style="padding:8px 12px;text-align:right;font-weight:600;border-bottom:1px solid #F4F4F5;">${monthLabel}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px;color:#71717A;border-bottom:1px solid #F4F4F5;">Payment Method</td>
            <td style="padding:8px 12px;text-align:right;font-weight:600;color:#007AFF;border-bottom:1px solid #F4F4F5;">${method}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px;color:#71717A;border-bottom:1px solid #F4F4F5;">Transaction ID (TrxID)</td>
            <td style="padding:8px 12px;text-align:right;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:600;border-bottom:1px solid #F4F4F5;">${trx}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px;color:#71717A;border-bottom:1px solid #F4F4F5;">Paid / Submitted By</td>
            <td style="padding:8px 12px;text-align:right;font-weight:600;border-bottom:1px solid #F4F4F5;">${paidBy}</td>
          </tr>
          <tr>
            <td style="padding:8px 12px;color:#71717A;">Verified By</td>
            <td style="padding:8px 12px;text-align:right;font-weight:600;">${verifiedBy} • ${escapeHtml(paidDate)}</td>
          </tr>
        </table>

        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#71717A;margin-bottom:8px;">
          Itemized Charges
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;">
          <tr>
            <td style="padding:6px 0;color:#52525B;border-bottom:1px solid #F4F4F5;">Base Service Charge</td>
            <td style="padding:6px 0;text-align:right;font-variant-numeric:tabular-nums;border-bottom:1px solid #F4F4F5;">${escapeHtml(formatTakaPlain(params.baseCharge))}</td>
          </tr>
          ${
            params.isVacant && discountAmount > 0
              ? `<tr>
            <td style="padding:6px 0;color:#16A34A;border-bottom:1px solid #F4F4F5;">Vacant Flat Discount (${params.vacantDiscountPercent}%)</td>
            <td style="padding:6px 0;text-align:right;color:#16A34A;font-variant-numeric:tabular-nums;border-bottom:1px solid #F4F4F5;">- ${escapeHtml(formatTakaPlain(discountAmount))}</td>
          </tr>`
              : ""
          }
          <tr>
            <td style="padding:6px 0;color:#52525B;border-bottom:1px solid #F4F4F5;">WASA / Water Share</td>
            <td style="padding:6px 0;text-align:right;font-variant-numeric:tabular-nums;border-bottom:1px solid #F4F4F5;">${escapeHtml(formatTakaPlain(params.wasaShare))}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#52525B;border-bottom:1px solid #F4F4F5;">Generator / Diesel Share</td>
            <td style="padding:6px 0;text-align:right;font-variant-numeric:tabular-nums;border-bottom:1px solid #F4F4F5;">${escapeHtml(formatTakaPlain(params.generatorShare))}</td>
          </tr>
          ${
            params.otherCharge > 0
              ? `<tr>
            <td style="padding:6px 0;color:#52525B;border-bottom:1px solid #F4F4F5;">Other Charge</td>
            <td style="padding:6px 0;text-align:right;font-variant-numeric:tabular-nums;border-bottom:1px solid #F4F4F5;">${escapeHtml(formatTakaPlain(params.otherCharge))}</td>
          </tr>`
              : ""
          }
          <tr>
            <td style="padding:10px 0 4px;font-size:14px;font-weight:700;color:#18181B;">Total Paid</td>
            <td style="padding:10px 0 4px;text-align:right;font-size:16px;font-weight:800;color:#16A34A;font-variant-numeric:tabular-nums;">${escapeHtml(formatTakaPlain(params.totalDue))}</td>
          </tr>
        </table>

        <div style="border-top:1px solid #E4E4E7;padding-top:12px;font-size:11px;color:#71717A;text-align:center;">
          BashaCare Building Accounting • Official Automated Receipt
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Missing or invalid Authorization Bearer token." },
        { status: 401 }
      );
    }

    const idToken = authHeader.slice("Bearer ".length).trim();
    if (!idToken) {
      return NextResponse.json({ error: "Empty Bearer token." }, { status: 401 });
    }

    const adminAuth = getAdminAuth();
    const adminDb = getAdminDb();

    let callerUid = "";
    try {
      const decoded = await adminAuth.verifyIdToken(idToken);
      callerUid = decoded.uid;
    } catch {
      return NextResponse.json(
        { error: "Unauthorized: invalid or expired Firebase ID token." },
        { status: 401 }
      );
    }

    let body: {
      buildingId?: string;
      billId?: string;
      paymentMethod?: PaymentMethod;
      trxId?: string;
      payerName?: string;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const buildingId = String(body.buildingId || "").trim();
    const billId = String(body.billId || "").trim();
    const requestedMethod = String(body.paymentMethod || "").trim() as PaymentMethod;
    const requestedTrxId = String(body.trxId || "").trim();
    const requestedPayerName = String(body.payerName || "").trim();

    if (!buildingId || !billId) {
      return NextResponse.json(
        { error: "buildingId and billId are required." },
        { status: 400 }
      );
    }
    if (requestedMethod && !ALLOWED_METHODS.has(requestedMethod)) {
      return NextResponse.json({ error: "Invalid paymentMethod." }, { status: 400 });
    }

    // Verify caller is approved Admin or Manager in buildingId
    const callerSnap = await adminDb.collection("users").doc(callerUid).get();
    if (!callerSnap.exists) {
      return NextResponse.json({ error: "Caller user profile not found." }, { status: 403 });
    }
    const callerData = callerSnap.data() || {};
    const callerMem = callerData.memberships?.[buildingId];
    if (!callerMem || callerMem.status !== "approved") {
      return NextResponse.json(
        { error: "Forbidden: not an approved member of this building." },
        { status: 403 }
      );
    }

    const { isManagerOrAdmin } = getRoleFlags(callerMem.role, callerMem.isFoundingOwner);
    if (!isManagerOrAdmin) {
      return NextResponse.json(
        { error: "Forbidden: only Admin or Manager can verify bill payments." },
        { status: 403 }
      );
    }

    const verifierName =
      String(callerData.fullName || callerData.username || callerData.email || "Committee Admin");

    const billRef = adminDb.collection("service_bills").doc(billId);
    let verifiedBill: ServiceBill | null = null;
    let verifiedAtMs = Date.now();
    let receiptNumber = "";

    const txOutcome = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(billRef);
      if (!snap.exists) {
        return { errorStatus: 404, errorMsg: "Service bill not found." } as const;
      }

      const data = snap.data() as ServiceBill;
      if (data.buildingId !== buildingId) {
        return {
          errorStatus: 403,
          errorMsg: "Service bill does not belong to the specified building.",
        } as const;
      }
      if (data.status === "paid") {
        return {
          errorStatus: 409,
          errorMsg: `Bill is already marked paid (Receipt: ${data.receiptNumber || "N/A"}).`,
        } as const;
      }

      verifiedAtMs = Date.now();
      receiptNumber = generateReceiptNumber(data.monthKey, data.flatNumber);

      const finalMethod: PaymentMethod =
        requestedMethod || (data.paymentMethod ? data.paymentMethod : "Cash");
      const finalTrxId = requestedTrxId || data.trxId || (finalMethod === "Cash" ? "CASH-VERIFIED" : "");
      const finalPaidByName =
        requestedPayerName || data.paidByName || `Flat ${data.flatNumber} Resident`;
      const finalPaidByUid = data.paidByUid || callerUid;

      tx.update(billRef, {
        status: "paid",
        paymentMethod: finalMethod,
        trxId: finalTrxId,
        paidByUid: finalPaidByUid,
        paidByName: finalPaidByName,
        verifiedByUid: callerUid,
        verifiedByName: verifierName,
        verifiedAt: verifiedAtMs,
        receiptNumber,
      });

      verifiedBill = {
        ...data,
        id: snap.id,
        status: "paid",
        paymentMethod: finalMethod,
        trxId: finalTrxId,
        paidByUid: finalPaidByUid,
        paidByName: finalPaidByName,
        verifiedByUid: callerUid,
        verifiedByName: verifierName,
        verifiedAt: verifiedAtMs,
        receiptNumber,
      };

      return { ok: true } as const;
    });

    if ("errorStatus" in txOutcome) {
      return NextResponse.json(
        { error: txOutcome.errorMsg },
        { status: txOutcome.errorStatus }
      );
    }

    if (!verifiedBill) {
      return NextResponse.json({ error: "Transaction failed." }, { status: 500 });
    }
    const bill: ServiceBill = verifiedBill;

    // Fetch building metadata & matching flat owner + tenant emails
    const [buildingSnap, membersSnap] = await Promise.all([
      adminDb.collection("buildings").doc(buildingId).get(),
      adminDb
        .collection("users")
        .where(`memberships.${buildingId}.status`, "==", "approved")
        .get(),
    ]);

    const buildingName =
      String(buildingSnap.data()?.buildingName || callerMem.buildingName || "BashaCare Building");

    const targetFlatUpper = (bill.flatNumber || "").trim().toUpperCase();
    const recipientEmails = new Set<string>();

    membersSnap.forEach((docSnap) => {
      const u = docSnap.data();
      const mem = u.memberships?.[buildingId];
      if (!mem) return;
      const email = String(u.email || "").trim().toLowerCase();
      if (!email) return;

      const memberFlats = getAssignedFlats(mem).map((f) => f.trim().toUpperCase());
      const matchesFlat = targetFlatUpper !== "" && memberFlats.includes(targetFlatUpper);
      const isPayer = docSnap.id === bill.paidByUid;

      if (
        (matchesFlat && (mem.role === "owner" || mem.role === "admin" || mem.role === "tenant")) ||
        isPayer
      ) {
        recipientEmails.add(email);
      }
    });

    const recipients = Array.from(recipientEmails);
    if (recipients.length === 0) {
      return NextResponse.json({
        status: "paid",
        receiptNumber,
        emailSent: false,
        emailWarning: `Payment verified, but no registered email found for Flat ${bill.flatNumber}.`,
      });
    }

    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json({
        status: "paid",
        receiptNumber,
        emailSent: false,
        emailWarning: "Payment verified, but RESEND_API_KEY is not configured.",
      });
    }

    const resend = new Resend(process.env.RESEND_API_KEY);
    const fromEmail =
      process.env.RESEND_FROM_EMAIL || "BashaCare <no-reply@mail.mono.bro.bd>";
    const monthLabel = formatMonthKeyLabel(bill.monthKey, "en");

    const emailRes = await resend.emails.send({
      from: fromEmail,
      to: recipients,
      subject: `[${buildingName}] Payment Receipt #${receiptNumber} — Flat ${bill.flatNumber} (${monthLabel})`,
      html: buildReceiptHtml({
        buildingName,
        monthLabel,
        flatNumber: bill.flatNumber,
        receiptNumber,
        paymentMethod: bill.paymentMethod || "Cash",
        trxId: bill.trxId,
        paidByName: bill.paidByName,
        verifiedByName: verifierName,
        verifiedAtMs,
        baseCharge: bill.baseCharge,
        wasaShare: bill.wasaShare,
        generatorShare: bill.generatorShare,
        otherCharge: bill.otherCharge,
        isVacant: bill.isVacant,
        vacantDiscountPercent: bill.vacantDiscountPercent,
        totalDue: bill.totalDue,
      }),
    });

    if (emailRes.error) {
      return NextResponse.json({
        status: "paid",
        receiptNumber,
        emailSent: false,
        emailWarning: `Payment verified, but receipt email failed: ${emailRes.error.message}`,
      });
    }

    return NextResponse.json({
      status: "paid",
      receiptNumber,
      emailSent: true,
    });
  } catch (err: unknown) {
    console.error("verify-bill-payment error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to verify bill payment." },
      { status: 500 }
    );
  }
}
