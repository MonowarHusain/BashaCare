import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { jsonError, requireBuildingRole } from "@/lib/serverAuth";

export const runtime = "nodejs";

interface UploadSignBody {
  buildingId?: unknown;
  ticketId?: unknown;
}

function sanitizePathSegment(raw: unknown): string {
  return String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "");
}

export async function POST(request: NextRequest) {
  let body: UploadSignBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
    }
    body = parsed as UploadSignBody;
  } catch {
    return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
  }

  const buildingId = sanitizePathSegment(body.buildingId);
  const ticketId = sanitizePathSegment(body.ticketId);
  if (!buildingId || !ticketId || buildingId.length > 128 || ticketId.length > 128) {
    return jsonError(
      400,
      "MISSING_PARAMETERS",
      "Valid buildingId and ticketId are required."
    );
  }

  const authResult = await requireBuildingRole(request, buildingId, [
    "admin",
    "manager",
    "owner",
    "tenant",
  ]);
  if (!authResult.ok) {
    return authResult.response;
  }

  const publicKey = (
    process.env.IMAGEKIT_PUBLIC_KEY ||
    process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY ||
    ""
  ).trim();
  const privateKey = (process.env.IMAGEKIT_PRIVATE_KEY || "").trim();
  const urlEndpoint = (
    process.env.IMAGEKIT_URL_ENDPOINT ||
    process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT ||
    ""
  ).trim();

  if (!publicKey || !privateKey || !urlEndpoint) {
    return jsonError(
      503,
      "IMAGEKIT_NOT_CONFIGURED",
      "ImageKit environment variables are not configured."
    );
  }

  const token = crypto.randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 1800;
  const signature = crypto
    .createHmac("sha1", privateKey)
    .update(`${token}${expire}`)
    .digest("hex");

  return NextResponse.json({
    token,
    expire,
    signature,
    publicKey,
    urlEndpoint: urlEndpoint.replace(/\/+$/, ""),
    folder: `/bashacare/${buildingId}/tickets/${ticketId}`,
  });
}
