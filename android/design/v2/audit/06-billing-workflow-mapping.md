# 06 — Billing Workflow Design Mapping

## 1. Inventory of Billing Workflow Design References (12 References)

| Stitch Reference | Target Composable | File Path | Functional Description & State |
|---|---|---|---|
| `01_my_bills_standard` | `BillsLedgerScreen` | `ui/screens/BillsLedgerScreen.kt` | Standard resident bills list with due dates, amounts & pay CTA |
| `02_bill_details` | `BillDetailBottomSheet` | `ui/components/BillPaymentInfoSheet.kt` | Itemized bill breakdown (service charge, water, elevator, generator, trash) |
| `03_payment_options` | `BillPaymentInfoSheet` | `ui/components/BillPaymentInfoSheet.kt` | Payment method selection modal (bKash Tokenized vs Manual Bank/Cash) |
| `04_manual_payment_submission` | `BillPaymentInfoSheet` (Manual) | `ui/components/BillPaymentInfoSheet.kt` | Manual payment submission form (Transaction ID, Bank name, receipt photo) |
| `05_bkash_payment_initiation` | `BillPaymentInfoSheet` (bKash) | `ui/components/BillPaymentInfoSheet.kt` | bKash tokenized payment initiation sheet with brand pink `#E2136E` button |
| `06_payment_verification` | `PaymentVerificationDialog` | `ui/components/BillPaymentInfoSheet.kt` | Real-time payment status polling & backend verification progress indicator |
| `07_payment_success` | `PaymentSuccessDialog` | `ui/components/BillPaymentInfoSheet.kt` | Instant payment success dialog with digital receipt details |
| `08_payment_history` | `BillsLedgerScreen` (History Tab) | `ui/screens/BillsLedgerScreen.kt` | Historical paid bills ledger with downloadable PDF receipt generator |
| `09_my_bills_easy_view` | `BillsLedgerScreen` (Easy View) | `ui/screens/BillsLedgerScreen.kt` | Senior Easy View bills list (72dp touch targets, simplified taka format) |
| `10_my_bills` | `BillsLedgerScreen` (Filtered) | `ui/screens/BillsLedgerScreen.kt` | Variant bill list showing filtered categories |
| `11_my_bills_dark_mode` | `BillsLedgerScreen` (Dark) | `ui/screens/BillsLedgerScreen.kt` | Dark mode billing ledger (`#15130E` canvas, `#100E09` card container) |
| `12_billing_system_states` | `EmptyStateCard` / State Cards | `ui/components/EmptyStateCard.kt` | All Paid state, Overdue banner, Stale offline cache warning, Error retry |

---

## 2. Key Workflow Mechanics & Data Models

### 2.1 Single Source of Truth
- All billing representations across Resident Home (`ResidentTileHubScreen`), Bills Ledger (`BillsLedgerScreen`), and Payment History MUST derive from the single authoritative `serviceBills` StateFlow in `MainViewModel`.
- `ServiceBill` Data Model (`AccountingModels.kt`): Fields include `billId`, `buildingId`, `flatNumber`, `monthKey`, `totalDue`, `breakdownMap`, `status` (`unpaid`, `submitted`, `paid`), `paymentMethod`, `trxID`.

---

### 2.2 Payment Integrations (bKash Tokenized Checkout & Manual)
1. **bKash Tokenized Checkout:**
   - Initiated via `AccountingRepository.initiateBkashPayment(...)`.
   - Returns bKash checkout URL or sandbox payment token.
   - Verification via backend `AccountingRepository.executeBkashPayment(...)` / `queryPayment(...)`.
2. **Manual Payment Submission:**
   - Resident inputs manual transaction reference (`trxID`), payment mode (Bank Transfer / Cash / Check), and optional receipt photo.
   - Bill status transitions to `"submitted"` (unverified receipt).
   - Requires manager/admin manual verification in `ServiceBillingScreen`.

---

## 3. Financial Integrity & Security Boundaries
1. **Trusted Server Verification:** Payment success MUST NOT be assumed upon return from external bKash web view or client-side animation. It strictly requires backend verification confirmation from `executeBkashPayment` / `queryPayment`.
2. **Sandbox / Production Isolation:** bKash Sandbox transactions MUST be explicitly labeled as "Sandbox Test Payment" in the UI. Simulated/Sandbox payments MUST NEVER settle production bills.
3. **Duplicate Payment Prevention:** Payment action buttons MUST be disabled during active payment network calls (`isLoading == true`) to prevent double initiation. Backend idempotency keys must be supplied on payment creation.
4. **Offline Billing Restrictions:** When offline, cached bill amounts must display a "Cached / Stale Data" badge. New payment submissions are disabled while offline to prevent duplicate transaction attempts.
