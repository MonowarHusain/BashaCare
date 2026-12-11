import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { TicketClosureMethod, TicketStatus } from "@/lib/constants";
import { isTicketVisibleToTenant } from "@/lib/domainMath";
import { getRoleFlags } from "@/lib/rbac";
import {
  BuildingExpense,
  CommitteeBalanceSummary,
  ServiceBill,
} from "@/types/accounting";

export interface TicketRecord {
  id: string;
  buildingId?: string;
  flatId: string;
  title: string;
  description?: string;
  category:
    | "Plumbing"
    | "Electrical"
    | "Lift/Generator"
    | "Civil"
    | "FLAT"
    | "COMMON"
    | "INTER_FLAT_LEAK";
  scope?: string;
  isInterFlat?: boolean;
  preferredSlot?: string;
  status: TicketStatus;
  vendorName?: string;
  vendorPhone?: string;
  partsCost: number;
  laborCost?: number;
  mozuriCost: number;
  pettyCashCost: number;
  totalCost: number;
  estimatedCost: number;
  paidFrom: "MANAGER_PETTY_CASH" | "COMMITTEE_FUND";
  chargedTo: "FLAT" | "COMMON_FUND";
  isEmergencyOverride: boolean;
  emergencyReason?: string;
  emergencyAudited?: boolean;
  reviewedBy?: string;
  auditedBy?: string;
  isLocked: boolean;
  completionOtp?: string;
  photoUrls?: string[];
  issuePhotoUrls?: string[];
  proofPhotoUrls?: string[];
  receiptPhotoUrl?: string;
  receiptPhotoUrls?: string[];
  receiptUploadedAt?: number;
  otpVerified?: boolean;
  otpVerifiedAt?: number;
  receiptVerificationStatus?: "unverified" | "verified" | "none";
  receiptVerifiedByUid?: string;
  receiptVerifiedByName?: string;
  receiptVerifiedAt?: number;
  createdBy?: string;
  createdAt: number;
  completedAt?: number;
  workDoneAt?: number;
  workDoneBy?: string;
  closureMethod?: TicketClosureMethod;
  overrideReason?: string;
  waiveReceipt?: boolean;
  closedAt?: number;
  closedBy?: string;
}

export function toMillis(val: unknown): number {
  if (val == null) return 0;
  if (typeof val === "number") {
    return Number.isFinite(val) ? val : 0;
  }
  if (val instanceof Date) {
    const ms = val.getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof val === "object") {
    const maybeTs = val as {
      toMillis?: () => number;
      toDate?: () => Date;
      seconds?: number;
      nanoseconds?: number;
    };
    if (typeof maybeTs.toMillis === "function") {
      return maybeTs.toMillis();
    }
    if (typeof maybeTs.toDate === "function") {
      return maybeTs.toDate().getTime();
    }
    if (typeof maybeTs.seconds === "number") {
      return (
        maybeTs.seconds * 1000 +
        Math.floor((maybeTs.nanoseconds || 0) / 1_000_000)
      );
    }
  }
  if (typeof val === "string") {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

/**
 * Converts a date input string ("YYYY-MM-DD") or numeric epoch timestamp
 * into epoch milliseconds (0 when unset/invalid).
 */
export function dateInputToEpochMs(val?: string | number | null): number {
  if (val == null || val === "") return 0;
  if (typeof val === "number") {
    return Number.isFinite(val) && val > 0 ? val : 0;
  }
  const trimmed = val.trim();
  if (!trimmed) return 0;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const ms = Date.parse(`${trimmed}T00:00:00Z`);
    return Number.isNaN(ms) ? 0 : ms;
  }
  return toMillis(trimmed);
}

/**
 * Normalizes a Firestore ticket document across both Android lowercase enums
 * and web uppercase enums into a canonical TicketRecord.
 */
export function mapFirestoreTicket(
  id: string,
  data: Record<string, unknown>
): TicketRecord {
  const rawPaidFrom = String(data.paidFrom || "");
  const rawChargedTo = String(data.chargedTo || "");
  const rawCategory = String(data.category || "FLAT");
  const createdMs = toMillis(data.createdAt);
  const completedMs =
    data.completedAt != null ? toMillis(data.completedAt) : 0;
  const closedMs =
    data.closedAt != null ? toMillis(data.closedAt) : 0;
  const workDoneMs =
    data.workDoneAt != null ? toMillis(data.workDoneAt) : 0;

  return {
    id,
    buildingId: data.buildingId as string | undefined,
    title: (data.title as string) || "Untitled Ticket",
    flatId: (data.flatId as string) || "COMMON",
    category: rawCategory as TicketRecord["category"],
    scope: (data.scope as string) || rawCategory || "FLAT",
    isInterFlat: Boolean(data.isInterFlat || rawCategory === "INTER_FLAT_LEAK"),
    preferredSlot: data.preferredSlot as string | undefined,
    status: (
      data.status === "pending_approval" ? "awaiting_approval" : (data.status as string) || "open"
    ) as TicketRecord["status"],
    isEmergencyOverride: Boolean(data.isEmergencyOverride),
    emergencyReason: (data.emergencyReason as string) || "",
    emergencyAudited: Boolean(data.emergencyAudited),
    reviewedBy: (data.reviewedBy as string) || undefined,
    auditedBy: (data.auditedBy as string) || undefined,
    partsCost: Number(data.partsCost) || 0,
    laborCost: Number(data.laborCost ?? data.mozuriCost) || 0,
    mozuriCost: Number(data.mozuriCost ?? data.laborCost) || 0,
    pettyCashCost: Number(data.pettyCashCost) || 0,
    totalCost: Number(data.totalCost) || 0,
    estimatedCost: Number(data.estimatedCost) || 0,
    paidFrom:
      rawPaidFrom === "MANAGER_PETTY_CASH" || rawPaidFrom === "petty_cash"
        ? "MANAGER_PETTY_CASH"
        : "COMMITTEE_FUND",
    chargedTo:
      rawChargedTo === "COMMON_FUND" || rawChargedTo === "common_fund"
        ? "COMMON_FUND"
        : "FLAT",
    isLocked: Boolean(data.isLocked),
    completionOtp: data.completionOtp as string | undefined,
    photoUrls: (() => {
      const merged = [
        ...(Array.isArray(data.photoUrls) ? data.photoUrls : []),
        ...(Array.isArray(data.issuePhotoUrls) ? data.issuePhotoUrls : []),
      ]
        .map((u) => String(u || "").trim())
        .filter((u) => u.length > 0);
      return Array.from(new Set(merged)).slice(0, 3);
    })(),
    issuePhotoUrls: (() => {
      const merged = [
        ...(Array.isArray(data.photoUrls) ? data.photoUrls : []),
        ...(Array.isArray(data.issuePhotoUrls) ? data.issuePhotoUrls : []),
      ]
        .map((u) => String(u || "").trim())
        .filter((u) => u.length > 0);
      return Array.from(new Set(merged)).slice(0, 3);
    })(),
    proofPhotoUrls: Array.isArray(data.proofPhotoUrls)
      ? Array.from(
          new Set(
            data.proofPhotoUrls
              .map((u) => String(u || "").trim())
              .filter((u) => u.length > 0)
          )
        ).slice(0, 2)
      : [],
    receiptPhotoUrls: (() => {
      const list = Array.isArray(data.receiptPhotoUrls)
        ? data.receiptPhotoUrls
            .map((u) => String(u || "").trim())
            .filter((u) => u.length > 0)
        : [];
      const single =
        typeof data.receiptPhotoUrl === "string" && data.receiptPhotoUrl.trim()
          ? data.receiptPhotoUrl.trim()
          : "";
      const combined = list.length > 0 ? list : single ? [single] : [];
      return Array.from(new Set(combined)).slice(0, 2);
    })(),
    receiptPhotoUrl: (() => {
      const list = Array.isArray(data.receiptPhotoUrls)
        ? data.receiptPhotoUrls
            .map((u) => String(u || "").trim())
            .filter((u) => u.length > 0)
        : [];
      const single =
        typeof data.receiptPhotoUrl === "string" && data.receiptPhotoUrl.trim()
          ? data.receiptPhotoUrl.trim()
          : "";
      return list[0] || single || undefined;
    })(),
    receiptUploadedAt:
      data.receiptUploadedAt != null
        ? toMillis(data.receiptUploadedAt) || undefined
        : undefined,
    otpVerified: Boolean(data.otpVerified),
    otpVerifiedAt:
      data.otpVerifiedAt != null
        ? toMillis(data.otpVerifiedAt) || undefined
        : undefined,
    receiptVerificationStatus:
      data.receiptVerificationStatus === "unverified" ||
      data.receiptVerificationStatus === "verified" ||
      data.receiptVerificationStatus === "none"
        ? data.receiptVerificationStatus
        : undefined,
    receiptVerifiedByUid:
      typeof data.receiptVerifiedByUid === "string" && data.receiptVerifiedByUid.trim()
        ? data.receiptVerifiedByUid.trim()
        : undefined,
    receiptVerifiedByName:
      typeof data.receiptVerifiedByName === "string" && data.receiptVerifiedByName.trim()
        ? data.receiptVerifiedByName.trim()
        : undefined,
    receiptVerifiedAt:
      data.receiptVerifiedAt != null
        ? toMillis(data.receiptVerifiedAt) || undefined
        : undefined,
    description: (data.description as string) || "",
    vendorName: (data.vendorName as string) || "",
    vendorPhone: (data.vendorPhone as string) || "",
    createdBy: data.createdBy as string | undefined,
    createdAt: createdMs || Date.now(),
    completedAt: completedMs > 0 ? completedMs : closedMs > 0 ? closedMs : undefined,
    workDoneAt: workDoneMs > 0 ? workDoneMs : undefined,
    workDoneBy:
      typeof data.workDoneBy === "string" && data.workDoneBy.trim()
        ? data.workDoneBy.trim()
        : undefined,
    closureMethod:
      data.closureMethod === "otp" || data.closureMethod === "admin_override"
        ? data.closureMethod
        : undefined,
    overrideReason:
      typeof data.overrideReason === "string" && data.overrideReason.trim()
        ? data.overrideReason.trim()
        : undefined,
    waiveReceipt: Boolean(data.waiveReceipt),
    closedAt: closedMs > 0 ? closedMs : undefined,
    closedBy:
      typeof data.closedBy === "string" && data.closedBy.trim()
        ? data.closedBy.trim()
        : undefined,
  };
}

/**
 * Enforces role-scoped ticket visibility:
 * - admin / manager: all building tickets
 * - owner: own flat(s) tickets (full history) + scope == "common" tickets
 * - tenant: own flat(s) tickets with createdAt >= tenantMoveInMs (if > 0) + scope == "common" tickets
 */
export function filterTicketsForTenantPrivacy(
  tickets: TicketRecord[],
  role: string | undefined,
  flatOrFlats: string | string[] | undefined,
  tenantMoveInMs: number | Record<string, number>,
  isFoundingOwner?: boolean | null
): TicketRecord[] {
  const { isAdmin, isManager, isTenant } = getRoleFlags(role, isFoundingOwner);
  if (isAdmin || isManager) return tickets;

  const assignedFlats = (Array.isArray(flatOrFlats) ? flatOrFlats : [flatOrFlats])
    .map((f) => String(f || "").trim().toUpperCase())
    .filter((f) => f.length > 0);

  return tickets.filter((ticket) => {
    const tkFlat = (ticket.flatId || "").trim().toUpperCase();
    const isCommon =
      ticket.scope?.toLowerCase() === "common" || tkFlat === "COMMON";
    if (isCommon) return true;
    if (assignedFlats.length === 0 || !assignedFlats.includes(tkFlat)) return false;

    const moveMs =
      typeof tenantMoveInMs === "number"
        ? tenantMoveInMs
        : tenantMoveInMs[tkFlat] || 0;
    return isTicketVisibleToTenant(ticket, isTenant ? moveMs : 0);
  });
}

export interface AdjustmentNoteRecord {
  id: string;
  buildingId?: string;
  ticketId?: string;
  amount: number;
  type: "credit" | "debit";
  reason: string;
  authorizedBy: string;
  authorizedByUid?: string;
  createdAt: number;
}

export interface ExcelExportExtras {
  serviceBills?: ServiceBill[];
  buildingExpenses?: BuildingExpense[];
}

export function exportLedgerToExcel(
  tickets: TicketRecord[],
  adjustments: AdjustmentNoteRecord[],
  filename: string = "BashaCare_Financial_Ledger.xlsx",
  extras?: ExcelExportExtras
) {
  // 1. Tickets Sheet
  const ticketRows = tickets.map((t) => ({
    "Ticket ID": t.id,
    "Date": new Date(toMillis(t.createdAt)).toLocaleDateString(),
    "Title / Description": t.description ? `${t.title} - ${t.description}` : t.title,
    "Flat / Location": t.flatId,
    "Scope": t.category,
    "Vendor": t.vendorName ? `${t.vendorName} (${t.vendorPhone || "N/A"})` : "N/A",
    "Status": t.status,
    "Emergency Override": t.isEmergencyOverride ? "YES" : "NO",
    "Parts Cost (BDT)": t.partsCost || 0,
    "Labor Cost (BDT)": t.laborCost ?? t.mozuriCost ?? 0,
    "Petty Cash (BDT)": t.pettyCashCost || 0,
    "Total Cost (BDT)": t.totalCost || (t.partsCost || 0) + (t.mozuriCost || 0) + (t.pettyCashCost || 0),
    "Paid From": t.paidFrom,
    "Charged To": t.chargedTo,
    "Locked": t.isLocked ? "YES" : "NO",
  }));

  // 2. Adjustments Sheet
  const adjustmentRows = adjustments.map((a) => ({
    "Note ID": a.id,
    "Date": new Date(toMillis(a.createdAt)).toLocaleDateString(),
    "Linked Ticket": a.ticketId || "N/A",
    "Type": a.type.toUpperCase(),
    "Amount (BDT)": a.amount,
    "Audit Reason": a.reason,
    "Authorized By": a.authorizedBy,
  }));

  // 3. Create Workbook
  const wb = XLSX.utils.book_new();
  const wsTickets = XLSX.utils.json_to_sheet(ticketRows);
  const wsAdjustments = XLSX.utils.json_to_sheet(adjustmentRows);

  XLSX.utils.book_append_sheet(wb, wsTickets, "Maintenance Ledger");
  XLSX.utils.book_append_sheet(wb, wsAdjustments, "Treasurer Adjustments");

  // 4. Service Charges Worksheet (if provided)
  if (extras?.serviceBills) {
    const billRows = extras.serviceBills.map((b) => ({
      "Month": b.monthKey,
      "Flat": b.flatNumber,
      "Base Charge (BDT)": b.baseCharge,
      "Vacant": b.isVacant ? "YES" : "NO",
      "Discount (%)": b.vacantDiscountPercent,
      "WASA Share (BDT)": b.wasaShare,
      "Generator Share (BDT)": b.generatorShare,
      "Other (BDT)": b.otherCharge,
      "Total Due (BDT)": b.totalDue,
      "Status": b.status.toUpperCase(),
      "Payment Method": b.paymentMethod || "—",
      "TrxID": b.trxId || "—",
      "Paid By": b.paidByName || "—",
      "Receipt No": b.receiptNumber || "—",
    }));
    const wsBills = XLSX.utils.json_to_sheet(billRows);
    XLSX.utils.book_append_sheet(wb, wsBills, "Service Charges");
  }

  // 5. Building Operations Worksheet (if provided)
  if (extras?.buildingExpenses) {
    const expenseRows = extras.buildingExpenses.map((e) => ({
      "Month": e.monthKey,
      "Date": new Date(toMillis(e.date)).toLocaleDateString(),
      "Category": e.type,
      "Title": e.title,
      "Amount (BDT)": e.amount,
      "Diesel Liters": e.dieselLiters ?? "",
      "Generator Hours": e.generatorHours ?? "",
      "Vendor / Role": e.staffRole || e.pumpOrVendor || "—",
      "Logged By": e.loggedByName || "—",
    }));
    const wsOps = XLSX.utils.json_to_sheet(expenseRows);
    XLSX.utils.book_append_sheet(wb, wsOps, "Building Operations");
  }

  XLSX.writeFile(wb, filename);
}

export interface PdfExportOptions {
  buildingName?: string;
  filterLabel?: string;
  monthLabel?: string;
  committeeCashflow?: CommitteeBalanceSummary;
}

export function exportLedgerToPdf(
  tickets: TicketRecord[],
  adjustments: AdjustmentNoteRecord[],
  kpis: { commonSpend: number; pendingApprovals: number; pettyCashDue: number },
  filename: string = "BashaCare_Financial_Statement.pdf",
  options?: PdfExportOptions
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const buildingLabel = options?.buildingName || "BashaCare Apartment";
  const filterInfo = [
    options?.filterLabel ? `View: ${options.filterLabel}` : null,
    options?.monthLabel && options.monthLabel !== "ALL"
      ? `Month: ${options.monthLabel}`
      : "Month: All",
  ]
    .filter(Boolean)
    .join(" • ");

  // Header Title
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text(`${buildingLabel} — Financial Ledger`, 40, 38);

  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${filterInfo} • Generated: ${new Date().toLocaleString()}`,
    40,
    54
  );

  // Summary KPI box
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(40, 68, 762, 46, 6, 6, "FD");

  const partsSum = tickets.reduce((s, t) => s + (t.partsCost || 0), 0);
  const laborSum = tickets.reduce(
    (s, t) => s + (t.laborCost ?? t.mozuriCost ?? 0),
    0
  );
  const pettySum = tickets.reduce((s, t) => s + (t.pettyCashCost || 0), 0);
  const grandTotal = tickets.reduce(
    (s, t) =>
      s +
      (t.totalCost ||
        (t.partsCost || 0) + (t.laborCost ?? t.mozuriCost ?? 0) + (t.pettyCashCost || 0)),
    0
  );

  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`Total Spend: ${grandTotal.toLocaleString()} BDT`, 56, 95);
  doc.text(`Common Fund: ${kpis.commonSpend.toLocaleString()} BDT`, 245, 95);
  doc.text(`Pending Approvals: ${kpis.pendingApprovals}`, 455, 95);
  doc.text(`Petty Cash Due: ${kpis.pettyCashDue.toLocaleString()} BDT`, 620, 95);

  let tableStartY = 128;
  if (options?.committeeCashflow) {
    const cf = options.committeeCashflow;
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(251, 251, 253);
    doc.roundedRect(40, 122, 762, 32, 5, 5, "FD");
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(
      `Committee Cashflow — Service Collected: +${cf.totalServiceCollected.toLocaleString()} BDT  |  Locked Repairs: -${cf.totalLockedRepairs.toLocaleString()} BDT  |  Diesel: -${cf.totalDieselCost.toLocaleString()} BDT  |  Staff & Overheads: -${cf.totalStaffAndOverheads.toLocaleString()} BDT  |  Net Balance: ${cf.netBalance.toLocaleString()} BDT`,
      54,
      142
    );
    tableStartY = 166;
  }

  // Tickets Table
  const tableData = tickets.map((t) => [
    t.id.slice(0, 8),
    new Date(toMillis(t.createdAt)).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    t.title,
    t.flatId,
    t.status,
    t.paidFrom === "MANAGER_PETTY_CASH" ? "Petty Cash" : "Committee",
    t.chargedTo === "COMMON_FUND" ? "Common" : "Flat",
    (t.partsCost || 0).toLocaleString(),
    (t.laborCost ?? t.mozuriCost ?? 0).toLocaleString(),
    (t.pettyCashCost || 0).toLocaleString(),
    (
      t.totalCost ||
      (t.partsCost || 0) + (t.laborCost ?? t.mozuriCost ?? 0) + (t.pettyCashCost || 0)
    ).toLocaleString(),
    t.isLocked ? "Locked" : "Active",
  ]);

  autoTable(doc, {
    startY: tableStartY,
    head: [[
      "ID",
      "Date",
      "Description",
      "Unit",
      "Status",
      "Paid From",
      "Charged",
      "Parts",
      "Labor",
      "Petty",
      "Total (BDT)",
      "State",
    ]],
    body: tableData,
    foot: [[
      "",
      "",
      `TOTAL (${tickets.length} items)`,
      "",
      "",
      "",
      "",
      partsSum.toLocaleString(),
      laborSum.toLocaleString(),
      pettySum.toLocaleString(),
      grandTotal.toLocaleString(),
      "",
    ]],
    theme: "striped",
    headStyles: { fillColor: [0, 122, 255], textColor: [255, 255, 255], fontSize: 8 },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold", fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: {
      7: { halign: "right" },
      8: { halign: "right" },
      9: { halign: "right" },
      10: { halign: "right", fontStyle: "bold" },
    },
    styles: { overflow: "linebreak", cellPadding: 4 },
    didDrawPage: (data) => {
      const pageSize = doc.internal.pageSize;
      const pageHeight = pageSize.getHeight();
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Generated by BashaCare • iMono | Page ${data.pageNumber}`,
        40,
        pageHeight - 20
      );
    },
  });

  doc.save(filename);
}
