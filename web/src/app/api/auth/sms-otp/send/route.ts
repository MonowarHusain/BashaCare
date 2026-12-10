import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { jsonError } from "@/lib/serverAuth";
import {
  isZendSmsConfigured,
  normalizeBdPhoneForAuth,
  sendZendSms,
  ZendSmsError,
} from "@/lib/zendSms";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const COOLDOWN_MS = 60_000;
const OTP_EXPIRY_MS = 5 * 60 * 1000;
const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
const DAILY_MAX_SENDS = 6;

type OtpPurpose = "activate" | "reset_password" | "emergency_login";

function parseOtpPurpose(raw: unknown): OtpPurpose | null {
  if (raw === undefined || raw === null || raw === "") {
    return "emergency_login";
  }
  if (raw === "activate" || raw === "reset_password" || raw === "emergency_login") {
    return raw;
  }
  return null;
}

function buildOtpSmsCopy(otp: string, purpose: OtpPurpose): string {
  switch (purpose) {
    case "activate":
      return `Your BashaCare account activation code is ${otp}. Valid for 5 minutes. - Developed by iMono`;
    case "reset_password":
      return `Your BashaCare password reset code is ${otp}. Valid for 5 minutes. - Developed by iMono`;
    case "emergency_login":
    default:
      return `Your BashaCare login code is ${otp}. Valid for 5 minutes. - Developed by iMono`;
  }
}

export async function POST(req: NextRequest) {
  try {
    let body: { phone?: string; phoneNumber?: string; purpose?: string } = {};
    try {
      const parsed: unknown = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return jsonError(400, "INVALID_JSON", "Invalid JSON request body.");
      }
      body = parsed as { phone?: string; phoneNumber?: string; purpose?: string };
    } catch {
      return jsonError(400, "INVALID_JSON", "Invalid JSON request body.");
    }

    const purpose = parseOtpPurpose(body.purpose);
    if (!purpose) {
      return jsonError(400, "INVALID_PURPOSE", "Invalid OTP purpose.");
    }

    const rawPhone =
      typeof body.phone === "string"
        ? body.phone
        : typeof body.phoneNumber === "string"
        ? body.phoneNumber
        : "";
    const phone11 = normalizeBdPhoneForAuth(rawPhone);
    if (!phone11) {
      return jsonError(
        400,
        "INVALID_PHONE",
        "Enter a valid 11-digit Bangladesh mobile number (013-019)."
      );
    }

    if (!isZendSmsConfigured()) {
      return jsonError(
        503,
        "SMS_NOT_CONFIGURED",
        "ZEND_SMS_API_KEY is missing on server."
      );
    }

    const adminDb = getAdminDb();

    // Anti-abuse pre-check across users, memberships, and invitations
    const [usersSnap, membershipsSnap, invitesSnap] = await Promise.all([
      adminDb.collection("users").where("phone", "==", phone11).limit(1).get(),
      adminDb
        .collection("memberships")
        .where("phone", "==", phone11)
        .limit(1)
        .get()
        .catch(() => null),
      adminDb.collection("invitations").where("phone", "==", phone11).limit(5).get(),
    ]);

    const hasMembershipDoc = Boolean(membershipsSnap && !membershipsSnap.empty);
    const hasPendingInvite = invitesSnap.docs.some(
      (docSnap) => docSnap.data().status !== "cancelled"
    );

    if (usersSnap.empty && !hasMembershipDoc && !hasPendingInvite) {
      return jsonError(
        404,
        "PHONE_NOT_REGISTERED",
        "No account or building membership is registered with this mobile number."
      );
    }

    const rateLimitRef = adminDb.collection("sms_otp_rate_limits").doc(phone11);
    const challengeRef = adminDb.collection("sms_otp_challenges").doc(phone11);
    const [rateSnap, challengeSnap] = await Promise.all([
      rateLimitRef.get(),
      challengeRef.get(),
    ]);
    const now = Date.now();
    const rateData = rateSnap.exists
      ? (rateSnap.data() as Record<string, unknown>)
      : challengeSnap.exists
      ? (challengeSnap.data() as Record<string, unknown>)
      : null;

    const lastSentAt = Number(rateData?.lastSentAt || 0);
    if (lastSentAt > 0 && now - lastSentAt < COOLDOWN_MS) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((COOLDOWN_MS - (now - lastSentAt)) / 1000)
      );
      return jsonError(
        429,
        "COOLDOWN",
        `Please wait ${retryAfterSeconds} seconds before requesting another OTP.`,
        { retryAfterSeconds, retryAfterSec: retryAfterSeconds }
      );
    }

    const prevWindowStart = Number(rateData?.windowStartAt || 0);
    const prevDailyCount = Number(rateData?.dailyCount || 0);
    const withinDailyWindow =
      prevWindowStart > 0 && now - prevWindowStart < DAILY_WINDOW_MS;

    if (withinDailyWindow && prevDailyCount >= DAILY_MAX_SENDS) {
      return jsonError(
        429,
        "DAILY_LIMIT_REACHED",
        "Daily OTP limit (6 per 24 hours) reached for this number. Please try again later."
      );
    }

    const nextWindowStartAt = withinDailyWindow ? prevWindowStart : now;
    const nextDailyCount = withinDailyWindow ? prevDailyCount + 1 : 1;

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = crypto.createHash("sha256").update(otp).digest("hex");
    const expiresAt = now + OTP_EXPIRY_MS;

    const sent = await sendZendSms(
      phone11,
      buildOtpSmsCopy(otp, purpose),
      `bashacare-otp-${phone11}-${now}`
    );

    await Promise.all([
      rateLimitRef.set({
        phone: phone11,
        lastSentAt: now,
        dailyCount: nextDailyCount,
        windowStartAt: nextWindowStartAt,
        updatedAt: now,
      }),
      challengeRef.set({
        phone: phone11,
        purpose,
        otpHash,
        messageId: sent.messageId ?? null,
        expiresAt,
        attempts: 0,
        createdAt: now,
      }),
    ]);

    return NextResponse.json({
      ok: true,
      phone: phone11,
      expiresInSeconds: 300,
      cooldownSeconds: 60,
      cooldownSec: 60,
    });
  } catch (err: unknown) {
    if (err instanceof ZendSmsError) {
      if (err.appCode === "SENDER_ID_NOT_APPROVED") {
        return jsonError(503, "SENDER_ID_NOT_APPROVED", err.message);
      }
      if (err.appCode === "SMS_NOT_CONFIGURED") {
        return jsonError(503, "SMS_NOT_CONFIGURED", err.message);
      }
      if (err.appCode === "SMS_INSUFFICIENT_BALANCE") {
        return jsonError(
          502,
          "SMS_INSUFFICIENT_BALANCE",
          "ZendSMS account balance is exhausted."
        );
      }
      if (err.status === 400) {
        return jsonError(400, err.appCode, err.message);
      }
      return jsonError(
        502,
        "SMS_PROVIDER_ERROR",
        "Failed to deliver SMS via ZendSMS.",
        { providerCode: err.zendCode || null }
      );
    }
    console.error("POST /api/auth/sms-otp/send error:", err);
    return jsonError(500, "INTERNAL_ERROR", "Failed to send SMS OTP.");
  }
}
