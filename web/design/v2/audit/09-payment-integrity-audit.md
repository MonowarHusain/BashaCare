# W0.10 — Payment Integrity and Sandbox Isolation Audit

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Status:** Verified against `web/src/lib/bkash.ts`, `web/src/app/api/bkash/{create,callback,sandbox-session}/route.ts`, `web/src/app/bkash-{sandbox-checkout,return}/page.tsx`, `web/src/components/billing/SubmitTrxDrawer.tsx`, `web/src/app/api/verify-bill-payment/route.ts`, and `firebase/firestore.rules`.

---

## 1. End-to-End Payment Architecture

### 1.1 Automated Online Checkout (bKash Tokenized v1.2.0-beta + Sandbox Fallback)
1. **Initiation (`POST /api/bkash/create`):** Authenticates Firebase ID token, checks approved building membership & flat ownership (for non-manager/admin), verifies `bill.status !== "paid"` and `totalDue > 0`, generates `merchantInvoiceNumber`, stores server-only `bkash_payment_sessions/{paymentID}` (default-denied to clients in `firestore.rules`), and returns `bkashURL`.
2. **External / Fallback Checkout:**
   - **Live Mode:** Redirects to `created.bkashURL`.
   - **Sandbox Simulator Fallback (`isSandbox` only):** If `BKASH_FORCE_SIMULATOR === "true"`, `forceSimulator === true`, or live sandbox hits an upstream failure (`isBkashUpstreamFailure`), creates `SIM-<16hex>` with 128-bit `simNonce` and redirects to `/bkash-sandbox-checkout`, which loads non-sensitive summary via `GET /api/bkash/sandbox-session`.
3. **Callback Verification (`GET /api/bkash/callback`):**
   - Verifies non-success outcomes (`cancelled` / `failed`), records diagnostic params on `bkash_payment_sessions/{paymentID}`, and redirects to `/billing` (`source: "web"`) or `/bkash-return` (`source: "android"`).
   - Live `success` runs `executeBkashPayment` (with 401 token refresh retry and `queryBkashPayment` fallback on timeout/`2062`/missing `trxID`).
   - Simulator `success` checks `isBkashSandboxMode()` + `session.mode === "simulator"` + `timingSafeNonceEqual`.
   - Marks `service_bills/{billId}` `"paid"` inside `adminDb.runTransaction`, checking `existingData.status === "paid" && existingData.trxId` for idempotency.

### 1.2 Manual Payment Verification (`SubmitTrxDrawer` & `/api/verify-bill-payment`)
- Resident client write (`SubmitTrxDrawer.tsx`) updates `service_bills/{billId}` to `status: "submitted"`. `firestore.rules` locks `totalDue == resource.data.totalDue`, `baseCharge == resource.data.baseCharge`, `status == "submitted"`, and prevents clients from writing `status: "paid"` or `receiptNumber`.
- Manager/Admin confirms via `POST /api/verify-bill-payment`, which runs an `adminDb.runTransaction` check (`409` if already `"paid"`), generates `BC-...` receipt number, marks `"paid"`, and dispatches Resend HTML email receipts.

---

## 2. Sandbox Isolation & Security Controls Verified

- **Production Gateway Cannot Trigger Simulator Fallback:** `isBkashSandboxMode()` inspects `BKASH_BASE_URL` (requires `"sandbox"` substring). When `BKASH_BASE_URL` is configured to bKash production, `isBkashSandboxMode()` is `false`:
  - `BKASH_FORCE_SIMULATOR === "true"` and `body.forceSimulator === true` have **zero effect**.
  - `isBkashUpstreamFailure(err)` throws HTTP `502` rather than falling back to `/bkash-sandbox-checkout`.
  - `/api/bkash/sandbox-session` returns `403 SIMULATOR_DISABLED`.
  - `/api/bkash/callback` rejects any `SIM-*` or `mode === "simulator"` session with a `failed` redirect.
- **Duplicate-Payment Protection:** Blocked at initiation (`409 BILL_ALREADY_PAID`), callback session check (`session.status === "completed"`), Firestore transaction inside `settleBillAndSession`, and `verify-bill-payment` transaction (`409`).
- **Firestore Protection:** `bkash_payment_sessions` is completely unreadable/unwritable from client SDKs (`allow read, write: if false`).

---

## 3. Unresolved Risks & Recommendations for UI Presentation (Do Not Modify Backend in W0)

1. **Same-Collection Settlement Flagging Risk:** Inside a sandbox environment (`BKASH_BASE_URL` pointing to `tokenized.sandbox.bka.sh`), both live sandbox payments (`verifiedByUid: "bkash_gateway"`, `verifiedByName: "bKash Gateway (Sandbox)"`) and simulator fallback payments (`verifiedByUid: "bkash_sandbox_simulator"`, `verifiedByName: "bKash Sandbox (Fallback)"`) mark the Firestore `service_bills` document `status: "paid"` and feed `calculateCommitteeCashflow`. **UI Mitigation in `W6`/`W11`:** Explicitly inspect `verifiedByUid` / `trxId.startsWith("SIM")` in billing/receipt UIs to display a clear **"Sandbox / Demo Payment"** badge alongside official status so test settlements are never mistaken for audited production cash collections.
2. **Default Sandbox Env Var Risk:** Because `bkash.ts` defaults unset `BKASH_BASE_URL` to `https://tokenized.sandbox.bka.sh/v1.2.0-beta`, production Vercel environments MUST explicitly set production `BKASH_BASE_URL` before live monetary acceptance so `isBkashSandboxMode()` returns `false`.
3. **TrxID Uniqueness Not Enforced Across Manual Submissions:** `/api/verify-bill-payment` does not check whether another `service_bills` document already settled the same `trxId` string (low impact for small apartment committees; recommend admin warning check post-W0).
4. **Live `paymentResult.amount` Cross-Check:** `callback/route.ts` settles using `session.amount` (`bill.totalDue`) without comparing `paymentResult.amount` returned by bKash `execute` against `session.amount` (low risk since `session` is server-authored during `create`, worth verifying in future hardening).
5. **UI Protection Needed (`W6`):** Disable `"Pay with bKash"` immediately on click while awaiting `/api/bkash/create` (`payingBkashBillId`), prevent duplicate submission, and present uncertain outcomes cleanly with re-check guidance rather than automatic double-initiation.
