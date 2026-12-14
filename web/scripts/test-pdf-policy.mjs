import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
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
const rbac = loadTsModule("src/lib/rbac.ts", {
  "@/lib/constants": constants,
  "@/lib/domainMath": domainMath,
});
const policy = loadTsModule("src/lib/documents/documentPolicy.ts", {
  "@/lib/rbac": rbac,
  "@/lib/domainMath": domainMath,
  "@/types/accounting": {},
  "@/types/documents": {},
});

const BUILDING_ID = "bldg_shapla";
const MOVE_IN_DEC = Date.UTC(2026, 11, 1); // 2026-12

test("document type, locale, paper size, prefix, and monthKey normalizers", () => {
  assert.equal(policy.normalizeDocumentType("service_bill"), "service_bill");
  assert.equal(policy.normalizeDocumentType("bogus"), null);
  assert.equal(policy.normalizeDocumentLocale("bn"), "bn");
  assert.equal(policy.normalizeDocumentLocale("EN"), "en");
  assert.equal(policy.normalizePaperSize("a5", "payment_receipt"), "a5");
  assert.equal(policy.normalizePaperSize("a5", "service_bill"), "a4");
  assert.equal(policy.sanitizeDocumentPrefix(" shapla#2026! "), "SHAPLA2026");
  assert.equal(policy.sanitizeDocumentPrefix("!!!"), "BC");
  assert.equal(policy.isValidMonthKey("2026-12"), true);
  assert.equal(policy.isValidMonthKey("2026-13"), false);
  assert.equal(policy.isValidMonthKey("2026-00"), false);
});

test("branding logo URL policy blocks SSRF and SVG XSS while allowing HTTPS and raster data URIs", () => {
  assert.equal(policy.isSafeLogoUrl("https://ik.imagekit.io/bashacare/logo.png"), true);
  assert.equal(policy.isSafeLogoUrl("data:image/png;base64,iVBORw0KGgo="), true);
  assert.equal(policy.isSafeLogoUrl("data:image/webp;base64,UklGRh4="), true);

  // Security rejections
  assert.equal(policy.isSafeLogoUrl("data:image/svg+xml;base64,PHN2Zz4="), false);
  assert.equal(policy.isSafeLogoUrl("http://ik.imagekit.io/bashacare/logo.png"), false);
  assert.equal(policy.isSafeLogoUrl("https://localhost/logo.png"), false);
  assert.equal(policy.isSafeLogoUrl("https://127.0.0.1/logo.png"), false);
  assert.equal(policy.isSafeLogoUrl("https://169.254.169.254/latest/meta-data"), false);
  assert.equal(policy.isSafeLogoUrl("https://10.0.0.5/internal.png"), false);
  assert.equal(policy.isSafeLogoUrl("https://192.168.1.1/router.png"), false);
  assert.equal(policy.isSafeLogoUrl("https://172.16.0.1/internal.png"), false);
  assert.equal(policy.isSafeLogoUrl("https://printer.local/logo.png"), false);

  const rejected = policy.sanitizeBrandingInput({
    logoUrl: "data:image/svg+xml;base64,PHN2Zz4=",
    documentPrefix: "shp",
  });
  assert.equal(rejected.ok, false);
  assert.equal(rejected.code, "INVALID_LOGO_URL");

  const accepted = policy.sanitizeBrandingInput({
    buildingNameOverride: "  Shapla Tower  ",
    documentPrefix: "shp-01",
    logoUrl: "https://ik.imagekit.io/bashacare/shapla.webp",
  });
  assert.equal(accepted.ok, true);
  assert.equal(accepted.data.buildingNameOverride, "Shapla Tower");
  assert.equal(accepted.data.documentPrefix, "SHP-01");
});

test("isSandboxPaymentRecord identifies simulator/sandbox receipts without false positives", () => {
  assert.equal(policy.isSandboxPaymentRecord({ isSandbox: true }), true);
  assert.equal(policy.isSandboxPaymentRecord({ bkashEnvironment: "sandbox" }), true);
  assert.equal(policy.isSandboxPaymentRecord({ paymentEnvironment: "SANDBOX" }), true);
  assert.equal(policy.isSandboxPaymentRecord({ trxId: "SIM-2026-991" }), true);
  assert.equal(policy.isSandboxPaymentRecord({ trxId: "SANDBOX_TRX_1" }), true);
  assert.equal(policy.isSandboxPaymentRecord({ trxId: "SYNTH-001" }), true);
  assert.equal(policy.isSandboxPaymentRecord({ trxId: "BKASH9842X11" }), false);
});

test("RBAC enforces committee, repair, unpaid receipt 409, cross-flat, and tenant move-in cutoff", () => {
  const pendingMember = { buildingId: BUILDING_ID, status: "pending", role: "owner", flatIds: ["4A"] };
  const adminMem = { buildingId: BUILDING_ID, status: "approved", role: "admin", flatIds: ["OFFICE"] };
  const owner4AMem = { buildingId: BUILDING_ID, status: "approved", role: "owner", flatIds: ["4A", "4B"] };
  const tenant4AMem = {
    buildingId: BUILDING_ID,
    status: "approved",
    role: "tenant",
    flatIds: ["4A"],
    tenantMoveInDate: MOVE_IN_DEC,
  };

  const bill4ADecPaid = { buildingId: BUILDING_ID, flatNumber: "4A", monthKey: "2026-12", status: "paid" };
  const bill4ADecUnpaid = { buildingId: BUILDING_ID, flatNumber: "4A", monthKey: "2026-12", status: "unpaid" };
  const bill4ADecSubmitted = { buildingId: BUILDING_ID, flatNumber: "4A", monthKey: "2026-12", status: "submitted" };
  const bill4ANovPaid = { buildingId: BUILDING_ID, flatNumber: "4A", monthKey: "2026-11", status: "paid" };
  const bill2APaid = { buildingId: BUILDING_ID, flatNumber: "2A", monthKey: "2026-12", status: "paid" };

  const ticket4A = { buildingId: BUILDING_ID, flatId: "4A", scope: "flat" };
  const ticket2A = { buildingId: BUILDING_ID, flatId: "2A", scope: "flat" };
  const ticketCommon = { buildingId: BUILDING_ID, flatId: "COMMON", scope: "common" };

  // Unapproved blocked
  const pendRes = policy.canCallerAccessDocument({
    docType: "service_bill",
    callerUid: "u_pend",
    buildingId: BUILDING_ID,
    membership: pendingMember,
    bill: bill4ADecPaid,
  });
  assert.equal(pendRes.allowed, false);
  assert.equal(pendRes.status, 403);

  // Committee statement: admin/owner ok, tenant denied
  assert.equal(
    policy.canCallerAccessDocument({
      docType: "committee_monthly_statement",
      callerUid: "u_owner",
      buildingId: BUILDING_ID,
      membership: owner4AMem,
    }).allowed,
    true
  );
  const tenantLedger = policy.canCallerAccessDocument({
    docType: "committee_monthly_statement",
    callerUid: "u_ten",
    buildingId: BUILDING_ID,
    membership: tenant4AMem,
  });
  assert.equal(tenantLedger.allowed, false);
  assert.equal(tenantLedger.status, 403);
  assert.equal(tenantLedger.code, "FORBIDDEN_TENANT_LEDGER");

  // Payment receipt requires status === "paid" (409 otherwise)
  const unpaidReceipt = policy.canCallerAccessDocument({
    docType: "payment_receipt",
    callerUid: "u_admin",
    buildingId: BUILDING_ID,
    membership: adminMem,
    bill: bill4ADecUnpaid,
  });
  assert.equal(unpaidReceipt.allowed, false);
  assert.equal(unpaidReceipt.status, 409);
  assert.equal(unpaidReceipt.code, "BILL_NOT_PAID_OR_VERIFIED");

  const submittedReceipt = policy.canCallerAccessDocument({
    docType: "payment_receipt",
    callerUid: "u_owner",
    buildingId: BUILDING_ID,
    membership: owner4AMem,
    bill: bill4ADecSubmitted,
  });
  assert.equal(submittedReceipt.allowed, false);
  assert.equal(submittedReceipt.status, 409);

  // Cross-flat isolation for owner
  const crossFlatBill = policy.canCallerAccessDocument({
    docType: "service_bill",
    callerUid: "u_owner",
    buildingId: BUILDING_ID,
    membership: owner4AMem,
    bill: bill2APaid,
  });
  assert.equal(crossFlatBill.allowed, false);
  assert.equal(crossFlatBill.status, 403);

  // Tenant move-in cutoff on pre-move-in bill
  const preMoveIn = policy.canCallerAccessDocument({
    docType: "service_bill",
    callerUid: "u_ten",
    buildingId: BUILDING_ID,
    membership: tenant4AMem,
    bill: bill4ANovPaid,
  });
  assert.equal(preMoveIn.allowed, false);
  assert.equal(preMoveIn.status, 403);
  assert.equal(preMoveIn.code, "FORBIDDEN_PRE_MOVE_IN_BILL");

  const postMoveIn = policy.canCallerAccessDocument({
    docType: "payment_receipt",
    callerUid: "u_ten",
    buildingId: BUILDING_ID,
    membership: tenant4AMem,
    bill: bill4ADecPaid,
  });
  assert.equal(postMoveIn.allowed, true);
  assert.equal(postMoveIn.tenantRestricted, true);

  // Repair expense receipt: owner ok for 4A & COMMON, blocked 2A; tenant blocked completely
  assert.equal(
    policy.canCallerAccessDocument({
      docType: "repair_expense_receipt",
      callerUid: "u_owner",
      buildingId: BUILDING_ID,
      membership: owner4AMem,
      ticket: ticket4A,
    }).allowed,
    true
  );
  assert.equal(
    policy.canCallerAccessDocument({
      docType: "repair_expense_receipt",
      callerUid: "u_owner",
      buildingId: BUILDING_ID,
      membership: owner4AMem,
      ticket: ticketCommon,
    }).allowed,
    true
  );
  assert.equal(
    policy.canCallerAccessDocument({
      docType: "repair_expense_receipt",
      callerUid: "u_owner",
      buildingId: BUILDING_ID,
      membership: owner4AMem,
      ticket: ticket2A,
    }).allowed,
    false
  );
  const tenantRepair = policy.canCallerAccessDocument({
    docType: "repair_expense_receipt",
    callerUid: "u_ten",
    buildingId: BUILDING_ID,
    membership: tenant4AMem,
    ticket: ticket4A,
  });
  assert.equal(tenantRepair.allowed, false);
  assert.equal(tenantRepair.status, 403);
  assert.equal(tenantRepair.code, "FORBIDDEN_TENANT_REPAIR_COST");

  // Flat financial statement: tenant allowed ONLY on own flat with tenantRestricted = true
  const tenantStmt = policy.canCallerAccessDocument({
    docType: "flat_financial_statement",
    callerUid: "u_ten",
    buildingId: BUILDING_ID,
    membership: tenant4AMem,
    targetFlatNumber: "4a",
  });
  assert.equal(tenantStmt.allowed, true);
  assert.equal(tenantStmt.tenantRestricted, true);
});
