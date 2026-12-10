import type { UserRecord } from "firebase-admin/auth";
import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { jsonError } from "@/lib/serverAuth";
import { normalizeBdPhoneForAuth } from "@/lib/zendSms";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PHONE_SYNTHETIC_DOMAIN = "phone.bashacare.imono";

function isAuthNotFound(err: unknown): boolean {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";
  return code === "auth/user-not-found";
}

export async function POST(req: NextRequest) {
  try {
    let body: { phone?: string; phoneNumber?: string; password?: string } = {};
    try {
      const parsed: unknown = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return jsonError(400, "INVALID_JSON", "Invalid JSON request body.");
      }
      body = parsed as { phone?: string; phoneNumber?: string; password?: string };
    } catch {
      return jsonError(400, "INVALID_JSON", "Invalid JSON request body.");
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

    const password = typeof body.password === "string" ? body.password : "";
    if (password.length < 6 || password.length > 128) {
      return jsonError(
        400,
        "WEAK_PASSWORD",
        "Password must be between 6 and 128 characters."
      );
    }

    const apiKey = (process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "").trim();
    if (!apiKey) {
      return jsonError(
        500,
        "AUTH_CONFIG_ERROR",
        "Firebase Web API key is not configured on server."
      );
    }

    const adminDb = getAdminDb();
    const adminAuth = getAdminAuth();
    const syntheticEmail = `${phone11}@${PHONE_SYNTHETIC_DOMAIN}`;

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

    const userDoc = usersSnap.empty ? null : usersSnap.docs[0];
    const membershipDoc =
      membershipsSnap && !membershipsSnap.empty ? membershipsSnap.docs[0] : null;
    const hasActiveInvite = invitesSnap.docs.some(
      (docSnap) => docSnap.data().status !== "cancelled"
    );

    let userRecord: UserRecord | null = null;
    const candidateUids = [
      userDoc?.id,
      membershipDoc ? String(membershipDoc.data().userId || membershipDoc.data().uid || "") : "",
      `phone_${phone11}`,
    ].filter((v): v is string => Boolean(v));

    for (const candidateUid of candidateUids) {
      try {
        userRecord = await adminAuth.getUser(candidateUid);
        break;
      } catch (err) {
        if (!isAuthNotFound(err)) throw err;
      }
    }

    if (!userRecord) {
      try {
        userRecord = await adminAuth.getUserByEmail(syntheticEmail);
      } catch (err) {
        if (!isAuthNotFound(err)) throw err;
      }
    }

    if (!userRecord) {
      try {
        userRecord = await adminAuth.getUserByPhoneNumber(`+88${phone11}`);
      } catch (err) {
        if (!isAuthNotFound(err)) throw err;
      }
    }

    if (!userDoc && !membershipDoc && !hasActiveInvite && !userRecord) {
      return jsonError(
        404,
        "PHONE_NOT_REGISTERED",
        "No account or building membership is registered with this mobile number."
      );
    }

    if (!userRecord || !userRecord.passwordHash || !userRecord.email) {
      return jsonError(
        403,
        "ACCOUNT_NOT_ACTIVATED",
        "Activate your account with OTP first."
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    let verifyRes: Response;
    try {
      verifyRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: userRecord.email,
            password,
            returnSecureToken: true,
          }),
          signal: controller.signal,
        }
      );
    } catch {
      return jsonError(
        504,
        "AUTH_GATEWAY_TIMEOUT",
        "Authentication service timed out. Please try again."
      );
    } finally {
      clearTimeout(timeout);
    }

    if (!verifyRes.ok) {
      const errBody = (await verifyRes.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      const fbMsg = String(errBody.error?.message || "");
      if (fbMsg.includes("TOO_MANY_ATTEMPTS_TRY_LATER")) {
        return jsonError(
          429,
          "TOO_MANY_REQUESTS",
          "Too many failed login attempts. Please wait or reset your password via OTP."
        );
      }
      return jsonError(
        401,
        "INVALID_CREDENTIALS",
        "Incorrect mobile number or password."
      );
    }

    const customToken = await adminAuth.createCustomToken(userRecord.uid, {
      phone: phone11,
    });

    return NextResponse.json({
      ok: true,
      customToken,
      uid: userRecord.uid,
    });
  } catch (err: unknown) {
    console.error("POST /api/auth/phone-login error:", err);
    return jsonError(500, "INTERNAL_ERROR", "Failed to sign in with mobile number.");
  }
}
