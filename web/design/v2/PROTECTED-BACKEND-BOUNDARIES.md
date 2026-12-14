# BashaCare Web — Protected Backend Boundaries (DO NOT MODIFY IN UI PHASES)

**Audience:** Subsequent Web UI migration agents (`W1`–`W12`).
**Rule:** UI migration phases MAY NOT alter behavior, JSON contracts, HTTP methods, authentication guards, Firestore document schemas, or pinned dependency versions of any asset listed below without explicit authorization.

---

## 1. Explicit Protected File Inventory

### 1.1 Package & Runtime Foundation
- `web/package.json` & `web/package-lock.json` (`firebase-admin@12.7.0` MUST stay pinned for Vercel CJS/ESM compatibility; `next@14.2.18` preserved).
- `web/next.config.mjs` (`https://ik.imagekit.io` remote pattern required by ImageKit rendering).

### 1.2 Server Libraries & Domain Logic
- `web/src/lib/firebaseAdmin.ts` — Lazy singleton Admin SDK & `FIREBASE_PRIVATE_KEY` normalization (`normalizePrivateKey`). **Zero modifications allowed.**
- `web/src/lib/serverAuth.ts` — `requireBuildingRole`, `jsonError`, `VerifiedBuildingCaller`.
- `web/src/lib/zendSms.ts` — ZendSMS REST client, active sender ID auto-resolution, `normalizeBdPhoneForAuth`, `toInternationalBdMsisdn`.
- `web/src/lib/bkash.ts` — Tokenized Checkout `v1.2.0-beta` HTTP client, 8s timeout + 1 retry, 50-min `id_token` cache, `isBkashUpstreamFailure`, `resolvePublicOrigin`, `timingSafeNonceEqual`.
- `web/src/lib/firebase.ts` — Trimmed Firebase client initialization (`NEXT_PUBLIC_FIREBASE_*`).
- `web/src/lib/domainMath.ts`, `web/src/lib/constants.ts`, `web/src/lib/rbac.ts`, `web/src/lib/phoneValidation.ts`, `web/src/lib/imageCompression.ts`, `web/src/lib/imageUpload.ts`, `web/src/lib/exportUtils.ts`.

### 1.3 Serverless API Route Handlers (`web/src/app/api/**` — All 14 Routes)
- `auth/phone-login/route.ts` (`POST`)
- `auth/sms-otp/send/route.ts` (`POST`)
- `auth/sms-otp/verify/route.ts` (`POST`)
- `bkash/create/route.ts` (`POST`)
- `bkash/callback/route.ts` (`GET`)
- `bkash/sandbox-session/route.ts` (`GET` — note: repo path is `/api/bkash/sandbox-session`, not `/api/bkash/session`)
- `imagekit/auth/route.ts` (`GET`)
- `upload-sign/route.ts` (`POST`)
- `tickets/close-gate/route.ts` (`POST`)
- `tickets/verify-receipt/route.ts` (`POST`)
- `verify-bill-payment/route.ts` (`POST`)
- `send-monthly-digest/route.ts` (`POST`)
- `invite-member/route.ts` (`POST`)
- `tts/route.ts` (`POST`)

### 1.4 Firestore Infrastructure
- `firebase/firestore.rules` (639 lines) & `firebase/firestore.indexes.json`

---

## 2. Shared Backend Endpoints Consumed by Android

Changes to request fields, auth headers, response JSON shapes, or HTTP status codes on these routes **directly break production Android clients**:

| Endpoint | Android Caller | Purpose |
|---|---|---|
| `POST /api/auth/phone-login` | `AuthRepository.kt` | Verify 11-digit BD phone + password via Identity Toolkit & mint custom token |
| `POST /api/auth/sms-otp/send` | `AuthRepository.kt` | Rate-limited ZendSMS 6-digit OTP dispatch (`activate` / `reset_password` / `emergency_login`) |
| `POST /api/auth/sms-otp/verify` | `AuthRepository.kt` | Verify SHA-256 OTP challenge, activate/reset password, return Firebase custom token |
| `POST /api/upload-sign` | `TicketMediaRepository.kt` (primary) | Membership-checked ImageKit HMAC-SHA1 upload signature (`buildingId`, `ticketId`) |
| `GET /api/imagekit/auth` | `TicketMediaRepository.kt` (fallback) | Bearer-token-authenticated ImageKit HMAC-SHA1 signature |
| `POST /api/tickets/close-gate` | `TicketMediaRepository.kt` | Dual-gate closure (`mark_work_done`, `verify_otp`, `admin_override`) + receipt/proof gating |
| `POST /api/tickets/verify-receipt` | `TicketMediaRepository.kt` | Non-blocking receipt audit (blocked for `manager`) |
| `POST /api/bkash/create` | `AccountingRepository.kt` | Initiate bKash checkout (`source: "android"`) or sandbox simulator fallback |
| `GET /api/bkash/callback` | Custom Tab redirect target | Execute/query bKash or verify `simNonce`, settle `service_bills`, redirect to `/bkash-return` |
| `POST /api/verify-bill-payment` | `BashaCareConstants.kt` | Admin/Manager verification of TrxID/Cash payments + Resend email receipt |
| `POST /api/invite-member` | `BashaCareConstants.kt` | Invite/assign residents (email or phone-only) & multi-flat merges |
| `POST /api/send-monthly-digest` | `BashaCareConstants.kt` | Admin NRB monthly statement batch email dispatch (`digest_logs`) |
| `POST /api/tts` | `BashaCareConstants.kt` | Protected Neural TTS proxy (Azure Speech F0 / Gemini TTS) |
