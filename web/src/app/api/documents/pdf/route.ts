import { NextRequest, NextResponse } from "next/server";
import { generateAuthorizedDocumentPdf } from "@/lib/documents/documentServer";
import { jsonError } from "@/lib/serverAuth";
import type { DocumentGenerateRequest } from "@/types/documents";

export const runtime = "nodejs";
export const maxDuration = 30;
export const dynamic = "force-dynamic";

function buildPdfResponse(params: {
  pdfBuffer: Buffer;
  filename: string;
  docNumber: string;
  verifyToken: string;
  download: boolean;
}) {
  const dispositionType = params.download ? "attachment" : "inline";
  return new NextResponse(new Uint8Array(params.pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${dispositionType}; filename="${params.filename.replace(/[^A-Za-z0-9._-]/g, "_")}"`,
      "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
      Pragma: "no-cache",
      "X-Content-Type-Options": "nosniff",
      "X-BashaCare-Document-Id": params.docNumber,
      "X-BashaCare-Verify-Token": params.verifyToken,
    },
  });
}

export async function POST(req: NextRequest) {
  let rawBody: Record<string, unknown>;
  try {
    rawBody = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError(400, "INVALID_JSON", "Malformed JSON request body.");
  }

  const download = Boolean(rawBody.download);
  const body: Partial<DocumentGenerateRequest> = {
    type: typeof rawBody.type === "string" ? (rawBody.type as DocumentGenerateRequest["type"]) : undefined,
    buildingId: typeof rawBody.buildingId === "string" ? rawBody.buildingId : undefined,
    lang: typeof rawBody.lang === "string" ? (rawBody.lang as DocumentGenerateRequest["lang"]) : undefined,
    paperSize: typeof rawBody.paperSize === "string" ? (rawBody.paperSize as DocumentGenerateRequest["paperSize"]) : undefined,
    billId: typeof rawBody.billId === "string" ? rawBody.billId : undefined,
    ticketId: typeof rawBody.ticketId === "string" ? rawBody.ticketId : undefined,
    monthKey: typeof rawBody.monthKey === "string" ? rawBody.monthKey : undefined,
    flatNumber: typeof rawBody.flatNumber === "string" ? rawBody.flatNumber : undefined,
  };

  try {
    const result = await generateAuthorizedDocumentPdf({ req, body });
    if (!result.ok) return result.response;

    return buildPdfResponse({
      pdfBuffer: result.pdfBuffer,
      filename: result.filename,
      docNumber: result.docNumber,
      verifyToken: result.verifyToken,
      download,
    });
  } catch (err) {
    console.error("[DocumentPdfAPI] Generation failed:", err);
    return jsonError(
      503,
      "PDF_RENDERER_UNAVAILABLE",
      "Unable to generate PDF document right now. Please try again."
    );
  }
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const download = sp.get("download") === "1" || sp.get("download") === "true";
  const body: Partial<DocumentGenerateRequest> = {
    type: (sp.get("type") || undefined) as DocumentGenerateRequest["type"],
    buildingId: sp.get("buildingId") || undefined,
    lang: (sp.get("lang") || undefined) as DocumentGenerateRequest["lang"],
    paperSize: (sp.get("paperSize") || undefined) as DocumentGenerateRequest["paperSize"],
    billId: sp.get("billId") || undefined,
    ticketId: sp.get("ticketId") || undefined,
    monthKey: sp.get("monthKey") || undefined,
    flatNumber: sp.get("flatNumber") || undefined,
  };

  try {
    const result = await generateAuthorizedDocumentPdf({ req, body });
    if (!result.ok) return result.response;

    return buildPdfResponse({
      pdfBuffer: result.pdfBuffer,
      filename: result.filename,
      docNumber: result.docNumber,
      verifyToken: result.verifyToken,
      download,
    });
  } catch (err) {
    console.error("[DocumentPdfAPI] GET generation failed:", err);
    return jsonError(
      503,
      "PDF_RENDERER_UNAVAILABLE",
      "Unable to generate PDF document right now. Please try again."
    );
  }
}
