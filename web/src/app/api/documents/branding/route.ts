import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { jsonError } from "@/lib/serverAuth";
import { sanitizeBrandingInput } from "@/lib/documents/documentPolicy";
import {
  getCallerRoleFlags,
  resolveBuildingBranding,
  verifyAuthenticatedCaller,
} from "@/lib/documents/documentServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const caller = await verifyAuthenticatedCaller(req);
  if (!caller.ok) return caller.response;

  const buildingId = (req.nextUrl.searchParams.get("buildingId") || "").trim();
  if (!buildingId) {
    return jsonError(400, "MISSING_BUILDING_ID", "buildingId is required.");
  }

  const memberships = caller.userData.memberships as
    | Record<string, Record<string, unknown>>
    | undefined;
  const mem = memberships?.[buildingId];
  if (!mem || String(mem.status || "").trim().toLowerCase() !== "approved") {
    return jsonError(403, "FORBIDDEN_NOT_APPROVED", "Approved building membership required.");
  }

  const branding = await resolveBuildingBranding(buildingId);
  return NextResponse.json({ branding }, { status: 200 });
}

export async function PUT(req: NextRequest) {
  const caller = await verifyAuthenticatedCaller(req);
  if (!caller.ok) return caller.response;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError(400, "INVALID_JSON", "Malformed JSON request body.");
  }

  const buildingId = String(body.buildingId || "").trim();
  if (!buildingId) {
    return jsonError(400, "MISSING_BUILDING_ID", "buildingId is required.");
  }

  const memberships = caller.userData.memberships as
    | Record<string, Record<string, unknown>>
    | undefined;
  const mem = memberships?.[buildingId];
  if (!mem || String(mem.status || "").trim().toLowerCase() !== "approved") {
    return jsonError(403, "FORBIDDEN_NOT_APPROVED", "Approved building membership required.");
  }

  const { isManagerOrAdmin } = getCallerRoleFlags(caller.userData, buildingId);
  if (!isManagerOrAdmin) {
    return jsonError(
      403,
      "FORBIDDEN_MANAGEMENT_ONLY",
      "Only building Admins and Managers can customize document branding."
    );
  }

  const rawBranding =
    body.branding && typeof body.branding === "object"
      ? (body.branding as Record<string, unknown>)
      : body;

  const validated = sanitizeBrandingInput(rawBranding);
  if (!validated.ok) {
    return jsonError(400, validated.code, validated.error);
  }

  const adminDb = getAdminDb();
  const buildingRef = adminDb.collection("buildings").doc(buildingId);
  const snap = await buildingRef.get();
  if (!snap.exists) {
    return jsonError(404, "BUILDING_NOT_FOUND", "Building not found.");
  }

  const now = Date.now();
  const displayName = String(
    caller.userData.fullName || caller.userData.username || "Management"
  ).trim();

  await buildingRef.set(
    {
      documentBranding: {
        ...validated.data,
        updatedAt: now,
        updatedByUid: caller.uid,
        updatedByName: displayName,
      },
      updatedAt: now,
    },
    { merge: true }
  );

  const resolved = await resolveBuildingBranding(buildingId);
  return NextResponse.json({ branding: resolved }, { status: 200 });
}
