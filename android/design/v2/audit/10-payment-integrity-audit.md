# 10 — Payment Integrity Audit

## 1. Service Billing Architecture & Math Models
- **Calculation Engine:** `DomainMath.kt` (`com.imono.bashacare.util`)
  - Calculates per-flat service charge breakdowns based on building operating expenses (water, elevator, generator, security, common electricity, trash).
- **Data Persistence:** `AccountingRepository.kt`
  - Collection: `service_bills` in Cloud Firestore.
  - Cached locally in Room SQLite `BillCacheEntity` table for offline viewing.

---

## 2. Payment Submission & Verification Flows

### 2.1 bKash Tokenized Checkout Flow
1. **Initiation:** Invokes Next.js backend endpoint `/api/bkash/create-payment` with `billId`, `amount`, and `flatNumber`.
2. **Checkout Execution:** Opens bKash web view or sandbox checkout flow.
3. **Server Verification:** Upon completion, invokes `/api/bkash/execute-payment` or `/api/bkash/query-payment` to verify financial settlement.
4. **Status Update:** Firestore `service_bills/{billId}` status is updated to `"paid"` ONLY upon successful backend HTTP 200 verification response.

---

### 2.2 Manual Payment Submission Flow
1. Resident enters payment mode (Bank Transfer / Cash / bKash Manual Transfer) and manual Transaction ID (`trxID`).
2. Optional receipt photo attachment is uploaded via `PendingMediaQueue`.
3. Bill status transitions to `"submitted"` (unverified).
4. Manager or Admin reviews receipt in `BillsLedgerScreen` / `ServiceBillingScreen` and manually approves or rejects payment.

---

## 3. Financial Integrity & Security Boundaries
1. **Server-Side Verification Boundary:** Payment status `paid` MUST NEVER be driven by client-side animation, web view return callbacks, or mock JavaScript toggles. It strictly requires trusted backend API verification.
2. **bKash Sandbox Isolation:** Sandbox payments MUST render an explicit "Sandbox Sandbox Test Payment" banner in `BillPaymentInfoSheet` and `ReceiptScreen`. Sandbox transactions MUST NEVER settle live production bills.
3. **Duplicate Payment Protection:**
   - UI disables payment buttons when `isNavigating` or `actionState != null`.
   - Backend API enforces idempotency based on `billId` and `trxID` to prevent duplicate ledger credits.
4. **Offline Payment Block:** Initiating new bKash payments or submitting manual transaction IDs while offline is prohibited in the UI to prevent data corruption.
