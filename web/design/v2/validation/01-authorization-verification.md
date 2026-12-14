# W0.1.01 — Authorization Boundary Verification

**Phase:** W0.1 — Security Boundary Verification and UI Migration Readiness
**Date:** 2026-12-14
**Methodology:** Static rule-clause verification across `firebase/firestore.rules`, server guard audit (`web/src/lib/serverAuth.ts`, `web/src/app/api/**`), client subscription/filtering audit (`WorkspaceDataContext.tsx`, `domainMath.ts`, `exportUtils.ts`, `AppShell.tsx`, portal pages), and domain unit test verification (`web/scripts/test-domain.mjs`).
**Safety Compliance:** Zero queries or mutations were executed against production resident records. Sanitized architectural summary only.

---

## 1. Environment Constraint (Local Firebase Emulator Availability)

- Automated check confirmed neither `firebase` CLI (`firebase-tools`) nor a local Java Runtime (required by the Firestore Emulator) is installed in the audit workstation (`PATH`).
- Consequently, live rules-unit-testing execution against an emulator instance could not run during W0.1. All boundaries below were verified directly against exact Firestore Security Rule clauses, Next.js serverless API authorization guards, and client query/filter logic, and emulator-backed integration tests remain a pre-production prerequisite.

---

## 2. Verified Boundary Matrix Across All Four Roles

| Domain / Protected Boundary | Owner | Tenant | Manager | Admin | Verified Enforcement Layer | Classification |
|---|---|---|---|---|---|---|
| **Ticket `completionOtp` Secrecy** | Reads & views own flat OTP | Reads & views own flat OTP | Hidden in UI (`!isManager`) | Reads building/common OTP | **Client UI / Filter Only** — `firestore.rules` permits approved members (`isApprovedMember`) to read `tickets` docs containing `completionOtp`. API routes do not return `completionOtp`. | **Confirmed Structural Deficit** (Requires backend extraction prior to security sign-off) |
| **Ticket Closure (`verify_otp` & `admin_override`)** | No staff closure | No staff closure | Can verify resident OTP & mark `work_done`; blocked from `admin_override` (`403 ADMIN_ONLY`) | Can verify OTP and invoke `admin_override` with reason | **Server API Enforced** (`/api/tickets/close-gate` via `requireBuildingRole`) + lock enforcement (`isLocked`) | **Verified Enforced** |
| **Receipt Audit (`verify-receipt`)** | Verify own flat receipt | Verify own flat receipt | **Strictly Blocked** (`403 FORBIDDEN_ROLE`) | Verify any building receipt | **Server API Enforced** (`/api/tickets/verify-receipt`) + `firestore.rules` blocks client writes to `receiptVerificationStatus` | **Verified Enforced** |
| **Tenant Move-In History Cutoff** | N/A | Restricted in UI (`createdAt >= tenantMoveInMs`) | Sees all tickets | Sees all tickets | **Client Filter Only** (`filterTicketsForTenantPrivacy` in `WorkspaceDataContext.tsx`); `firestore.rules` does not enforce `tenantMoveInDate` on ticket reads | **Confirmed Read-Scoping Deficit** |
| **Cross-Flat `service_bills` Isolation** | Filtered to own `flatIds` in UI | Filtered to own `flatIds` in UI | Sees all flats | Sees all flats | **Client Filter Only on Reads** — `firestore.rules` allows `isApprovedMember` reads across the building and client queries filter by `buildingId` only. **Writes** (`paid`, `receiptNumber`, amounts) are **Server/Rule Enforced** (`/api/verify-bill-payment`, `firestore.rules` line 496–504) | **Confirmed Read-Scoping Deficit / Writes Enforced** |
| **`/ledger` & `/flats` & `/members` Access** | Allowed on `/ledger` (scoped to own + Common) & `/flats` (own flat); blocked from `/members` | Redirected to `/dashboard` on `/ledger`, `/flats`, `/members` | Allowed on `/ledger`, `/flats`, `/members` (limited to owner/tenant invites & approvals) | Full access across all 3 workspaces | **Mixed:** `/members` & `invitations` writes enforced by `firestore.rules` & `/api/invite-member`; `/ledger` UI blocks tenants while `service_bills`/`tickets` reads remain building-wide | **Mixed (Writes Enforced / Some Reads UI-Scoped)** |
| **`building_expenses` (Diesel & Payroll)** | Read allowed | **Strictly Blocked** (both UI & Firestore rules) | Read & create allowed | Read, create, update, delete | **Firestore Rules Enforced** (`userRoleInBuilding(...) in ["admin","manager","owner"]`) | **Verified Enforced** |
| **Private `feedback_threads` & `messages`** | Read/write own threads only | Read/write own threads only | Read/reply/resolve building threads | Read/reply/resolve building threads | **Firestore Rules Enforced** (`createdByUid == request.auth.uid || isBuildingManagerOrAdmin`) paired with `createdByUid` constrained client query | **Verified Enforced** |
| **NRB Monthly Digest & Logs** | Blocked | Blocked | Blocked | Admin only (`403` otherwise) | **Server API & Firestore Rules Enforced** (`/api/send-monthly-digest`, `digest_logs` `isBuildingAdmin`) | **Verified Enforced** |
| **`mustChangePassword` Account Lock** | Redirected to `/complete-profile` | Redirected to `/complete-profile` | Redirected to `/complete-profile` | Redirected to `/complete-profile` | **Client Auth Guard Only** — Firestore rules do not inspect `mustChangePassword` on reads/writes | **Confirmed Policy Gap (Low-Medium)** |

---

## 3. Confirmed vs. Unverified Findings Summary

- **Confirmed Findings:**
  1. `tickets/{ticketId}` stores `completionOtp` on the main ticket document where all approved building members (including `manager`) have read access under `firestore.rules`; server APIs (`/api/tickets/close-gate`) do **not** leak `completionOtp`, so the exposure path is strictly the Firestore document schema.
  2. Resident queries for `tickets` and `service_bills` fetch by `buildingId` only, leaving tenant move-in cutoff and cross-flat billing confidentiality enforced only in client memory (`WorkspaceDataContext`, `billing/page.tsx`, `AppleHealthSummary.tsx`).
  3. Write integrity, dual-gate closure, receipt verification, private feedback messaging, expense access for tenants, and Admin-only overrides/digests are properly enforced at server and Firestore rule layers.
- **Unverified / Deferred to Staging Emulator:** Live rule evaluation parity (`getAfter` batched message creation on `feedback_threads` and complex `users` rules) has not been executed inside a live Firestore Emulator due to missing `firebase-tools` / JDK locally.
