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
const formatters = loadTsModule("src/lib/formatters.ts", {
  "@/lib/i18n": {},
});

test("getAssignedFlats merges unique uppercase flatIds and falls back to flatId", () => {
  assert.deepEqual(
    domainMath.getAssignedFlats({ flatId: "1A", flatIds: [" 4b ", "5a", "4B", ""] }),
    ["4B", "5A"]
  );
  assert.deepEqual(
    domainMath.getAssignedFlats({ flatId: " 3c ", flatIds: [] }),
    ["3C"]
  );
  assert.deepEqual(domainMath.getAssignedFlats(null), []);
});

test("calculateServiceBillTotal applies vacant discount only to baseCharge", () => {
  assert.equal(
    domainMath.calculateServiceBillTotal({
      baseCharge: 4500,
      wasaShare: 500,
      generatorShare: 300,
      otherCharge: 200,
      isVacant: false,
      vacantDiscountPercent: 40,
    }),
    5500
  );
  assert.equal(
    domainMath.calculateServiceBillTotal({
      baseCharge: 4500,
      wasaShare: 500,
      generatorShare: 300,
      otherCharge: 200,
      isVacant: true,
      vacantDiscountPercent: 40,
    }),
    3700
  );
});

test("financial guardrails enforce >2000 BDT approval, <=500 BDT petty cash, and tenant cutoff", () => {
  assert.equal(domainMath.requiresOwnerApproval(2000, false), false);
  assert.equal(domainMath.requiresOwnerApproval(2001, false), true);
  assert.equal(domainMath.requiresOwnerApproval(5000, true), false);

  assert.equal(domainMath.isPettyCashWithinCap(500), true);
  assert.equal(domainMath.isPettyCashWithinCap(500.01), false);

  assert.equal(
    domainMath.isTicketVisibleToTenant({ scope: "flat", flatId: "5B", createdAt: 1000 }, 2000),
    false
  );
  assert.equal(
    domainMath.isTicketVisibleToTenant({ scope: "common", flatId: "COMMON", createdAt: 1000 }, 2000),
    true
  );
});

test("calculateDieselBurnRateLph and calculateCommitteeCashflow compute accurate ledger summaries", () => {
  const diesel = domainMath.calculateDieselBurnRateLph([
    { id: "e2", type: "diesel", date: 2000, dieselLiters: 45, generatorHours: 115, amount: 4950 },
    { id: "e1", type: "diesel", date: 1000, dieselLiters: 40, generatorHours: 100, amount: 4400 },
  ]);
  assert.equal(diesel.totalLiters, 85);
  assert.equal(diesel.avgBurnRateLph, 3);
  assert.equal(diesel.deltaById.e2.lPerHr, 3);

  const singleDiesel = domainMath.calculateDieselBurnRateLph([
    { id: "only", type: "diesel", date: 1000, dieselLiters: 50, generatorHours: 100, amount: 5500 },
  ]);
  assert.equal(singleDiesel.avgBurnRateLph, 0);

  const zeroHoursDiesel = domainMath.calculateDieselBurnRateLph([
    { id: "z1", type: "diesel", date: 1000, dieselLiters: 20, generatorHours: 0, amount: 2200 },
    { id: "z2", type: "diesel", date: 2000, dieselLiters: 25, generatorHours: 0, amount: 2750 },
  ]);
  assert.equal(zeroHoursDiesel.totalLiters, 45);
  assert.equal(zeroHoursDiesel.avgBurnRateLph, 0);

  const cashflow = domainMath.calculateCommitteeCashflow({
    bills: [
      { totalDue: 5500, status: "paid" },
      { totalDue: 3700, status: "submitted" },
    ],
    tickets: [{ totalCost: 1200, isLocked: true, status: "completed" }],
    expenses: [
      { type: "diesel", amount: 2000 },
      { type: "payroll", amount: 1500 },
    ],
    monthKey: "2026-12",
  });
  assert.equal(cashflow.totalServiceCollected, 5500);
  assert.equal(cashflow.totalExpenses, 4700);
  assert.equal(cashflow.netBalance, 800);
});

test("formatTaka and toLocaleDigits format BDT cleanly in EN and BN", () => {
  assert.equal(formatters.formatTaka(2500, "en"), "৳ 2,500");
  assert.equal(formatters.formatTaka(2500, "bn"), "৳ ২,৫০০");
  assert.equal(formatters.formatTaka(1234.5, "en"), "৳ 1,234.5");
  assert.equal(formatters.formatTaka(0, "en"), "৳ 0");
  assert.equal(formatters.formatTaka(Number.NaN, "bn"), "৳ ০");
  assert.equal(formatters.toLocaleDigits("7314", "bn"), "৭৩১৪");
});
