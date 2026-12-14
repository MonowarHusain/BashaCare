# W0.07 — Billing and Financial Workspace Audit

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Status:** Verified against `web/src/app/billing/page.tsx`, `web/src/app/ledger/page.tsx`, `web/src/app/operations/page.tsx`, `web/src/lib/domainMath.ts`, `web/src/lib/exportUtils.ts`, `web/src/components/{billing,ledger,operations}/*`, and Resend API routes.

---

## 1. Authoritative Financial Calculation Sources

All UI components MUST bind strictly to the domain math and backend records defined in `web/src/lib/domainMath.ts` and Firestore collections — never invent alternate client totals:

| Calculation / Metric | Authoritative Source | Collection / Formula |
|---|---|---|
| Service Bill Total (`totalDue`) | `calculateServiceBillTotal` (`domainMath.ts`) | `Math.round(baseCharge * (1 - discPct / 100)) + wasaShare + generatorShare + otherCharge` (vacant discount default `40%` applies **only** to `baseCharge`) |
| Ticket Repair Cost (`totalCost`) | `resolveTicketCost` (`domainMath.ts`) | Direct `totalCost` > `partsCost + (laborCost ?? mozuriCost) + pettyCashCost` > `estimatedCost` |
| Committee Monthly Cashflow | `calculateCommitteeCashflow` (`domainMath.ts`) | `netBalance = totalServiceCollected - (totalLockedRepairs + totalDieselCost + totalStaffAndOverheads)` |
| Generator Burn Rate (`L/hr`) | `calculateDieselBurnRateLph` (`domainMath.ts`) | Chronological `diesel` entries sorted by `date` & `generatorHours`; `liters / deltaHrs` (`avgCostPerLiter = Math.round(totalSpend / totalLiters)`) |
| Ledger Export Serialization | `exportUtils.ts` | `exportLedgerToExcel` (`xlsx` workbook) & `exportLedgerToPdf` (`jspdf` + `jspdf-autotable`) |

---

## 2. Separation of Resident vs. Administrative Financial Flows

### 2.1 Resident Financial Presentation (`owner` & `tenant`)

| Surface | Files | Preserved Capabilities |
|---|---|---|
| Resident Home Hero Bill | `AppleHealthSummary.tsx` | Current unpaid/submitted bill for assigned flat(s), tabular Taka display, quick `#E2136E` Pay with bKash / view billing shortcut |
| Monthly Service Bills | `billing/page.tsx` | Month filter strip, flat filter pills (when multi-flat `flatIds`), status filter (`all`, `paid`, `submitted`, `unpaid`), itemized fee breakdown (`baseCharge`, `wasaShare`, `generatorShare`, `otherCharge`, vacant discount) |
| Online bKash Payment | `billing/page.tsx`, `/api/bkash/create`, `/bkash-sandbox-checkout`, `/api/bkash/callback` | Initiates live bKash Tokenized Checkout or server-backed Sandbox Fallback Checkout (`#E2136E` signature CTA) + `"Retry with Sandbox Fallback Checkout"` button in error banners |
| Manual Payment Proof | `components/billing/SubmitTrxDrawer.tsx` | Submit `bKash`, `Nagad`, `Rocket`, `Bank` TrxID (required for digital) or `Cash` intent -> sets `status: "submitted"` with `paidByUid`, `submittedAt` |
| Printable Receipt | `components/billing/printBillReceipt.ts` | `openPrintableBillReceipt` popup displaying `receiptNumber`, method/TrxID, payer, verifier, and charge breakdown |
| Owner-Only Financial Ledger | `ledger/page.tsx` (`isOwner`) | Two scoped tabs: `My Flat(s)` (assigned flat repair spend + multi-flat selector) and read-only `Common Fund` (`scope === "common"`). Export allowed (`Excel`, `PDF`, `Print`). **Strictly blocked for `tenant`.** |

### 2.2 Administrative Financial & Operational Workspace (`manager` & `admin`)

| Surface | Files | Preserved Capabilities |
|---|---|---|
| Bulk Bill Generation | `components/billing/GenerateBillsDrawer.tsx` | Select month, base/WASA/generator/other fees, vacant flat discount `%`, flat multi-select, skip already-`paid` bills, batch Firestore write (`writeBatch`) |
| Cash & TrxID Verification | `RecordCashModal.tsx`, `/api/verify-bill-payment` | Record instant cash collection or verify resident `submitted` TrxID -> generates `BC-...` receipt number, sets `status: "paid"`, dispatches Resend HTML email receipt |
| Unified Committee Ledger | `ledger/page.tsx`, `CommitteeCashflowCard.tsx`, `AdjustmentNoteModal.tsx` | 5 tabs (`All Spend`, `Flat Repairs`, `Common Fund`, `Petty Cash`, `Adjustments`), unified `CommitteeBalanceSummary`, Admin adjustment credit/debit notes (`adjustment_notes`) |
| NRB Monthly Email Digest | `NrbDigestModal.tsx`, `/api/send-monthly-digest` | Preview & dispatch batch Resend email digest summarizing owner unit bills, flat repairs, committee balance sheet, and upcoming maintenance alerts (`digest_logs` audit log) |
| Generator Diesel & Payroll | `operations/page.tsx`, `DieselLogSection.tsx`, `LogDieselDrawer.tsx`, `LogExpenseDrawer.tsx`, `AddScheduleDrawer.tsx` | `diesel` refill logging with pump/vendor & hour-meter L/hr analytics, fixed staff payroll/overhead logging + 1-click Copy Previous Month Payroll, and preventive maintenance schedules (`building_expenses` & `maintenance_schedules`) |

---

## 3. UI Migration Recommendations (Zero Math Changes)

1. **Preserve Formula Purity:** Do not touch `domainMath.ts`, `exportUtils.ts` calculations, `GenerateBillsDrawer` batch calculation logic, or `/api/verify-bill-payment` / `/api/send-monthly-digest` routes.
2. **Resident Redesign (`W6`):** Align `/billing` resident cards with Organic Expressive `billing/01`–`billing/12` references (warm `20px`–`24px` cards, `Spline Sans Mono` `tnum` Taka numerals, `#E2136E` pill bKash button, `60px`/`72px` Easy View actions, clean `open/submitted/paid` badges with text+icon+color, and explicit sandbox banners). Keep manual `SubmitTrxDrawer` accessible on `#E2136E` alternative button row.
3. **Admin & Operations Polish (`W10`–`W11`):** Keep high-information-density desktop tables in `/ledger`, `/billing`, and `/operations`, upgrading surfaces (`#FFFFFF` / `#1E1B16`), tabular KPI grids (`DieselLogSection`, `CommitteeCashflowCard`), printable CSS styles (`printBillReceipt.ts` currently uses `#007AFF`), and mobile card fallbacks without collapsing desktop accounting tables.
