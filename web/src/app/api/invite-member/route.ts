import { NextRequest, NextResponse } from "next/server";
import { randomInt } from "crypto";
import { Resend } from "resend";
import { ALLOWED_USER_ROLES, UserRole } from "@/lib/constants";
import { getAssignedFlats } from "@/lib/rbac";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { isValidBdMobile, normalizeBdMobileInput } from "@/lib/phoneValidation";
import { escapeHtml, jsonError, requireBuildingRole } from "@/lib/serverAuth";
import { isZendSmsConfigured, sendZendSms } from "@/lib/zendSms";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TEMP_PASSWORD_CHARSET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateTempPassword(): string {
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += TEMP_PASSWORD_CHARSET[randomInt(0, TEMP_PASSWORD_CHARSET.length)];
  }
  return `Basha#${suffix}`;
}

function roleDisplayLabel(role: string): string {
  switch (role.toLowerCase()) {
    case "admin":
      return "Committee Admin (কমিটি অ্যাডমিন)";
    case "manager":
      return "Building Manager (বিল্ডিং ম্যানেজার)";
    case "owner":
      return "Flat Owner (ফ্ল্যাট মালিক)";
    default:
      return "Flat Tenant (ভাড়াটিয়া)";
  }
}

function buildInviteHtml(params: {
  buildingName: string;
  apartmentCode: string;
  tempName: string;
  roleLabel: string;
  flatId: string;
  email: string;
  tempPassword: string;
}): string {
  const bName = escapeHtml(params.buildingName);
  const aCode = escapeHtml(params.apartmentCode);
  const name = escapeHtml(params.tempName);
  const role = escapeHtml(params.roleLabel);
  const flat = escapeHtml(params.flatId);
  const email = escapeHtml(params.email);
  const pass = escapeHtml(params.tempPassword);

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>BashaCare Building Invitation</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <div style="max-width:560px;margin:32px auto;padding:0 16px;">
    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 4px 12px rgba(15,23,42,0.06);">
      <div style="background:#0369a1;padding:24px 28px;color:#ffffff;">
        <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;">BashaCare (বাসা-কেয়ার)</div>
        <div style="font-size:13px;opacity:0.9;margin-top:4px;">Building Membership Invitation • ভবনে যোগদানের আমন্ত্রণ</div>
      </div>
      <div style="padding:28px;">
        <p style="margin:0 0 12px;font-size:15px;line-height:1.5;">
          Hello <strong>${name}</strong>,
        </p>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">
          You have been invited and pre-approved to join <strong>${bName}</strong>${aCode ? ` (<code style="background:#f1f5f9;padding:2px 6px;border-radius:4px;">${aCode}</code>)` : ""} on BashaCare.
          <br />
          <span style="color:#475569;">আপনাকে <strong>${bName}</strong>-এর BashaCare পোর্টালে অনুমোদিত সদস্য হিসেবে যুক্ত করা হয়েছে।</span>
        </p>

        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:20px;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <tr>
              <td style="padding:6px 0;color:#64748b;font-weight:600;">Building / ভবন:</td>
              <td style="padding:6px 0;text-align:right;font-weight:700;color:#0f172a;">${bName}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#64748b;font-weight:600;">Assigned Role / পদবি:</td>
              <td style="padding:6px 0;text-align:right;font-weight:700;color:#0369a1;">${role}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#64748b;font-weight:600;">Assigned Flat / ফ্ল্যাট:</td>
              <td style="padding:6px 0;text-align:right;font-weight:800;color:#0f172a;">${flat}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#64748b;font-weight:600;">Login Email / ইমেইল:</td>
              <td style="padding:6px 0;text-align:right;font-family:monospace;font-weight:700;color:#0f172a;">${email}</td>
            </tr>
          </table>
        </div>

        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:16px;text-align:center;margin-bottom:20px;">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#1e40af;font-weight:700;margin-bottom:8px;">
            Temporary Password • অস্থায়ী পাসওয়ার্ড
          </div>
          <div style="display:inline-block;background:#ffffff;border:1.5px solid #93c5fd;border-radius:8px;padding:10px 20px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:20px;font-weight:800;letter-spacing:0.06em;color:#0f172a;">
            ${pass}
          </div>
          <p style="margin:10px 0 0;font-size:12px;color:#1e3a8a;line-height:1.5;">
            For security, you will be required to set your own password and complete your profile on first sign-in.
            <br />
            প্রথম লগইনের সময় নিরাপত্তার জন্য আপনাকে অবশ্যই নতুন পাসওয়ার্ড ও প্রোফাইল সেট করতে হবে।
          </p>
        </div>

        <div style="text-align:center;margin-bottom:18px;">
          <a href="https://bashacare-web.vercel.app/login" style="display:inline-block;background:#0369a1;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">
            Sign In on Web Portal
          </a>
        </div>

        <p style="margin:0;font-size:12px;color:#64748b;text-align:center;line-height:1.6;">
          Web Portal: <a href="https://bashacare-web.vercel.app" style="color:#0369a1;">https://bashacare-web.vercel.app</a>
          <br />
          Or sign in directly from the <strong>BashaCare Android App</strong> using your email and temporary password above.
        </p>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function buildMergedFlatHtml(params: {
  buildingName: string;
  fullName: string;
  roleLabel: string;
  flatId: string;
  allFlats: string[];
}): string {
  const bName = escapeHtml(params.buildingName);
  const name = escapeHtml(params.fullName || "Member");
  const role = escapeHtml(params.roleLabel);
  const flat = escapeHtml(params.flatId);
  const allFlats = escapeHtml(params.allFlats.join(", "));

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>New Flat Linked on BashaCare</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <div style="max-width:560px;margin:32px auto;padding:0 16px;">
    <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 4px 12px rgba(15,23,42,0.06);">
      <div style="background:#0369a1;padding:24px 28px;color:#ffffff;">
        <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;">BashaCare (বাসা-কেয়ার)</div>
        <div style="font-size:13px;opacity:0.9;margin-top:4px;">Flat Assignment Update • নতুন ফ্ল্যাট যুক্ত হয়েছে</div>
      </div>
      <div style="padding:28px;">
        <p style="margin:0 0 12px;font-size:15px;">Hello <strong>${name}</strong>,</p>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">
          Flat <strong>${flat}</strong> in <strong>${bName}</strong> has been linked to your existing BashaCare account.
          <br />
          <span style="color:#475569;"><strong>${bName}</strong>-এর ফ্ল্যাট <strong>${flat}</strong> আপনার বিদ্যমান BashaCare অ্যাকাউন্টের সাথে যুক্ত করা হয়েছে।</span>
        </p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:20px;font-size:13px;">
          <div style="margin-bottom:6px;"><strong>Building:</strong> ${bName}</div>
          <div style="margin-bottom:6px;"><strong>Role:</strong> ${role}</div>
          <div><strong>Assigned Flats:</strong> <span style="font-family:monospace;font-weight:700;">${allFlats}</span></div>
        </div>
        <p style="margin:0 0 18px;font-size:13px;color:#334155;line-height:1.5;">
          Please sign in with your <strong>existing BashaCare password</strong> on the Web portal or Android app—your password was not changed.
        </p>
        <div style="text-align:center;">
          <a href="https://bashacare-web.vercel.app/login" style="display:inline-block;background:#0369a1;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">
            Open BashaCare Web Portal
          </a>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export async function POST(req: NextRequest) {
  try {
    let body: {
      buildingId?: string;
      email?: string;
      tempName?: string;
      phone?: string;
      role?: string;
      flatId?: string;
      mergeExisting?: boolean;
    };
    try {
      const parsed: unknown = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return jsonError(400, "INVALID_JSON", "Invalid JSON request body.");
      }
      body = parsed as typeof body;
    } catch {
      return jsonError(400, "INVALID_JSON", "Invalid JSON request body.");
    }

    const buildingId = typeof body.buildingId === "string" ? body.buildingId.trim() : "";
    const normalizedEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const tempName = typeof body.tempName === "string" ? body.tempName.trim() : "";
    const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";
    const requestedRoleRaw = (typeof body.role === "string" ? body.role.trim().toLowerCase() : "") as UserRole;
    const rawFlatInput = typeof body.flatId === "string" ? body.flatId.trim() : "";
    const mergeExisting = body.mergeExisting === true;

    if (tempName.length > 100 || rawFlatInput.length > 24 || normalizedEmail.length > 200) {
      return jsonError(400, "INPUT_TOO_LONG", "Provided field exceeds maximum length.");
    }

    const guard = await requireBuildingRole(req, buildingId, ["admin", "manager"]);
    if (!guard.ok) return guard.response;

    const { uid: callerUid, roleFlags } = guard.caller;
    const { isAdmin: isCallerAdmin, isManager: isCallerManager } = roleFlags;

    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return jsonError(400, "INVALID_EMAIL", "A valid email address is required.");
    }
    if (!normalizedEmail && !rawPhone) {
      return jsonError(
        400,
        "MISSING_CONTACT",
        "Provide either an email address or a valid 11-digit mobile number."
      );
    }
    if (!tempName) {
      return jsonError(400, "MISSING_TEMP_NAME", "Temporary name is required.");
    }
    if (rawPhone && !isValidBdMobile(rawPhone)) {
      return jsonError(
        400,
        "INVALID_PHONE",
        "Enter a valid 11-digit Bangladesh mobile number (013-019)."
      );
    }
    const normalizedPhone = rawPhone ? normalizeBdMobileInput(rawPhone) : "";
    if (!ALLOWED_USER_ROLES.has(requestedRoleRaw)) {
      return jsonError(
        400,
        "INVALID_ROLE",
        "Invalid role. Must be owner, tenant, manager, or admin."
      );
    }

    if (isCallerManager && !isCallerAdmin && (requestedRoleRaw === "admin" || requestedRoleRaw === "manager")) {
      return jsonError(
        403,
        "MANAGER_ROLE_ESCALATION_FORBIDDEN",
        "Forbidden: Managers can only invite Owners or Tenants."
      );
    }

    const adminAuth = getAdminAuth();
    const adminDb = getAdminDb();

    // Validate flatId (required for owner/tenant; optional/default "Office" for manager/admin)
    const isResidentRole = requestedRoleRaw === "owner" || requestedRoleRaw === "tenant";
    if (isResidentRole && !rawFlatInput) {
      return NextResponse.json(
        { error: "Flat number is required for Owner and Tenant invites." },
        { status: 400 }
      );
    }
    const cleanFlatId = rawFlatInput
      ? rawFlatInput.toUpperCase()
      : requestedRoleRaw === "manager" || requestedRoleRaw === "admin"
      ? "Office"
      : "";

    if (!cleanFlatId) {
      return NextResponse.json({ error: "Flat number is required." }, { status: 400 });
    }

    // Fetch building metadata
    const buildingSnap = await adminDb.collection("buildings").doc(buildingId).get();
    if (!buildingSnap.exists) {
      return NextResponse.json({ error: "Building not found." }, { status: 404 });
    }
    const buildingData = buildingSnap.data() || {};
    const buildingName = String(buildingData.name || buildingId);
    const apartmentCode = String(buildingData.apartmentCode || "");
    const now = Date.now();

    // Phone-only member branch (skips Resend email, authenticates via Zend SMS OTP)
    if (!normalizedEmail && normalizedPhone) {
      const e164Phone = `+88${normalizedPhone}`;
      let existingPhoneUid: string | null = null;
      let existingPhoneDisplayName = "";
      let existingPhoneEmail = "";

      try {
        const byPhone = await adminAuth.getUserByPhoneNumber(e164Phone);
        existingPhoneUid = byPhone.uid;
        existingPhoneDisplayName = byPhone.displayName || "";
        existingPhoneEmail = byPhone.email || "";
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code !== "auth/user-not-found") {
          throw err;
        }
      }

      if (!existingPhoneUid) {
        const byDoc = await adminDb
          .collection("users")
          .where("phone", "==", normalizedPhone)
          .limit(1)
          .get();
        if (!byDoc.empty) {
          existingPhoneUid = byDoc.docs[0].id;
        }
      }

      const targetFlatLabel =
        cleanFlatId.toUpperCase() === "OFFICE" ? "Office" : cleanFlatId.toUpperCase();

      if (existingPhoneUid) {
        const existingUserRef = adminDb.collection("users").doc(existingPhoneUid);
        const existingUserSnap = await existingUserRef.get();
        const existingUserData = existingUserSnap.exists ? existingUserSnap.data() || {} : {};
        const existingMemberships = (existingUserData.memberships || {}) as Record<
          string,
          Record<string, unknown>
        >;
        const existingMemInBuilding = existingMemberships[buildingId] as
          | {
              role?: string;
              flatId?: string;
              flatIds?: string[];
              status?: string;
              isFoundingOwner?: boolean;
              joinedAt?: number;
              approvedAt?: number;
            }
          | undefined;
        const existingFlatsInBuilding = getAssignedFlats(existingMemInBuilding);
        const existingRoleInBuilding = existingMemInBuilding?.role || null;
        const hasOtherBuildings = Object.keys(existingMemberships).some(
          (bId) => bId !== buildingId
        );

        if (!mergeExisting) {
          return NextResponse.json(
            {
              code: "PHONE_ALREADY_REGISTERED",
              message: "This mobile number is already registered on BashaCare.",
              existingUser: {
                uid: existingPhoneUid,
                fullName: String(
                  existingUserData.fullName || existingPhoneDisplayName || normalizedPhone
                ),
                email: String(existingUserData.email || existingPhoneEmail || ""),
                phone: normalizedPhone,
                existingRoleInBuilding,
                existingFlatsInBuilding,
                hasOtherBuildings,
              },
            },
            { status: 409 }
          );
        }

        let resolvedRole = requestedRoleRaw;
        let preservedFoundingOwner = Boolean(existingMemInBuilding?.isFoundingOwner);
        if (
          existingMemInBuilding &&
          (existingMemInBuilding.role?.toLowerCase() === "admin" ||
            existingMemInBuilding.isFoundingOwner === true)
        ) {
          resolvedRole = "admin";
          preservedFoundingOwner = Boolean(existingMemInBuilding.isFoundingOwner);
        } else if (
          isCallerManager &&
          !isCallerAdmin &&
          existingMemInBuilding?.role?.toLowerCase() === "manager"
        ) {
          resolvedRole = "manager";
        }

        const mergedFlatIds = Array.from(
          new Set(
            [...existingFlatsInBuilding, targetFlatLabel]
              .map((f) => f.trim().toUpperCase())
              .filter((f) => f.length > 0 && f !== "OFFICE")
          )
        );
        const finalFlatIds = mergedFlatIds.length > 0 ? mergedFlatIds : [targetFlatLabel];
        const existingPrimaryFlat =
          typeof existingMemInBuilding?.flatId === "string"
            ? existingMemInBuilding.flatId.trim()
            : "";
        const primaryFlatId =
          existingPrimaryFlat && existingPrimaryFlat.toUpperCase() !== "OFFICE"
            ? existingPrimaryFlat
            : targetFlatLabel;

        const updatedMembership = {
          buildingId,
          apartmentCode,
          buildingName,
          role: resolvedRole,
          flatId: primaryFlatId,
          flatIds: finalFlatIds,
          status: "approved",
          isFoundingOwner: preservedFoundingOwner,
          joinedAt: existingMemInBuilding?.joinedAt || now,
          approvedAt: existingMemInBuilding?.approvedAt || now,
        };

        await existingUserRef.set(
          {
            uid: existingPhoneUid,
            email: String(existingUserData.email || existingPhoneEmail || ""),
            fullName: String(
              existingUserData.fullName || existingPhoneDisplayName || tempName
            ),
            phone: normalizedPhone,
            username: String(existingUserData.username || ""),
            authMethod:
              existingUserData.authMethod === "email" && existingUserData.email
                ? "email"
                : "phone_otp",
            emailVerified: true,
            mustChangePassword: Boolean(
              existingUserData.mustChangePassword && existingUserData.email
            ),
            profileCompleted: true,
            activeBuildingId: existingUserData.activeBuildingId || buildingId,
            updatedAt: now,
            createdAt: Number(existingUserData.createdAt || now),
            memberships: {
              ...existingMemberships,
              [buildingId]: updatedMembership,
            },
          },
          { merge: true }
        );

        if (
          targetFlatLabel.toUpperCase() !== "OFFICE" &&
          targetFlatLabel.toUpperCase() !== "COMMON"
        ) {
          const flatDocId = `${buildingId}_${targetFlatLabel}`;
          const flatPayload: Record<string, unknown> = {
            id: flatDocId,
            docId: flatDocId,
            buildingId,
            flatId: targetFlatLabel,
            flatNumber: targetFlatLabel,
            updatedAt: now,
          };
          if (resolvedRole === "owner" || resolvedRole === "admin") {
            flatPayload.ownerId = existingPhoneUid;
            flatPayload.ownerName = String(
              existingUserData.fullName || existingPhoneDisplayName || tempName
            );
            flatPayload.ownerPhone = normalizedPhone;
          } else if (resolvedRole === "tenant") {
            flatPayload.activeTenantId = existingPhoneUid;
            flatPayload.tenantName = String(
              existingUserData.fullName || existingPhoneDisplayName || tempName
            );
            flatPayload.tenantPhone = normalizedPhone;
            flatPayload.tenantMoveInDate = now;
          }
          await adminDb.collection("flats").doc(flatDocId).set(flatPayload, { merge: true });
        }

        let smsSent = false;
        if (isZendSmsConfigured()) {
          try {
            await sendZendSms(
              normalizedPhone,
              `BashaCare: Flat ${targetFlatLabel} was added to your account in ${buildingName}. Open BashaCare and activate with SMS OTP. - Developed by iMono`,
              `invite-${buildingId}-${normalizedPhone}`
            );
            smsSent = true;
          } catch (smsErr) {
            console.warn("Merge SMS welcome failed (non-blocking):", smsErr);
          }
        }

        return NextResponse.json({
          status: "merged",
          uid: existingPhoneUid,
          phone: normalizedPhone,
          flatIds: finalFlatIds,
          authMethod: "phone_otp",
          smsSent,
        });
      }

      // Brand-new phone-only user
      const createdPhoneUser = await adminAuth.createUser({
        phoneNumber: e164Phone,
        displayName: tempName,
      });
      const newPhoneUid = createdPhoneUser.uid;

      try {
        await adminDb
          .collection("users")
          .doc(newPhoneUid)
          .set({
            uid: newPhoneUid,
            email: "",
            fullName: tempName,
            phone: normalizedPhone,
            username: "",
            authMethod: "phone_otp",
            emailVerified: true,
            activeBuildingId: buildingId,
            mustChangePassword: false,
            profileCompleted: true,
            invitedBy: callerUid,
            createdAt: now,
            updatedAt: now,
            memberships: {
              [buildingId]: {
                buildingId,
                apartmentCode,
                buildingName,
                role: requestedRoleRaw,
                flatId: targetFlatLabel,
                flatIds: [targetFlatLabel],
                status: "approved",
                isFoundingOwner: false,
                joinedAt: now,
                approvedAt: now,
              },
            },
          });

        if (
          targetFlatLabel.toUpperCase() !== "OFFICE" &&
          targetFlatLabel.toUpperCase() !== "COMMON"
        ) {
          const flatDocId = `${buildingId}_${targetFlatLabel}`;
          const flatPayload: Record<string, unknown> = {
            id: flatDocId,
            docId: flatDocId,
            buildingId,
            flatId: targetFlatLabel,
            flatNumber: targetFlatLabel,
            updatedAt: now,
          };
          if (requestedRoleRaw === "owner" || requestedRoleRaw === "admin") {
            flatPayload.ownerId = newPhoneUid;
            flatPayload.ownerName = tempName;
            flatPayload.ownerPhone = normalizedPhone;
          } else if (requestedRoleRaw === "tenant") {
            flatPayload.activeTenantId = newPhoneUid;
            flatPayload.tenantName = tempName;
            flatPayload.tenantPhone = normalizedPhone;
            flatPayload.tenantMoveInDate = now;
          }
          await adminDb.collection("flats").doc(flatDocId).set(flatPayload, { merge: true });
        }
      } catch (phoneCreateErr) {
        await adminAuth.deleteUser(newPhoneUid).catch(() => undefined);
        await adminDb.collection("users").doc(newPhoneUid).delete().catch(() => undefined);
        throw phoneCreateErr;
      }

      let smsSent = false;
      if (isZendSmsConfigured()) {
        try {
          await sendZendSms(
            normalizedPhone,
            `BashaCare: You were added to ${buildingName} (Flat ${targetFlatLabel}). Open BashaCare and activate with SMS OTP. - Developed by iMono`,
            `invite-${buildingId}-${normalizedPhone}`
          );
          smsSent = true;
        } catch (smsErr) {
          console.warn("Invite SMS welcome failed (non-blocking):", smsErr);
        }
      }

      return NextResponse.json({
        status: "invited",
        uid: newPhoneUid,
        phone: normalizedPhone,
        flatId: targetFlatLabel,
        role: requestedRoleRaw,
        authMethod: "phone_otp",
        smsSent,
      });
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      return NextResponse.json(
        { error: "Email service not configured on server (RESEND_API_KEY missing)." },
        { status: 500 }
      );
    }
    const resend = new Resend(resendApiKey);
    const fromEmail =
      process.env.RESEND_FROM_EMAIL || "BashaCare <no-reply@mail.mono.bro.bd>";

    // 2. Check Existing Account
    let existingAuthUser: Awaited<ReturnType<typeof adminAuth.getUserByEmail>> | null = null;
    try {
      existingAuthUser = await adminAuth.getUserByEmail(normalizedEmail);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code !== "auth/user-not-found") {
        throw err;
      }
    }

    if (existingAuthUser) {
      const existingUid = existingAuthUser.uid;
      const existingUserRef = adminDb.collection("users").doc(existingUid);
      const existingUserSnap = await existingUserRef.get();
      const existingUserData = existingUserSnap.exists ? existingUserSnap.data() || {} : {};
      const existingMemberships = (existingUserData.memberships || {}) as Record<
        string,
        Record<string, unknown>
      >;
      const existingMemInBuilding = existingMemberships[buildingId] as
        | {
            role?: string;
            flatId?: string;
            flatIds?: string[];
            status?: string;
            isFoundingOwner?: boolean;
            joinedAt?: number;
            approvedAt?: number;
          }
        | undefined;

      const existingFlatsInBuilding = getAssignedFlats(existingMemInBuilding);
      const existingRoleInBuilding = existingMemInBuilding?.role || null;
      const hasOtherBuildings = Object.keys(existingMemberships).some((bId) => bId !== buildingId);

      // Case A: Conflict prompt unless mergeExisting === true
      if (!mergeExisting) {
        return NextResponse.json(
          {
            code: "EMAIL_ALREADY_REGISTERED",
            message: "This email is already registered on BashaCare.",
            existingUser: {
              uid: existingUid,
              fullName: String(
                existingUserData.fullName || existingAuthUser.displayName || ""
              ),
              email: normalizedEmail,
              existingRoleInBuilding,
              existingFlatsInBuilding,
              hasOtherBuildings,
            },
          },
          { status: 409 }
        );
      }

      // Case B: Merge flat into existing account without changing password or mustChangePassword
      let resolvedRole = requestedRoleRaw;
      let preservedFoundingOwner = Boolean(existingMemInBuilding?.isFoundingOwner);

      if (
        existingMemInBuilding &&
        (existingMemInBuilding.role?.toLowerCase() === "admin" ||
          existingMemInBuilding.isFoundingOwner === true)
      ) {
        resolvedRole = "admin";
        preservedFoundingOwner = Boolean(existingMemInBuilding.isFoundingOwner);
      } else if (
        isCallerManager &&
        !isCallerAdmin &&
        existingMemInBuilding?.role?.toLowerCase() === "manager"
      ) {
        resolvedRole = "manager";
      }

      const normalizedNewFlat =
        cleanFlatId.toUpperCase() === "OFFICE" ? "Office" : cleanFlatId.toUpperCase();
      const mergedFlatIds = Array.from(
        new Set(
          [...existingFlatsInBuilding, normalizedNewFlat]
            .map((f) => f.trim().toUpperCase())
            .filter((f) => f.length > 0 && f !== "OFFICE")
        )
      );
      const finalFlatIds =
        mergedFlatIds.length > 0 ? mergedFlatIds : [normalizedNewFlat];
      const existingPrimaryFlat =
        typeof existingMemInBuilding?.flatId === "string"
          ? existingMemInBuilding.flatId.trim()
          : "";
      const primaryFlatId =
        existingPrimaryFlat && existingPrimaryFlat.toUpperCase() !== "OFFICE"
          ? existingPrimaryFlat
          : normalizedNewFlat;

      const updatedMembership = {
        buildingId,
        apartmentCode,
        buildingName,
        role: resolvedRole,
        flatId: primaryFlatId,
        flatIds: finalFlatIds,
        status: "approved",
        isFoundingOwner: preservedFoundingOwner,
        joinedAt: existingMemInBuilding?.joinedAt || now,
        approvedAt: existingMemInBuilding?.approvedAt || now,
      };

      const userUpdatePayload: Record<string, unknown> = {
        [`memberships.${buildingId}`]: updatedMembership,
        updatedAt: now,
      };
      if (!existingUserData.activeBuildingId) {
        userUpdatePayload.activeBuildingId = buildingId;
      }

      if (existingUserSnap.exists) {
        await existingUserRef.update(userUpdatePayload);
      } else {
        await existingUserRef.set(
          {
            uid: existingUid,
            email: normalizedEmail,
            fullName: existingAuthUser.displayName || tempName,
            phone: normalizedPhone || existingAuthUser.phoneNumber || "",
            username: "",
            emailVerified: existingAuthUser.emailVerified,
            activeBuildingId: buildingId,
            mustChangePassword: false,
            profileCompleted: true,
            createdAt: now,
            updatedAt: now,
            memberships: {
              [buildingId]: updatedMembership,
            },
          },
          { merge: true }
        );
      }

      // Link flats/{buildingId}_{flatId}
      if (
        normalizedNewFlat.toUpperCase() !== "OFFICE" &&
        normalizedNewFlat.toUpperCase() !== "COMMON"
      ) {
        const flatDocId = `${buildingId}_${normalizedNewFlat}`;
        const flatPayload: Record<string, unknown> = {
          id: flatDocId,
          docId: flatDocId,
          buildingId,
          flatId: normalizedNewFlat,
          flatNumber: normalizedNewFlat,
          updatedAt: now,
        };
        if (resolvedRole === "owner" || resolvedRole === "admin") {
          flatPayload.ownerId = existingUid;
          flatPayload.ownerName = String(
            existingUserData.fullName || existingAuthUser.displayName || tempName
          );
          if (existingUserData.phone || normalizedPhone) {
            flatPayload.ownerPhone = String(existingUserData.phone || normalizedPhone);
          }
        } else if (resolvedRole === "tenant") {
          flatPayload.activeTenantId = existingUid;
          flatPayload.tenantName = String(
            existingUserData.fullName || existingAuthUser.displayName || tempName
          );
          if (existingUserData.phone || normalizedPhone) {
            flatPayload.tenantPhone = String(existingUserData.phone || normalizedPhone);
          }
          flatPayload.tenantMoveInDate = now;
        }
        await adminDb.collection("flats").doc(flatDocId).set(flatPayload, { merge: true });
      }

      const emailResult = await resend.emails.send({
        from: fromEmail,
        to: normalizedEmail,
        subject: `BashaCare: Flat ${normalizedNewFlat} linked in ${buildingName}`,
        html: buildMergedFlatHtml({
          buildingName,
          fullName: String(
            existingUserData.fullName || existingAuthUser.displayName || tempName
          ),
          roleLabel: roleDisplayLabel(resolvedRole),
          flatId: normalizedNewFlat,
          allFlats: finalFlatIds,
        }),
      });

      if (emailResult.error) {
        return NextResponse.json(
          {
            error: `Flat merged, but failed to send notification email: ${emailResult.error.message}`,
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        status: "merged",
        uid: existingUid,
        flatIds: finalFlatIds,
      });
    }

    // Case C: Brand New Email
    const tempPassword = generateTempPassword();
    const createdUser = await adminAuth.createUser({
      email: normalizedEmail,
      password: tempPassword,
      displayName: tempName,
      emailVerified: true,
    });

    const newUid = createdUser.uid;
    const finalFlat =
      cleanFlatId.toUpperCase() === "OFFICE" ? "Office" : cleanFlatId.toUpperCase();

    try {
      await adminDb
        .collection("users")
        .doc(newUid)
        .set({
          uid: newUid,
          email: normalizedEmail,
          fullName: tempName,
          phone: normalizedPhone,
          username: "",
          emailVerified: true,
          activeBuildingId: buildingId,
          mustChangePassword: true,
          profileCompleted: false,
          invitedBy: callerUid,
          createdAt: now,
          updatedAt: now,
          memberships: {
            [buildingId]: {
              buildingId,
              apartmentCode,
              buildingName,
              role: requestedRoleRaw,
              flatId: finalFlat,
              flatIds: [finalFlat],
              status: "approved",
              isFoundingOwner: false,
              joinedAt: now,
              approvedAt: now,
            },
          },
        });

      if (
        finalFlat.toUpperCase() !== "OFFICE" &&
        finalFlat.toUpperCase() !== "COMMON"
      ) {
        const flatDocId = `${buildingId}_${finalFlat}`;
        const flatPayload: Record<string, unknown> = {
          id: flatDocId,
          docId: flatDocId,
          buildingId,
          flatId: finalFlat,
          flatNumber: finalFlat,
          updatedAt: now,
        };
        if (requestedRoleRaw === "owner" || requestedRoleRaw === "admin") {
          flatPayload.ownerId = newUid;
          flatPayload.ownerName = tempName;
          if (normalizedPhone) {
            flatPayload.ownerPhone = normalizedPhone;
          }
        } else if (requestedRoleRaw === "tenant") {
          flatPayload.activeTenantId = newUid;
          flatPayload.tenantName = tempName;
          if (normalizedPhone) {
            flatPayload.tenantPhone = normalizedPhone;
          }
          flatPayload.tenantMoveInDate = now;
        }
        await adminDb.collection("flats").doc(flatDocId).set(flatPayload, { merge: true });
      }

      const emailResult = await resend.emails.send({
        from: fromEmail,
        to: normalizedEmail,
        subject: `You're invited to ${buildingName} on BashaCare`,
        html: buildInviteHtml({
          buildingName,
          apartmentCode,
          tempName,
          roleLabel: roleDisplayLabel(requestedRoleRaw),
          flatId: finalFlat,
          email: normalizedEmail,
          tempPassword,
        }),
      });

      if (emailResult.error) {
        // Roll back created account if email delivery fails so admin can retry cleanly
        await adminAuth.deleteUser(newUid).catch(() => undefined);
        await adminDb.collection("users").doc(newUid).delete().catch(() => undefined);
        return NextResponse.json(
          { error: `Failed to send invite email: ${emailResult.error.message}` },
          { status: 502 }
        );
      }

      return NextResponse.json({
        status: "invited",
        uid: newUid,
        email: normalizedEmail,
        flatId: finalFlat,
        role: requestedRoleRaw,
      });
    } catch (innerErr) {
      await adminAuth.deleteUser(newUid).catch(() => undefined);
      await adminDb.collection("users").doc(newUid).delete().catch(() => undefined);
      throw innerErr;
    }
  } catch (err: unknown) {
    console.error("POST /api/invite-member error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return jsonError(500, "INTERNAL_ERROR", message);
  }
}
