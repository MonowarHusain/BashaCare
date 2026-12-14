import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { getRoleFlags } from "@/lib/rbac";
import {
  calculateCommitteeCashflow,
  calculateDieselBurnRateLph,
  resolveTicketCost,
} from "@/lib/domainMath";
import { isTicketFinalized } from "@/lib/constants";
import { mapFirestoreTicket, toMillis, type TicketRecord } from "@/lib/exportUtils";
import { jsonError } from "@/lib/serverAuth";
import type { BuildingExpense, ServiceBill } from "@/types/accounting";
import type {
  BuildingBrandingConfig,
  DocumentGenerateRequest,
  DocumentLocale,
  DocumentPaperSize,
  DocumentType,
  DocumentVerificationState,
  PublicDocumentVerificationResult,
  ResolvedBuildingBranding,
} from "@/types/documents";
import {
  canCallerAccessDocument,
  isSafeLogoUrl,
  isSandboxPaymentRecord,
  isValidMonthKey,
  monthKeyToEndMs,
  monthKeyToStartMs,
  normalizeDocumentLocale,
  normalizeDocumentType,
  normalizePaperSize,
  sanitizeDocumentPrefix,
  timestampToMonthKey,
} from "@/lib/documents/documentPolicy";
import {
  formatPdfMonth,
  generateVerificationQrSvg,
} from "@/lib/documents/pdfDesignSystem";
import {
  renderHtmlToPdfBuffer,
} from "@/lib/documents/pdfEngine";
import {
  buildCommitteeMonthlyStatementHtml,
  buildFlatFinancialStatementHtml,
  buildPaymentReceiptHtml,
  buildRepairExpenseReceiptHtml,
  buildServiceBillHtml,
  type FlatStatementLedgerRow,
} from "@/lib/documents/templates";

const ISSUED_DOCUMENTS_COLLECTION = "issued_documents";

function mapServiceBill(docId: string, d: Record<string, unknown>): ServiceBill {
  return {
    id: String(d.id || docId),
    buildingId: String(d.buildingId || ""),
    monthKey: String(d.monthKey || ""),
    flatNumber: String(d.flatNumber || "").toUpperCase(),
    baseCharge: Number(d.baseCharge) || 0,
    wasaShare: Number(d.wasaShare) || 0,
    generatorShare: Number(d.generatorShare) || 0,
    otherCharge: Number(d.otherCharge) || 0,
    isVacant: Boolean(d.isVacant),
    vacantDiscountPercent: Number(d.vacantDiscountPercent) || 0,
    totalDue: Number(d.totalDue) || 0,
    status: (d.status as ServiceBill["status"]) || "unpaid",
    paymentMethod: (d.paymentMethod as ServiceBill["paymentMethod"]) || "Cash",
    trxId: String(d.trxId || ""),
    paidByUid: String(d.paidByUid || ""),
    paidByName: String(d.paidByName || ""),
    submittedAt: d.submittedAt ? toMillis(d.submittedAt) : null,
    verifiedByUid: String(d.verifiedByUid || ""),
    verifiedByName: String(d.verifiedByName || ""),
    verifiedAt: d.verifiedAt ? toMillis(d.verifiedAt) : null,
    receiptNumber: String(d.receiptNumber || ""),
    createdAt: toMillis(d.createdAt) || Date.now(),
  };
}

function mapBuildingExpense(docId: string, d: Record<string, unknown>): BuildingExpense {
  return {
    id: String(d.id || docId),
    buildingId: String(d.buildingId || ""),
    monthKey: String(d.monthKey || ""),
    type: (d.type as BuildingExpense["type"]) || "fixed_overhead",
    title: String(d.title || "Building Expense"),
    amount: Number(d.amount) || 0,
    date: toMillis(d.date) || toMillis(d.createdAt) || Date.now(),
    dieselLiters: d.dieselLiters != null ? Number(d.dieselLiters) : undefined,
    generatorHours: d.generatorHours != null ? Number(d.generatorHours) : undefined,
    pumpOrVendor: typeof d.pumpOrVendor === "string" ? d.pumpOrVendor : undefined,
    staffRole: typeof d.staffRole === "string" ? d.staffRole : undefined,
    notes: typeof d.notes === "string" ? d.notes : undefined,
    loggedByUid: String(d.loggedByUid || ""),
    loggedByName: String(d.loggedByName || ""),
    createdAt: toMillis(d.createdAt) || Date.now(),
  };
}

async function fetchSafeLogoDataUri(rawUrl: string): Promise<string> {
  const clean = rawUrl.trim();
  if (!clean) return "";
  if (clean.startsWith("data:")) {
    return isSafeLogoUrl(clean) ? clean : "";
  }
  if (!isSafeLogoUrl(clean)) return "";

  try {
    const res = await fetch(clean, {
      method: "GET",
      signal: AbortSignal.timeout(2500),
      redirect: "error",
    });
    if (!res.ok) return "";
    const contentType = String(res.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(contentType)) {
      return "";
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > 250 * 1024) {
      return "";
    }
    return `data:${contentType};base64,${buf.toString("base64")}`;
  } catch {
    return "";
  }
}

export async function resolveBuildingBranding(
  buildingId: string
): Promise<ResolvedBuildingBranding> {
  const adminDb = getAdminDb();
  const snap = await adminDb.collection("buildings").doc(buildingId).get();
  const b = (snap.exists ? snap.data() || {} : {}) as Record<string, unknown>;
  const custom = (b.documentBranding || {}) as BuildingBrandingConfig;
  const rawLogo = String(custom.logoUrl || b.logoUrl || "").trim();
  const embeddedLogo = rawLogo ? await fetchSafeLogoDataUri(rawLogo) : "";

  const baseName = String(b.name || b.buildingName || "BashaCare Apartment").trim();
  const buildingName = String(custom.buildingNameOverride || baseName).trim() || baseName;

  return {
    buildingId,
    buildingName,
    apartmentCode: String(b.apartmentCode || "").trim(),
    buildingAddress: String(custom.buildingAddress || b.address || "").trim(),
    committeeName:
      String(custom.committeeName || "").trim() || `${buildingName} Management Committee`,
    contactPhone: String(custom.contactPhone || b.contactPhone || "").trim(),
    contactEmail: String(custom.contactEmail || b.contactEmail || "").trim(),
    logoUrl: embeddedLogo,
    signatoryName: String(custom.signatoryName || "").trim(),
    signatoryTitle: String(custom.signatoryTitle || "").trim(),
    documentPrefix: sanitizeDocumentPrefix(custom.documentPrefix),
  };
}

async function resolveResidentDisplayForFlat(
  buildingId: string,
  flatNumber: string,
  fallbackName?: string
): Promise<string> {
  if (fallbackName && fallbackName.trim()) return fallbackName.trim();
  const cleanFlat = flatNumber.trim().toUpperCase();
  if (!cleanFlat || cleanFlat === "COMMON") return "Common Area";

  const adminDb = getAdminDb();
  const flatSnap = await adminDb
    .collection("flats")
    .doc(`${buildingId}_${cleanFlat}`)
    .get();
  if (flatSnap.exists) {
    const fd = flatSnap.data() || {};
    const tenant = String(fd.tenantName || "").trim();
    const owner = String(fd.ownerName || "").trim();
    if (tenant) return tenant;
    if (owner) return owner;
  }
  return `Flat ${cleanFlat} Resident`;
}

export function resolvePublicOrigin(req: NextRequest): string {
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").trim();
  const proto = (req.headers.get("x-forwarded-proto") || "https").trim();
  if (host) return `${proto}://${host}`;
  return (
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") ||
    "https://bashacare-web.vercel.app"
  );
}

function stableEntityDocKey(params: {
  type: DocumentType;
  buildingId: string;
  entityId: string;
}): string {
  const safeEntity = params.entityId.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 80);
  if (params.type === "payment_receipt") {
    return `rcpt_${params.buildingId}_${safeEntity}`;
  }
  return `${params.type}_${params.buildingId}_${safeEntity}`;
}

async function persistIssuedDocumentMetadata(params: {
  docKey: string;
  docNumber: string;
  documentType: DocumentType;
  buildingId: string;
  buildingName: string;
  committeeName: string;
  unitLabel: string;
  periodLabel: string;
  verificationState: DocumentVerificationState;
  isSandbox: boolean;
  verifiedAmount?: number | null;
  issuedByUid: string;
  immutableSnapshot?: Record<string, unknown>;
}): Promise<{ verifyToken: string; issuedAt: number; preservedSnapshot?: Record<string, unknown> }> {
  const adminDb = getAdminDb();
  const ref = adminDb.collection(ISSUED_DOCUMENTS_COLLECTION).doc(params.docKey);

  return adminDb.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists) {
      const data = existing.data() || {};
      const verifyToken = String(data.verifyToken || "");
      const existingIssuedAt = Number(data.issuedAt) || Date.now();

      // Verified payment receipts MUST keep their original issued snapshot immutable
      if (params.documentType === "payment_receipt" && data.immutableSnapshot) {
        return {
          verifyToken,
          issuedAt: existingIssuedAt,
          preservedSnapshot: data.immutableSnapshot as Record<string, unknown>,
        };
      }

      // Non-receipt documents refresh current authoritative status & verifiedAt safely while keeping stable verifyToken
      tx.set(
        ref,
        {
          docNumber: params.docNumber,
          buildingName: params.buildingName,
          committeeName: params.committeeName,
          unitLabel: params.unitLabel,
          periodLabel: params.periodLabel,
          verificationState: params.verificationState,
          isSandbox: params.isSandbox,
          verifiedAmount: params.verifiedAmount ?? null,
          updatedAt: Date.now(),
        },
        { merge: true }
      );
      return { verifyToken, issuedAt: existingIssuedAt };
    }

    const verifyToken = crypto.randomBytes(12).toString("hex");
    const now = Date.now();
    tx.set(ref, {
      id: params.docKey,
      verifyToken,
      docNumber: params.docNumber,
      documentType: params.documentType,
      buildingId: params.buildingId,
      buildingName: params.buildingName,
      committeeName: params.committeeName,
      unitLabel: params.unitLabel,
      periodLabel: params.periodLabel,
      verificationState: params.verificationState,
      isSandbox: params.isSandbox,
      verifiedAmount: params.verifiedAmount ?? null,
      issuedAt: now,
      updatedAt: now,
      issuedByUid: params.issuedByUid,
      ...(params.immutableSnapshot ? { immutableSnapshot: params.immutableSnapshot } : {}),
    });
    return { verifyToken, issuedAt: now };
  });
}

export async function lookupDocumentByVerifyToken(
  rawToken: string
): Promise<PublicDocumentVerificationResult | null> {
  const token = rawToken.trim();
  if (!/^[a-f0-9]{16,64}$/i.test(token)) return null;

  const adminDb = getAdminDb();
  const snap = await adminDb
    .collection(ISSUED_DOCUMENTS_COLLECTION)
    .where("verifyToken", "==", token)
    .limit(1)
    .get();

  if (snap.empty) return null;
  const d = snap.docs[0].data() || {};
  const verificationState = String(d.verificationState || "statement") as DocumentVerificationState;

  return {
    valid: true,
    verifyToken: token,
    docNumber: String(d.docNumber || ""),
    documentType: (d.documentType as DocumentType) || "service_bill",
    buildingName: String(d.buildingName || "BashaCare Building"),
    committeeName: String(d.committeeName || "Management Committee"),
    unitLabel: String(d.unitLabel || ""),
    periodLabel: String(d.periodLabel || ""),
    verificationState,
    isSandbox: Boolean(d.isSandbox),
    verifiedAmount:
      verificationState === "verified_paid" || verificationState === "locked_repair"
        ? Number(d.verifiedAmount) || 0
        : null,
    currency: "BDT",
    issuedAt: Number(d.issuedAt) || Date.now(),
  };
}

export async function verifyAuthenticatedCaller(request: NextRequest): Promise<
  | { ok: true; uid: string; userData: Record<string, unknown> }
  | { ok: false; response: ReturnType<typeof jsonError> }
> {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return {
      ok: false,
      response: jsonError(401, "MISSING_AUTH_TOKEN", "Missing Bearer token."),
    };
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return {
      ok: false,
      response: jsonError(401, "EMPTY_AUTH_TOKEN", "Empty Bearer token."),
    };
  }

  let uid = "";
  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    uid = decoded.uid;
  } catch {
    return {
      ok: false,
      response: jsonError(401, "INVALID_AUTH_TOKEN", "Invalid or expired Firebase ID token."),
    };
  }

  const userSnap = await getAdminDb().collection("users").doc(uid).get();
  if (!userSnap.exists) {
    return {
      ok: false,
      response: jsonError(403, "USER_PROFILE_MISSING", "User profile not found."),
    };
  }

  return {
    ok: true,
    uid,
    userData: (userSnap.data() || {}) as Record<string, unknown>,
  };
}

export async function generateAuthorizedDocumentPdf(params: {
  req: NextRequest;
  body: Partial<DocumentGenerateRequest>;
}): Promise<
  | {
      ok: true;
      pdfBuffer: Buffer;
      filename: string;
      docNumber: string;
      verifyToken: string;
      docType: DocumentType;
    }
  | { ok: false; response: ReturnType<typeof jsonError> }
> {
  const caller = await verifyAuthenticatedCaller(params.req);
  if (!caller.ok) return caller;

  const docType = normalizeDocumentType(params.body.type);
  if (!docType) {
    return {
      ok: false,
      response: jsonError(400, "INVALID_DOCUMENT_TYPE", "Unsupported document type."),
    };
  }

  const buildingId = String(params.body.buildingId || "").trim();
  if (!buildingId) {
    return {
      ok: false,
      response: jsonError(400, "MISSING_BUILDING_ID", "buildingId is required."),
    };
  }

  const lang: DocumentLocale = normalizeDocumentLocale(params.body.lang);
  const paperSize: DocumentPaperSize = normalizePaperSize(
    params.body.paperSize,
    docType
  );

  const memberships = caller.userData.memberships as
    | Record<string, Record<string, unknown>>
    | undefined;
  const membership = memberships?.[buildingId];

  const adminDb = getAdminDb();
  const origin = resolvePublicOrigin(params.req);

  // 1. Template 1 & 2: Monthly Service Charge Bill & Verified Payment Receipt
  if (docType === "service_bill" || docType === "payment_receipt") {
    const billId = String(params.body.billId || "").trim();
    if (!billId) {
      return {
        ok: false,
        response: jsonError(400, "MISSING_BILL_ID", "billId is required."),
      };
    }

    const billSnap = await adminDb.collection("service_bills").doc(billId).get();
    if (!billSnap.exists) {
      return {
        ok: false,
        response: jsonError(404, "BILL_NOT_FOUND", "Service bill not found."),
      };
    }
    const rawBillData = (billSnap.data() || {}) as Record<string, unknown>;
    const bill = mapServiceBill(billSnap.id, rawBillData);

    const flatSnap = await adminDb
      .collection("flats")
      .doc(`${buildingId}_${bill.flatNumber}`)
      .get();
    const flatMoveInMs = flatSnap.exists
      ? Number(flatSnap.data()?.tenantMoveInDate) || 0
      : 0;

    const access = canCallerAccessDocument({
      docType,
      callerUid: caller.uid,
      buildingId,
      membership,
      bill,
      tenantMoveInDateOverride: flatMoveInMs,
    });
    if (!access.allowed) {
      return {
        ok: false,
        response: jsonError(access.status, access.code, access.reason),
      };
    }

    const branding = await resolveBuildingBranding(buildingId);
    const isSandbox = isSandboxPaymentRecord(
      rawBillData as Partial<ServiceBill> & {
        bkashEnvironment?: string;
        paymentEnvironment?: string;
        isSandbox?: boolean;
      }
    );

    if (docType === "service_bill") {
      const monthCompact = bill.monthKey.replace("-", "");
      const docNumber = `${branding.documentPrefix}-BILL-${monthCompact}-${bill.flatNumber}`;
      const residentName = await resolveResidentDisplayForFlat(
        buildingId,
        bill.flatNumber,
        bill.paidByName
      );
      const issuedAt = bill.createdAt || Date.now();
      const dueAt =
        monthKeyToStartMs(bill.monthKey) > 0
          ? monthKeyToStartMs(bill.monthKey) + 10 * 86_400_000
          : issuedAt + 10 * 86_400_000;

      const meta = await persistIssuedDocumentMetadata({
        docKey: stableEntityDocKey({
          type: docType,
          buildingId,
          entityId: bill.id,
        }),
        docNumber,
        documentType: docType,
        buildingId,
        buildingName: branding.buildingName,
        committeeName: branding.committeeName,
        unitLabel: `Flat ${bill.flatNumber}`,
        periodLabel: formatPdfMonth(bill.monthKey, "en"),
        verificationState:
          bill.status === "paid"
            ? "verified_paid"
            : bill.status === "submitted"
            ? "pending_verification"
            : "unpaid",
        isSandbox,
        verifiedAmount: bill.status === "paid" ? bill.totalDue : null,
        issuedByUid: caller.uid,
      });

      const verifyUrl = `${origin}/verify/document/${meta.verifyToken}`;
      const qrSvg = await generateVerificationQrSvg(verifyUrl);
      const html = buildServiceBillHtml({
        lang,
        paperSize: "a4",
        branding,
        docNumber,
        issuedAt,
        dueAt,
        residentName,
        bill,
        isSandbox,
        qrSvg,
        verifyUrl,
      });
      const pdfBuffer = await renderHtmlToPdfBuffer({ html, paperSize: "a4" });
      return {
        ok: true,
        pdfBuffer,
        filename: `${docNumber}_${lang.toUpperCase()}.pdf`,
        docNumber,
        verifyToken: meta.verifyToken,
        docType,
      };
    }

    // Template 2: Verified Payment Receipt (preserves original financial snapshot cleanly)
    const monthCompact = bill.monthKey.replace("-", "");
    const receiptNumber =
      bill.receiptNumber ||
      `${branding.documentPrefix}-RCPT-${monthCompact}-${bill.flatNumber}`;
    const residentName = await resolveResidentDisplayForFlat(
      buildingId,
      bill.flatNumber,
      bill.paidByName
    );
    const paidAt = bill.verifiedAt || bill.submittedAt || Date.now();

    const snapshotPayload = {
      receiptNumber,
      residentName,
      flatNumber: bill.flatNumber,
      monthKey: bill.monthKey,
      baseCharge: bill.baseCharge,
      wasaShare: bill.wasaShare,
      generatorShare: bill.generatorShare,
      otherCharge: bill.otherCharge,
      isVacant: bill.isVacant,
      vacantDiscountPercent: bill.vacantDiscountPercent,
      verifiedAmount: bill.totalDue,
      paymentMethod: bill.paymentMethod || "Cash",
      trxId: bill.trxId || "",
      verifiedByName: bill.verifiedByName || branding.committeeName,
      paidAt,
      isSandbox,
      brandingSnapshot: {
        buildingName: branding.buildingName,
        buildingAddress: branding.buildingAddress,
        committeeName: branding.committeeName,
        signatoryName: branding.signatoryName,
        signatoryTitle: branding.signatoryTitle,
      },
    };

    const meta = await persistIssuedDocumentMetadata({
      docKey: stableEntityDocKey({
        type: "payment_receipt",
        buildingId,
        entityId: bill.id,
      }),
      docNumber: receiptNumber,
      documentType: "payment_receipt",
      buildingId,
      buildingName: branding.buildingName,
      committeeName: branding.committeeName,
      unitLabel: `Flat ${bill.flatNumber}`,
      periodLabel: formatPdfMonth(bill.monthKey, "en"),
      verificationState: "verified_paid",
      isSandbox,
      verifiedAmount: bill.totalDue,
      issuedByUid: caller.uid,
      immutableSnapshot: snapshotPayload,
    });

    const snap = meta.preservedSnapshot || snapshotPayload;
    const preservedBrandSnap = (snap.brandingSnapshot || {}) as Record<string, string>;
    const effectiveBranding: ResolvedBuildingBranding = {
      ...branding,
      buildingName: preservedBrandSnap.buildingName || branding.buildingName,
      buildingAddress: preservedBrandSnap.buildingAddress || branding.buildingAddress,
      committeeName: preservedBrandSnap.committeeName || branding.committeeName,
      signatoryName: preservedBrandSnap.signatoryName || branding.signatoryName,
      signatoryTitle: preservedBrandSnap.signatoryTitle || branding.signatoryTitle,
    };

    const verifyUrl = `${origin}/verify/document/${meta.verifyToken}`;
    const qrSvg = await generateVerificationQrSvg(verifyUrl);

    const html = buildPaymentReceiptHtml({
      lang,
      paperSize,
      branding: effectiveBranding,
      docNumber: String(snap.receiptNumber || receiptNumber),
      receiptNumber: String(snap.receiptNumber || receiptNumber),
      issuedAt: meta.issuedAt,
      paidAt: Number(snap.paidAt) || paidAt,
      residentName: String(snap.residentName || residentName),
      flatNumber: String(snap.flatNumber || bill.flatNumber),
      monthKey: String(snap.monthKey || bill.monthKey),
      baseCharge: Number(snap.baseCharge) || bill.baseCharge,
      wasaShare: Number(snap.wasaShare) || bill.wasaShare,
      generatorShare: Number(snap.generatorShare) || bill.generatorShare,
      otherCharge: Number(snap.otherCharge) || bill.otherCharge,
      isVacant: Boolean(snap.isVacant),
      vacantDiscountPercent: Number(snap.vacantDiscountPercent) || 0,
      verifiedAmount: Number(snap.verifiedAmount) || bill.totalDue,
      paymentMethod: String(snap.paymentMethod || bill.paymentMethod || "Cash"),
      trxId: String(snap.trxId || bill.trxId || ""),
      verifiedByName: String(snap.verifiedByName || branding.committeeName),
      isSandbox: Boolean(snap.isSandbox),
      qrSvg,
      verifyUrl,
    });
    const pdfBuffer = await renderHtmlToPdfBuffer({ html, paperSize });
    return {
      ok: true,
      pdfBuffer,
      filename: `${receiptNumber}_${paperSize.toUpperCase()}_${lang.toUpperCase()}.pdf`,
      docNumber: receiptNumber,
      verifyToken: meta.verifyToken,
      docType,
    };
  }

  // 2. Template 3: Repair Expense Receipt
  if (docType === "repair_expense_receipt") {
    const ticketId = String(params.body.ticketId || "").trim();
    if (!ticketId) {
      return {
        ok: false,
        response: jsonError(400, "MISSING_TICKET_ID", "ticketId is required."),
      };
    }

    const ticketSnap = await adminDb.collection("tickets").doc(ticketId).get();
    if (!ticketSnap.exists) {
      return {
        ok: false,
        response: jsonError(404, "TICKET_NOT_FOUND", "Repair ticket not found."),
      };
    }
    const rawTicket = (ticketSnap.data() || {}) as Record<string, unknown>;
    const sanitizedTicket: TicketRecord = {
      ...mapFirestoreTicket(ticketSnap.id, rawTicket),
      completionOtp: undefined, // Strictly NEVER expose confirmation OTP
    };

    const access = canCallerAccessDocument({
      docType,
      callerUid: caller.uid,
      buildingId,
      membership,
      ticket: {
        buildingId: sanitizedTicket.buildingId,
        flatId: sanitizedTicket.flatId,
        scope: sanitizedTicket.scope,
        createdAt: sanitizedTicket.createdAt,
        createdBy: sanitizedTicket.createdBy,
      },
    });
    if (!access.allowed) {
      return {
        ok: false,
        response: jsonError(access.status, access.code, access.reason),
      };
    }

    const branding = await resolveBuildingBranding(buildingId);
    const shortId = sanitizedTicket.id.slice(0, 8).toUpperCase();
    const docNumber = `${branding.documentPrefix}-RPR-${shortId}`;
    const isLocked =
      sanitizedTicket.isLocked ||
      sanitizedTicket.status === "completed" ||
      sanitizedTicket.status === "closed";

    const meta = await persistIssuedDocumentMetadata({
      docKey: stableEntityDocKey({
        type: docType,
        buildingId,
        entityId: sanitizedTicket.id,
      }),
      docNumber,
      documentType: docType,
      buildingId,
      buildingName: branding.buildingName,
      committeeName: branding.committeeName,
      unitLabel:
        sanitizedTicket.scope?.toLowerCase() === "common" ||
        sanitizedTicket.flatId.toUpperCase() === "COMMON"
          ? "Common Area"
          : `Flat ${sanitizedTicket.flatId}`,
      periodLabel: formatPdfMonth(
        timestampToMonthKey(sanitizedTicket.closedAt || sanitizedTicket.createdAt),
        "en"
      ),
      verificationState: isLocked ? "locked_repair" : "active_repair",
      isSandbox: false,
      verifiedAmount: isLocked ? resolveTicketCost(sanitizedTicket) : null,
      issuedByUid: caller.uid,
    });

    const verifyUrl = `${origin}/verify/document/${meta.verifyToken}`;
    const qrSvg = await generateVerificationQrSvg(verifyUrl);
    const html = buildRepairExpenseReceiptHtml({
      lang,
      paperSize: "a4",
      branding,
      docNumber,
      issuedAt: meta.issuedAt,
      ticket: sanitizedTicket,
      qrSvg,
      verifyUrl,
    });
    const pdfBuffer = await renderHtmlToPdfBuffer({ html, paperSize: "a4" });
    return {
      ok: true,
      pdfBuffer,
      filename: `${docNumber}_${lang.toUpperCase()}.pdf`,
      docNumber,
      verifyToken: meta.verifyToken,
      docType,
    };
  }

  // 3. Template 4: Committee Monthly Financial Statement
  if (docType === "committee_monthly_statement") {
    const monthKey = String(params.body.monthKey || "").trim() || timestampToMonthKey(Date.now());
    if (!isValidMonthKey(monthKey)) {
      return {
        ok: false,
        response: jsonError(400, "INVALID_MONTH_KEY", "monthKey must be YYYY-MM."),
      };
    }

    const access = canCallerAccessDocument({
      docType,
      callerUid: caller.uid,
      buildingId,
      membership,
    });
    if (!access.allowed) {
      return {
        ok: false,
        response: jsonError(access.status, access.code, access.reason),
      };
    }

    const [billsSnap, ticketsSnap, expensesSnap, branding] = await Promise.all([
      adminDb.collection("service_bills").where("buildingId", "==", buildingId).get(),
      adminDb.collection("tickets").where("buildingId", "==", buildingId).get(),
      adminDb.collection("building_expenses").where("buildingId", "==", buildingId).get(),
      resolveBuildingBranding(buildingId),
    ]);

    const allBills = billsSnap.docs.map((d) =>
      mapServiceBill(d.id, (d.data() || {}) as Record<string, unknown>)
    );
    const allTickets = ticketsSnap.docs.map((d) =>
      mapFirestoreTicket(d.id, (d.data() || {}) as Record<string, unknown>)
    );
    const allExpenses = expensesSnap.docs.map((d) =>
      mapBuildingExpense(d.id, (d.data() || {}) as Record<string, unknown>)
    );

    const monthStartMs = monthKeyToStartMs(monthKey);
    const monthEndMs = monthKeyToEndMs(monthKey);

    const priorBills = allBills.filter((b) => b.monthKey && b.monthKey < monthKey);
    const priorTickets = allTickets.filter((t) => {
      const refMs = t.closedAt || t.completedAt || t.createdAt;
      return refMs > 0 && refMs < monthStartMs;
    });
    const priorExpenses = allExpenses.filter((e) => e.monthKey && e.monthKey < monthKey);

    const openingSummary = calculateCommitteeCashflow({
      bills: priorBills,
      tickets: priorTickets,
      expenses: priorExpenses,
      monthKey: "PRIOR",
    });
    const openingBalance = openingSummary.netBalance;

    const monthBills = allBills
      .filter((b) => b.monthKey === monthKey)
      .sort((a, b) => a.flatNumber.localeCompare(b.flatNumber));
    const monthLockedTickets = allTickets
      .filter((t) => {
        if (!isTicketFinalized(t.status, t.isLocked)) return false;
        const refMs = t.closedAt || t.completedAt || t.createdAt;
        return refMs >= monthStartMs && refMs <= monthEndMs;
      })
      .sort((a, b) => (a.closedAt || a.createdAt) - (b.closedAt || b.createdAt));
    const monthExpenses = allExpenses
      .filter((e) => e.monthKey === monthKey)
      .sort((a, b) => a.date - b.date);

    const summary = calculateCommitteeCashflow({
      bills: monthBills,
      tickets: monthLockedTickets,
      expenses: monthExpenses,
      monthKey,
    });
    const closingBalance = openingBalance + summary.netBalance;
    const dieselSummary = calculateDieselBurnRateLph(monthExpenses);

    const monthCompact = monthKey.replace("-", "");
    const docNumber = `${branding.documentPrefix}-STMT-${monthCompact}`;
    const meta = await persistIssuedDocumentMetadata({
      docKey: stableEntityDocKey({
        type: docType,
        buildingId,
        entityId: monthKey,
      }),
      docNumber,
      documentType: docType,
      buildingId,
      buildingName: branding.buildingName,
      committeeName: branding.committeeName,
      unitLabel: "All Building Funds",
      periodLabel: formatPdfMonth(monthKey, "en"),
      verificationState: "statement",
      isSandbox: false,
      issuedByUid: caller.uid,
    });

    const verifyUrl = `${origin}/verify/document/${meta.verifyToken}`;
    const qrSvg = await generateVerificationQrSvg(verifyUrl);

    const html = buildCommitteeMonthlyStatementHtml({
      lang,
      paperSize: "a4",
      branding,
      docNumber,
      issuedAt: meta.issuedAt,
      monthKey,
      openingBalance,
      summary,
      closingBalance,
      totalDieselLiters: dieselSummary.totalLiters,
      avgBurnRateLph: dieselSummary.avgBurnRateLph,
      bills: monthBills,
      lockedTickets: monthLockedTickets,
      expenses: monthExpenses,
      qrSvg,
      verifyUrl,
    });
    const pdfBuffer = await renderHtmlToPdfBuffer({ html, paperSize: "a4" });
    return {
      ok: true,
      pdfBuffer,
      filename: `${docNumber}_${lang.toUpperCase()}.pdf`,
      docNumber,
      verifyToken: meta.verifyToken,
      docType,
    };
  }

  // 4. Template 5: Individual Flat Financial Statement
  const targetFlat = String(params.body.flatNumber || "").trim().toUpperCase();
  const monthFilter = String(params.body.monthKey || "").trim();
  if (monthFilter && !isValidMonthKey(monthFilter)) {
    return {
      ok: false,
      response: jsonError(400, "INVALID_MONTH_KEY", "monthKey must be YYYY-MM."),
    };
  }

  const flatSnap = targetFlat
    ? await adminDb.collection("flats").doc(`${buildingId}_${targetFlat}`).get()
    : null;
  const flatMoveInMs =
    flatSnap && flatSnap.exists ? Number(flatSnap.data()?.tenantMoveInDate) || 0 : 0;

  const access = canCallerAccessDocument({
    docType: "flat_financial_statement",
    callerUid: caller.uid,
    buildingId,
    membership,
    targetFlatNumber: targetFlat,
    tenantMoveInDateOverride: flatMoveInMs,
  });
  if (!access.allowed) {
    return {
      ok: false,
      response: jsonError(access.status, access.code, access.reason),
    };
  }

  const moveInMs = Math.max(Number(membership?.tenantMoveInDate) || 0, flatMoveInMs);
  const moveInMonthKey = moveInMs > 0 ? timestampToMonthKey(moveInMs) : "";

  const [billsSnap, ticketsSnap, branding, residentName] = await Promise.all([
    adminDb
      .collection("service_bills")
      .where("buildingId", "==", buildingId)
      .where("flatNumber", "==", targetFlat)
      .get(),
    access.tenantRestricted
      ? Promise.resolve(null)
      : adminDb
          .collection("tickets")
          .where("buildingId", "==", buildingId)
          .where("flatId", "==", targetFlat)
          .get(),
    resolveBuildingBranding(buildingId),
    resolveResidentDisplayForFlat(buildingId, targetFlat),
  ]);

  let flatBills = billsSnap.docs.map((d) =>
    mapServiceBill(d.id, (d.data() || {}) as Record<string, unknown>)
  );
  if (access.tenantRestricted && moveInMonthKey) {
    flatBills = flatBills.filter((b) => b.monthKey >= moveInMonthKey);
  }
  if (monthFilter) {
    flatBills = flatBills.filter((b) => b.monthKey === monthFilter);
  }

  const flatRepairs = ticketsSnap
    ? ticketsSnap.docs
        .map((d) => mapFirestoreTicket(d.id, (d.data() || {}) as Record<string, unknown>))
        .filter((tk) => {
          const isLocked = isTicketFinalized(tk.status, tk.isLocked);
          const cost = resolveTicketCost(tk);
          if (!isLocked || cost <= 0) return false;
          if (tk.chargedTo !== "FLAT") return false;
          if (monthFilter) {
            return timestampToMonthKey(tk.closedAt || tk.completedAt || tk.createdAt) === monthFilter;
          }
          return true;
        })
    : [];

  // Build chronological ledger lines
  const rawEvents: Array<{
    dateMs: number;
    reference: string;
    description: string;
    debit: number;
    credit: number;
  }> = [];

  for (const b of flatBills) {
    const billDate = monthKeyToStartMs(b.monthKey) || b.createdAt;
    rawEvents.push({
      dateMs: billDate,
      reference: `${branding.documentPrefix}-BILL-${b.monthKey.replace("-", "")}`,
      description:
        lang === "bn"
          ? `মাসিক সার্ভিস চার্জ (${formatPdfMonth(b.monthKey, "bn")})`
          : `Monthly Service Charge (${formatPdfMonth(b.monthKey, "en")})`,
      debit: b.totalDue,
      credit: 0,
    });
    if (b.status === "paid") {
      rawEvents.push({
        dateMs: b.verifiedAt || b.submittedAt || billDate + 86_400_000,
        reference: b.receiptNumber || b.trxId || "PAID",
        description:
          lang === "bn"
            ? `পেমেন্ট যাচাই (${b.paymentMethod})`
            : `Verified Payment (${b.paymentMethod}${b.trxId ? ` · ${b.trxId}` : ""})`,
        debit: 0,
        credit: b.totalDue,
      });
    }
  }

  for (const tk of flatRepairs) {
    const cost = resolveTicketCost(tk);
    rawEvents.push({
      dateMs: tk.closedAt || tk.completedAt || tk.createdAt,
      reference: `RPR-${tk.id.slice(0, 6).toUpperCase()}`,
      description:
        lang === "bn"
          ? `ফ্ল্যাট মেরামত চার্জ: ${tk.title}`
          : `Flat Repair Charge: ${tk.title}`,
      debit: cost,
      credit: 0,
    });
  }

  rawEvents.sort((a, b) => a.dateMs - b.dateMs);
  let running = 0;
  const rows: FlatStatementLedgerRow[] = rawEvents.map((ev) => {
    running += ev.debit - ev.credit;
    return {
      ...ev,
      balance: running,
    };
  });

  const totalServiceCharges = flatBills.reduce((s, b) => s + b.totalDue, 0);
  const totalPayments = flatBills
    .filter((b) => b.status === "paid")
    .reduce((s, b) => s + b.totalDue, 0);
  const totalRepairCharges = flatRepairs.reduce((s, t) => s + resolveTicketCost(t), 0);
  const outstandingBalance = Math.max(0, totalServiceCharges - totalPayments);

  const scopeKey = monthFilter || "ALL";
  const docNumber = `${branding.documentPrefix}-FLAT-${targetFlat}-${scopeKey.replace("-", "")}`;
  const periodLabel = monthFilter
    ? formatPdfMonth(monthFilter, lang)
    : access.tenantRestricted
    ? lang === "bn"
      ? "প্রবেশ-পরবর্তী সকল ইতিহাস"
      : "Post Move-In History"
    : lang === "bn"
    ? "সকল সক্রিয় ইতিহাস"
    : "All Active History";

  const meta = await persistIssuedDocumentMetadata({
    docKey: stableEntityDocKey({
      type: "flat_financial_statement",
      buildingId,
      entityId: `${targetFlat}_${scopeKey}`,
    }),
    docNumber,
    documentType: "flat_financial_statement",
    buildingId,
    buildingName: branding.buildingName,
    committeeName: branding.committeeName,
    unitLabel: `Flat ${targetFlat}`,
    periodLabel: monthFilter ? formatPdfMonth(monthFilter, "en") : "Full History",
    verificationState: "statement",
    isSandbox: false,
    issuedByUid: caller.uid,
  });

  const verifyUrl = `${origin}/verify/document/${meta.verifyToken}`;
  const qrSvg = await generateVerificationQrSvg(verifyUrl);

  const html = buildFlatFinancialStatementHtml({
    lang,
    paperSize: "a4",
    branding,
    docNumber,
    issuedAt: meta.issuedAt,
    flatNumber: targetFlat,
    residentName,
    periodLabel,
    tenantRestricted: access.tenantRestricted,
    totalServiceCharges,
    totalRepairCharges,
    totalPayments,
    outstandingBalance,
    rows,
    qrSvg,
    verifyUrl,
  });
  const pdfBuffer = await renderHtmlToPdfBuffer({ html, paperSize: "a4" });
  return {
    ok: true,
    pdfBuffer,
    filename: `${docNumber}_${lang.toUpperCase()}.pdf`,
    docNumber,
    verifyToken: meta.verifyToken,
    docType,
  };
}

export function getCallerRoleFlags(userData: Record<string, unknown>, buildingId: string) {
  const memberships = userData.memberships as
    | Record<string, Record<string, unknown>>
    | undefined;
  const mem = memberships?.[buildingId];
  return getRoleFlags(mem?.role as string | undefined, mem?.isFoundingOwner as boolean | undefined);
}
