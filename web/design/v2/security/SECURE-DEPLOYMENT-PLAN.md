# BashaCare — Coordinated Migration & Deployment Plan (`S1.10`)

**Goal:** Deploy Phase `S1` shared security hardening across **Web (`bashacare-web.vercel.app`)**, **Android**, and **Firebase (`firestore.rules`)** with **zero downtime** for active residents and zero `PERMISSION_DENIED` breakages on older Android builds.

---

## 1. Compatibility Invariant Matrix

| Component | Safe to Deploy Now to `main` / Vercel? | Dependency Before Final Lockdown |
|---|---|---|
| Next.js API routes (`/api/tickets/otp`, `/api/tickets/close-gate`, `/api/bkash/*`) | **YES** — `close-gate` & `GET /api/tickets/otp` fall back transparently to legacy `tickets.completionOtp` when `ticket_secrets/{id}` is not yet provisioned | None |
| Web client query scoping (`scopedQueries.ts`, `billing`, `ledger`, `AppShell`, `AppleHealthSummary`, `WorkspaceDataContext`) | **YES** — scoped `flatNumber in [...]` and `createdAt >= moveInMs` queries work cleanly against both current and hardened `firestore.rules` | None |
| Web Home OTP removal (`S1.06`) | **YES** — non-secret confirmation reminders link straight into `TicketDrawer` + `/api/tickets/otp` | None |
| Updated `firebase/firestore.rules` (`S1.03`–`S1.05`) | **NO — HOLD DEPLOYMENT (`firebase deploy`)** until Android updates are live | Requires Android `AccountingRepository.kt`, `TicketRepository.kt`, `SyncWorker.kt` updates (`ANDROID-COMPATIBILITY-HANDOFF.md`) |

---

## 2. Step-by-Step Cutover Sequence

1. **Stage 1 — Deploy Web & Shared APIs (Immediate, Backward-Compatible):**
   - Push verified `S1` Web + API commits to `main` (Vercel deploys `web/` automatically).
   - **Do NOT** run `firebase deploy --only firestore:rules` yet.
   - Verify on Vercel environment variables:
     - Production commercial deploys: `BKASH_ENVIRONMENT=production`, `BKASH_BASE_URL=https://tokenized.pay.bka.sh/v1.2.0-beta`, unset/false `BKASH_FORCE_SIMULATOR`.
     - University Demo / Staging deploys: `BKASH_BASE_URL=https://tokenized.sandbox.bka.sh/v1.2.0-beta` (and omit `BKASH_ENVIRONMENT=production`).

2. **Stage 2 — Ship Android Security Update (`S1.07` Handoff):**
   - Implement flat-scoped `service_bills` queries in `AccountingRepository.kt`.
   - Split `tickets` listeners (`scope == "common"` + flat/move-in cutoff `createdAt >= moveInMs`) in `TicketRepository.kt`.
   - Migrate Android ticket creation & `SyncWorker` to call `POST /api/tickets/otp` and `POST /api/tickets/close-gate` cleanly, removing Home/notification plaintext OTP exposure.
   - Distribute updated Android APK / release build and confirm active users migrate off legacy builds.

3. **Stage 3 — Backfill Existing Secrets & Tenant Cutoffs (Idempotent Admin Script):**
   - Run an idempotent Firebase Admin script (outside Web bundle) against active buildings:
     - For every unlocked ticket (`isLocked != true`) holding `completionOtp` without a `ticket_secrets/{ticketId}` document: create `ticket_secrets/{ticketId}` (`completionOtp`, `otpHash`, `attempts: 0`, `maxAttempts: 5`).
     - For every active approved `tenant` membership: sync `max(membership.tenantMoveInDate, flat.tenantMoveInDate)` onto `users/{uid}.memberships[buildingId].tenantMoveInDate`.
   - Note: Keep legacy `tickets.completionOtp` untouched until Stage 4 passes health checks.

4. **Stage 4 — Deploy Hardened `firebase/firestore.rules` (`S1.03`–`S1.05`):**
   - Verify `firebase/firestore.indexes.json` indexes (`(buildingId ASC, flatId ASC, createdAt DESC)`) are `READY` in Firebase Console.
   - Run `firebase deploy --only firestore:rules`.
   - Monitor Android & Web client error logs for 24h to confirm zero unexpected `PERMISSION_DENIED` spikes.

5. **Stage 5 — Post-Cutover Plaintext Cleanup (Optional Final Sweep):**
   - Once all legacy Android APKs are retired, strip plaintext `completionOtp` from active `tickets` documents and optionally enforce `!('completionOtp' in request.resource.data)` in `tickets` `allow create`.

---

## 3. Rollback Plan

- **Web / API Rollback:** Instant Vercel deployment promotion back to previous commit (all `S1` Firestore writes remain schema-compatible with prior UI except `otpSealed: true` + `ticket_secrets`, and legacy tickets retain `completionOtp` until Stage 5).
- **Firestore Rules Rollback:** Re-deploy pre-`S1` `firebase/firestore.rules` commit via Firebase Console Rules History or `git show <pre-s1>:firebase/firestore.rules` if any legacy Android client encounters `PERMISSION_DENIED` before Stage 2 adoption completes.
- **Payment Circuit Breaker:** If live bKash credentials are misconfigured, `resolveBkashEnvironment()` fails closed (`503 BKASH_NOT_CONFIGURED`) without activating any sandbox simulator in production.
