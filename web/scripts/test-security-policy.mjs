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
const otpPolicy = loadTsModule("src/lib/ticketOtpPolicy.ts", {
  "@/lib/rbac": rbac,
});
const bkashPolicy = loadTsModule("src/lib/bkashPolicy.ts");
const scopedQueries = loadTsModule("src/lib/scopedQueries.ts", {
  "firebase/firestore": {},
});

const MOVE_IN = 1_760_000_000_000;

test("canCallerViewTicketOtp blocks manager always and enforces flat & move-in isolation", () => {
  const flatTicket = { scope: "flat", flatId: "2A", createdAt: MOVE_IN + 5000 };
  const oldFlatTicket = { scope: "flat", flatId: "2A", createdAt: MOVE_IN - 5000 };
  const commonTicket = { scope: "common", flatId: "COMMON", createdAt: MOVE_IN + 5000 };

  const mgrRes = otpPolicy.canCallerViewTicketOtp({
    role: "manager",
    membership: { flatId: "2A", flatIds: ["2A"] },
    ticket: flatTicket,
  });
  assert.equal(mgrRes.allowed, false);
  assert.equal(mgrRes.code, "MANAGER_FORBIDDEN");

  const ownerOwn = otpPolicy.canCallerViewTicketOtp({
    role: "owner",
    membership: { flatIds: ["2A", "2B"] },
    ticket: oldFlatTicket,
  });
  assert.equal(ownerOwn.allowed, true);

  const ownerCommon = otpPolicy.canCallerViewTicketOtp({
    role: "owner",
    membership: { flatIds: ["2A"] },
    ticket: commonTicket,
  });
  assert.equal(ownerCommon.allowed, false);

  const ownerOther = otpPolicy.canCallerViewTicketOtp({
    role: "owner",
    membership: { flatIds: ["3B"] },
    ticket: flatTicket,
  });
  assert.equal(ownerOther.allowed, false);

  const tenantActive = otpPolicy.canCallerViewTicketOtp({
    role: "tenant",
    membership: { flatId: "2A" },
    tenantMoveInDate: MOVE_IN,
    ticket: flatTicket,
  });
  assert.equal(tenantActive.allowed, true);

  const tenantPreMoveIn = otpPolicy.canCallerViewTicketOtp({
    role: "tenant",
    membership: { flatId: "2A" },
    tenantMoveInDate: MOVE_IN,
    ticket: oldFlatTicket,
  });
  assert.equal(tenantPreMoveIn.allowed, false);

  const adminCommon = otpPolicy.canCallerViewTicketOtp({
    role: "admin",
    membership: { flatId: "OFFICE" },
    ticket: commonTicket,
  });
  assert.equal(adminCommon.allowed, true);
});

test("evaluateTicketOtpAttempt enforces timing-safe match and 5-attempt lockout", () => {
  const pass = otpPolicy.evaluateTicketOtpAttempt({
    expectedOtp: "4821",
    enteredOtp: "4821",
    currentAttempts: 0,
  });
  assert.equal(pass.ok, true);

  const miss = otpPolicy.evaluateTicketOtpAttempt({
    expectedOtp: "4821",
    enteredOtp: "0000",
    currentAttempts: 2,
  });
  assert.equal(miss.ok, false);
  assert.equal(miss.httpStatus, 400);
  assert.equal(miss.nextAttempts, 3);
  assert.equal(miss.remainingAttempts, 2);

  // Even a correct guess after 5 failed attempts is locked out
  const locked = otpPolicy.evaluateTicketOtpAttempt({
    expectedOtp: "4821",
    enteredOtp: "4821",
    currentAttempts: 5,
  });
  assert.equal(locked.ok, false);
  assert.equal(locked.httpStatus, 429);
  assert.equal(locked.code, "OTP_ATTEMPTS_EXCEEDED");
});

test("resolveBkashEnvironment isolates production gateways from sandbox simulators", () => {
  const sandboxDefault = bkashPolicy.resolveBkashEnvironment({});
  assert.equal(sandboxDefault.isSandbox, true);
  assert.equal(sandboxDefault.allowSandboxSimulator, true);

  const liveProd = bkashPolicy.resolveBkashEnvironment({
    BKASH_BASE_URL: "https://tokenized.pay.bka.sh/v1.2.0-beta",
    BKASH_FORCE_SIMULATOR: "true",
  });
  assert.equal(liveProd.isSandbox, false);
  assert.equal(liveProd.allowSandboxSimulator, false);
  assert.equal(liveProd.forceSimulator, false);

  assert.throws(
    () =>
      bkashPolicy.resolveBkashEnvironment({
        BKASH_ENVIRONMENT: "production",
        BKASH_BASE_URL: "https://tokenized.sandbox.bka.sh/v1.2.0-beta",
      }),
    (err) => err.code === "PAYMENT_ENV_MISMATCH"
  );

  assert.throws(
    () =>
      bkashPolicy.resolveBkashEnvironment({
        BKASH_ENVIRONMENT: "production",
        BKASH_BASE_URL: "https://tokenized.pay.bka.sh/v1.2.0-beta",
        BKASH_FORCE_SIMULATOR: "true",
      }),
    (err) => err.code === "SIMULATOR_FORBIDDEN_IN_PRODUCTION"
  );

  assert.throws(
    () =>
      bkashPolicy.resolveBkashEnvironment({
        BKASH_BASE_URL: "http://tokenized.pay.bka.sh/v1.2.0-beta",
      }),
    (err) => err.code === "INSECURE_BKASH_URL"
  );
});

test("validateSettledBkashPayment rejects amount tampering and invoice mismatches", () => {
  const valid = bkashPolicy.validateSettledBkashPayment({
    expectedAmount: 2000,
    expectedInvoice: "BC-202612-2A-123456",
    gatewayAmountRaw: "2000.00",
    gatewayInvoiceRaw: "BC-202612-2A-123456",
  });
  assert.equal(valid.ok, true);

  const underpaid = bkashPolicy.validateSettledBkashPayment({
    expectedAmount: 2000,
    expectedInvoice: "BC-202612-2A-123456",
    gatewayAmountRaw: "10.00",
    gatewayInvoiceRaw: "BC-202612-2A-123456",
  });
  assert.equal(underpaid.ok, false);
  assert.equal(underpaid.code, "SETTLEMENT_AMOUNT_MISMATCH");

  const invoiceMismatch = bkashPolicy.validateSettledBkashPayment({
    expectedAmount: 2000,
    expectedInvoice: "BC-202612-2A-123456",
    gatewayAmountRaw: "2000",
    gatewayInvoiceRaw: "BC-OTHER-INVOICE",
  });
  assert.equal(invoiceMismatch.ok, false);
  assert.equal(invoiceMismatch.code, "SETTLEMENT_INVOICE_MISMATCH");
});

test("normalizeAssignedFlats trims, uppercases, and deduplicates unit numbers", () => {
  assert.deepEqual(
    scopedQueries.normalizeAssignedFlats([" 2a ", "2A", "", "3b"]),
    ["2A", "3B"]
  );
});
