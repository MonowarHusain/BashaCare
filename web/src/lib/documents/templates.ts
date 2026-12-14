import { resolveTicketCost } from "@/lib/domainMath";
import { toLocaleDigits } from "@/lib/formatters";
import type { TicketRecord } from "@/lib/exportUtils";
import type {
  BuildingExpense,
  CommitteeBalanceSummary,
  ServiceBill,
} from "@/types/accounting";
import type {
  DocumentLocale,
  DocumentPaperSize,
  ResolvedBuildingBranding,
} from "@/types/documents";
import {
  escapePdfHtml,
  formatPdfDate,
  formatPdfDateTime,
  formatPdfMoney,
  formatPdfMonth,
  formatPdfNumber,
  renderOrganicExpressiveDocumentHtml,
} from "@/lib/documents/pdfDesignSystem";

export interface ServiceBillTemplateData {
  lang: DocumentLocale;
  paperSize: DocumentPaperSize;
  branding: ResolvedBuildingBranding;
  docNumber: string;
  issuedAt: number;
  dueAt: number;
  residentName: string;
  bill: ServiceBill;
  isSandbox: boolean;
  qrSvg?: string;
  verifyUrl?: string;
}

export function buildServiceBillHtml(data: ServiceBillTemplateData): string {
  const { lang, paperSize, branding, docNumber, issuedAt, dueAt, residentName, bill, isSandbox, qrSvg, verifyUrl } = data;
  const isBn = lang === "bn";
  const discAmount = bill.isVacant
    ? Math.round(bill.baseCharge * ((Number(bill.vacantDiscountPercent) || 0) / 100))
    : 0;
  const outstandingAmount = bill.status === "paid" ? 0 : bill.totalDue;

  const statusBadgeHtml =
    bill.status === "paid"
      ? `<span class="pill pill-paid">${isBn ? "পরিশোধিত (বিল বিবরণী)" : "Paid"}</span>`
      : bill.status === "submitted"
      ? `<span class="pill pill-pending">${isBn ? "যাচাইয়ের অপেক্ষায় (অপরিশোধিত)" : "Submitted — Pending Verification"}</span>`
      : `<span class="pill pill-unpaid">${isBn ? "অপরিশোধিত" : "Unpaid"}</span>`;

  const bodyHtml = `
    <div class="meta-grid">
      <div class="meta-item">
        <div class="meta-label">${isBn ? "ফ্ল্যাট ও বাসিন্দা" : "Flat & Resident"}</div>
        <div class="meta-value">${escapePdfHtml(
          `${isBn ? "ফ্ল্যাট" : "Flat"} ${bill.flatNumber} · ${residentName}`
        )}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "বিলিং মাস" : "Billing Period"}</div>
        <div class="meta-value">${escapePdfHtml(formatPdfMonth(bill.monthKey, lang))}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "বিল ইস্যু তারিখ" : "Issue Date"}</div>
        <div class="meta-value mono">${escapePdfHtml(formatPdfDate(issuedAt, lang))}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "পরিশোধের শেষ তারিখ" : "Due Date"}</div>
        <div class="meta-value mono">${escapePdfHtml(formatPdfDate(dueAt, lang))}</div>
      </div>
    </div>

    <div class="section-title">${isBn ? "মাসিক চার্জের বিবরণ" : "Service Charge Breakdown"}</div>
    <table>
      <thead>
        <tr>
          <th>${isBn ? "খাত / বিবরণ" : "Description"}</th>
          <th class="text-right">${isBn ? "পরিমাণ (BDT)" : "Amount (BDT)"}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${isBn ? "মূল সার্ভিস চার্জ" : "Base Monthly Service Charge"}</td>
          <td class="text-right mono">${escapePdfHtml(formatPdfMoney(bill.baseCharge, lang))}</td>
        </tr>
        ${
          discAmount > 0
            ? `<tr>
                <td>${
                  isBn
                    ? `খালি ফ্ল্যাট ছাড় (${toLocaleDigits(String(bill.vacantDiscountPercent), lang)}%)`
                    : `Vacant Flat Discount (${bill.vacantDiscountPercent}%)`
                }</td>
                <td class="text-right mono">-${escapePdfHtml(formatPdfMoney(discAmount, lang))}</td>
              </tr>`
            : ""
        }
        <tr>
          <td>${isBn ? "ওয়াসা পানির অংশ" : "WASA Water Share"}</td>
          <td class="text-right mono">${escapePdfHtml(formatPdfMoney(bill.wasaShare, lang))}</td>
        </tr>
        <tr>
          <td>${isBn ? "জেনারেটর চার্জ অংশ" : "Generator Share"}</td>
          <td class="text-right mono">${escapePdfHtml(formatPdfMoney(bill.generatorShare, lang))}</td>
        </tr>
        ${
          bill.otherCharge > 0
            ? `<tr>
                <td>${isBn ? "অন্যান্য চার্জ" : "Other Building Charges"}</td>
                <td class="text-right mono">${escapePdfHtml(formatPdfMoney(bill.otherCharge, lang))}</td>
              </tr>`
            : ""
        }
      </tbody>
    </table>

    <div class="total-strip">
      <div>
        <div class="total-label">${
          bill.status === "paid"
            ? isBn
              ? "বকেয়া পরিমাণ (পরিশোধিত বিল)"
              : "Outstanding Balance (Bill Settled)"
            : isBn
            ? "মোট বকেয়া পরিমাণ"
            : "Total Outstanding Due"
        }</div>
        <div style="font-size:8pt;color:#526158;">
          ${
            bill.status === "paid"
              ? isBn
                ? `মোট বিলকৃত: ${formatPdfMoney(bill.totalDue, lang)} · এই নথিটি মাসিক বিল, পরিশোধ রসিদ হিসেবে অনুগ্রহ করে ভেরিফাইড রসিদ ডাউনলোড করুন`
                : `Original billed total: ${formatPdfMoney(bill.totalDue, lang)}. Use Verified Payment Receipt for proof of payment.`
              : isBn
              ? "অপরিশোধিত বা যাচাইহীন বিলকে কখনোই পরিশোধিত রসিদ হিসেবে গণ্য করা হবে না।"
              : "This bill notice is not a verified payment receipt."
          }
        </div>
      </div>
      <div class="total-amount mono">${escapePdfHtml(formatPdfMoney(outstandingAmount, lang))}</div>
    </div>

    <div class="note-box">
      <strong>${isBn ? "পরিশোধের নির্দেশনা:" : "Payment Instructions:"}</strong>
      ${
        isBn
          ? `BashaCare অ্যাপ বা ওয়েব পোর্টালের "সার্ভিস বিল" থেকে বিকাশ (bKash) গেটওয়ে অথবা নগদ/বিকাশ/ক্যাশ ট্রানজেকশন আইডি (TrxID) জমা দিন। বিল নম্বর: ${docNumber}।`
          : `Pay directly via bKash Checkout in the BashaCare Bills screen or submit your bKash/Nagad/Cash TrxID referencing Bill No. ${docNumber}.`
      }
    </div>
  `;

  return renderOrganicExpressiveDocumentHtml({
    lang,
    paperSize,
    branding,
    docTitle: isBn ? "মাসিক সার্ভিস চার্জ বিল" : "Monthly Service Charge Bill",
    docSubtitle: isBn ? "বিলিং নথি" : "Official Billing Notice",
    docNumber,
    issuedAt,
    statusBadgeHtml,
    isSandbox,
    qrSvg,
    verifyUrl,
    bodyHtml,
  });
}

export interface PaymentReceiptTemplateData {
  lang: DocumentLocale;
  paperSize: DocumentPaperSize;
  branding: ResolvedBuildingBranding;
  docNumber: string;
  receiptNumber: string;
  issuedAt: number;
  paidAt: number;
  residentName: string;
  flatNumber: string;
  monthKey: string;
  baseCharge: number;
  wasaShare: number;
  generatorShare: number;
  otherCharge: number;
  isVacant: boolean;
  vacantDiscountPercent: number;
  verifiedAmount: number;
  paymentMethod: string;
  trxId: string;
  verifiedByName: string;
  isSandbox: boolean;
  qrSvg?: string;
  verifyUrl?: string;
}

export function buildPaymentReceiptHtml(data: PaymentReceiptTemplateData): string {
  const {
    lang,
    paperSize,
    branding,
    docNumber,
    receiptNumber,
    issuedAt,
    paidAt,
    residentName,
    flatNumber,
    monthKey,
    baseCharge,
    wasaShare,
    generatorShare,
    otherCharge,
    isVacant,
    vacantDiscountPercent,
    verifiedAmount,
    paymentMethod,
    trxId,
    verifiedByName,
    isSandbox,
    qrSvg,
    verifyUrl,
  } = data;

  const isBn = lang === "bn";
  const discAmount = isVacant
    ? Math.round(baseCharge * ((Number(vacantDiscountPercent) || 0) / 100))
    : 0;

  const statusBadgeHtml = `<span class="pill pill-paid">${
    isSandbox
      ? isBn
        ? "স্যান্ডবক্স যাচাইকৃত"
        : "Sandbox Verified"
      : isBn
      ? "যাচাইকৃত ও পরিশোধিত"
      : "Verified Paid"
  }</span>`;

  const bodyHtml = `
    <div class="meta-grid">
      <div class="meta-item">
        <div class="meta-label">${isBn ? "রসিদ নম্বর" : "Receipt Number"}</div>
        <div class="meta-value mono">${escapePdfHtml(receiptNumber || docNumber)}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "ফ্ল্যাট ও বাসিন্দা" : "Flat & Resident"}</div>
        <div class="meta-value">${escapePdfHtml(
          `${isBn ? "ফ্ল্যাট" : "Flat"} ${flatNumber} · ${residentName}`
        )}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "বিলিং মাস" : "Billing Period"}</div>
        <div class="meta-value">${escapePdfHtml(formatPdfMonth(monthKey, lang))}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "পরিশোধের তারিখ" : "Payment Date"}</div>
        <div class="meta-value mono">${escapePdfHtml(formatPdfDateTime(paidAt, lang))}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "মাধ্যম ও রেফারেন্স" : "Method & TrxID"}</div>
        <div class="meta-value mono">${escapePdfHtml(
          `${paymentMethod}${trxId ? ` · ${trxId}` : ""}`
        )}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "যাচাইকারী কর্তৃপক্ষ" : "Verified By"}</div>
        <div class="meta-value">${escapePdfHtml(verifiedByName || branding.committeeName)}</div>
      </div>
    </div>

    <div class="section-title">${isBn ? "পরিশোধের বিবরণ" : "Verified Payment Breakdown"}</div>
    <table>
      <thead>
        <tr>
          <th>${isBn ? "বিবরণ" : "Line Item"}</th>
          <th class="text-right">${isBn ? "পরিমাণ" : "Amount"}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${isBn ? "মূল সার্ভিস চার্জ" : "Base Service Charge"}</td>
          <td class="text-right mono">${escapePdfHtml(formatPdfMoney(baseCharge, lang))}</td>
        </tr>
        ${
          discAmount > 0
            ? `<tr>
                <td>${isBn ? `খালি ফ্ল্যাট ছাড় (${vacantDiscountPercent}%)` : `Vacant Discount (${vacantDiscountPercent}%)`}</td>
                <td class="text-right mono">-${escapePdfHtml(formatPdfMoney(discAmount, lang))}</td>
              </tr>`
            : ""
        }
        <tr>
          <td>${isBn ? "ওয়াসা অংশ" : "WASA Share"}</td>
          <td class="text-right mono">${escapePdfHtml(formatPdfMoney(wasaShare, lang))}</td>
        </tr>
        <tr>
          <td>${isBn ? "জেনারেটর অংশ" : "Generator Share"}</td>
          <td class="text-right mono">${escapePdfHtml(formatPdfMoney(generatorShare, lang))}</td>
        </tr>
        ${
          otherCharge > 0
            ? `<tr>
                <td>${isBn ? "অন্যান্য" : "Other Charge"}</td>
                <td class="text-right mono">${escapePdfHtml(formatPdfMoney(otherCharge, lang))}</td>
              </tr>`
            : ""
        }
        <tr>
          <td><strong>${isBn ? "অবশিষ্ট বকেয়া" : "Remaining Outstanding Balance"}</strong></td>
          <td class="text-right mono"><strong>${escapePdfHtml(formatPdfMoney(0, lang))}</strong></td>
        </tr>
      </tbody>
    </table>

    <div class="total-strip">
      <div class="total-label">${isBn ? "মোট যাচাইকৃত পরিশোধ" : "Total Verified Amount Paid"}</div>
      <div class="total-amount mono">${escapePdfHtml(formatPdfMoney(verifiedAmount, lang))}</div>
    </div>
  `;

  return renderOrganicExpressiveDocumentHtml({
    lang,
    paperSize,
    branding,
    docTitle: isBn ? "যাচাইকৃত পেমেন্ট রসিদ" : "Verified Payment Receipt",
    docSubtitle: isBn ? "অফিশিয়াল পেমেন্ট রসিদ" : "Verified Receipt",
    docNumber: receiptNumber || docNumber,
    issuedAt,
    statusBadgeHtml,
    isSandbox,
    qrSvg,
    verifyUrl,
    bodyHtml,
  });
}

export interface RepairExpenseTemplateData {
  lang: DocumentLocale;
  paperSize: DocumentPaperSize;
  branding: ResolvedBuildingBranding;
  docNumber: string;
  issuedAt: number;
  ticket: TicketRecord;
  qrSvg?: string;
  verifyUrl?: string;
}

export function buildRepairExpenseReceiptHtml(
  data: RepairExpenseTemplateData
): string {
  const { lang, paperSize, branding, docNumber, issuedAt, ticket, qrSvg, verifyUrl } = data;
  const isBn = lang === "bn";
  const labor = Number(ticket.laborCost ?? ticket.mozuriCost) || 0;
  const totalCost = resolveTicketCost(ticket);
  const isCommon =
    ticket.scope?.toLowerCase() === "common" ||
    String(ticket.flatId || "").toUpperCase() === "COMMON";
  const isLocked = ticket.isLocked || ticket.status === "completed" || ticket.status === "closed";

  const statusBadgeHtml = isLocked
    ? `<span class="pill pill-paid">${isBn ? "যাচাইকৃত ও লকড" : "Verified & Locked"}</span>`
    : ticket.status === "work_done" || ticket.status === "awaiting_verification"
    ? `<span class="pill pill-pending">${isBn ? "কাজ সম্পন্ন — যাচাই বাকি" : "Work Done"}</span>`
    : `<span class="pill pill-neutral">${isBn ? "চলমান মেরামত" : "Active Repair"}</span>`;

  const paidFromLabel =
    ticket.paidFrom === "MANAGER_PETTY_CASH"
      ? isBn
        ? "ম্যানেজার পেটি ক্যাশ"
        : "Manager Petty Cash"
      : isBn
      ? "কমিটি ফান্ড"
      : "Committee Fund";

  const chargedToLabel =
    ticket.chargedTo === "COMMON_FUND"
      ? isBn
        ? "কমন ফান্ড"
        : "Common Fund"
      : isBn
      ? `ফ্ল্যাট ${ticket.flatId}`
      : `Flat ${ticket.flatId}`;

  const bodyHtml = `
    <div class="meta-grid">
      <div class="meta-item">
        <div class="meta-label">${isBn ? "মেরামত রেফারেন্স" : "Repair Reference"}</div>
        <div class="meta-value mono">#${escapePdfHtml(ticket.id)}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "ইউনিট / এলাকা" : "Unit / Scope"}</div>
        <div class="meta-value">${escapePdfHtml(
          isCommon
            ? isBn
              ? "কমন এরিয়া"
              : "Common Area"
            : `${isBn ? "ফ্ল্যাট" : "Flat"} ${ticket.flatId}`
        )}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "ভেন্ডর / মিস্ত্রি" : "Technician / Vendor"}</div>
        <div class="meta-value">${escapePdfHtml(
          [ticket.vendorName || (isBn ? "নির্ধারিত নয়" : "Assigned Vendor"), ticket.vendorPhone]
            .filter(Boolean)
            .join(" · ")
        )}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "অর্থের উৎস ও খাত" : "Source & Allocation"}</div>
        <div class="meta-value">${escapePdfHtml(`${paidFromLabel} → ${chargedToLabel}`)}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "তৈরির তারিখ" : "Reported Date"}</div>
        <div class="meta-value mono">${escapePdfHtml(formatPdfDate(ticket.createdAt, lang))}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "সম্পন্ন / লক তারিখ" : "Completion / Lock Date"}</div>
        <div class="meta-value mono">${escapePdfHtml(
          formatPdfDate(ticket.closedAt || ticket.completedAt || ticket.workDoneAt, lang)
        )}</div>
      </div>
    </div>

    <div class="note-box">
      <strong>${escapePdfHtml(ticket.title)}</strong> (${escapePdfHtml(ticket.category)})<br />
      <span>${escapePdfHtml(ticket.description || (isBn ? "বিস্তারিত বিবরণ নেই।" : "No additional description recorded."))}</span>
    </div>

    ${
      ticket.isEmergencyOverride && ticket.emergencyReason
        ? `<div class="sandbox-banner">
            <strong>${isBn ? "জরুরি ওভাররাইড নোট" : "Emergency Override Justification"}</strong>
            <span>${escapePdfHtml(ticket.emergencyReason)}</span>
          </div>`
        : ""
    }

    <div class="section-title">${isBn ? "অনুমোদিত খরচের বিবরণ" : "Approved Cost Breakdown"}</div>
    <table>
      <thead>
        <tr>
          <th>${isBn ? "ব্যয়ের খাত" : "Expense Component"}</th>
          <th class="text-right">${isBn ? "পরিমাণ (BDT)" : "Amount (BDT)"}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${isBn ? "যন্ত্রাংশ ও মালামাল" : "Parts & Materials Cost"}</td>
          <td class="text-right mono">${escapePdfHtml(formatPdfMoney(ticket.partsCost || 0, lang))}</td>
        </tr>
        <tr>
          <td>${isBn ? "মজুরি (Labor Cost)" : "Labor Cost (Mozuri)"}</td>
          <td class="text-right mono">${escapePdfHtml(formatPdfMoney(labor, lang))}</td>
        </tr>
        <tr>
          <td>${isBn ? "পেটি ক্যাশ ব্যয়" : "Petty Cash Disbursement"}</td>
          <td class="text-right mono">${escapePdfHtml(formatPdfMoney(ticket.pettyCashCost || 0, lang))}</td>
        </tr>
      </tbody>
    </table>

    <div class="total-strip">
      <div>
        <div class="total-label">${isBn ? "মোট অনুমোদিত মেরামত ব্যয়" : "Total Approved Repair Expense"}</div>
        <div style="font-size:8pt;color:#526158;">
          ${
            isBn
              ? "নিরাপত্তার স্বার্থে মেরামত নিশ্চিতকরণ OTP এই রসিদে অন্তর্ভুক্ত করা হয়নি।"
              : "Confirmation OTPs are strictly omitted from financial expense exports."
          }
        </div>
      </div>
      <div class="total-amount mono">${escapePdfHtml(formatPdfMoney(totalCost, lang))}</div>
    </div>
  `;

  return renderOrganicExpressiveDocumentHtml({
    lang,
    paperSize,
    branding,
    docTitle: isBn ? "মেরামত ব্যয় রসিদ" : "Repair Expense Receipt",
    docSubtitle: isBn ? "রক্ষণাবেক্ষণ ব্যয় বিবরণী" : "Maintenance Expense Record",
    docNumber,
    issuedAt,
    statusBadgeHtml,
    isSandbox: false,
    qrSvg,
    verifyUrl,
    bodyHtml,
  });
}

export interface CommitteeMonthlyStatementTemplateData {
  lang: DocumentLocale;
  paperSize: DocumentPaperSize;
  branding: ResolvedBuildingBranding;
  docNumber: string;
  issuedAt: number;
  monthKey: string;
  openingBalance: number;
  summary: CommitteeBalanceSummary;
  closingBalance: number;
  totalDieselLiters: number;
  avgBurnRateLph: number;
  bills: ServiceBill[];
  lockedTickets: TicketRecord[];
  expenses: BuildingExpense[];
  qrSvg?: string;
  verifyUrl?: string;
}

export function buildCommitteeMonthlyStatementHtml(
  data: CommitteeMonthlyStatementTemplateData
): string {
  const {
    lang,
    paperSize,
    branding,
    docNumber,
    issuedAt,
    monthKey,
    openingBalance,
    summary,
    closingBalance,
    totalDieselLiters,
    avgBurnRateLph,
    bills,
    lockedTickets,
    expenses,
    qrSvg,
    verifyUrl,
  } = data;

  const isBn = lang === "bn";
  const statusBadgeHtml = `<span class="pill pill-paid">${
    isBn ? "অফিশিয়াল কমিটি বিবরণী" : "Committee Statement"
  }</span>`;

  const bodyHtml = `
    <div class="meta-grid">
      <div class="meta-item">
        <div class="meta-label">${isBn ? "রিপোর্টিং সময়কাল" : "Reporting Period"}</div>
        <div class="meta-value">${escapePdfHtml(formatPdfMonth(monthKey, lang))}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "বিলিং অবস্থা" : "Billing Coverage"}</div>
        <div class="meta-value">${escapePdfHtml(
          isBn
            ? `মোট বিল: ${formatPdfNumber(bills.length, lang)} · বকেয়া: ${formatPdfNumber(summary.unpaidFlatsCount, lang)}`
            : `${bills.length} Flat Bills · ${summary.unpaidFlatsCount} Unpaid`
        )}</div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-title">${isBn ? "প্রারম্ভিক তহবিল" : "Opening Balance"}</div>
        <div class="kpi-num mono">${escapePdfHtml(formatPdfMoney(openingBalance, lang))}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-title">${isBn ? "মাসের আদায় / আয়" : "Income Collected"}</div>
        <div class="kpi-num mono">${escapePdfHtml(formatPdfMoney(summary.totalServiceCollected, lang))}</div>
      </div>
      <div class="kpi-card kpi-card-accent">
        <div class="kpi-title">${isBn ? "সমাপনী তহবিল" : "Closing Balance"}</div>
        <div class="kpi-num mono">${escapePdfHtml(formatPdfMoney(closingBalance, lang))}</div>
      </div>
    </div>

    <div class="section-title">${isBn ? "আয় ও ব্যয় সারসংক্ষেপ" : "Income vs. Expense Summary"}</div>
    <table>
      <thead>
        <tr>
          <th>${isBn ? "খাত" : "Financial Category"}</th>
          <th class="text-right">${isBn ? "পরিমাণ (BDT)" : "Amount (BDT)"}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${isBn ? "প্রারম্ভিক ব্যালেন্স (পূর্ববর্তী মাসসমূহ)" : "Opening Balance (Prior Carry-Forward)"}</td>
          <td class="text-right mono">${escapePdfHtml(formatPdfMoney(openingBalance, lang))}</td>
        </tr>
        <tr>
          <td>${isBn ? "আয়: আদায়কৃত সার্ভিস চার্জ" : "Income: Collected Service Charges"}</td>
          <td class="text-right mono">${escapePdfHtml(formatPdfMoney(summary.totalServiceCollected, lang))}</td>
        </tr>
        <tr>
          <td>${isBn ? "ব্যয়: লকড মেরামত ও রক্ষণাবেক্ষণ" : "Expense: Locked Maintenance & Repairs"}</td>
          <td class="text-right mono">-${escapePdfHtml(formatPdfMoney(summary.totalLockedRepairs, lang))}</td>
        </tr>
        <tr>
          <td>${
            isBn
              ? `ব্যয়: জেনারেটর ডিজেল (${formatPdfNumber(totalDieselLiters, lang, 1)} লিটার · গড় ${formatPdfNumber(avgBurnRateLph, lang, 2)} লি./ঘণ্টা)`
              : `Expense: Generator Diesel (${formatPdfNumber(totalDieselLiters, "en", 1)} L · Avg ${formatPdfNumber(avgBurnRateLph, "en", 2)} L/hr)`
          }</td>
          <td class="text-right mono">-${escapePdfHtml(formatPdfMoney(summary.totalDieselCost, lang))}</td>
        </tr>
        <tr>
          <td>${isBn ? "ব্যয়: স্টাফ বেতন ও পরিচালন খরচ" : "Expense: Staff Payroll & Fixed Overheads"}</td>
          <td class="text-right mono">-${escapePdfHtml(formatPdfMoney(summary.totalStaffAndOverheads, lang))}</td>
        </tr>
        <tr>
          <td><strong>${isBn ? "মাসের নিট পরিবর্তন" : "Net Monthly Cashflow"}</strong></td>
          <td class="text-right mono"><strong>${escapePdfHtml(formatPdfMoney(summary.netBalance, lang))}</strong></td>
        </tr>
      </tbody>
    </table>

    <div class="total-strip">
      <div class="total-label">${isBn ? "সমাপনী কমিটি ব্যালেন্স" : "Closing Committee Balance"}</div>
      <div class="total-amount mono">${escapePdfHtml(formatPdfMoney(closingBalance, lang))}</div>
    </div>

    ${
      lockedTickets.length > 0
        ? `<div class="section-title">${isBn ? "লকড মেরামত ব্যয় তালিকা" : "Locked Repair Expenses"}</div>
           <table>
             <thead>
               <tr>
                 <th>${isBn ? "তারিখ" : "Date"}</th>
                 <th>${isBn ? "ফ্ল্যাট" : "Unit"}</th>
                 <th>${isBn ? "বিবরণ" : "Description"}</th>
                 <th class="text-right">${isBn ? "খরচ" : "Cost"}</th>
               </tr>
             </thead>
             <tbody>
               ${lockedTickets
                 .map(
                   (tk) => `<tr>
                     <td class="mono">${escapePdfHtml(formatPdfDate(tk.closedAt || tk.completedAt || tk.createdAt, lang))}</td>
                     <td class="mono">${escapePdfHtml(tk.flatId)}</td>
                     <td>${escapePdfHtml(tk.title)}</td>
                     <td class="text-right mono">${escapePdfHtml(formatPdfMoney(resolveTicketCost(tk), lang))}</td>
                   </tr>`
                 )
                 .join("")}
             </tbody>
           </table>`
        : ""
    }

    ${
      expenses.length > 0
        ? `<div class="section-title">${isBn ? "পরিচালন ও ডিজেল ব্যয়ের বিবরণ" : "Operating & Diesel Expense Log"}</div>
           <table>
             <thead>
               <tr>
                 <th>${isBn ? "তারিখ" : "Date"}</th>
                 <th>${isBn ? "ধরন" : "Type"}</th>
                 <th>${isBn ? "বিবরণ" : "Title / Notes"}</th>
                 <th class="text-right">${isBn ? "খরচ" : "Amount"}</th>
               </tr>
             </thead>
             <tbody>
               ${expenses
                 .map(
                   (ex) => `<tr>
                     <td class="mono">${escapePdfHtml(formatPdfDate(ex.date, lang))}</td>
                     <td>${escapePdfHtml(ex.type)}</td>
                     <td>${escapePdfHtml([ex.title, ex.notes].filter(Boolean).join(" — "))}</td>
                     <td class="text-right mono">${escapePdfHtml(formatPdfMoney(ex.amount, lang))}</td>
                   </tr>`
                 )
                 .join("")}
             </tbody>
           </table>`
        : ""
    }

    ${
      bills.length > 0
        ? `<div class="section-title">${isBn ? "ফ্ল্যাট অনুযায়ী সার্ভিস বিল স্থিতি" : "Service Bill Collection by Flat"}</div>
           <table>
             <thead>
               <tr>
                 <th>${isBn ? "ফ্ল্যাট" : "Flat"}</th>
                 <th>${isBn ? "অবস্থা" : "Status"}</th>
                 <th>${isBn ? "রেফারেন্স / রসিদ" : "TrxID / Receipt"}</th>
                 <th class="text-right">${isBn ? "মোট বিল" : "Total Due"}</th>
               </tr>
             </thead>
             <tbody>
               ${bills
                 .map(
                   (b) => `<tr>
                     <td class="mono">${escapePdfHtml(b.flatNumber)}</td>
                     <td>${escapePdfHtml(
                       b.status === "paid"
                         ? isBn
                           ? "পরিশোধিত"
                           : "Paid"
                         : b.status === "submitted"
                         ? isBn
                           ? "যাচাই বাকি"
                           : "Submitted"
                         : isBn
                         ? "বাকি"
                         : "Unpaid"
                     )}</td>
                     <td class="mono">${escapePdfHtml(b.receiptNumber || b.trxId || "—")}</td>
                     <td class="text-right mono">${escapePdfHtml(formatPdfMoney(b.totalDue, lang))}</td>
                   </tr>`
                 )
                 .join("")}
             </tbody>
           </table>`
        : ""
    }
  `;

  return renderOrganicExpressiveDocumentHtml({
    lang,
    paperSize,
    branding,
    docTitle: isBn ? "কমিটি মাসিক আর্থিক বিবরণী" : "Committee Monthly Financial Statement",
    docSubtitle: isBn ? "কমিটি তহবিল প্রতিবেদন" : "Committee Balance Sheet",
    docNumber,
    issuedAt,
    statusBadgeHtml,
    isSandbox: false,
    qrSvg,
    verifyUrl,
    bodyHtml,
  });
}

export interface FlatStatementLedgerRow {
  dateMs: number;
  reference: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface FlatFinancialStatementTemplateData {
  lang: DocumentLocale;
  paperSize: DocumentPaperSize;
  branding: ResolvedBuildingBranding;
  docNumber: string;
  issuedAt: number;
  flatNumber: string;
  residentName: string;
  periodLabel: string;
  tenantRestricted: boolean;
  totalServiceCharges: number;
  totalRepairCharges: number;
  totalPayments: number;
  outstandingBalance: number;
  rows: FlatStatementLedgerRow[];
  qrSvg?: string;
  verifyUrl?: string;
}

export function buildFlatFinancialStatementHtml(
  data: FlatFinancialStatementTemplateData
): string {
  const {
    lang,
    paperSize,
    branding,
    docNumber,
    issuedAt,
    flatNumber,
    residentName,
    periodLabel,
    tenantRestricted,
    totalServiceCharges,
    totalRepairCharges,
    totalPayments,
    outstandingBalance,
    rows,
    qrSvg,
    verifyUrl,
  } = data;

  const isBn = lang === "bn";
  const statusBadgeHtml =
    outstandingBalance <= 0
      ? `<span class="pill pill-paid">${isBn ? "বকেয়া শূন্য" : "Account Settled"}</span>`
      : `<span class="pill pill-pending">${isBn ? "বকেয়া আছে" : "Balance Due"}</span>`;

  const bodyHtml = `
    <div class="meta-grid">
      <div class="meta-item">
        <div class="meta-label">${isBn ? "ফ্ল্যাট ও বাসিন্দা" : "Unit & Resident"}</div>
        <div class="meta-value">${escapePdfHtml(
          `${isBn ? "ফ্ল্যাট" : "Flat"} ${flatNumber} · ${residentName}`
        )}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">${isBn ? "রিপোর্টিং সময়কাল" : "Statement Scope"}</div>
        <div class="meta-value">${escapePdfHtml(periodLabel)}</div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-title">${isBn ? "মোট সার্ভিস চার্জ" : "Service Charges"}</div>
        <div class="kpi-num mono">${escapePdfHtml(formatPdfMoney(totalServiceCharges, lang))}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-title">${isBn ? "মোট পরিশোধিত" : "Payments Verified"}</div>
        <div class="kpi-num mono">${escapePdfHtml(formatPdfMoney(totalPayments, lang))}</div>
      </div>
      <div class="kpi-card kpi-card-accent">
        <div class="kpi-title">${isBn ? "বর্তমান বকেয়া" : "Outstanding Balance"}</div>
        <div class="kpi-num mono">${escapePdfHtml(formatPdfMoney(outstandingBalance, lang))}</div>
      </div>
    </div>

    ${
      !tenantRestricted
        ? `<div class="note-box">
            <strong>${isBn ? "মেরামত চার্জ অন্তর্ভুক্তি:" : "Repair Charges Charged to Flat:"}</strong>
            <span class="mono"> ${escapePdfHtml(formatPdfMoney(totalRepairCharges, lang))}</span>
          </div>`
        : `<div class="note-box">
            <strong>${isBn ? "ভাড়াটিয়া সময়সীমা ও অ্যাক্সেস:" : "Tenant History Scope:"}</strong>
            ${
              isBn
                ? "ভাড়াটিয়া গোপনীয়তা নীতি অনুযায়ী কেবল আপনার প্রবেশ-পরবর্তী সার্ভিস চার্জ ও পরিশোধের হিসাব অন্তর্ভুক্ত রয়েছে।"
                : "Includes only your assigned unit service charges and payments from your move-in period onward."
            }
          </div>`
    }

    <div class="section-title">${isBn ? "লেনদেনের বিবরণী" : "Transaction History"}</div>
    <table>
      <thead>
        <tr>
          <th>${isBn ? "তারিখ" : "Date"}</th>
          <th>${isBn ? "রেফারেন্স" : "Reference"}</th>
          <th>${isBn ? "বিবরণ" : "Description"}</th>
          <th class="text-right">${isBn ? "চার্জ" : "Charged"}</th>
          <th class="text-right">${isBn ? "জমা" : "Paid"}</th>
          <th class="text-right">${isBn ? "জের" : "Balance"}</th>
        </tr>
      </thead>
      <tbody>
        ${
          rows.length === 0
            ? `<tr><td colspan="6" style="text-align:center;color:#526158;">${
                isBn ? "এই সময়কালে কোনো লেনদেন পাওয়া যায়নি।" : "No transactions recorded in this period."
              }</td></tr>`
            : rows
                .map(
                  (r) => `<tr>
                    <td class="mono">${escapePdfHtml(formatPdfDate(r.dateMs, lang))}</td>
                    <td class="mono">${escapePdfHtml(r.reference)}</td>
                    <td>${escapePdfHtml(r.description)}</td>
                    <td class="text-right mono">${r.debit > 0 ? escapePdfHtml(formatPdfMoney(r.debit, lang)) : "—"}</td>
                    <td class="text-right mono">${r.credit > 0 ? escapePdfHtml(formatPdfMoney(r.credit, lang)) : "—"}</td>
                    <td class="text-right mono">${escapePdfHtml(formatPdfMoney(r.balance, lang))}</td>
                  </tr>`
                )
                .join("")
        }
      </tbody>
    </table>

    <div class="total-strip">
      <div class="total-label">${isBn ? "মোট অবশিষ্ট বকেয়া" : "Current Flat Outstanding Balance"}</div>
      <div class="total-amount mono">${escapePdfHtml(formatPdfMoney(outstandingBalance, lang))}</div>
    </div>
  `;

  return renderOrganicExpressiveDocumentHtml({
    lang,
    paperSize,
    branding,
    docTitle: isBn ? "ফ্ল্যাট আর্থিক বিবরণী" : "Individual Flat Financial Statement",
    docSubtitle: isBn ? "ফ্ল্যাট লেজার স্টেটমেন্ট" : "Unit Account Statement",
    docNumber,
    issuedAt,
    statusBadgeHtml,
    isSandbox: false,
    qrSvg,
    verifyUrl,
    bodyHtml,
  });
}
