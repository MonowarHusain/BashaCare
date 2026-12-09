import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { isValidBdMobile, normalizeBdMobileInput } from "@/lib/phoneValidation";
import { jsonError } from "@/lib/serverAuth";
import { isZendSmsConfigured, sendZendOtp, ZendSmsError } from "@/lib/zendSms";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const COOLDOWN_MS = 60_000;
const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
const DAILY_MAX_SENDS = 5;

export async function POST(req: NextRequest) {
  try {
    let body: { phone?: string } = {};
    try {
      body = (await req.json()) as { phone?: string };
    } catch {
      return jsonError(400, "INVALID_JSON", "Invalid JSON request body.");
    }

    const rawPhone = typeof body.phone === "string" ? body.phone : "";
    if (!isValidBdMobile(rawPhone)) {
      return jsonError(
        400,
        "INVALID_PHONE",
        "Enter a valid 11-digit Bangladesh mobile number (013-019)."
      );
    }
    const phone = normalizeBdMobileInput(rawPhone);

    if (!isZendSmsConfigured()) {
      return jsonError(
        503,
        "SMS_NOT_CONFIGURED",
        "Mobile OTP SMS service is not configured yet."
      );
    }

    const adminDb = getAdminDb();

    // Anti-abuse pre-check before spending gateway balance
    const [usersSnap, invitesSnap] = await Promise.all([
      adminDb.collection("users").where("phone", "==", phone).limit(1).get(),
      adminDb.collection("invitations").where("phone", "==", phone).limit(5).get(),
    ]);
    const hasPendingInvite = invitesSnap.docs.some(
      (docSnap) => docSnap.data().status !== "cancelled"
    );
    if (usersSnap.empty && !hasPendingInvite) {
      return jsonError(
        404,
        "PHONE_NOT_REGISTERED",
        "No account or building invitation is registered with this mobile number."
      );
    }

    const otpDocRef = adminDb.collection("sms_otps").doc(phone);
    const otpSnap = await otpDocRef.get();
    const now = Date.now();
    const existing = otpSnap.exists
      ? (otpSnap.data() as Record<string, unknown>)
      : null;

    const lastSentAt = Number(existing?.lastSentAt || 0);
    if (lastSentAt > 0 && now - lastSentAt < COOLDOWN_MS) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((COOLDOWN_MS - (now - lastSentAt)) / 1000)
      );
      return jsonError(
        429,
        "COOLDOWN",
        `Please wait ${retryAfterSec} seconds before requesting another OTP.`,
        { retryAfterSec }
      );
    }

    const prevWindowStart = Number(existing?.windowStartAt || 0);
    const prevDailyCount = Number(existing?.dailyCount || 0);
    const withinDailyWindow =
      prevWindowStart > 0 && now - prevWindowStart < DAILY_WINDOW_MS;

    if (withinDailyWindow && prevDailyCount >= DAILY_MAX_SENDS) {
      return jsonError(
        429,
        "DAILY_LIMIT_REACHED",
        "Daily OTP limit (5 per 24 hours) reached for this number. Please try again later."
      );
    }

    const nextWindowStartAt = withinDailyWindow ? prevWindowStart : now;
    const nextDailyCount = withinDailyWindow ? prevDailyCount + 1 : 1;

    const sent = await sendZendOtp(phone, {
      expirySec: 300,
      brand: "BashaCare",
    });

    await otpDocRef.set(
      {
        phone,
        otpId: sent.otpId,
        messageId: sent.messageId,
        lastSentAt: now,
        expiresAt: now + sent.expiresIn * 1000,
        dailyCount: nextDailyCount,
        windowStartAt: nextWindowStartAt,
      },
      { merge: true }
    );

    return NextResponse.json({
      ok: true,
      cooldownSec: 60,
      expiresInSec: sent.expiresIn,
    });
  } catch (err: unknown) {
    if (err instanceof ZendSmsError) {
      return jsonError(err.status, err.appCode, err.message);
    }
    console.error("POST /api/auth/sms-otp/send error:", err);
    return jsonError(500, "INTERNAL_ERROR", "Failed to send SMS OTP.");
  }
}
