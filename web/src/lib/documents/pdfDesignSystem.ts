import QRCode from "qrcode";
import { toLocaleDigits } from "@/lib/formatters";
import {
  getEmbeddedIMonoLogoDataUri,
  getEmbeddedPdfFontCss,
} from "@/lib/documents/pdfEngine";
import type {
  DocumentLocale,
  DocumentPaperSize,
  ResolvedBuildingBranding,
} from "@/types/documents";

export function escapePdfHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatPdfMoney(
  amount: number,
  lang: DocumentLocale
): string {
  const n = Math.round(Number(amount) || 0);
  const absFormatted = Math.abs(n).toLocaleString("en-US");
  const localized = toLocaleDigits(absFormatted, lang);
  return n < 0 ? `-৳ ${localized}` : `৳ ${localized}`;
}

export function formatPdfNumber(
  num: number,
  lang: DocumentLocale,
  decimals = 0
): string {
  const val = Number(num) || 0;
  const str = decimals > 0 ? val.toFixed(decimals) : Math.round(val).toLocaleString("en-US");
  return toLocaleDigits(str, lang);
}

export function formatPdfDate(
  ms: number | null | undefined,
  lang: DocumentLocale
): string {
  if (!ms || ms <= 0) return lang === "bn" ? "নির্ধারিত নয়" : "—";
  const raw = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(ms));
  return toLocaleDigits(raw, lang);
}

export function formatPdfDateTime(
  ms: number | null | undefined,
  lang: DocumentLocale
): string {
  if (!ms || ms <= 0) return "—";
  const raw = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(ms));
  return toLocaleDigits(raw, lang);
}

export function formatPdfMonth(
  monthKey: string,
  lang: DocumentLocale
): string {
  const [yStr, mStr] = String(monthKey || "").split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m || m < 1 || m > 12) return monthKey || "—";
  const d = new Date(y, m - 1, 1);
  const formatted = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-US", {
    month: "long",
    year: "numeric",
  }).format(d);
  return toLocaleDigits(formatted, lang);
}

export async function generateVerificationQrSvg(
  verifyUrl: string
): Promise<string> {
  if (!verifyUrl) return "";
  try {
    return await QRCode.toString(verifyUrl, {
      type: "svg",
      width: 78,
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: "#144227",
        light: "#FFFFFF",
      },
    });
  } catch {
    return "";
  }
}

export interface DocumentChromeOptions {
  lang: DocumentLocale;
  paperSize: DocumentPaperSize;
  branding: ResolvedBuildingBranding;
  docTitle: string;
  docSubtitle: string;
  docNumber: string;
  issuedAt: number;
  statusBadgeHtml: string;
  isSandbox?: boolean;
  qrSvg?: string;
  verifyUrl?: string;
  bodyHtml: string;
}

export function renderOrganicExpressiveDocumentHtml(
  opts: DocumentChromeOptions
): string {
  const {
    lang,
    paperSize,
    branding,
    docTitle,
    docSubtitle,
    docNumber,
    issuedAt,
    statusBadgeHtml,
    isSandbox = false,
    qrSvg = "",
    verifyUrl = "",
    bodyHtml,
  } = opts;

  const isA5 = paperSize === "a5";
  const isBn = lang === "bn";
  const fontCss = getEmbeddedPdfFontCss();
  const iMonoLogoUri = getEmbeddedIMonoLogoDataUri();
  const monogram = (branding.buildingName || "BC")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] || "")
    .join("")
    .toUpperCase() || "BC";

  const sandboxBanner = isSandbox
    ? `<div class="sandbox-banner">
        <strong>${
          isBn
            ? "স্যান্ডবক্স / টেস্ট নথি — আসল আর্থিক রসিদ নয়"
            : "SANDBOX / TEST DOCUMENT — NOT A LIVE FINANCIAL RECEIPT"
        }</strong>
        <span>${
          isBn
            ? "এই নথিটি পরীক্ষামূলক গেটওয়ে বা সিমুলেটর লেনদেন থেকে তৈরি করা হয়েছে।"
            : "Issued from test/sandbox verification mode. Do not treat as live settlement."
        }</span>
      </div>`
    : "";

  const signatoryBlock =
    branding.signatoryName || branding.committeeName
      ? `<div class="signatory-box">
          <div class="sig-line"></div>
          <div class="sig-name">${escapePdfHtml(
            branding.signatoryName || branding.committeeName
          )}</div>
          <div class="sig-title">${escapePdfHtml(
            branding.signatoryTitle ||
              (isBn ? "অনুমোদিত স্বাক্ষরকারী" : "Authorized Signatory")
          )}</div>
        </div>`
      : "";

  const qrBlock = qrSvg
    ? `<div class="qr-box">
        <div class="qr-svg">${qrSvg}</div>
        <div class="qr-caption">
          <div class="qr-title">${
            isBn ? "নথি যাচাই করুন" : "Verify Authenticity"
          }</div>
          <div class="mono qr-ref">${escapePdfHtml(docNumber)}</div>
          ${
            verifyUrl
              ? `<div class="qr-url">${escapePdfHtml(
                  verifyUrl.replace(/^https?:\/\//, "")
                )}</div>`
              : ""
          }
        </div>
      </div>`
    : "";

  return `<!DOCTYPE html>
<html lang="${isBn ? "bn" : "en"}">
<head>
  <meta charset="utf-8" />
  <title>${escapePdfHtml(docTitle)} — ${escapePdfHtml(docNumber)}</title>
  <style>
    ${fontCss}

    @page {
      size: ${isA5 ? "A5" : "A4"} portrait;
      margin: ${isA5 ? "8mm 8mm 8mm 8mm" : "12mm 12mm 13mm 12mm"};
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #FFFFFF;
      color: #1E1B16;
      font-family: ${
        isBn
          ? "'Noto Sans Bengali', 'Lato', sans-serif"
          : "'Lato', 'Noto Sans Bengali', sans-serif"
      };
      font-size: ${isA5 ? "8.5pt" : "10.5pt"};
      line-height: ${isA5 ? "1.34" : isBn ? "1.55" : "1.42"};
    }

    h1, h2, h3, .headline {
      font-family: ${
        isBn
          ? "'Noto Sans Bengali', 'Hedvig Letters Sans', sans-serif"
          : "'Hedvig Letters Sans', 'Noto Sans Bengali', sans-serif"
      };
      font-weight: 400;
      color: #1E1B16;
      margin: 0;
    }

    .mono {
      font-family: 'Spline Sans Mono', 'Noto Sans Bengali', ui-monospace, monospace;
      font-variant-numeric: tabular-nums;
    }

    .doc-root {
      width: 100%;
    }

    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 14px;
      padding-bottom: ${isA5 ? "7px" : "14px"};
      border-bottom: 2px solid #144227;
      margin-bottom: ${isA5 ? "8px" : "14px"};
    }

    .brand-left {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      min-width: 0;
      flex: 1;
    }

    .brand-logo {
      width: ${isA5 ? "36px" : "44px"};
      height: ${isA5 ? "36px" : "44px"};
      border-radius: 10px;
      object-fit: contain;
      border: 1px solid #C6D5CA;
      background: #F4F8F5;
      padding: 3px;
      flex-shrink: 0;
    }

    .brand-monogram {
      width: ${isA5 ? "36px" : "44px"};
      height: ${isA5 ? "36px" : "44px"};
      border-radius: 10px;
      background: #144227;
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Hedvig Letters Sans', sans-serif;
      font-size: ${isA5 ? "13pt" : "15pt"};
      letter-spacing: 0.03em;
      flex-shrink: 0;
    }

    .building-name {
      font-size: ${isA5 ? "13pt" : "16pt"};
      line-height: 1.2;
      color: #144227;
      font-weight: 700;
    }

    .committee-line {
      font-size: 8.5pt;
      color: #526158;
      margin-top: 2px;
      font-weight: 700;
    }

    .building-meta {
      font-size: 8pt;
      color: #526158;
      margin-top: 2px;
      word-break: break-word;
    }

    .doc-title-block {
      text-align: right;
      flex-shrink: 0;
      max-width: ${isA5 ? "46%" : "44%"};
    }

    .doc-kicker {
      font-size: 7.5pt;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #144227;
      font-weight: 700;
    }

    .doc-heading {
      font-size: ${isA5 ? "12pt" : "14.5pt"};
      color: #1E1B16;
      margin-top: 2px;
      line-height: 1.25;
    }

    .doc-number-line {
      font-size: 8.5pt;
      color: #526158;
      margin-top: 4px;
    }

    .status-row {
      margin-top: 6px;
      display: flex;
      justify-content: flex-end;
    }

    .pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 7.8pt;
      font-weight: 700;
      border: 1.2px solid #144227;
    }

    .pill-paid {
      background: #E4EDE5;
      color: #144227;
      border-color: #144227;
    }

    .pill-unpaid {
      background: #FEEAE6;
      color: #8C1D18;
      border-color: #8C1D18;
    }

    .pill-pending {
      background: #FFE4D1;
      color: #7A3407;
      border-color: #9A4A12;
    }

    .pill-neutral {
      background: #F4F6F4;
      color: #1E1B16;
      border-color: #526158;
    }

    .sandbox-banner {
      background: #FFF3DC;
      border: 1.5px dashed #8A5300;
      color: #4D2C00;
      border-radius: 8px;
      padding: ${isA5 ? "5px 8px" : "7px 10px"};
      margin-bottom: ${isA5 ? "8px" : "11px"};
      font-size: ${isA5 ? "7.8pt" : "8.2pt"};
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .meta-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: ${isA5 ? "5px 10px" : "8px 14px"};
      background: #F6F9F6;
      border: 1px solid #C8D6CB;
      border-radius: 10px;
      padding: ${isA5 ? "7px 9px" : "11px 14px"};
      margin-bottom: ${isA5 ? "8px" : "14px"};
      break-inside: avoid;
    }

    .meta-item {
      min-width: 0;
    }

    .meta-label {
      font-size: 7.5pt;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #526158;
      font-weight: 700;
    }

    .meta-value {
      font-size: ${isA5 ? "9pt" : "9.8pt"};
      font-weight: 700;
      color: #1E1B16;
      margin-top: 1px;
      word-break: break-word;
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 14px;
      break-inside: avoid;
    }

    .kpi-card {
      border: 1px solid #C8D6CB;
      border-radius: 9px;
      padding: 9px 11px;
      background: #FFFFFF;
    }

    .kpi-card-accent {
      background: #E4EDE5;
      border-color: #144227;
    }

    .kpi-title {
      font-size: 7.5pt;
      color: #526158;
      font-weight: 700;
      text-transform: uppercase;
    }

    .kpi-num {
      margin-top: 3px;
      font-size: ${isA5 ? "11pt" : "13pt"};
      font-weight: 700;
      color: #144227;
      word-break: break-all;
    }

    .section-title {
      font-size: ${isA5 ? "8pt" : "8.5pt"};
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #144227;
      font-weight: 700;
      margin: ${isA5 ? "8px 0 4px" : "12px 0 6px"};
      padding-bottom: 3px;
      border-bottom: 1px solid #D9E2DB;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 10px;
      font-size: ${isA5 ? "8.5pt" : "9.2pt"};
    }

    thead {
      display: table-header-group;
    }

    tr {
      break-inside: avoid;
    }

    th {
      background: #E4EDE5;
      color: #144227;
      font-weight: 700;
      text-align: left;
      padding: ${isA5 ? "5px 7px" : "7px 9px"};
      border-top: 1px solid #144227;
      border-bottom: 1px solid #144227;
      font-size: 8pt;
    }

    td {
      padding: ${isA5 ? "5px 7px" : "6.5px 9px"};
      border-bottom: 1px solid #E3E9E4;
      color: #1E1B16;
      vertical-align: top;
      word-break: break-word;
    }

    .text-right {
      text-align: right;
    }

    .total-strip {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: ${isA5 ? "8px 11px" : "11px 14px"};
      border-radius: 10px;
      background: #E4EDE5;
      border: 1.5px solid #144227;
      margin: 10px 0 12px;
      break-inside: avoid;
    }

    .total-label {
      font-size: ${isA5 ? "9.5pt" : "10.5pt"};
      font-weight: 700;
      color: #144227;
    }

    .total-amount {
      font-size: ${isA5 ? "13pt" : "15.5pt"};
      font-weight: 700;
      color: #144227;
      white-space: nowrap;
    }

    .note-box {
      border: 1px solid #C8D6CB;
      background: #FAFBF9;
      border-radius: 8px;
      padding: ${isA5 ? "7px 9px" : "9px 12px"};
      font-size: 8.5pt;
      color: #526158;
      margin-bottom: 10px;
      break-inside: avoid;
    }

    .note-box strong {
      color: #1E1B16;
    }

    .avoid-break {
      break-inside: avoid;
    }

    .footer-meta {
      margin-top: ${isA5 ? "9px" : "14px"};
      padding-top: ${isA5 ? "7px" : "10px"};
      border-top: 1px solid #C8D6CB;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 14px;
      break-inside: avoid;
    }

    .qr-box {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .qr-svg svg {
      width: ${isA5 ? "56px" : "68px"};
      height: ${isA5 ? "56px" : "68px"};
      border: 1px solid #C8D6CB;
      border-radius: 6px;
      background: #FFFFFF;
      display: block;
    }

    .qr-caption {
      font-size: 7.5pt;
      color: #526158;
      line-height: 1.35;
    }

    .qr-title {
      font-weight: 700;
      color: #144227;
    }

    .qr-url {
      max-width: 170px;
      word-break: break-all;
      font-size: 6.8pt;
      color: #526158;
    }

    .signatory-box {
      text-align: right;
      min-width: 140px;
    }

    .sig-line {
      border-top: 1px solid #526158;
      width: 150px;
      margin-left: auto;
      margin-bottom: 4px;
    }

    .sig-name {
      font-size: 8.5pt;
      font-weight: 700;
      color: #1E1B16;
    }

    .sig-title {
      font-size: 7.5pt;
      color: #526158;
    }

    .bottom-attribution {
      margin-top: ${isA5 ? "7px" : "10px"};
      padding-top: ${isA5 ? "5px" : "7px"};
      border-top: 1px dashed #D9E2DB;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 7.4pt;
      color: #526158;
    }

    .imono-wrap {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .imono-img {
      height: 14px;
      width: auto;
      vertical-align: middle;
    }
  </style>
</head>
<body>
  <div class="doc-root">
    <header class="doc-header">
      <div class="brand-left">
        ${
          branding.logoUrl
            ? `<img src="${escapePdfHtml(branding.logoUrl)}" alt="" class="brand-logo" />`
            : `<div class="brand-monogram">${escapePdfHtml(monogram)}</div>`
        }
        <div>
          <h1 class="building-name">${escapePdfHtml(branding.buildingName)}</h1>
          ${
            branding.committeeName
              ? `<div class="committee-line">${escapePdfHtml(branding.committeeName)}</div>`
              : ""
          }
          <div class="building-meta">
            ${escapePdfHtml(
              [
                branding.buildingAddress,
                branding.contactPhone,
                branding.contactEmail,
              ]
                .filter(Boolean)
                .join(" · ")
            )}
          </div>
        </div>
      </div>

      <div class="doc-title-block">
        <div class="doc-kicker">${escapePdfHtml(docSubtitle)}</div>
        <h2 class="doc-heading">${escapePdfHtml(docTitle)}</h2>
        <div class="doc-number-line mono">${escapePdfHtml(docNumber)} · ${escapePdfHtml(
    formatPdfDate(issuedAt, lang)
  )}</div>
        <div class="status-row">${statusBadgeHtml}</div>
      </div>
    </header>

    ${sandboxBanner}

    <main>${bodyHtml}</main>

    <footer class="footer-meta">
      <div>${qrBlock}</div>
      <div>${signatoryBlock}</div>
    </footer>

    <div class="bottom-attribution">
      <span>${
        isBn
          ? "BashaCare অ্যাপার্টমেন্ট ম্যানেজমেন্ট সিস্টেমস • সরকারি ও অডিট-বান্ধব নথি"
          : "BashaCare Apartment Management Systems · Verified Authoritative Export"
      }</span>
      <span class="imono-wrap">
        <span>Developed by</span>
        ${
          iMonoLogoUri
            ? `<img src="${iMonoLogoUri}" alt="iMono" class="imono-img" />`
            : `<strong>iMono</strong>`
        }
      </span>
    </div>
  </div>
</body>
</html>`;
}
