# BashaCare — Phase S1 Security Hardening Baseline

**Phase:** S1 — Shared Backend Security Hardening
**Date:** 2026-12-14
**Repository Branch:** `main` (Baseline Web W0.1 commit: `673f1b6`, concurrent Android HEAD: `e9a58b7`)

---

## 1. Verified Infrastructure & Tooling State

| Component | Verified State |
|---|---|
| Active Web App & Backend | `web/` (`Next.js 14.2.18`, 14 Node.js API route handlers deployed to Vercel) |
| Firestore Rules & Indexes | `firebase/firestore.rules` (639 lines, 16 collection groups) & `firebase/firestore.indexes.json` (14 composite indexes) |
| Existing Automated Tests | `web/scripts/test-domain.mjs` (`6/6` domain unit tests passing) |
| Local Emulator Runtime | Provisioned isolated `/tmp/firebase-sec-test` (`firebase-tools 15.39.0`, `@firebase/rules-unit-testing`) using Android Studio bundled `OpenJDK 25.0.3` (`cloud-firestore-emulator-v1.22.0.jar`) against demo project `demo-bashacare-s1` |
| Uncommitted Pre-S1 Workspace State | Concurrent Android work (`M android/design/v2/IMPLEMENTATION-LOG.md`) & pre-existing untracked docs/scripts preserved untouched |

---

## 2. Source-Verified Authorization & Query Audit

### 2.1 Confirmed Weaknesses (Verified Against Rules & Client Queries)
1. **Cross-Flat Billing Reads (`service_bills`):**
   - `firebase/firestore.rules` line 486 sets `allow read: if isApprovedMember(resource.data.buildingId);` without restricting owners/tenants to their assigned flat numbers.
   - **Compatibility Constraint:** Both Web (`billing/page.tsx:158`, `AppShell.tsx:92`, `AppleHealthSummary.tsx:73`) and Android (`AccountingRepository.kt:50`) currently query `.collection("service_bills").whereEqualTo("buildingId", buildingId)` without flat predicates. Tightening rules prematurely without updated queries would reject legitimate Resident reads.
2. **Tenant Move-In Cutoff Reads (`tickets`):**
   - `firebase/firestore.rules` line 362 sets `allow read: if isApprovedMember(resource.data.buildingId);`. Neither `tenantMoveInDate` nor `flatId` ownership is enforced at Firestore read time.
   - **Compatibility Constraint:** Both `WorkspaceDataContext.tsx:211` and Android `TicketRepository.kt:170` listen to building-wide `tickets`. Furthermore, former tenants remain able to read only while their `memberships.{bId}.status == "approved"` — removing/rejecting their membership revokes `isApprovedMember` access, though `flats` records alone do not revoke access if `users.memberships` stays `"approved"`.
3. **Repair Confirmation Code Storage (`completionOtp`):**
   - `CreateTicketModal.tsx:258`, Android `TicketRepository.kt:81-108`, and `SyncWorker.kt` store plaintext `completionOtp` on `tickets/{ticketId}`. Because Firestore rules control access per document (not per field), any approved member (including `manager`) reading `tickets/{ticketId}` receives `completionOtp` in the payload.
   - Server APIs (`/api/tickets/close-gate`) read `completionOtp` cleanly server-side without returning it in responses.
4. **Web Home OTP Display & General Summary Narration:**
   - Verified in `AppleHealthSummary.tsx:225-247, 370-424` (narrated in general summary audio AND rendered on Resident Home) and `DashboardView.tsx:312`.

### 2.2 Confirmed Enforced Controls (No Weakness Found)
- `/api/tickets/close-gate`: Role-checked (`admin` / `manager`), rejects `admin_override` from non-admin (`403`), enforces `isLocked` immutability (`409`), enforces `receiptPhotoUrls` requirement when `totalCost > 0`.
- `/api/tickets/verify-receipt`: Blocks `manager` (`403`).
- `feedback_threads` & `messages`: Rule-enforced private access (`createdByUid == auth.uid || isBuildingManagerOrAdmin`).
- `building_expenses` (`tenant` denied in rules) & `digest_logs` (`isBuildingAdmin` only in rules).
- `bkash_payment_sessions` & `sms_otp_*`: Default/explicit client deny (`allow read, write: if false`), Admin SDK only.
- Production bKash isolation: `isBkashSandboxMode()` blocks simulator creation, fallback, and callback settlement when `BKASH_BASE_URL` targets production.
