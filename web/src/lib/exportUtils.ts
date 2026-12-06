import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { getRoleFlags } from "@/lib/rbac";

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
  status:
    | "open"
    | "awaiting_approval"
    | "pending_approval"
    | "in_progress"
    | "awaiting_verification"
    | "completed"
    | "rejected";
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
  createdBy?: string;
  createdAt: number;
  completedAt?: number;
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
    description: (data.description as string) || "",
    vendorName: (data.vendorName as string) || "",
    vendorPhone: (data.vendorPhone as string) || "",
    createdBy: data.createdBy as string | undefined,
    createdAt: createdMs || Date.now(),
    completedAt: completedMs > 0 ? completedMs : undefined,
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
    if (isTenant && moveMs > 0 && toMillis(ticket.createdAt) < moveMs) {
      return false;
    }
    return true;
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

export function exportLedgerToExcel(
  tickets: TicketRecord[],
  adjustments: AdjustmentNoteRecord[],
  filename: string = "BashaCare_Financial_Ledger.xlsx"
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

  XLSX.writeFile(wb, filename);
}

export function exportLedgerToPdf(
  tickets: TicketRecord[],
  adjustments: AdjustmentNoteRecord[],
  kpis: { commonSpend: number; pendingApprovals: number; pettyCashDue: number },
  filename: string = "BashaCare_Financial_Statement.pdf"
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

  // Header Title
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text("BashaCare — Apartment Maintenance & Financial Ledger", 40, 40);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139); // slate-500
  doc.text(`Generated on: ${new Date().toLocaleString()} | Residential Building Maintenance System (Bangladesh)`, 40, 56);

  // Summary KPI box
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(40, 70, 762, 50, 6, 6, "FD");

  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(`Common Fund Spend: ${kpis.commonSpend.toLocaleString()} BDT`, 60, 100);
  doc.text(`Pending Approvals (> 2,000 BDT): ${kpis.pendingApprovals}`, 320, 100);
  doc.text(`Manager Petty Cash Due: ${kpis.pettyCashDue.toLocaleString()} BDT`, 580, 100);

  // Tickets Table
  const tableData = tickets.map((t) => [
    t.id.slice(0, 8),
    new Date(toMillis(t.createdAt)).toLocaleDateString(),
    t.title,
    t.flatId,
    t.status,
    t.paidFrom === "MANAGER_PETTY_CASH" ? "Petty Cash" : "Committee",
    t.chargedTo === "COMMON_FUND" ? "Common" : "Flat",
    (t.partsCost || 0).toLocaleString(),
    (t.laborCost ?? t.mozuriCost ?? 0).toLocaleString(),
    (t.pettyCashCost || 0).toLocaleString(),
    (t.totalCost || (t.partsCost || 0) + (t.mozuriCost || 0) + (t.pettyCashCost || 0)).toLocaleString(),
    t.isLocked ? "Locked" : "Open",
  ]);

  autoTable(doc, {
    startY: 135,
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
    theme: "striped",
    headStyles: { fillColor: [2, 132, 199], textColor: [255, 255, 255], fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    styles: { overflow: "linebreak", cellPadding: 4 },
  });

  // Save the PDF
  doc.save(filename);
}
