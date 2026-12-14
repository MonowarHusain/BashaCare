import { NextRequest, NextResponse } from "next/server";
import { lookupDocumentByVerifyToken } from "@/lib/documents/documentServer";
import { jsonError } from "@/lib/serverAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = (req.nextUrl.searchParams.get("token") || "").trim();
  if (!token) {
    return jsonError(400, "MISSING_TOKEN", "Verification token is required.");
  }

  try {
    const result = await lookupDocumentByVerifyToken(token);
    if (!result) {
      return jsonError(
        404,
        "DOCUMENT_NOT_FOUND",
        "No issued BashaCare document matches this verification token."
      );
    }

    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("[DocumentVerifyAPI] Lookup error:", err);
    return jsonError(500, "VERIFY_LOOKUP_FAILED", "Failed to verify document token.");
  }
}
