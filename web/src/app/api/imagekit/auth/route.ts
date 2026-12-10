import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return NextResponse.json(
      { code: "MISSING_AUTH_TOKEN", error: "Missing Authorization Bearer token." },
      { status: 401 }
    );
  }

  const idToken = authHeader.slice("Bearer ".length).trim();
  if (!idToken) {
    return NextResponse.json(
      { code: "MISSING_AUTH_TOKEN", error: "Empty Authorization Bearer token." },
      { status: 401 }
    );
  }

  try {
    await getAdminAuth().verifyIdToken(idToken);
  } catch {
    return NextResponse.json(
      { code: "INVALID_AUTH_TOKEN", error: "Invalid or expired authentication token." },
      { status: 401 }
    );
  }

  const privateKey = (process.env.IMAGEKIT_PRIVATE_KEY || "").trim();
  const publicKey = (
    process.env.IMAGEKIT_PUBLIC_KEY ||
    process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY ||
    ""
  ).trim();
  const urlEndpoint = (
    process.env.IMAGEKIT_URL_ENDPOINT ||
    process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT ||
    ""
  ).trim();

  if (!privateKey || !publicKey || !urlEndpoint) {
    return NextResponse.json(
      { error: "IMAGEKIT_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const token = crypto.randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 1800;
  const signature = crypto
    .createHmac("sha1", privateKey)
    .update(token + expire)
    .digest("hex");

  return NextResponse.json(
    {
      token,
      expire,
      signature,
      publicKey,
      urlEndpoint: urlEndpoint.replace(/\/+$/, ""),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
