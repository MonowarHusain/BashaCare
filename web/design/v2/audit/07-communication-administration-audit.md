# W0.08 — Communication and Resident Administration Audit

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Status:** Verified against `feedback/page.tsx`, `notices/page.tsx`, `members/page.tsx`, `InviteMemberDrawer.tsx`, `flats/page.tsx`, `onboarding/page.tsx`, `settings/page.tsx`, `AccountModals.tsx`, and `AdminUtilitiesAccordion.tsx`.

---

## 1. Resident Feedback & Management Chat (`/feedback`)

- **Component:** `web/src/app/feedback/page.tsx` (`src/types/feedback.ts`).
- **Role Scope:**
  - `owner` & `tenant`: Subscribe to `feedback_threads` constrained by `buildingId == activeBuildingId` and `createdByUid == user.uid`. Can initiate new threads (`+ New Feedback / Issue` modal) in categories `future_issue`, `feedback`, `billing`, `general`.
  - `admin` & `manager`: Subscribe to all `feedback_threads` for `activeBuildingId`. Can toggle thread status between `open` and `resolved` (`Mark Resolved` / `Reopen`).
- **UI Contracts & Interactions:**
  - Responsive split-pane layout: left thread list (`All` / `Open` / `Resolved` chips, unread dot, category/status/flat pills, `lastMessageAt` client-side descending sort) + right chat stream (`messages` subcollection ordered ascending, smooth auto-scroll).
  - Opening a thread clears `unreadByAdmin` (Management) or `unreadByResident` (Resident).
  - Sending a message writes to `messages/{msgId}` and updates parent `lastMessage`, `lastMessageAt`, `lastSenderRole`, `unreadByAdmin`/`unreadByResident`, automatically reopening `resolved` threads when a resident follows up.
  - Composer supports `Enter` to send, `Shift+Enter` for newline.
- **Migration Notes (`W8`):** Replace `#007AFF` outgoing chat bubbles and unread dots with Organic Expressive `primary` (`#144227` light / `#A1D2AD` dark + `#07381E` on-primary text). Note that on `feedback/page.tsx` line 662, `text-white` without dark override on `#007AFF` bubbles must switch to `bg-primary text-on-primary` so dark-mode Mint bubbles keep crisp `#07381E` ink (`10.8:1` contrast).

---

## 2. Building Notices (`/notices`)

- **Component:** `web/src/app/notices/page.tsx`, state in `WorkspaceDataContext.tsx`.
- **Capabilities:** Urgent keyword auto-detection + `priority: "urgent" | "normal"`, `All` / `Urgent` / `Unread` filters, expandable notice body, localStorage read-state tracking (`bashacare_seen_notices_{uid}_{buildingId}`), bilingual **Read Aloud / Stop** button (`useWebSpeech`), Manager/Admin **Post Notice** drawer, and Admin-only notice deletion (`ConfirmModal`).
- **Migration Notes (`W8`):** Harmonize urgent notices with Warm Peach (`#FFE4D1` / `#4F2B16`) or restrained Error accents (avoid `#93000B` full-card flooding in Dark Mode) and add a minimum `48px` Listen button.

---

## 3. Member Administration & Onboarding

### 3.1 Member Directory, Join Requests & Invites (`/members`, `InviteMemberDrawer.tsx`)
- **Access:** Strictly `admin` and `manager` (residents redirect cleanly to `/dashboard`).
- **Capabilities:**
  - Role filter tabs (`All`, `Owner`, `Tenant`, `Manager`, `Admin`, `Pending`).
  - Merges pending documents from `join_requests` AND pending entries on `users` (`memberships.{bId}.status == "pending"`).
  - Approve/Reject join requests; Admins can edit member roles/flats and invite `admin`/`manager`/`owner`/`tenant`, while Managers are scoped cleanly to `owner`/`tenant` (`InviteMemberDrawer` -> `/api/invite-member` supporting Email invite, Phone-only SMS OTP member creation, or existing-user multi-flat merge confirmation).

### 3.2 Flats Directory (`/flats`)
- **Access:** Redirects `tenant` to `/dashboard`; `owner` views only assigned `flatIds`; `manager` & `admin` create/edit flat records (`ownerName`, `ownerPhone` validated via `phoneValidation.ts`, `tenantName`, `tenantPhone`, `tenantMoveInDate`).
- **Migration Gap:** `flats/page.tsx` still uses legacy `bg-white`, `bg-slate-50`, and `sky-*`/`blue-*` styling lacking full Dark Mode parity.

### 3.3 Onboarding & Workspace Enrollment (`/onboarding`)
- **Option A (`Register New Apartment`):** Generates `BSH-XXXX` apartment code (UI shows editable threshold inputs for `majorRepairThreshold` & `pettyCashCap` as building setup metadata), assigns `admin` + `isFoundingOwner: true`.
- **Option B (`Join Existing Apartment`):** Searches `buildings` by `apartmentCode`, submits `join_requests` + pending `users/{uid}.memberships.{bId}` with `owner` or `tenant` (`tenantMoveInDate`).
- **Migration Gap:** Uses `Navbar.tsx` and pre-Phase-2 light-only Slate/Sky Tailwind classes.

---

## 4. Settings, Account Controls & Audit Trail

- **Settings (`/settings`, `AccountModals.tsx`, `AdminUtilitiesAccordion.tsx`):**
  - Inset-grouped settings cards for Account (`EditProfileModal` validating BD 11-digit phones, `ChangePasswordModal` with reauthentication), Active Building Switcher, Display & Accessibility (`Light/Dark`, `EN/বাংলা`, `Text Size`, Speech Voice & Rate preview), Sign Out modal, and Admin-only `AdminUtilitiesAccordion` (`seedDhakaDemoData` / `clearDhakaDemoData` — demo data helper, **requires visible warning/preserve safeguards in Admin tools**).
- **Audit Trail Status:** Server routes (`/api/tickets/close-gate`, `/api/tickets/verify-receipt`, `digest_logs`) record immutable audit attribution (`closureMethod`, `overrideReason`, `closedBy`, `receiptVerifiedByUid`, `verifiedByUid`) on Firestore documents. The `tickets/{id}/audit_logs` subcollection exists in `firestore.rules` (written by `/api/tickets/close-gate` / Android), while Web displays closure & verification audit stamps inline inside `TicketDrawer.tsx` and `ledger/page.tsx`.
