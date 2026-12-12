# BashaCare System Architecture

This document describes BashaCare's cross-platform domain design, security boundaries, backend email workflows, and offline persistence strategy.

---

BashaCare uses a zero-cost serverless architecture pairing **Firebase Spark** (Authentication + Cloud Firestore) with **Vercel Node.js API routes** (`web/src/app/api/**`), **Resend** transactional emails, and an **Android Room + WorkManager** offline persistence layer.

## 1. Cross-Platform Domain Parity (`web/` & `android/`)

Pure business calculations are decoupled from React hooks, Next.js routes, Jetpack Compose state, and Firebase SDK objects so calculations remain identical across web and mobile:

- **Web (`web/src/lib/`):** `constants.ts` and `domainMath.ts`
- **Android (`android/.../util/`):** `BashaCareConstants.kt` and `DomainMath.kt`

Shared pure functions cover:
1. **Multi-Flat Resolution (`getAssignedFlats` / `resolveAssignedFlats`):** Normalizes unique uppercase values from `memberships[buildingId].flatIds`, falling back to legacy single `flatId`.
2. **Service Billing Total (`calculateServiceBillTotal`):** Applies `vacantDiscountPercent` exclusively to `baseCharge`, leaving `wasaShare`, `generatorShare`, and `otherCharge` un-discounted.
3. **Approval & Petty Cash Guardrails (`requiresOwnerApproval`, `isPettyCashWithinCap`):** Enforces the `> ৳2,000` pre-approval rule (bypassed only by `isEmergencyOverride`) and `<= ৳500` petty cash cap.
4. **Diesel Burn-Rate Analytics (`calculateDieselBurnRateLph`):** Chronologically orders generator refill logs, pairs valid hour-meter deltas (`> 0`), and prevents division by zero on missing or reset meter readings.
5. **Committee Balance Sheet (`calculateCommitteeCashflow`):** Aggregates billed/collected service charges, locked repair totals, generator diesel spend, and staff/AMC overheads.

---

## 2. Multi-Layer Security Boundaries

BashaCare enforces authorization independently in three layers:

1. **Client UI Guards:** Role-scoped navigation tabs, disabled controls, tenant `/ledger` route blocking, and omission of `completionOtp` from Manager UI state.
2. **Next.js API Guards (`web/src/lib/serverAuth.ts`):** Every server route (`/api/invite-member`, `/api/verify-bill-payment`, `/api/send-monthly-digest`) calls `requireBuildingRole(request, buildingId, allowedRoles)`:
   - Extracts `Authorization: Bearer <idToken>`
   - Verifies token cryptographically via `adminAuth.verifyIdToken(...)`
   - Fetches `users/{uid}` directly from Admin Firestore and verifies `memberships[buildingId].status === "approved"` and `role` membership before mutating data or invoking Resend.
   - Escapes dynamic strings via `escapeHtml(...)` before rendering HTML email templates.
3. **Cloud Firestore Security Rules (`firebase/firestore.rules`):** Enforces document-level read/write restrictions directly at the database boundary (`service_bills`, `building_expenses`, `maintenance_schedules`, `tickets`, `notices`, `flats`, `users`, `buildings`, `join_requests`, `usernames`).

---

## 3. Resend Transactional Email Architecture

Zero heavy PDF/binary generators run on serverless lambdas—emails use lightweight, mobile-responsive inline HTML tables delivered via `resend`:

- **Member Invites (`/api/invite-member`):**
  - New accounts are provisioned via Firebase Admin SDK (`mustChangePassword: true`, `profileCompleted: false`) and emailed temporary credentials.
  - Existing accounts prompt Managers/Admins for conflict resolution (`mergeExisting: true`), appending the new `flatId` into `flatIds[]` using Firestore batch/array union without overwriting prior buildings or flats.
- **Service Bill Verification Receipts (`/api/verify-bill-payment`):**
  - Triggered when an Admin/Manager verifies a submitted bKash/Nagad/Rocket/Bank TrxID or records cash collection (`status = "paid"`).
  - Looks up flat owners/tenants assigned to that `flatNumber` (`flatIds` / `flatId` fallback) and dispatches itemized EN/বাংলা BDT receipts.
- **NRB Monthly Digest (`/api/send-monthly-digest`):**
  - Strictly `admin`-gated. Summarizes monthly Committee collections vs. locked repairs, diesel spend, overheads, net fund balance, and itemized per-flat unpaid balances via `resend.batch.send(...)`.

---

## 4. Android Offline-First Architecture (`Room` + `WorkManager`)

Basements, generator rooms, and underground water tank stations commonly lose cellular signal:

1. **`AppDatabase` + `PendingSyncDao` / `CacheDao`:** Ticket submissions, routine entries, and core UI read caches persist locally in SQLite without altering schema migrations unnecessarily (`fallbackToDestructiveMigration()`).
2. **`NetworkUtils` & `SyncWorker`:** Failed offline writes queue in `pending_sync` and are flushed automatically via `WorkManager` once `NetworkType.CONNECTED` constraints are satisfied.
3. **Structured Exceptions:** ViewModel coroutine collectors in `MainViewModel.kt` explicitly rethrow `CancellationException` before surfacing human-readable errors so structured concurrency never swallows lifecycle cancellation.

---

## 5. Cloud Firestore Collection Schemas

| Collection | Primary Key Pattern | Purpose & Access Scope |
| :--- | :--- | :--- |
| `usernames/{username}` | Lowercase username | Maps username login identifiers to email + `uid` (immutable after create). |
| `users/{uid}` | Firebase Auth `uid` | User profile, `activeBuildingId`, `mustChangePassword`, `profileCompleted`, and per-building `memberships[buildingId]` (`flatId`, `flatIds[]`, `role`, `status`, `isFoundingOwner`). |
| `buildings/{buildingId}` | Auto / generated ID | Apartment workspace metadata (`apartmentCode` `BSH-XXXX`, name, address, thresholds, `managerPhone`). |
| `join_requests/{requestId}` | Auto ID | Pending owner/tenant join queue with `tenantMoveInDate` and approval status. |
| `flats/{docId}` | `{buildingId}_{flatId}` | Per-unit ownership (`ownerId`) and tenancy (`activeTenantId`, `tenantMoveInDate`). |
| `tickets/{ticketId}` | Auto ID | Flat/Common/Inter-flat maintenance workflow (`open`, `awaiting_approval`, `in_progress`, `awaiting_verification`, `completed`, `rejected`), itemized parts/labor/petty cash, `isEmergencyOverride`, `completionOtp`, and `isLocked`. Subcollection `audit_logs/{logId}` stores append-only entries. |
| `adjustment_notes/{noteId}` | Auto ID | Committee treasurer debit/credit ledger adjustments (`admin`-only writes). |
| `routine_logs/{logId}` | Auto ID | Historical generator/tank/lift inspection snapshots. |
| `notices/{noticeId}` | Auto ID | Bilingual building announcements. |
| `service_bills/{billId}` | `{buildingId}_{monthKey}_{flatNumber}` | Monthly itemized service charges (`baseCharge`, `wasaShare`, `generatorShare`, `otherCharge`, `isVacant`, `vacantDiscountPercent`), TrxID submission, verification metadata, and `receiptNumber`. |
| `building_expenses/{expenseId}` | Auto ID | Diesel refills (`dieselLiters`, `generatorHours`, pump/vendor), staff salaries, lift AMC, and utilities (blocked from `tenant` reads in Firestore rules). |
| `maintenance_schedules/{scheduleId}` | Auto ID | Recurring preventive intervals (`Water Tank`, `Lift`, `Generator`, `Fire Extinguisher`, `Civil`). |
| `digest_logs/{logId}` | Auto ID | Immutable Admin SDK audit trail of dispatched NRB monthly digests (`allow write: if false` for clients). |

---

## 6. Automated Verification

- **Android JVM Unit Tests:** `DomainMathTest.kt` and `FormatUtilsTest.kt` run directly via `./gradlew testDebugUnitTest` without emulators.
- **Web Domain Suite:** `web/scripts/test-domain.mjs` uses Node's built-in `node:test` runner and `typescript` transpilation to verify shared constants, billing math, guardrails, diesel burn rate, cashflow aggregation, and Taka formatting with zero extra test runner dependencies.
