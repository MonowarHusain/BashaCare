import { getAssignedFlats, getRoleFlags } from "@/lib/rbac";
import type { FlatMembershipLike } from "@/lib/domainMath";
import type { ServiceBill } from "@/types/accounting";
import type {
  BuildingBrandingConfig,
  DocumentLocale,
  DocumentPaperSize,
  DocumentType,
} from "@/types/documents";

export const VALID_DOCUMENT_TYPES: readonly DocumentType[] = [
  "service_bill",
  "payment_receipt",
  "repair_expense_receipt",
  "committee_monthly_statement",
  "flat_financial_statement",
] as const;

export function normalizeDocumentType(raw?: string | null): DocumentType | null {
  const clean = String(raw || "").trim() as DocumentType;
  return VALID_DOCUMENT_TYPES.includes(clean) ? clean : null;
}

export function normalizeDocumentLocale(raw?: string | null): DocumentLocale {
  return String(raw || "").trim().toLowerCase() === "bn" ? "bn" : "en";
}

export function normalizePaperSize(
  raw?: string | null,
  docType?: DocumentType
): DocumentPaperSize {
  const clean = String(raw || "").trim().toLowerCase();
  if (clean === "a5" && docType === "payment_receipt") {
    return "a5";
  }
  return "a4";
}

export function sanitizeDocumentPrefix(raw?: string | null): string {
  const cleaned = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 10);
  return cleaned || "BC";
}

export function isValidMonthKey(raw?: string | null): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(raw || "").trim());
}

export function timestampToMonthKey(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function monthKeyToStartMs(monthKey: string): number {
  if (!isValidMonthKey(monthKey)) return 0;
  const [y, m] = monthKey.split("-").map(Number);
  return Date.UTC(y, m - 1, 1, 0, 0, 0, 0);
}

export function monthKeyToEndMs(monthKey: string): number {
  if (!isValidMonthKey(monthKey)) return 0;
  const [y, m] = monthKey.split("-").map(Number);
  return Date.UTC(y, m, 0, 23, 59, 59, 999);
}

/**
 * Validates branding logo URL to prevent SSRF, local network probing, or SVG XSS.
 */
export function isSafeLogoUrl(raw?: string | null): boolean {
  const clean = String(raw || "").trim();
  if (!clean) return true;
  if (clean.startsWith("data:")) {
    return (
      clean.length <= 210_000 &&
      /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(clean)
    );
  }
  if (clean.length > 500) return false;
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.startsWith("127.") ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host.startsWith("169.254.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === "::1" ||
    host.startsWith("[")
  ) {
    return false;
  }
  return true;
}

export function sanitizeBrandingInput(
  raw: Record<string, unknown>
): { ok: true; data: BuildingBrandingConfig } | { ok: false; code: string; error: string } {
  const logoUrl = String(raw.logoUrl || "").trim();
  if (logoUrl && !isSafeLogoUrl(logoUrl)) {
    return {
      ok: false,
      code: "INVALID_LOGO_URL",
      error:
        "Logo must be a valid public HTTPS image URL or a PNG/JPEG/WebP image under 150 KB.",
    };
  }

  return {
    ok: true,
    data: {
      buildingNameOverride: String(raw.buildingNameOverride || "").trim().slice(0, 120),
      buildingAddress: String(raw.buildingAddress || "").trim().slice(0, 240),
      committeeName: String(raw.committeeName || "").trim().slice(0, 120),
      contactPhone: String(raw.contactPhone || "").trim().slice(0, 40),
      contactEmail: String(raw.contactEmail || "").trim().slice(0, 120),
      logoUrl,
      signatoryName: String(raw.signatoryName || "").trim().slice(0, 100),
      signatoryTitle: String(raw.signatoryTitle || "").trim().slice(0, 100),
      documentPrefix: sanitizeDocumentPrefix(
        typeof raw.documentPrefix === "string" ? raw.documentPrefix : "BC"
      ),
    },
  };
}

export function isSandboxPaymentRecord(
  record?: (Partial<ServiceBill> & {
    bkashEnvironment?: string;
    paymentEnvironment?: string;
    isSandbox?: boolean;
  }) | null
): boolean {
  if (!record) return false;
  if (record.isSandbox === true) return true;
  if (String(record.bkashEnvironment || "").trim().toLowerCase() === "sandbox") {
    return true;
  }
  if (String(record.paymentEnvironment || "").trim().toLowerCase() === "sandbox") {
    return true;
  }
  const trx = String(record.trxId || "").trim().toUpperCase();
  if (
    trx.startsWith("SIM") ||
    trx.startsWith("SANDBOX") ||
    trx.startsWith("SYNTH") ||
    trx.startsWith("DEMO")
  ) {
    return true;
  }
  return false;
}

export interface DocumentAccessInput {
  docType: DocumentType;
  callerUid: string;
  buildingId: string;
  membership:
    | (FlatMembershipLike & {
        buildingId?: string;
        status?: string;
        role?: string;
        isFoundingOwner?: boolean;
        tenantMoveInDate?: number;
      })
    | null
    | undefined;
  targetFlatNumber?: string | null;
  bill?: (Partial<ServiceBill> & { createdAt?: number }) | null;
  ticket?: {
    buildingId?: string;
    flatId?: string;
    scope?: string;
    createdAt?: number;
    createdBy?: string;
  } | null;
  tenantMoveInDateOverride?: number;
}

export function canCallerAccessDocument(
  input: DocumentAccessInput
):
  | { allowed: true; tenantRestricted: boolean }
  | { allowed: false; status: number; code: string; reason: string } {
  const mem = input.membership;
  if (!mem || String(mem.status || "").trim().toLowerCase() !== "approved") {
    return {
      allowed: false,
      status: 403,
      code: "FORBIDDEN_NOT_APPROVED",
      reason: "Only approved building members can access building documents.",
    };
  }

  const { isManagerOrAdmin, isOwner, isTenant } = getRoleFlags(
    mem.role,
    mem.isFoundingOwner
  );
  const assignedFlats = getAssignedFlats(mem);
  const moveInMs = Math.max(
    Number(mem.tenantMoveInDate) || 0,
    Number(input.tenantMoveInDateOverride) || 0
  );
  const moveInMonthKey = moveInMs > 0 ? timestampToMonthKey(moveInMs) : "";

  if (input.docType === "committee_monthly_statement") {
    if (isTenant && !isOwner && !isManagerOrAdmin) {
      return {
        allowed: false,
        status: 403,
        code: "FORBIDDEN_TENANT_LEDGER",
        reason: "Tenants cannot access committee financial statements.",
      };
    }
    return { allowed: true, tenantRestricted: false };
  }

  if (input.docType === "repair_expense_receipt") {
    if (isTenant && !isOwner && !isManagerOrAdmin) {
      return {
        allowed: false,
        status: 403,
        code: "FORBIDDEN_TENANT_REPAIR_COST",
        reason: "Tenants cannot generate building repair expense financial receipts.",
      };
    }
    if (!input.ticket || String(input.ticket.buildingId || "") !== input.buildingId) {
      return {
        allowed: false,
        status: 404,
        code: "TICKET_NOT_FOUND",
        reason: "Repair ticket not found in this building.",
      };
    }
    if (isManagerOrAdmin) {
      return { allowed: true, tenantRestricted: false };
    }
    const tkFlat = String(input.ticket.flatId || "").trim().toUpperCase();
    const isCommon =
      String(input.ticket.scope || "").trim().toLowerCase() === "common" ||
      tkFlat === "COMMON";
    if (isCommon || (tkFlat && assignedFlats.includes(tkFlat))) {
      return { allowed: true, tenantRestricted: false };
    }
    return {
      allowed: false,
      status: 403,
      code: "FORBIDDEN_CROSS_FLAT_DOCUMENT",
      reason: "You can only access repair receipts for your own flat or common areas.",
    };
  }

  if (
    input.docType === "service_bill" ||
    input.docType === "payment_receipt"
  ) {
    if (!input.bill || String(input.bill.buildingId || "") !== input.buildingId) {
      return {
        allowed: false,
        status: 404,
        code: "BILL_NOT_FOUND",
        reason: "Service bill not found in this building.",
      };
    }

    if (
      input.docType === "payment_receipt" &&
      input.bill.status !== "paid"
    ) {
      return {
        allowed: false,
        status: 409,
        code: "BILL_NOT_PAID_OR_VERIFIED",
        reason:
          "Verified payment receipts can only be issued after full payment verification.",
      };
    }

    if (isManagerOrAdmin) {
      return { allowed: true, tenantRestricted: false };
    }

    const billFlat = String(input.bill.flatNumber || "").trim().toUpperCase();
    if (!billFlat || !assignedFlats.includes(billFlat)) {
      return {
        allowed: false,
        status: 403,
        code: "FORBIDDEN_CROSS_FLAT_DOCUMENT",
        reason: "You can only download bills or receipts for your assigned flat(s).",
      };
    }

    if (isTenant && !isOwner && moveInMonthKey && input.bill.monthKey) {
      if (input.bill.monthKey < moveInMonthKey) {
        return {
          allowed: false,
          status: 403,
          code: "FORBIDDEN_PRE_MOVE_IN_BILL",
          reason:
            "Tenants cannot access service bills from before their move-in period.",
        };
      }
    }

    return { allowed: true, tenantRestricted: isTenant && !isOwner };
  }

  // flat_financial_statement
  const targetFlat = String(input.targetFlatNumber || "").trim().toUpperCase();
  if (!targetFlat) {
    return {
      allowed: false,
      status: 400,
      code: "MISSING_FLAT_NUMBER",
      reason: "flatNumber is required for individual flat statements.",
    };
  }

  if (isManagerOrAdmin) {
    return { allowed: true, tenantRestricted: false };
  }

  if (!assignedFlats.includes(targetFlat)) {
    return {
      allowed: false,
      status: 403,
      code: "FORBIDDEN_CROSS_FLAT_DOCUMENT",
      reason: "You can only generate financial statements for your assigned flat(s).",
    };
  }

  return { allowed: true, tenantRestricted: isTenant && !isOwner };
}
