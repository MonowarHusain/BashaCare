import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface TicketRecord {
  id: string;
  buildingId?: string;
  flatId: string;
  title: string;
  description?: string;
  category: "FLAT" | "COMMON" | "INTER_FLAT_LEAK";
  scope?: string;
  isInterFlat?: boolean;
  preferredSlot?: string;
  status: "open" | "awaiting_approval" | "pending_approval" | "in_progress" | "completed" | "rejected";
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
  isLocked: boolean;
  completionOtp?: string;
  createdBy?: string;
  createdAt: number;
  completedAt?: number;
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
    "Date": new Date(t.createdAt).toLocaleDateString(),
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
    "Date": new Date(a.createdAt).toLocaleDateString(),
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
  doc.text("BashaCare (বাসা-কেয়ার) — Financial & Maintenance Audit Statement", 40, 40);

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
    new Date(t.createdAt).toLocaleDateString(),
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
