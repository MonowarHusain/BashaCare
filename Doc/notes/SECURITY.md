# BashaCare Security Architecture & Threat Model

BashaCare enforces defense-in-depth authorization across three independent layers so bypassing the client application cannot escalate privileges, forge financial settlement, or expose restricted fields.

---

## 1. Threat Model & Trust Boundaries

| Actor / Boundary | Threat Addressed | Mitigation |
| :--- | :--- | :--- |
| **Unauthenticated / Forged Client Requests** | Unauthorized creation/reading of building records or direct API abuse | Every read/write in Cloud Firestore requires `request.auth != null`; server routes verify Firebase ID tokens via `adminAuth.verifyIdToken(...)`. |
| **Pending Join Applicants** | Accessing tickets, notices, or neighbor data before approval | All building collections gate access behind `isApprovedMember(buildingId)` (`memberships[buildingId].status == "approved"`). |
| **Privilege Escalation on Onboarding/Profile** | User mutating `memberships[buildingId].role` to `"admin"` or switching `activeBuildingId` to an unjoined building | `isSafeSelfProfileUpdate` allows editing only `['fullName', 'phone', 'activeBuildingId', 'emailVerified', 'updatedAt', 'username', 'email', 'mustChangePassword', 'profileCompleted']` and rejects `activeBuildingId` values not already in `memberships`. `isSafeSelfOnboardingUpdate` restricts self-join to `status == "pending"` and `role in ["owner", "tenant"]` unless `isBuildingCreatorAfter(...)` is true. |
| **Manager Role Overreach** | Caretaker approving/promoting admins or creating other managers | `isCommitteeMembershipUpdate` allows `manager` callers to modify only `["owner", "tenant"]` memberships; promoting `"manager"` or `"admin"` requires `isBuildingAdmin`. |
| **Tenant Historical & Expense Leakage** | New tenants reading prior tenant/owner repair disputes or building-wide expenses | `building_expenses` rules reject reads where `role == "tenant"` (unless `isBuildingAdmin`); client queries & `isTicketVisibleToTenant` enforce `tenantMoveInDate` cutoff for flat tickets while preserving `common` tickets. |
| **Financial Tampering & Retroactive Edits** | Editing settled repair totals or paid service bills, or inflating unvouched petty cash | Locked tickets (`isLocked == true`) are immutable in Firestore rules; `pettyCashCost` is enforced `<= 500` on create/update; settled `service_bills` (`status == "paid"`) block manager updates and non-admin deletes. Residents submitting a TrxID can update only `['status', 'paymentMethod', 'trxId', 'paidByUid', 'paidByName', 'submittedAt']` without altering `totalDue` or `baseCharge`. |
| **Receipt Spoofing Without Approval** | Manager locking a repair without resident inspection | Only residents/approved members confirming `status == "awaiting_verification"` transition a ticket to `status == "completed"` and `isLocked == true` (verified via 4-digit `completionOtp`). |
| **Server Email Injection / XSS** | Malicious HTML in building/resident names or ticket titles rendered inside Resend emails | All dynamic user fields pass through `escapeHtml(...)` in `web/src/lib/serverAuth.ts` before template interpolation. |

---

## 2. Why `completionOtp` Is Isolated from Managers

When a maintenance ticket enters `awaiting_verification`, BashaCare generates a 4-digit `completionOtp`:

- **Purpose:** Prevents a caretaker/manager from unilaterally closing a repair ticket and claiming cash settlement (`paidFrom = petty_cash` or `committee_fund`) without the flat owner or resident physically inspecting the finished work.
- **UI Isolation (`web/` & `android/`):**
  - Manager dashboards, ticket cards, and proxy completion workflows **never render or display `completionOtp`** to users whose role is pure `manager`.
  - Flat Owners and active Tenants view `completionOtp` (or hear it read aloud in Bangla/English TTS for senior accessibility) inside their resident ticket inspector, and share or confirm it only after approving the completed repair.
- **Firestore Enforcement:** `canManagerUpdateTicket` cannot set `isLocked = true` directly to close an unverified member repair out from under resident confirmation (`canMemberUpdateTicket` handles the `awaiting_verification -> completed` + `isLocked = true` state transition).

---

## 3. Server-Side API Token & Role Verification (`web/src/lib/serverAuth.ts`)

All Next.js Route Handlers run exclusively in `nodejs` runtime using `firebase-admin`:

1. **`requireBuildingRole(request, buildingId, allowedRoles)`**:
   - Extracts `Authorization: Bearer <idToken>` and returns HTTP `401` (`MISSING_AUTH_TOKEN`, `EMPTY_AUTH_TOKEN`, `INVALID_AUTH_TOKEN`) on invalid or expired tokens.
   - Reads `users/{uid}` directly via Admin Firestore (never trusts client-supplied roles, building names, or UIDs).
   - Confirms `memberships[buildingId].status === "approved"` and role matches `allowedRoles`, returning HTTP `403` otherwise (`FORBIDDEN_MEMBERSHIP`, `FORBIDDEN_ROLE`).
2. **Scoped API Permissions**:
   - `POST /api/invite-member`: `admin` may invite any role (`admin`, `manager`, `owner`, `tenant`); `manager` may invite only `owner` or `tenant` (`403` on elevation attempt). Existing accounts return `409 EMAIL_EXISTS` unless `mergeExisting: true` safely appends unique flats to `flatIds[]`.
   - `POST /api/verify-bill-payment`: restricted to approved `admin` or `manager`; enforces server-side atomic update + Resend payment receipt delivery.
   - `POST /api/send-monthly-digest`: restricted strictly to approved `admin` callers (`isBuildingAdmin`); dispatches Resend Batch emails and logs immutable audit trail entries to `digest_logs` (`allow write: if false` for clients).

---

## 4. Credential & Key Hygiene

- **PEM Normalization (`web/src/lib/firebaseAdmin.ts`):** `FIREBASE_PRIVATE_KEY` safely strips accidental wrapping quotes/trailing commas and expands `\n` sequences at runtime initialization without logging secret material or crashing static Next.js builds when unset.
- **Git Guardrails (`.gitignore`):** Blocks `.env*`, `*firebase-adminsdk*.json`, `*.jks`, and `*.keystore` repository-wide while keeping only template values in `web/.env.example`.
