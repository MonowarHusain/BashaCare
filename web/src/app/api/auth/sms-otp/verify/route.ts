import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { isValidBdMobile, normalizeBdMobileInput } from "@/lib/phoneValidation";
import { getAssignedFlats } from "@/lib/rbac";
import { jsonError } from "@/lib/serverAuth";
import {
  isZendSmsConfigured,
  mapZendSmsError,
  verifyZendOtp,
  ZendSmsError,
} from "@/lib/zendSms";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    let body: { phone?: string; otp?: string } = {};
    try {
      body = (await req.json()) as { phone?: string; otp?: string };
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
    const otp = String(body.otp || "").trim();
    if (!/^\d{4,8}$/.test(otp)) {
      return jsonError(
        400,
        "INVALID_OTP_FORMAT",
        "Enter a valid numeric OTP code."
      );
    }

    if (!isZendSmsConfigured()) {
      return jsonError(
        503,
        "SMS_NOT_CONFIGURED",
        "Mobile OTP SMS service is not configured yet."
      );
    }

    const adminDb = getAdminDb();
    const adminAuth = getAdminAuth();
    const otpDocRef = adminDb.collection("sms_otps").doc(phone);
    const otpSnap = await otpDocRef.get();
    const session = otpSnap.exists
      ? (otpSnap.data() as Record<string, unknown>)
      : null;

    const otpId = typeof session?.otpId === "string" ? session.otpId : "";
    const expiresAt = Number(session?.expiresAt || 0);
    const now = Date.now();

    if (!otpId || !expiresAt || now > expiresAt) {
      return jsonError(
        400,
        "OTP_EXPIRED",
        "Your OTP has expired. Please request a new code."
      );
    }

    const verifyRes = await verifyZendOtp(otpId, otp);
    if (!verifyRes.verified) {
      if (
        verifyRes.code === 2402 ||
        verifyRes.code === 2403 ||
        verifyRes.code === 2405 ||
        verifyRes.code === 2406
      ) {
        await otpDocRef.set({ otpId: "" }, { merge: true });
      }
      const mapped = mapZendSmsError(verifyRes.code);
      return jsonError(mapped.status, mapped.code, mapped.message);
    }

    // Consume single-use otpId while preserving rate-limit counters
    await otpDocRef.set(
      {
        otpId: "",
        verifiedAt: now,
      },
      { merge: true }
    );

    const [usersSnap, pendingInvitesSnap] = await Promise.all([
      adminDb.collection("users").where("phone", "==", phone).limit(1).get(),
      adminDb
        .collection("invitations")
        .where("phone", "==", phone)
        .where("status", "==", "pending")
        .get(),
    ]);

    const existingUserDoc = usersSnap.empty ? null : usersSnap.docs[0];
    const existingUserData = existingUserDoc
      ? (existingUserDoc.data() as Record<string, unknown>)
      : null;

    let pendingInviteName = "";
    let pendingInviteEmail = "";
    for (const invDoc of pendingInvitesSnap.docs) {
      const d = invDoc.data();
      if (!pendingInviteName && typeof d.fullName === "string" && d.fullName.trim()) {
        pendingInviteName = d.fullName.trim();
      }
      if (!pendingInviteEmail && typeof d.email === "string" && d.email.trim()) {
        pendingInviteEmail = d.email.trim().toLowerCase();
      }
    }

    const e164Phone = `+88${phone}`;
    let uid = "";

    if (existingUserDoc) {
      try {
        const authUser = await adminAuth.getUser(existingUserDoc.id);
        uid = authUser.uid;
      } catch (err: unknown) {
        const code =
          typeof err === "object" && err !== null && "code" in err
            ? String((err as { code?: unknown }).code)
            : "";
        if (code !== "auth/user-not-found") throw err;
      }
    }

    if (!uid) {
      try {
        const byPhone = await adminAuth.getUserByPhoneNumber(e164Phone);
        uid = byPhone.uid;
      } catch (err: unknown) {
        const code =
          typeof err === "object" && err !== null && "code" in err
            ? String((err as { code?: unknown }).code)
            : "";
        if (code !== "auth/user-not-found") throw err;
      }
    }

    if (!uid) {
      const created = await adminAuth.createUser({
        phoneNumber: e164Phone,
        displayName: pendingInviteName || phone,
      });
      uid = created.uid;
    }

    const userRef = adminDb.collection("users").doc(uid);
    const userDocSnap = existingUserDoc?.id === uid ? existingUserDoc : await userRef.get();
    const userDocData = userDocSnap.exists
      ? (userDocSnap.data() as Record<string, unknown>)
      : existingUserData || {};

    const existingMemberships =
      (userDocData.memberships as Record<string, Record<string, unknown>> | undefined) || {};
    const mergedMemberships: Record<string, Record<string, unknown>> = {
      ...existingMemberships,
    };
    let nextActiveBuildingId =
      typeof userDocData.activeBuildingId === "string" ? userDocData.activeBuildingId : "";

    for (const invDoc of pendingInvitesSnap.docs) {
      const inv = invDoc.data();
      const invBuildingId = String(inv.buildingId || "").trim();
      if (!invBuildingId) continue;

      const prevMem = mergedMemberships[invBuildingId];
      const existingFlats = getAssignedFlats(prevMem || null);
      const invFlat = String(inv.flatId || "Office").trim().toUpperCase();
      const invFlats = Array.isArray(inv.flatIds)
        ? inv.flatIds.map((f) => String(f).trim().toUpperCase()).filter(Boolean)
        : [invFlat === "OFFICE" ? "Office" : invFlat];
      const combinedFlats = Array.from(new Set([...existingFlats, ...invFlats]));

      mergedMemberships[invBuildingId] = {
        buildingId: invBuildingId,
        apartmentCode: String(inv.apartmentCode || prevMem?.apartmentCode || ""),
        buildingName: String(inv.buildingName || prevMem?.buildingName || ""),
        role: String(prevMem?.role || inv.role || "tenant"),
        flatId: combinedFlats[0] || "Office",
        flatIds: combinedFlats,
        status: "approved",
        isFoundingOwner: Boolean(prevMem?.isFoundingOwner),
        joinedAt: Number(prevMem?.joinedAt || now),
        approvedAt: Number(prevMem?.approvedAt || now),
      };

      if (!nextActiveBuildingId) {
        nextActiveBuildingId = invBuildingId;
      }

      await invDoc.ref.set(
        {
          status: "accepted",
          acceptedAt: now,
          acceptedByUid: uid,
        },
        { merge: true }
      );
    }

    const existingEmail =
      typeof userDocData.email === "string" ? userDocData.email.trim().toLowerCase() : "";
    const resolvedEmail = existingEmail || pendingInviteEmail || "";
    const existingFullName =
      typeof userDocData.fullName === "string" ? userDocData.fullName.trim() : "";
    const resolvedFullName = existingFullName || pendingInviteName || "";
    const hasRealName = Boolean(resolvedFullName && resolvedFullName !== phone);
    const resolvedAuthMethod =
      userDocData.authMethod === "email" || (!userDocData.authMethod && existingEmail)
        ? "email"
        : "phone_otp";

    await userRef.set(
      {
        uid,
        phone,
        email: resolvedEmail,
        fullName: resolvedFullName || phone,
        username: typeof userDocData.username === "string" ? userDocData.username : "",
        authMethod: resolvedAuthMethod,
        emailVerified: true,
        mustChangePassword:
          resolvedAuthMethod === "email"
            ? Boolean(userDocData.mustChangePassword)
            : false,
        profileCompleted: hasRealName,
        activeBuildingId: nextActiveBuildingId || null,
        memberships: mergedMemberships,
        createdAt: Number(userDocData.createdAt || now),
        updatedAt: now,
      },
      { merge: true }
    );

    const customToken = await adminAuth.createCustomToken(uid);
    return NextResponse.json({
      customToken,
      isProfileComplete: hasRealName,
    });
  } catch (err: unknown) {
    if (err instanceof ZendSmsError) {
      return jsonError(err.status, err.appCode, err.message);
    }
    console.error("POST /api/auth/sms-otp/verify error:", err);
    return jsonError(500, "INTERNAL_ERROR", "Failed to verify SMS OTP.");
  }
}
