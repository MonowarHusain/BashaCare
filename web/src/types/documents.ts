export type DocumentType =
  | "service_bill"
  | "payment_receipt"
  | "repair_expense_receipt"
  | "committee_monthly_statement"
  | "flat_financial_statement";

export type DocumentLocale = "en" | "bn";
export type DocumentPaperSize = "a4" | "a5";

export type DocumentVerificationState =
  | "unpaid"
  | "pending_verification"
  | "verified_paid"
  | "locked_repair"
  | "active_repair"
  | "statement";

export interface BuildingBrandingConfig {
  buildingNameOverride?: string;
  buildingAddress?: string;
  committeeName?: string;
  contactPhone?: string;
  contactEmail?: string;
  logoUrl?: string;
  signatoryName?: string;
  signatoryTitle?: string;
  documentPrefix?: string;
  updatedAt?: number;
  updatedByUid?: string;
  updatedByName?: string;
}

export interface ResolvedBuildingBranding {
  buildingId: string;
  buildingName: string;
  apartmentCode: string;
  buildingAddress: string;
  committeeName: string;
  contactPhone: string;
  contactEmail: string;
  logoUrl: string;
  signatoryName: string;
  signatoryTitle: string;
  documentPrefix: string;
}

export interface DocumentGenerateRequest {
  type: DocumentType;
  buildingId: string;
  lang?: DocumentLocale;
  paperSize?: DocumentPaperSize;
  billId?: string;
  ticketId?: string;
  monthKey?: string;
  flatNumber?: string;
}

export interface PublicDocumentVerificationResult {
  valid: boolean;
  verifyToken: string;
  docNumber: string;
  documentType: DocumentType;
  buildingName: string;
  committeeName: string;
  unitLabel: string;
  periodLabel: string;
  verificationState: DocumentVerificationState;
  isSandbox: boolean;
  verifiedAmount?: number | null;
  currency: "BDT";
  issuedAt: number;
}
