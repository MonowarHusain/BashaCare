# W0.09 — Protected Backend Boundary Audit

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Status:** Verified against `web/src/lib/**`, `web/src/app/api/**`, `firebase/firestore.rules`, and read-only cross-check of `android/app/src/main/**`.

---

## 1. Core Serverless Infrastructure Verification

1. **`web/src/lib/firebaseAdmin.ts`:** Lazy singleton initialization prevents `next build` failures without runtime secrets; `normalizePrivateKey` handles escaped `\n`, quotes, and trailing commas in `FIREBASE_PRIVATE_KEY`. Must remain untouched.
2. **`web/src/lib/serverAuth.ts`:**
   - `requireBuildingRole(request, buildingId, allowedRoles)` verifies Bearer Firebase ID token (`adminAuth.verifyIdToken`), reads `users/{callerUid}.memberships[buildingId]`, enforces `status === "approved"` (case-insensitive), resolves canonical role via `getRoleFlags`, and blocks unauthorized roles with HTTP `403`.
   - `jsonError` standardizes error envelopes (`{ code, error, message, ...extra }`).
3. **`web/src/lib/zendSms.ts`:** Pure `fetch()` ZendSMS JSON REST client (never `/api/simple/*`), 10s timeout, in-memory `cachedSenderId` auto-resolution, BD mobile `013`–`019` normalization (`8801...` MSISDN formatting). Does not log `ZEND_SMS_API_KEY` or OTPs.
4. **`web/src/lib/bkash.ts`:** Server-only bKash Tokenized Checkout `v1.2.0-beta` helper with 8s timeout + 1 retry, 50-min `id_token` cache with automatic 401 eviction, `isBkashUpstreamFailure`, `resolvePublicOrigin` (proxy-aware `x-forwarded-host`), and `timingSafeNonceEqual`.

---

## 2. Endpoint Verification Matrix (14 Active API Routes)

| Reported Endpoint | Verified Implementation Path & Status | Auth Guard | Request Fields | Key Status Codes |
|---|---|---|---|---|
| `GET /api/imagekit/auth` | Verified: `api/imagekit/auth/route.ts` | Bearer ID Token | None | `200`, `401`, `503` |
| `POST /api/upload-sign` | Verified: `api/upload-sign/route.ts` | `requireBuildingRole` (all 4 roles) | `{ buildingId, ticketId }` | `200`, `400`, `401`, `403`, `503` |
| `POST /api/auth/sms-otp/send` | Verified: `api/auth/sms-otp/send/route.ts` | Registered phone lookup | `{ phone \| phoneNumber, purpose? }` | `200`, `400`, `404`, `429` (60s / 6 daily), `502`, `503` |
| `POST /api/auth/sms-otp/verify` | Verified: `api/auth/sms-otp/verify/route.ts` | SHA-256 OTP + 5 attempts lock | `{ phone, otp, purpose?, newPassword? }` | `200` (`customToken`), `400`, `404`, `429` |
| `POST /api/auth/phone-login` | Verified (additional): `api/auth/phone-login/route.ts` | Phone + password (Identity Toolkit) | `{ phone, password }` | `200` (`customToken`), `400`, `401`, `403`, `404` |
| `POST /api/tickets/close-gate` | Verified: `api/tickets/close-gate/route.ts` | `requireBuildingRole` (`admin`, `manager`; `admin_override` admin-only) | `{ buildingId, ticketId, mode, otp?, overrideReason?, receiptPhotoUrls?, proofPhotoUrls?, waiveReceipt? }` | `200`, `400`, `403`, `404`, `409` (`TICKET_ALREADY_LOCKED`) |
| `POST /api/tickets/verify-receipt` | Verified (additional): `api/tickets/verify-receipt/route.ts` | `requireBuildingRole` (`admin`, `owner`, `tenant`; `manager` blocked) | `{ buildingId, ticketId }` | `200`, `400`, `403`, `404` |
| `POST /api/verify-bill-payment` | Verified: `api/verify-bill-payment/route.ts` | `requireBuildingRole` (`admin`, `manager`) | `{ buildingId, billId, paymentMethod?, trxId?, payerName? }` | `200`, `400`, `403`, `404`, `409` |
| `POST /api/bkash/create` | Verified: `api/bkash/create/route.ts` | Bearer ID Token + approved membership + own flat (if non-manager/admin) | `{ billId, source?, forceSimulator? }` | `200`, `400`, `401`, `403`, `404`, `409`, `502`, `503` |
| `GET /api/bkash/callback` | Verified: `api/bkash/callback/route.ts` | Server `bkash_payment_sessions` + `simNonce` or bKash `execute`/`query` | Query: `paymentID`, `status`, optional `simNonce` | `302` Redirect to `/billing` or `/bkash-return` |
| `GET /api/bkash/session` | **Discrepancy:** Actual route is `GET /api/bkash/sandbox-session` (`api/bkash/sandbox-session/route.ts`) | `isBkashSandboxMode()` + timing-safe `simNonce` | Query: `paymentID`, `simNonce` | `200`, `400`, `403`, `404` |
| `POST /api/invite-member` | Verified (additional): `api/invite-member/route.ts` | `requireBuildingRole` (`admin`, `manager`) | `{ buildingId, email?, phone?, fullName, role, flatId?, mergeExisting? }` | `200`, `400`, `403`, `409` |
| `POST /api/send-monthly-digest` | Verified (additional): `api/send-monthly-digest/route.ts` | `requireBuildingRole` (`admin` only) | `{ buildingId, monthKey, ... }` | `200`, `400`, `403`, `503` |
| `POST /api/tts` | Verified (additional): `api/tts/route.ts` | Bearer ID Token | `{ text, lang, voice?, rate?, isOtp? }` | `200`, `400`, `401`, `503` |

---

## 3. Protected Boundary Summary for UI Migration Agents

UI redesign work (`W1`–`W12`) may **invoke** these routes via existing client callers (re-skinning buttons, spinners, error alerts, or drawers), but MUST NOT modify route files, server libraries, `firebase/firestore.rules`, or `web/package.json`. Note that if UI enhancements ever add a route alias, `/api/bkash/sandbox-session` already satisfies the sandbox checkout session read and requires no change.
