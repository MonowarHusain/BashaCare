# BashaCare — Payment Environment & Settlement Safeguards (`S1.08`)

**Reviewed Surfaces:** `web/src/lib/bkashPolicy.ts`, `web/src/lib/bkash.ts`, `web/src/app/api/bkash/{create,callback,sandbox-session}/route.ts`, `web/src/app/api/verify-bill-payment/route.ts`

---

## 1. Environment Isolation Matrix

| Env Var / Condition | Sandbox Mode | Production Mode (`BKASH_ENVIRONMENT=production` or live `BKASH_BASE_URL`) |
|---|---|---|
| `BKASH_BASE_URL` unset | Resolves `https://tokenized.sandbox.bka.sh/v1.2.0-beta` when `BKASH_ENVIRONMENT != production` | Throws `PAYMENT_ENV_MISMATCH` if combined with `BKASH_ENVIRONMENT=production` |
| `BKASH_BASE_URL` set to `http://...` (non-loopback) | Rejected (`INSECURE_BKASH_URL`) | Rejected (`INSECURE_BKASH_URL`) |
| `BKASH_FORCE_SIMULATOR=true` | Allowed **only** when `isSandbox && BKASH_ENVIRONMENT != production` | Explicitly throws `SIMULATOR_FORBIDDEN_IN_PRODUCTION` |
| Client `{ forceSimulator: true }` | Activates hosted simulator only in sandbox mode | Ignored cleanly; attempts real live gateway (`useSimulator = false`) |
| `GET /api/bkash/sandbox-session` | Requires `mode == "simulator"` + timing-safe `simNonce` | Immediately returns `403 SIMULATOR_DISABLED` |
| `GET /api/bkash/callback` (`SIM-*` or `mode == "simulator"`) | Requires `isBkashSandboxMode()` + timing-safe `simNonce` | Redirects `failed` (`Invalid or unauthorized sandbox simulator callback token`) |

---

## 2. Settlement Integrity Controls

1. **Pre-Payment Flat & Role Binding (`POST /api/bkash/create`):**
   - Verifies Firebase ID Token and approved building membership.
   - Residents (`owner` / `tenant`) are blocked (`403 FORBIDDEN_FLAT`) from creating payment sessions for unassigned flats.
   - Rejects already-paid (`409 BILL_ALREADY_PAID`) or non-positive (`400 INVALID_AMOUNT`) bills.
2. **Gateway Settlement Verification (`GET /api/bkash/callback`):**
   - Authoritative amount verification via `validateSettledBkashPayment()`: rejects settlement if `Math.abs(gatewayAmount - expectedAmount) > 0.5` or if `merchantInvoiceNumber` mismatches the initiated session.
   - Duplicate/concurrent callback delivery hits atomic Firestore transaction idempotency (`if (existingData.status === "paid" && existingData.trxId) return existingReceipt`) without overwriting existing transactions or issuing duplicate receipts.
   - Manual `POST /api/verify-bill-payment` stays strictly restricted to `admin` and `manager` inside an atomic Firestore transaction rejecting `status === "paid"` (`409`).
3. **Production Deployment Checklist:**
   - Set `BKASH_ENVIRONMENT=production` and live `BKASH_BASE_URL=https://tokenized.pay.bka.sh/v1.2.0-beta` on Vercel Production when transitioning from university sandbox demo to commercial billing.
   - Never set `BKASH_FORCE_SIMULATOR=true` in Vercel Production environment variables.
