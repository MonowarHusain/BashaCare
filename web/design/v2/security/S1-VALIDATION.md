# BashaCare — Phase S1 Final Security Validation (`S1.11`)

**Validation Timestamp:** 2026-12-14  
**Scope Verified:** `web/` (Next.js App Router, API routes, domain & security helpers) + `firebase/firestore.rules` in isolated Firestore Emulator (`demo-bashacare-s1`).  
**Unmodified Guardrails Verified:** `web/package.json` (`firebase-admin@12.7.0`), `web/package-lock.json`, `web/src/lib/firebaseAdmin.ts`, `web/src/app/api/invite-member/route.ts`, and `android/` all remain untouched by Phase `S1` commits.

---

## 1. Automated Verification Results

| Verification Check | Command | Observed Result |
|---|---|---|
| TypeScript Type Check | `cd web && npx tsc --noEmit` | **PASS** (0 errors) |
| ESLint Check | `cd web && npm run lint` | **PASS** (`✔ No ESLint warnings or errors`) |
| Production Next.js Build | `cd web && npm run build` | **PASS** (`✓ Compiled successfully`, `26/26` static routes, dynamic `/api/tickets/otp` present) |
| Domain & Security Policy Suite | `node --test web/scripts/test-domain.mjs web/scripts/test-security-policy.mjs` | **PASS (`11 / 11` tests, 0 failures)** |
| Isolated Firestore Emulator Suite | `firebase emulators:exec --only firestore --project demo-bashacare-s1 "node --test web/scripts/test-security-emulator.mjs"` | **PASS (`11 / 11` tests, 0 failures)** |

---

## 2. Remediated Findings Matrix

1. **Cross-Flat Service Billing Exposure (`S1.03`):**
   - `firebase/firestore.rules`: Restricted `service_bills` `allow read` and resident `submitted` `allow update` to `isBuildingManagerOrAdmin` OR `isCallerFlatInBuilding`.
   - `web/`: Added `subscribeScopedServiceBills` in `web/src/lib/scopedQueries.ts` and updated `billing/page.tsx`, `ledger/page.tsx`, `AppShell.tsx`, and `AppleHealthSummary.tsx`.
2. **Tenant Historical Ticket Access & Membership Isolation (`S1.04`):**
   - `firebase/firestore.rules`: Replaced open building read on `tickets` with `canReadTicket(resource.data)`, blocking pre-move-in flat tickets for tenants, foreign flats for owners/tenants, and all reads for former/rejected members while keeping `common` tickets accessible.
   - `web/`: Added `subscribeScopedTickets`, mirrored `tenantMoveInDate` onto `users/{uid}.memberships[buildingId]` during `members/page.tsx` approval and `flats/page.tsx` saves, and gated `WorkspaceDataContext.tsx` tenant listeners on flat cutoff resolution.
3. **Repair Confirmation Code (`completionOtp`) Storage (`S1.05`):**
   - `firebase/firestore.rules`: Locked `ticket_secrets/{ticketId}` with `allow read, write: if false;`.
   - `web/src/app/api/tickets/otp/route.ts` + `ticketOtpServer.ts` + `ticketOtpPolicy.ts`: Admin-SDK secret provisioning & strictly role-gated retrieval (`403 MANAGER_FORBIDDEN`, resident/admin checks, `Cache-Control: no-store`), brute-force lockout after `5` failed attempts (`429 OTP_ATTEMPTS_EXCEEDED`), and legacy `tickets.completionOtp` transition fallback in `/api/tickets/close-gate`.
4. **General Dashboard OTP Exposure Removal (`S1.06`):**
   - Removed raw OTP digits, copy action, and home summary TTS OTP narration from `AppleHealthSummary.tsx` and `DashboardView.tsx`, routing users cleanly into `TicketDrawer` / `/tickets?status=awaiting_verification`.
5. **Payment Environment & Settlement Integrity (`S1.08`):**
   - `web/src/lib/bkashPolicy.ts` + `bkash.ts` + `/api/bkash/{create,callback}/route.ts`: Validated HTTPS gateway URLs, blocked `PAYMENT_ENV_MISMATCH` / `SIMULATOR_FORBIDDEN_IN_PRODUCTION` in `BKASH_ENVIRONMENT=production`, and verified `validateSettledBkashPayment` (amount tolerance `<= 0.5 BDT` + `merchantInvoiceNumber` match) before atomic bill settlement.

---

## 3. Deployment Safety Hold Status

- **Safe for `git push origin main` / Vercel Web deploy:** **YES** — all Web client & `/api/**` updates preserve legacy `tickets.completionOtp` fallback and operate cleanly against current live Firestore rules.
- **Hold on Firebase Rules Deploy (`firebase deploy --only firestore:rules`):** **YES — HELD INTENTIONALLY** until Android ships scoped `service_bills`/`tickets` queries and `/api/tickets/otp` integration per `ANDROID-COMPATIBILITY-HANDOFF.md` & `SECURE-DEPLOYMENT-PLAN.md`.
