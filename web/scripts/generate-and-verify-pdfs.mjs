import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import zlib from "node:zlib";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const requireFromWeb = createRequire(path.join(webRoot, "package.json"));
const ts = requireFromWeb("typescript");

function loadTsModule(relPath, mocks = {}) {
  const fullPath = path.join(webRoot, relPath);
  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const customRequire = (specifier) => {
    if (Object.prototype.hasOwnProperty.call(mocks, specifier)) {
      return mocks[specifier];
    }
    return requireFromWeb(specifier);
  };
  const wrapped = `(function(exports, require, module, __filename, __dirname) {\n${outputText}\n})`;
  const compiledFn = vm.runInThisContext(wrapped, { filename: fullPath });
  compiledFn(mod.exports, customRequire, mod, fullPath, path.dirname(fullPath));
  return mod.exports;
}

const constants = loadTsModule("src/lib/constants.ts");
const domainMath = loadTsModule("src/lib/domainMath.ts", {
  "@/lib/constants": constants,
  "@/types/accounting": {},
});
const formatters = loadTsModule("src/lib/formatters.ts");
const pdfEngine = loadTsModule("src/lib/documents/pdfEngine.ts", {
  "@/types/documents": {},
});
const pdfDesignSystem = loadTsModule("src/lib/documents/pdfDesignSystem.ts", {
  "@/lib/formatters": formatters,
  "@/lib/documents/pdfEngine": pdfEngine,
  "@/types/documents": {},
});
const templates = loadTsModule("src/lib/documents/templates.ts", {
  "@/lib/domainMath": domainMath,
  "@/lib/formatters": formatters,
  "@/lib/exportUtils": {},
  "@/types/accounting": {},
  "@/types/documents": {},
  "@/lib/documents/pdfDesignSystem": pdfDesignSystem,
});

function extractPdfDiagnostics(pdfBuffer) {
  const latin1 = pdfBuffer.toString("latin1");
  assert.ok(latin1.startsWith("%PDF-"), "PDF output missing %PDF- header");

  // Collect uncompressed text + inflated zlib content streams
  let collected = latin1;
  let idx = 0;
  while (idx < pdfBuffer.length) {
    const streamPos = pdfBuffer.indexOf("stream", idx, "latin1");
    if (streamPos === -1) break;
    let dataStart = streamPos + 6;
    if (pdfBuffer[dataStart] === 0x0d && pdfBuffer[dataStart + 1] === 0x0a) dataStart += 2;
    else if (pdfBuffer[dataStart] === 0x0a) dataStart += 1;
    const endPos = pdfBuffer.indexOf("endstream", dataStart, "latin1");
    if (endPos === -1) break;
    let slice = pdfBuffer.subarray(dataStart, endPos);
    if (slice[slice.length - 1] === 0x0a) slice = slice.subarray(0, slice.length - 1);
    if (slice[slice.length - 1] === 0x0d) slice = slice.subarray(0, slice.length - 1);
    try {
      const inflated = zlib.inflateSync(slice);
      collected += "\n" + inflated.toString("latin1");
    } catch {
      // ignore non-flate streams
    }
    idx = endPos + 9;
  }

  const pageMatches = latin1.match(/\/Type\s*\/Page\b/g) || [];
  const fontNameMatches = Array.from(
    collected.matchAll(/\/(?:BaseFont|FontName)\s*\/([^\s/<>\[\]()]+)/g),
    (m) => m[1]
  );
  const literalTextParts = Array.from(
    collected.matchAll(/\(([^)]*)\)/g),
    (m) => m[1]
  ).join(" ");
  const mediaBoxMatch = latin1.match(/\/MediaBox\s*\[\s*([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s*\]/);
  return {
    bytes: pdfBuffer.length,
    pages: pageMatches.length,
    baseFonts: Array.from(new Set(fontNameMatches)),
    mediaBox: mediaBoxMatch ? mediaBoxMatch.slice(1, 5).map(Number) : null,
    literalTextOnly: literalTextParts,
    searchableRaw: collected,
  };
}

async function generateSamples() {
  const samplesDir = path.join(webRoot, "design/v2/documents/samples");
  const previewsDir = path.join(webRoot, "design/v2/references/f2-w-samples");
  fs.mkdirSync(samplesDir, { recursive: true });
  fs.mkdirSync(previewsDir, { recursive: true });

  const branding = {
    buildingId: "bldg_shapla",
    buildingName: "Shapla Nibash Co-operative Housing",
    apartmentCode: "SHP7429K",
    buildingAddress: "House 24, Road 7, Dhanmondi, Dhaka 1205",
    committeeName: "Flat Owners' Management Committee",
    contactPhone: "+880 1711-000111",
    contactEmail: "office@shaplanibash.example",
    logoUrl: "",
    signatoryName: "Md. Kamrul Hasan",
    signatoryTitle: "General Secretary & Treasurer",
    documentPrefix: "SHP",
  };

  const now = Date.UTC(2026, 11, 15, 10, 30, 0);
  const verifyUrl = "https://bashacare-web.vercel.app/verify/document/9a7e4b2c88d102f4aa1133ee";
  const qrSvg = await pdfDesignSystem.generateVerificationQrSvg(verifyUrl);

  const decBill = {
    id: "2026-12_4A",
    buildingId: "bldg_shapla",
    monthKey: "2026-12",
    flatNumber: "4A",
    baseCharge: 4200,
    wasaShare: 650,
    generatorShare: 450,
    otherCharge: 200,
    isVacant: true,
    vacantDiscountPercent: 25,
    totalDue: 4450,
    status: "unpaid",
    createdAt: now - 86_400_000 * 5,
    updatedAt: now - 86_400_000 * 5,
  };

  const lockedTicket = {
    id: "tk_pipe_2026_4a",
    buildingId: "bldg_shapla",
    flatId: "4A",
    scope: "flat",
    title: "Main bathroom concealed riser pipeline leak & waterproofing restoration",
    description:
      "Concealed cold-water riser pipe developed pressure seepage behind the master bath wall causing damp patches along the corridor ceiling. Replaced corroded GI elbow with heavy-duty PPR fittings, pressure-tested at 8 bar for 45 minutes, and sealed masonry with polymer waterproof mortar. Verified no drip across all downstairs flats.",
    category: "Plumbing",
    status: "completed",
    isLocked: true,
    completionOtp: "4829",
    vendorName: "Dhaka Pipe & Sanitary Works",
    vendorPhone: "01819-554433",
    partsCost: 1850,
    laborCost: 1200,
    mozuriCost: 1200,
    pettyCashCost: 250,
    totalCost: 3300,
    paidFrom: "COMMITTEE_FUND",
    chargedTo: "FLAT_OWNER",
    receiptPhotoUrl: "https://ik.imagekit.io/bashacare/receipt-sample.webp",
    receiptVerificationStatus: "verified",
    receiptVerifiedByName: "Rafiqul Islam (4A Owner)",
    createdBy: "u_owner_4a",
    createdAt: now - 86_400_000 * 8,
    lockedAt: now - 86_400_000 * 2,
  };

  const lockedTicketBn = {
    ...lockedTicket,
    id: "tk_lift_2026_common",
    flatId: "4A",
    title: "প্রধান বাথরুমের রাইজার পাইপলাইন লিকেজ মেরামত ও ওয়াটারপ্রুফিং কাজ",
    description:
      "মাস্টার বাথরুমের দেয়ালের ভেতরের ঠান্ডা পানির রাইজার পাইপে চাপের কারণে লিকেজ দেখা দেওয়ায় নিচের তলার ছাদে আর্দ্রতা ছড়িয়ে পড়েছিল। ক্ষয়প্রাপ্ত পুরোনো লোহার কনুই বদলে ভারী PPR ফিটিংস বসানো হয়েছে, ৪৫ মিনিট প্রেসার টেস্ট সম্পন্ন হয়েছে এবং পলিমার মর্টার দিয়ে প্লাস্টার সিল করা হয়েছে।",
    category: "প্লাম্বিং",
    vendorName: "ঢাকা পাইপ অ্যান্ড স্যানিটারি ওয়ার্কস",
    receiptVerifiedByName: "রফিকুল ইসলাম (ফ্ল্যাট ৪এ মালিক)",
  };

  // Build 28 realistic rows for multipage test
  const manyExpenses = [];
  for (let i = 1; i <= 20; i++) {
    const expType = i % 4 === 0 ? "diesel" : i % 3 === 0 ? "staff" : "utility";
    manyExpenses.push({
      id: `exp_${i}`,
      buildingId: "bldg_shapla",
      monthKey: "2026-12",
      type: expType,
      title:
        expType === "diesel"
          ? `Generator Diesel Refill Lot #${i} (${40 + i}L @ ৳109/L)`
          : expType === "staff"
          ? `Security & Caretaker Monthly Payroll Batch #${i}`
          : `DESCO & Dhaka WASA Common Meter Settlement #${i}`,
      notes: expType === "diesel" ? "Meghna Fuel Station" : "Management Committee",
      amount: 3500 + i * 750,
      liters: expType === "diesel" ? 40 + i : undefined,
      date: now - 86_400_000 * ((i % 25) + 1),
      recordedByName: "Kamrul Hasan",
    });
  }
  const manyTickets = [];
  for (let i = 1; i <= 8; i++) {
    manyTickets.push({
      ...lockedTicket,
      id: `tk_multi_${i}`,
      flatId: i % 2 === 0 ? "COMMON" : `${i}B`,
      title: `Common Area & Flat Maintenance Voucher #${i} (Electrical / Lift / Water Pump)`,
      totalCost: 2400 + i * 400,
      partsCost: 1400 + i * 200,
      laborCost: 1000 + i * 200,
      mozuriCost: 1000 + i * 200,
      pettyCashCost: 0,
      lockedAt: now - 86_400_000 * i,
    });
  }
  const sampleBills = [
    { ...decBill, id: "2026-12_2A", flatNumber: "2A", status: "paid", totalDue: 450000 },
    { ...decBill, id: "2026-12_3A", flatNumber: "3A", status: "paid", totalDue: 800000 },
    { ...decBill, id: "2026-12_4A", flatNumber: "4A", status: "paid", totalDue: 1200000 },
  ];

  const committeeSummary = domainMath.calculateCommitteeCashflow({
    bills: sampleBills,
    tickets: manyTickets,
    expenses: manyExpenses,
    monthKey: "2026-12",
  });

  const flatRows = [
    {
      dateMs: now - 86_400_000 * 20,
      reference: "SHP-INV-2026-11-4A",
      description: "November 2026 Monthly Service Charge",
      debit: 4450,
      credit: 0,
      balance: 4450,
    },
    {
      dateMs: now - 86_400_000 * 16,
      reference: "BKASH-SIM-982110",
      description: "Payment Verified (bKash Sandbox TrxID)",
      debit: 0,
      credit: 4450,
      balance: 0,
    },
    {
      dateMs: now - 86_400_000 * 5,
      reference: "SHP-INV-2026-12-4A",
      description: "December 2026 Monthly Service Charge",
      debit: 4450,
      credit: 0,
      balance: 4450,
    },
  ];

  const docs = [
    {
      name: "01-bill-en.pdf",
      preview: "01-bill-en.png",
      paperSize: "a4",
      html: templates.buildServiceBillHtml({
        lang: "en",
        paperSize: "a4",
        branding,
        docNumber: "SHP-INV-2026-12-4A",
        issuedAt: now,
        dueAt: now + 86_400_000 * 5,
        residentName: "Rafiqul Islam",
        bill: decBill,
        isSandbox: false,
        qrSvg,
        verifyUrl,
      }),
    },
    {
      name: "01-bill-bn.pdf",
      preview: "01-bill-bn.png",
      paperSize: "a4",
      html: templates.buildServiceBillHtml({
        lang: "bn",
        paperSize: "a4",
        branding,
        docNumber: "SHP-INV-2026-12-4A",
        issuedAt: now,
        dueAt: now + 86_400_000 * 5,
        residentName: "রফিকুল ইসলাম",
        bill: decBill,
        isSandbox: false,
        qrSvg,
        verifyUrl,
      }),
    },
    {
      name: "02-receipt-verified-en-a4.pdf",
      preview: null,
      paperSize: "a4",
      html: templates.buildPaymentReceiptHtml({
        lang: "en",
        paperSize: "a4",
        branding,
        docNumber: "SHP-RCP-2026-12-4A",
        receiptNumber: "SHP-RCP-202612-0041",
        issuedAt: now,
        paidAt: now - 3_600_000,
        residentName: "Rafiqul Islam",
        flatNumber: "4A",
        monthKey: "2026-12",
        baseCharge: 4200,
        wasaShare: 650,
        generatorShare: 450,
        otherCharge: 200,
        isVacant: true,
        vacantDiscountPercent: 25,
        verifiedAmount: 4450,
        paymentMethod: "bKash",
        trxId: "BK99284710X",
        verifiedByName: "Md. Kamrul Hasan (Treasurer)",
        isSandbox: false,
        qrSvg,
        verifyUrl,
      }),
    },
    {
      name: "02-receipt-sandbox-bn-a5.pdf",
      preview: "02-receipt-sandbox-bn-a5.png",
      paperSize: "a5",
      expectSandbox: true,
      expectA5: true,
      html: templates.buildPaymentReceiptHtml({
        lang: "bn",
        paperSize: "a5",
        branding,
        docNumber: "SHP-RCP-2026-12-4A-A5",
        receiptNumber: "SHP-SIM-202612-0042",
        issuedAt: now,
        paidAt: now - 1_800_000,
        residentName: "রফিকুল ইসলাম",
        flatNumber: "4A",
        monthKey: "2026-12",
        baseCharge: 4200,
        wasaShare: 650,
        generatorShare: 450,
        otherCharge: 200,
        isVacant: false,
        vacantDiscountPercent: 0,
        verifiedAmount: 5500,
        paymentMethod: "bKash (Sandbox)",
        trxId: "SIM-20261215-88412",
        verifiedByName: "মোঃ কামরুল হাসান",
        isSandbox: true,
        qrSvg,
        verifyUrl,
      }),
    },
    {
      name: "03-repair-expense-en.pdf",
      preview: "03-repair-expense-en.png",
      paperSize: "a4",
      forbidOtp: "4829",
      html: templates.buildRepairExpenseReceiptHtml({
        lang: "en",
        paperSize: "a4",
        branding,
        docNumber: "SHP-RPR-2026-12-4A",
        issuedAt: now,
        ticket: lockedTicket,
        qrSvg,
        verifyUrl,
      }),
    },
    {
      name: "03-repair-expense-bn.pdf",
      preview: null,
      paperSize: "a4",
      forbidOtp: "4829",
      html: templates.buildRepairExpenseReceiptHtml({
        lang: "bn",
        paperSize: "a4",
        branding,
        docNumber: "SHP-RPR-2026-12-4A",
        issuedAt: now,
        ticket: lockedTicketBn,
        qrSvg,
        verifyUrl,
      }),
    },
    {
      name: "04-committee-statement-multipage-en.pdf",
      preview: "04-committee-statement-multipage-en.png",
      paperSize: "a4",
      expectMinPages: 2,
      html: templates.buildCommitteeMonthlyStatementHtml({
        lang: "en",
        paperSize: "a4",
        branding,
        docNumber: "SHP-STMT-2026-12",
        issuedAt: now,
        monthKey: "2026-12",
        openingBalance: 10200890,
        summary: committeeSummary,
        closingBalance: 12450890,
        totalDieselLiters: 260,
        avgBurnRateLph: 4.33,
        bills: sampleBills,
        lockedTickets: manyTickets,
        expenses: manyExpenses,
        qrSvg,
        verifyUrl,
      }),
    },
    {
      name: "04-committee-statement-bn.pdf",
      preview: null,
      paperSize: "a4",
      html: templates.buildCommitteeMonthlyStatementHtml({
        lang: "bn",
        paperSize: "a4",
        branding,
        docNumber: "SHP-STMT-2026-12",
        issuedAt: now,
        monthKey: "2026-12",
        openingBalance: 412500,
        summary: committeeSummary,
        closingBalance: 642300,
        totalDieselLiters: 185,
        avgBurnRateLph: 4.11,
        bills: sampleBills.slice(0, 2),
        lockedTickets: manyTickets.slice(0, 3),
        expenses: manyExpenses.slice(0, 5),
        qrSvg,
        verifyUrl,
      }),
    },
    {
      name: "05-flat-statement-en.pdf",
      preview: null,
      paperSize: "a4",
      html: templates.buildFlatFinancialStatementHtml({
        lang: "en",
        paperSize: "a4",
        branding,
        docNumber: "SHP-FLT-4A-2026-12",
        issuedAt: now,
        flatNumber: "4A",
        residentName: "Rafiqul Islam",
        periodLabel: "Oct 2026 – Dec 2026",
        tenantRestricted: false,
        totalServiceCharges: 8900,
        totalRepairCharges: 3300,
        totalPayments: 7750,
        outstandingBalance: 4450,
        rows: [
          ...flatRows,
          {
            dateMs: now - 86_400_000 * 2,
            reference: "SHP-RPR-2026-12-4A",
            description: "Completed Flat Repair — Concealed Riser Leak",
            debit: 3300,
            credit: 3300,
            balance: 4450,
          },
        ],
        qrSvg,
        verifyUrl,
      }),
    },
    {
      name: "05-flat-statement-bn.pdf",
      preview: null,
      paperSize: "a4",
      html: templates.buildFlatFinancialStatementHtml({
        lang: "bn",
        paperSize: "a4",
        branding,
        docNumber: "SHP-FLT-4A-2026-12",
        issuedAt: now,
        flatNumber: "4A",
        residentName: "রফিকুল ইসলাম",
        periodLabel: "অক্টোবর ২০২৬ – ডিসেম্বর ২০২৬",
        tenantRestricted: false,
        totalServiceCharges: 8900,
        totalRepairCharges: 3300,
        totalPayments: 7750,
        outstandingBalance: 4450,
        rows: flatRows,
        qrSvg,
        verifyUrl,
      }),
    },
    {
      name: "05-flat-statement-tenant-bn.pdf",
      preview: "05-flat-statement-tenant-bn.png",
      paperSize: "a4",
      forbidRepairNumbers: true,
      html: templates.buildFlatFinancialStatementHtml({
        lang: "bn",
        paperSize: "a4",
        branding,
        docNumber: "SHP-FLT-4A-2026-12-TEN",
        issuedAt: now,
        flatNumber: "4A",
        residentName: "সাজিদ আহমেদ (ভাড়াটিয়া)",
        periodLabel: "ডিসেম্বর ২০২৬ (ভাড়াটিয়া প্রবেশের পর থেকে)",
        tenantRestricted: true,
        totalServiceCharges: 4450,
        totalRepairCharges: 0,
        totalPayments: 0,
        outstandingBalance: 4450,
        rows: flatRows.slice(-1),
        qrSvg,
        verifyUrl,
      }),
    },
  ];

  const report = [];
  for (const item of docs) {
    if (item.forbidOtp) {
      assert.ok(
        !item.html.includes(item.forbidOtp),
        `SECURITY FAILURE: HTML for ${item.name} contains completionOtp ${item.forbidOtp}`
      );
    }
    if (item.expectSandbox) {
      assert.ok(
        item.html.includes("SANDBOX") || item.html.includes("স্যান্ডবক্স"),
        `Sandbox notice missing from ${item.name}`
      );
    }

    const pdfBuf = await pdfEngine.renderHtmlToPdfBuffer({
      html: item.html,
      paperSize: item.paperSize,
    });
    const outPath = path.join(samplesDir, item.name);
    fs.writeFileSync(outPath, pdfBuf);

    const diag = extractPdfDiagnostics(pdfBuf);
    assert.ok(diag.bytes > 20_000, `${item.name} unexpectedly small (${diag.bytes} bytes)`);
    assert.ok(diag.baseFonts.length > 0, `${item.name} missing embedded fonts`);
    if (item.expectMinPages) {
      assert.ok(
        diag.pages >= item.expectMinPages,
        `${item.name} expected >= ${item.expectMinPages} pages, got ${diag.pages}`
      );
    }
    if (item.expectA5 && diag.mediaBox) {
      const widthPt = Math.abs(diag.mediaBox[2] - diag.mediaBox[0]);
      assert.ok(widthPt < 460, `Expected A5 width (~419.5pt), got ${widthPt}`);
    }
    if (item.forbidOtp) {
      assert.ok(
        !diag.literalTextOnly.includes(item.forbidOtp),
        `SECURITY FAILURE: PDF literal text for ${item.name} leaks OTP ${item.forbidOtp}`
      );
    }

    if (item.preview) {
      const pngBuf = await pdfEngine.renderHtmlFirstPagePreviewPng(item.html, item.paperSize);
      fs.writeFileSync(path.join(previewsDir, item.preview), pngBuf);
    }

    report.push({
      file: item.name,
      paperSize: item.paperSize.toUpperCase(),
      bytes: diag.bytes,
      pages: diag.pages,
      embeddedFonts: diag.baseFonts,
    });
    console.log(
      `[SAMPLE PDF OK] ${item.name} -> ${diag.pages} page(s), ${diag.bytes} bytes, fonts=[${diag.baseFonts.join(", ")}]`
    );
  }
  return report;
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.status > 0) return;
    } catch {
      // keep polling
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for Next.js server at ${url}`);
}

async function authEmulatorSignUp(authHost, email, password, displayName) {
  const res = await fetch(
    `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, displayName, returnSecureToken: true }),
    }
  );
  const data = await res.json();
  assert.ok(res.ok, `Auth emulator signUp failed for ${email}: ${JSON.stringify(data)}`);
  return data;
}

async function runLiveApiE2E() {
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const fsHost = process.env.FIRESTORE_EMULATOR_HOST;
  assert.ok(authHost && fsHost, "Must run LIVE API E2E inside Firebase Emulators");

  const projectId = process.env.FIREBASE_PROJECT_ID || "bashacare-2f65e";
  const { privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" });
  const clientEmail = `firebase-adminsdk-test@${projectId}.iam.gserviceaccount.com`;

  const admin = requireFromWeb("firebase-admin");
  if (!admin.apps.length) {
    admin.initializeApp({ projectId });
  }
  const db = admin.firestore();

  const bldgId = "bldg_pdf_e2e";
  const now = Date.now();
  const adminAuthUser = await authEmulatorSignUp(authHost, "pdfadmin@test.local", "TestPass123!", "Kamrul Admin");
  const owner4aAuthUser = await authEmulatorSignUp(authHost, "pdfowner4a@test.local", "TestPass123!", "Rafiqul Owner");
  const owner2aAuthUser = await authEmulatorSignUp(authHost, "pdfowner2a@test.local", "TestPass123!", "Tariq Owner");
  const tenant4aAuthUser = await authEmulatorSignUp(authHost, "pdftenant4a@test.local", "TestPass123!", "Sajid Tenant");

  await db.collection("buildings").doc(bldgId).set({
    name: "Shapla Nibash",
    apartmentCode: "SHP7429K",
    address: "House 24, Road 7, Dhanmondi, Dhaka",
    documentBranding: {
      buildingNameOverride: "Shapla Nibash Residence",
      committeeName: "Shapla Executive Committee",
      documentPrefix: "SHP",
      signatoryName: "Kamrul Hasan",
      signatoryTitle: "Treasurer",
    },
    createdAt: now,
  });

  await db.collection("users").doc(adminAuthUser.localId).set({
    fullName: "Kamrul Admin",
    role: "admin",
    memberships: {
      [bldgId]: { buildingId: bldgId, buildingName: "Shapla Nibash", role: "admin", status: "approved", flatId: "OFFICE", flatIds: ["OFFICE"] },
    },
  });
  await db.collection("users").doc(owner4aAuthUser.localId).set({
    fullName: "Rafiqul Owner",
    role: "owner",
    memberships: {
      [bldgId]: { buildingId: bldgId, buildingName: "Shapla Nibash", role: "owner", status: "approved", flatId: "4A", flatIds: ["4A"] },
    },
  });
  await db.collection("users").doc(owner2aAuthUser.localId).set({
    fullName: "Tariq Owner",
    role: "owner",
    memberships: {
      [bldgId]: { buildingId: bldgId, buildingName: "Shapla Nibash", role: "owner", status: "approved", flatId: "2A", flatIds: ["2A"] },
    },
  });
  await db.collection("users").doc(tenant4aAuthUser.localId).set({
    fullName: "Sajid Tenant",
    role: "tenant",
    memberships: {
      [bldgId]: {
        buildingId: bldgId,
        buildingName: "Shapla Nibash",
        role: "tenant",
        status: "approved",
        flatId: "4A",
        flatIds: ["4A"],
        tenantMoveInDate: Date.UTC(2026, 11, 1), // Moved in Dec 2026
      },
    },
  });

  await db.collection("service_bills").doc("bill_4a_2026_12_paid").set({
    id: "bill_4a_2026_12_paid",
    buildingId: bldgId,
    monthKey: "2026-12",
    flatNumber: "4A",
    baseCharge: 4000,
    wasaShare: 500,
    generatorShare: 400,
    otherCharge: 100,
    isVacant: false,
    vacantDiscountPercent: 0,
    totalDue: 5000,
    status: "paid",
    paymentMethod: "bKash (Sandbox)",
    trxId: "SIM-2026-88120",
    bkashEnvironment: "sandbox",
    receiptNumber: "SHP-RCP-202612-0001",
    paidByName: "Rafiqul Owner",
    verifiedByName: "Kamrul Admin",
    verifiedAt: now - 1000,
    createdAt: Date.UTC(2026, 11, 2),
  });
  await db.collection("service_bills").doc("bill_4a_2026_11_paid").set({
    id: "bill_4a_2026_11_paid",
    buildingId: bldgId,
    monthKey: "2026-11",
    flatNumber: "4A",
    baseCharge: 4000,
    wasaShare: 500,
    generatorShare: 400,
    otherCharge: 100,
    isVacant: false,
    vacantDiscountPercent: 0,
    totalDue: 5000,
    status: "paid",
    paymentMethod: "Cash",
    trxId: "CASH-NOV-01",
    receiptNumber: "SHP-RCP-202611-0001",
    paidByName: "Rafiqul Owner",
    verifiedByName: "Kamrul Admin",
    verifiedAt: Date.UTC(2026, 10, 10),
    createdAt: Date.UTC(2026, 10, 2),
  });
  await db.collection("service_bills").doc("bill_4a_2026_12_unpaid").set({
    id: "bill_4a_2026_12_unpaid",
    buildingId: bldgId,
    monthKey: "2026-12",
    flatNumber: "4A",
    baseCharge: 2000,
    wasaShare: 0,
    generatorShare: 0,
    otherCharge: 0,
    isVacant: false,
    vacantDiscountPercent: 0,
    totalDue: 2000,
    status: "unpaid",
    createdAt: Date.UTC(2026, 11, 3),
  });

  await db.collection("tickets").doc("tk_4a_locked").set({
    id: "tk_4a_locked",
    buildingId: bldgId,
    flatId: "4A",
    scope: "flat",
    title: "Kitchen sink trap replacement",
    description: "Replaced leaking U-bend assembly.",
    category: "Plumbing",
    status: "completed",
    isLocked: true,
    completionOtp: "4829",
    vendorName: "Dhaka Pipe Works",
    partsCost: 600,
    laborCost: 400,
    mozuriCost: 400,
    pettyCashCost: 0,
    totalCost: 1000,
    createdBy: owner4aAuthUser.localId,
    createdAt: Date.UTC(2026, 11, 5),
    lockedAt: Date.UTC(2026, 11, 6),
  });

  await db.collection("building_expenses").doc("exp_dec_diesel").set({
    id: "exp_dec_diesel",
    buildingId: bldgId,
    monthKey: "2026-12",
    type: "diesel",
    title: "December Diesel Batch",
    amount: 5450,
    liters: 50,
    date: Date.UTC(2026, 11, 8),
    recordedByName: "Kamrul Admin",
  });

  const port = 3109;
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverProc = spawn("npx", ["next", "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: webRoot,
    env: {
      ...process.env,
      FIREBASE_PROJECT_ID: projectId,
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: projectId,
      FIREBASE_CLIENT_EMAIL: clientEmail,
      FIREBASE_PRIVATE_KEY: pem,
      FIREBASE_AUTH_EMULATOR_HOST: authHost,
      FIRESTORE_EMULATOR_HOST: fsHost,
      NEXT_PUBLIC_USE_EMULATOR: "true",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    await waitForServer(`${baseUrl}/api/documents/verify?token=0000`, 30000);

    // 1. 401 Unauthenticated
    const r401 = await fetch(`${baseUrl}/api/documents/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "service_bill", buildingId: bldgId, billId: "bill_4a_2026_12_paid" }),
    });
    assert.equal(r401.status, 401);

    // 2. 403 Owner attempting PUT /api/documents/branding
    const rOwnerBrand = await fetch(`${baseUrl}/api/documents/branding`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${owner4aAuthUser.idToken}`,
      },
      body: JSON.stringify({ buildingId: bldgId, branding: { documentPrefix: "HACK" } }),
    });
    assert.equal(rOwnerBrand.status, 403);

    // 3. 400 Admin attempting SSRF/XSS logo URL
    const rSsrf = await fetch(`${baseUrl}/api/documents/branding`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminAuthUser.idToken}`,
      },
      body: JSON.stringify({
        buildingId: bldgId,
        branding: { logoUrl: "https://127.0.0.1/ssrf.png", documentPrefix: "SHP" },
      }),
    });
    assert.equal(rSsrf.status, 400);

    // 4. 409 Unpaid bill cannot generate payment_receipt
    const r409 = await fetch(`${baseUrl}/api/documents/pdf`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${owner4aAuthUser.idToken}`,
      },
      body: JSON.stringify({
        type: "payment_receipt",
        buildingId: bldgId,
        billId: "bill_4a_2026_12_unpaid",
      }),
    });
    assert.equal(r409.status, 409);

    // 5. Cross-flat owner (2A) blocked on 4A bill
    const rCrossFlat = await fetch(`${baseUrl}/api/documents/pdf`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${owner2aAuthUser.idToken}`,
      },
      body: JSON.stringify({
        type: "service_bill",
        buildingId: bldgId,
        billId: "bill_4a_2026_12_paid",
      }),
    });
    assert.equal(rCrossFlat.status, 403);

    // 6. Tenant blocked from committee_monthly_statement, repair_expense_receipt, pre-move-in bill
    const rTenantLedger = await fetch(`${baseUrl}/api/documents/pdf`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tenant4aAuthUser.idToken}`,
      },
      body: JSON.stringify({
        type: "committee_monthly_statement",
        buildingId: bldgId,
        monthKey: "2026-12",
      }),
    });
    assert.equal(rTenantLedger.status, 403);

    const rTenantRepair = await fetch(`${baseUrl}/api/documents/pdf`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tenant4aAuthUser.idToken}`,
      },
      body: JSON.stringify({
        type: "repair_expense_receipt",
        buildingId: bldgId,
        ticketId: "tk_4a_locked",
      }),
    });
    assert.equal(rTenantRepair.status, 403);

    const rTenantPreMove = await fetch(`${baseUrl}/api/documents/pdf`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tenant4aAuthUser.idToken}`,
      },
      body: JSON.stringify({
        type: "service_bill",
        buildingId: bldgId,
        billId: "bill_4a_2026_11_paid",
      }),
    });
    assert.equal(rTenantPreMove.status, 403);

    // 7. Tenant ALLOWED on post-move-in flat statement
    const rTenantStmt = await fetch(`${baseUrl}/api/documents/pdf`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tenant4aAuthUser.idToken}`,
      },
      body: JSON.stringify({
        type: "flat_financial_statement",
        buildingId: bldgId,
        flatNumber: "4A",
        lang: "bn",
      }),
    });
    assert.equal(rTenantStmt.status, 200);
    assert.equal(rTenantStmt.headers.get("content-type"), "application/pdf");
    assert.match(String(rTenantStmt.headers.get("cache-control")), /no-store/);
    const tenantPdfBuf = Buffer.from(await rTenantStmt.arrayBuffer());
    assert.ok(tenantPdfBuf.subarray(0, 5).toString("latin1") === "%PDF-");

    // 8. Repair expense receipt: verify 200 for Owner & zero OTP leak
    const rRepair = await fetch(`${baseUrl}/api/documents/pdf`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${owner4aAuthUser.idToken}`,
      },
      body: JSON.stringify({
        type: "repair_expense_receipt",
        buildingId: bldgId,
        ticketId: "tk_4a_locked",
        lang: "en",
      }),
    });
    assert.equal(rRepair.status, 200);
    const repairDiag = extractPdfDiagnostics(Buffer.from(await rRepair.arrayBuffer()));
    assert.ok(!repairDiag.literalTextOnly.includes("4829"), "Live API repair PDF leaked completionOtp!");

    // 9. Payment receipt + QR verification + Branding Update Immutability test
    const rReceipt1 = await fetch(`${baseUrl}/api/documents/pdf`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${owner4aAuthUser.idToken}`,
      },
      body: JSON.stringify({
        type: "payment_receipt",
        buildingId: bldgId,
        billId: "bill_4a_2026_12_paid",
        paperSize: "a5",
      }),
    });
    assert.equal(rReceipt1.status, 200);
    const docId1 = rReceipt1.headers.get("x-bashacare-document-id");
    const verifyToken1 = rReceipt1.headers.get("x-bashacare-verify-token");
    assert.ok(docId1 && docId1.startsWith("SHP-"), `Expected prefix SHP-, got ${docId1}`);
    assert.ok(verifyToken1 && verifyToken1.length >= 16);

    // Public verify lookup works and preserves sandbox flag & buildingName without sensitive resident PII
    const rVerify = await fetch(`${baseUrl}/api/documents/verify?token=${encodeURIComponent(verifyToken1)}`);
    assert.equal(rVerify.status, 200);
    const vJson = await rVerify.json();
    assert.equal(vJson.valid, true);
    assert.equal(vJson.isSandbox, true);
    assert.equal(vJson.buildingName, "Shapla Nibash Residence");
    assert.equal(vJson.verifiedAmount, 5000);
    assert.equal(vJson.trxId, undefined);

    // Admin updates branding prefix to RNM and buildingNameOverride
    const rUpdateBrand = await fetch(`${baseUrl}/api/documents/branding`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminAuthUser.idToken}`,
      },
      body: JSON.stringify({
        buildingId: bldgId,
        branding: {
          buildingNameOverride: "Renamed Tower",
          committeeName: "Renamed Committee",
          documentPrefix: "RNM",
          signatoryName: "New Treasurer",
        },
      }),
    });
    assert.equal(rUpdateBrand.status, 200);

    // Historical payment receipt keeps its original immutable prefix SHP & verifyToken
    const rReceipt2 = await fetch(`${baseUrl}/api/documents/pdf`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${owner4aAuthUser.idToken}`,
      },
      body: JSON.stringify({
        type: "payment_receipt",
        buildingId: bldgId,
        billId: "bill_4a_2026_12_paid",
        lang: "bn",
      }),
    });
    assert.equal(rReceipt2.status, 200);
    assert.equal(rReceipt2.headers.get("x-bashacare-document-id"), docId1);
    assert.equal(rReceipt2.headers.get("x-bashacare-verify-token"), verifyToken1);

    // Newly issued committee statement picks up updated branding RNM
    const rStmtNew = await fetch(`${baseUrl}/api/documents/pdf`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminAuthUser.idToken}`,
      },
      body: JSON.stringify({
        type: "committee_monthly_statement",
        buildingId: bldgId,
        monthKey: "2026-12",
      }),
    });
    assert.equal(rStmtNew.status, 200);
    assert.ok(String(rStmtNew.headers.get("x-bashacare-document-id")).startsWith("RNM-"));

    console.log(
      "LIVE_PDF_API_E2E: PASS (401, 403 branding/cross-flat/tenant, 400 SSRF, 409 unpaid, 0 OTP leak, QR verify, historical snapshot immutability)"
    );
  } finally {
    serverProc.kill("SIGTERM");
  }
}

async function main() {
  if (process.env.SKIP_SAMPLES !== "1") {
    await generateSamples();
  }
  if (process.env.RUN_LIVE_API_E2E === "1") {
    await runLiveApiE2E();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
