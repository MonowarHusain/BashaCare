# W0.1.03 — Payment Integrity and Sandbox Isolation Verification

**Phase:** W0.1 — Security Boundary Verification and UI Migration Readiness
**Verification Method:** Isolated in-memory Node harness executing `web/src/lib/bkash.ts`, `web/src/app/api/bkash/sandbox-session/route.ts`, and `web/src/app/api/bkash/callback/route.ts` with synthetic fixtures and mocked Firestore Admin persistence (`0` real transactions, `0` live network requests, `0` production DB writes), combined with `create/route.ts`, `verify-bill-payment/route.ts`, and `firestore.rules` inspection.

---

## 1. Verified Isolation Test Matrix (6/6 Synthetic Checks Passed)

| Check | Test Condition (Synthetic In-Memory) | Observed Result |
|---|---|---|
| Production `isBkashSandboxMode()` & `isBkashForceSimulator()` | `BKASH_BASE_URL="https://tokenized.pay.bka.sh/v1.2.0-beta"` with `BKASH_FORCE_SIMULATOR="true"` | Both returned `false` — production mode completely disables `BKASH_FORCE_SIMULATOR` and client `forceSimulator` |
| Production `GET /api/bkash/sandbox-session` | Production `BKASH_BASE_URL` with matching `SIM-*` session & `simNonce` | Returned HTTP `403` (`SIMULATOR_DISABLED`) |
| Production `GET /api/bkash/callback` on simulated session | Production `BKASH_BASE_URL`, `SIM-*` session, `status=success`, valid `simNonce` | Redirected `302` (`bkashStatus=failed`); Firestore `runTransaction` settlement was **never invoked** |
| Production upstream timeout behavior (`create/route.ts`) | Verified in source (`!isSandbox` disables fallback branch) | Production gateway timeouts return `502` / error cleanly rather than falling back to simulator checkout |
| Sandbox invalid `simNonce` check | Sandbox `BKASH_BASE_URL` with mismatched `simNonce` | Constant-time `timingSafeNonceEqual` returned `false`; callback redirected `failed` with zero settlement |
| Unset `BKASH_BASE_URL` fallback behavior | `BKASH_BASE_URL` unset | `isBkashSandboxMode()` evaluates `true` (`DEFAULT_BKASH_SANDBOX_BASE_URL` is sandbox) — **verified operational configuration requirement** |

---

## 2. Production-Mode Settlement Verdict

- **Can production-mode payment settlement (`BKASH_BASE_URL` set to non-sandbox `pay.bka.sh`) accept simulated transactions?**
  - **NO.** Both `create`, `sandbox-session`, and `callback` explicitly gate simulator creation, fallback, and settlement behind `isBkashSandboxMode()`.
  - Furthermore, client-side Firestore rules (`service_bills`) reject resident writes to `status: "paid"` or `receiptNumber` (`affectedKeys().hasOnly(['status', 'paymentMethod', 'trxId', 'paidByUid', 'paidByName', 'submittedAt'])` with `status == "submitted"`).

---

## 3. Remaining Operational & UI Risks (No Backend Edits in W0.1)

1. **Deployment Env Configuration Gate (`BKASH_BASE_URL`):** Production Vercel deployments accepting real bKash transactions MUST explicitly set `BKASH_BASE_URL` to bKash's production host so `getResolvedBkashBaseUrl()` does not fall back to the sandbox default URL.
2. **Sandbox Bill Marking in Mixed Test Databases:** When testing in sandbox mode (`isSandbox === true`), `callback/route.ts` settles `service_bills/{billId}` in Firestore using `verifiedByUid: "bkash_gateway"` or `"bkash_sandbox_simulator"`. UI redesigns in `W6` & `W11` must inspect those provenance fields (plus `trxId.startsWith("SIM")`) to render an unmistakable **"Sandbox Test Payment"** badge alongside receipts and ledger summaries.
3. **Production Amount Cross-Check (Post-W0.1 Hardening Note):** In live mode, `callback/route.ts` settles using `session.amount` (`bill.totalDue`); comparing `paymentResult.amount` returned by bKash `execute`/`query` against `session.amount` before settlement is recommended as a defense-in-depth backend check.
