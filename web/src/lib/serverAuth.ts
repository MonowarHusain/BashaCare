import { NextRequest, NextResponse } from "next/server";
import type { UserRole } from "@/lib/constants";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { getRoleFlags, RoleFlags } from "@/lib/rbac";

export interface VerifiedBuildingCaller {
  uid: string;
  email: string;
  displayName: string;
  userData: Record<string, unknown>;
  membership: Record<string, unknown>;
  roleFlags: RoleFlags;
}

export type ServerAuthResult =
  | { ok: true; caller: VerifiedBuildingCaller }
  | { ok: false; response: NextResponse };

export function jsonError(
  status: number,
  code: string,
  message: string,
  extra?: Record<string, unknown>
): NextResponse {
  return NextResponse.json(
    {
      code,
      error: message,
      message,
      ...(extra ?? {}),
    },
    { status }
  );
}

/**
 * Verifies the Bearer Firebase ID token, confirms approved membership in `buildingId`,
 * and checks that the caller's normalized role belongs to `allowedRoles`.
 */
export async function requireBuildingRole(
  request: NextRequest,
  buildingId: string,
  allowedRoles: readonly UserRole[]
): Promise<ServerAuthResult> {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return {
      ok: false,
      response: jsonError(
        401,
        "MISSING_AUTH_TOKEN",
        "Missing or invalid Authorization Bearer token."
      ),
    };
  }

  const idToken = authHeader.slice("Bearer ".length).trim();
  if (!idToken) {
    return {
      ok: false,
      response: jsonError(401, "EMPTY_AUTH_TOKEN", "Empty Bearer token."),
    };
  }

  if (!buildingId) {
    return {
      ok: false,
      response: jsonError(400, "MISSING_BUILDING_ID", "buildingId is required."),
    };
  }

  const adminAuth = getAdminAuth();
  const adminDb = getAdminDb();

  let callerUid = "";
  let callerTokenEmail = "";
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    callerUid = decoded.uid;
    callerTokenEmail = String(decoded.email || "");
  } catch {
    return {
      ok: false,
      response: jsonError(
        401,
        "INVALID_AUTH_TOKEN",
        "Unauthorized: invalid or expired Firebase ID token."
      ),
    };
  }

  const callerSnap = await adminDb.collection("users").doc(callerUid).get();
  if (!callerSnap.exists) {
    return {
      ok: false,
      response: jsonError(
        403,
        "CALLER_NOT_FOUND",
        "Caller user profile not found."
      ),
    };
  }

  const userData = (callerSnap.data() || {}) as Record<string, unknown>;
  const memberships = userData.memberships as
    | Record<string, Record<string, unknown>>
    | undefined;
  const membership = memberships?.[buildingId];

  const normalizedStatus = String(membership?.status || "").trim().toLowerCase();
  if (!membership || normalizedStatus !== "approved") {
    return {
      ok: false,
      response: jsonError(
        403,
        "FORBIDDEN_NOT_APPROVED",
        "Forbidden: you are not an approved member of this building."
      ),
    };
  }

  const roleFlags = getRoleFlags(
    membership.role as string | undefined,
    membership.isFoundingOwner as boolean | undefined
  );

  if (!allowedRoles.includes(roleFlags.normalizedRole)) {
    return {
      ok: false,
      response: jsonError(
        403,
        "FORBIDDEN_ROLE",
        "Forbidden: insufficient permissions for this operation."
      ),
    };
  }

  const displayName = String(
    userData.fullName ||
      userData.username ||
      userData.email ||
      callerTokenEmail ||
      "Committee Member"
  );

  return {
    ok: true,
    caller: {
      uid: callerUid,
      email: String(userData.email || callerTokenEmail || ""),
      displayName,
      userData,
      membership,
      roleFlags,
    },
  };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatTakaEmailText(amount: number): string {
  const num = Math.round(Number(amount) || 0);
  const absFormatted = Math.abs(num).toLocaleString("en-US");
  return num < 0 ? `-৳ ${absFormatted}` : `৳ ${absFormatted}`;
}
