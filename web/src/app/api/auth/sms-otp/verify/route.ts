import crypto from "node:crypto";
import type { UserRecord } from "firebase-admin/auth";
import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { getAssignedFlats } from "@/lib/rbac";
import { jsonError } from "@/lib/serverAuth";
import { normalizeBdPhoneForAuth } from "@/lib/zendSms";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_VERIFY_ATTEMPTS = 5;
const PHONE_SYNTHETIC_DOMAIN = "phone.bashacare.imono";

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

function isAuthNotFound(err: unknown): boolean {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";
  return code === "auth/user-not-found";
}

function timingSafeHexEquals(aHex: string, bHex: string): boolean {
  if (!aHex || !bHex || aHex.length !== bHex.length) return false;
  try {
    return crypto.timingSafeEqual(
      Buffer.from(aHex, "hex"),
      Buffer.from(bHex, "hex")
    );
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    let body: {
      phone?: string;
      phoneNumber?: string;
      otp?: string;
      code?: string;
      purpose?: string;
      newPassword?: string;
    } = {};
    try {
      const parsed: unknown = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return jsonError(400, "INVALID_JSON", "Invalid JSON request body.");
      }
      body = parsed as {
        phone?: string;
        phoneNumber?: string;
        otp?: string;
        code?: string;
        purpose?: string;
        newPassword?: string;
      };
    } catch {
      return jsonError(400, "INVALID_JSON", "Invalid JSON request body.");
    }

    const purpose = parseOtpPurpose(body.purpose);
    if (!purpose) {
      return jsonError(400, "INVALID_PURPOSE", "Invalid OTP purpose.");
    }

    const newPassword =
      typeof body.newPassword === "string" ? body.newPassword : "";
    if (
      (purpose === "activate" || purpose === "reset_password") &&
      (newPassword.length < 6 || newPassword.length > 128)
    ) {
      return jsonError(
        400,
        "WEAK_PASSWORD",
        "Password must be between 6 and 128 characters."
      );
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

    const rawOtp =
      typeof body.otp === "string"
        ? body.otp
        : typeof body.code === "string"
        ? body.code
        : "";
    const otp = rawOtp.trim();
    if (!/^\d{6}$/.test(otp)) {
      return jsonError(
        400,
        "INVALID_OTP_FORMAT",
        "Enter a valid 6-digit OTP code."
      );
    }

    const adminDb = getAdminDb();
    const adminAuth = getAdminAuth();
    const challengeRef = adminDb.collection("sms_otp_challenges").doc(phone11);
    const challengeSnap = await challengeRef.get();
    const session = challengeSnap.exists
      ? (challengeSnap.data() as Record<string, unknown>)
      : null;

    const storedHash =
      typeof session?.otpHash === "string" ? session.otpHash : "";
    const expiresAt = Number(session?.expiresAt || 0);
    const attempts = Number(session?.attempts || 0);
    const now = Date.now();

    if (!storedHash || !expiresAt || now > expiresAt) {
      if (challengeSnap.exists) {
        await challengeRef.delete().catch(() => undefined);
      }
      return jsonError(
        400,
        "OTP_EXPIRED",
        "Your OTP has expired. Please request a new code."
      );
    }

    if (attempts >= MAX_VERIFY_ATTEMPTS) {
      return jsonError(
        429,
        "OTP_MAX_ATTEMPTS",
        "Maximum OTP attempts exceeded. Please request a new code."
      );
    }

    const candidateHash = crypto.createHash("sha256").update(otp).digest("hex");
    if (!timingSafeHexEquals(candidateHash, storedHash)) {
      const nextAttempts = attempts + 1;
      const attemptsRemaining = Math.max(0, MAX_VERIFY_ATTEMPTS - nextAttempts);
      await challengeRef.set({ attempts: nextAttempts }, { merge: true });
      return jsonError(
        400,
        "INVALID_OTP",
        `Incorrect OTP code. ${attemptsRemaining} attempt(s) remaining.`,
        { attemptsRemaining }
      );
    }

    // Delete challenge immediately upon successful verification so OTP cannot be replayed
    await challengeRef.delete();

    const [usersSnap, membershipsSnap, pendingInvitesSnap] = await Promise.all([
      adminDb.collection("users").where("phone", "==", phone11).limit(1).get(),
      adminDb
        .collection("memberships")
        .where("phone", "==", phone11)
        .get()
        .catch(() => null),
      adminDb
        .collection("invitations")
        .where("phone", "==", phone11)
        .where("status", "==", "pending")
        .get(),
    ]);

    const existingUserDoc = usersSnap.empty ? null : usersSnap.docs[0];
    const existingUserData = existingUserDoc
      ? (existingUserDoc.data() as Record<string, unknown>)
      : null;

    let membershipName = "";
    let membershipUid = "";
    if (membershipsSnap && !membershipsSnap.empty) {
      for (const memDoc of membershipsSnap.docs) {
        const d = memDoc.data();
        if (!membershipName && typeof d.fullName === "string" && d.fullName.trim()) {
          membershipName = d.fullName.trim();
        }
        if (!membershipUid) {
          const candidate = String(d.userId || d.uid || "").trim();
          if (candidate) membershipUid = candidate;
        }
      }
    }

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

    const e164Phone = `+88${phone11}`;
    const syntheticEmail = `${phone11}@${PHONE_SYNTHETIC_DOMAIN}`;
    const existingProfileEmail =
      typeof existingUserData?.email === "string"
        ? existingUserData.email.trim().toLowerCase()
        : "";
    const resolvedRealEmail = existingProfileEmail || pendingInviteEmail || "";
    const resolvedDisplayName =
      (typeof existingUserData?.fullName === "string" &&
        existingUserData.fullName.trim()) ||
      pendingInviteName ||
      membershipName ||
      phone11;

    let authUser: UserRecord | null = null;
    const candidateUids = [existingUserDoc?.id, membershipUid, `phone_${phone11}`].filter(
      (v): v is string => Boolean(v)
    );

    for (const candidateUid of candidateUids) {
      try {
        authUser = await adminAuth.getUser(candidateUid);
        break;
      } catch (err) {
        if (!isAuthNotFound(err)) throw err;
      }
    }

    if (!authUser) {
      try {
        authUser = await adminAuth.getUserByEmail(syntheticEmail);
      } catch (err) {
        if (!isAuthNotFound(err)) throw err;
      }
    }

    if (!authUser && resolvedRealEmail) {
      try {
        authUser = await adminAuth.getUserByEmail(resolvedRealEmail);
      } catch (err) {
        if (!isAuthNotFound(err)) throw err;
      }
    }

    if (!authUser) {
      try {
        authUser = await adminAuth.getUserByPhoneNumber(e164Phone);
      } catch (err) {
        if (!isAuthNotFound(err)) throw err;
      }
    }

    let uid = "";
    if (!authUser) {
      const deterministicUid = `phone_${phone11}`;
      const created = await adminAuth.createUser({
        uid: deterministicUid,
        email: resolvedRealEmail || syntheticEmail,
        emailVerified: true,
        phoneNumber: e164Phone,
        displayName: resolvedDisplayName,
        ...(newPassword ? { password: newPassword } : {}),
      });
      uid = created.uid;
    } else {
      uid = authUser.uid;
      if (newPassword) {
        await adminAuth.updateUser(uid, {
          password: newPassword,
          ...(!authUser.email
            ? { email: resolvedRealEmail || syntheticEmail, emailVerified: true }
            : {}),
        });
      }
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

    // Link any top-level memberships documents matching this phone to userId = uid
    if (membershipsSnap && !membershipsSnap.empty) {
      for (const memDoc of membershipsSnap.docs) {
        const memData = memDoc.data();
        await memDoc.ref.set({ userId: uid, uid, updatedAt: now }, { merge: true });
        const bId = String(memData.buildingId || "").trim();
        if (bId) {
          const flat = String(memData.flatId || memData.flatNumber || "Office").trim();
          const flats = getAssignedFlats(memData);
          mergedMemberships[bId] = {
            buildingId: bId,
            apartmentCode: String(memData.apartmentCode || ""),
            buildingName: String(memData.buildingName || bId),
            role: String(memData.role || "tenant"),
            flatId: flats[0] || flat || "Office",
            flatIds: flats.length > 0 ? flats : [flat || "Office"],
            status: String(memData.status || "approved"),
            isFoundingOwner: Boolean(memData.isFoundingOwner),
            joinedAt: Number(memData.joinedAt || now),
            approvedAt: Number(memData.approvedAt || now),
          };
          if (!nextActiveBuildingId) {
            nextActiveBuildingId = bId;
          }
        }
      }
    }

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
    const resolvedFullName = existingFullName || pendingInviteName || membershipName || "";
    const hasRealName = Boolean(resolvedFullName && resolvedFullName !== phone11);
    const resolvedAuthMethod =
      userDocData.authMethod === "email" || (!userDocData.authMethod && existingEmail)
        ? "email"
        : "phone_otp";

    await userRef.set(
      {
        uid,
        phone: phone11,
        email: resolvedEmail,
        fullName: resolvedFullName || phone11,
        username: typeof userDocData.username === "string" ? userDocData.username : "",
        authProvider: "phone_otp",
        authMethod: resolvedAuthMethod,
        emailVerified: true,
        mustChangePassword:
          newPassword
            ? false
            : resolvedAuthMethod === "email"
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

    const customToken = await adminAuth.createCustomToken(uid, { phone: phone11 });
    return NextResponse.json({
      ok: true,
      customToken,
      uid,
      isProfileComplete: hasRealName,
    });
  } catch (err: unknown) {
    console.error("POST /api/auth/sms-otp/verify error:", err);
    return jsonError(500, "INTERNAL_ERROR", "Failed to verify SMS OTP.");
  }
}
