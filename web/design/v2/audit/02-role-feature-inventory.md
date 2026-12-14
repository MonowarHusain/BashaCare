# W0.03 — Role-Based Feature Inventory & Permission Matrix

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Status:** Verified against `web/src/lib/rbac.ts`, `web/src/app/**`, `web/src/components/**`, and `firebase/firestore.rules`.

---

## 1. Role Normalization Source (`web/src/lib/rbac.ts`)

`getRoleFlags(role, isFoundingOwner)` resolves every authenticated user within `activeMembership` into one of four canonical roles:

1. **`admin`** (`role === "admin"` OR `isFoundingOwner === true`)
2. **`manager`** (`role === "manager"` and not founding owner)
3. **`owner`** (`role === "owner"` and not admin/manager)
4. **`tenant`** (default fallback for `role === "tenant"` or unrecognized non-privileged roles)

Both `admin` and `manager` satisfy `isManagerOrAdmin === true`.

---

## 2. Route & Module Permission Matrix

| Route / Feature | Owner | Tenant | Manager | Admin | Enforcement Mechanism |
|---|---|---|---|---|---|
| `/dashboard` | Resident Hub + own/common repairs + bill summary + own flat OTP | Resident Hub + common & post-move-in own flat repairs + bill summary + own flat OTP | Executive Ops Dashboard + building-wide queue (NO `completionOtp`) | Executive Ops Dashboard + building-wide queue + OTP fallback visibility | Client route checks role (`DashboardView`, `AppleHealthSummary`) |
| `/tickets` (View) | Own assigned flats + `common` area tickets | `common` + own assigned flat **created at/after `tenantMoveInDate`** | All building tickets (NO `completionOtp`) | All building tickets | `WorkspaceDataContext` (`filterTicketsForTenantPrivacy`) + `TicketDrawer` |
| `/tickets` (Create) | Raise ticket for own flat(s) or Common Area (max 3 issue photos) | Raise ticket for own flat(s) or Common Area (max 3 issue photos) | Raise proxy ticket for any flat or Common Area | Raise ticket for any flat or Common Area | Firestore `tickets` `allow create` (`isApprovedMember`) |
| `/tickets` (`> ৳2,000` Approval) | Approve/Reject own flat estimates `> ৳2,000` | Blocked (cannot approve `> ৳2,000` spend) | Blocked (must await approval unless `isEmergencyOverride` with reason) | Approve/Reject any flat or Common Area estimates | `TicketDrawer` + Firestore `canMemberUpdateTicket` / `canManagerUpdateTicket` |
| `/tickets` (`Work Done` & Closure) | Enter 4-digit `completionOtp` in `TicketDrawer` (`close-gate`) | Enter 4-digit `completionOtp` in `TicketDrawer` (`close-gate`) | `Mark Work Done` + upload proof (max 2) & receipt (max 2, required if `cost > 0`) + enter resident OTP (`close-gate`); **blocked** from reading OTP & `admin_override` | All Manager actions **plus** `Admin Override Close` (requires reason) | `/api/tickets/close-gate` + Firestore rules |
| `/tickets` (Receipt Audit) | Verify receipt on own flat tickets | Verify receipt on own flat tickets | **Strictly Blocked** | Verify receipt on any building ticket | `/api/tickets/verify-receipt` + `TicketDrawer` |
| `/billing` (View & Pay) | Own `flatIds` bills + Pay via bKash or Submit TrxID | Own `flatIds` bills + Pay via bKash or Submit TrxID | All flats bills + Pay + Generate Bills + Record Cash + Verify TrxID | All flats bills + Generate/Edit/Delete unpaid + Verify TrxID | `billing/page.tsx` + `/api/verify-bill-payment` + `/api/bkash/create` |
| `/operations` | Read Diesel, Payroll & Maintenance Schedules | **Maintenance Schedules read-only** (`building_expenses` blocked) | Log Diesel, Log/Copy Payroll, Create/Complete Schedules | All Manager ops + Delete Expenses & Schedules | `operations/page.tsx` + Firestore `building_expenses` rule |
| `/notices` | Read + Read Aloud + mark read | Read + Read Aloud + mark read | Read + Post/Edit Notice | Read + Post/Edit + **Delete Notice** | `notices/page.tsx` + Firestore `notices` rule |
| `/feedback` | Start `+ New Feedback / Issue` + read/reply own threads | Start `+ New Feedback / Issue` + read/reply own threads | Read all building threads + reply + **Mark Resolved / Reopen** | Read all building threads + reply + **Mark Resolved / Reopen** | `feedback/page.tsx` + Firestore `feedback_threads` rule |
| `/flats` | View own assigned flat(s) only | **Redirected to `/dashboard`** + nav hidden | View all + Create/Edit flat owner/tenant/move-in date | All Manager actions + Delete flat | `flats/page.tsx` + `AppShell.tsx` + Firestore `flats` rule |
| `/ledger` | `My Flat(s)` + read-only `Common Fund` + Export | **Redirected to `/dashboard`** + nav hidden | `All`/`Flats`/`Common`/`Petty`/`Adjustments` + Cashflow + Export | Full tabs + Cashflow + **Adjustment Notes** + **NRB Digest Email** (`/api/send-monthly-digest`) | `ledger/page.tsx` + `/api/send-monthly-digest` |
| `/members` | **Redirected to `/dashboard`** + nav hidden | **Redirected to `/dashboard`** + nav hidden | Approve/Reject Owner & Tenant + Invite Residents (`/api/invite-member`) + Merge Flats | Approve/Reject/Update all roles + Invite Staff/Residents + Manage roles | `members/page.tsx` + `/api/invite-member` + `firestore.rules` |
| `/settings` | Profile, Password, Building Switch, Theme/Lang/Scale/Voice | Profile, Password, Building Switch, Theme/Lang/Scale/Voice | Profile, Password, Building Switch, Theme/Lang/Scale/Voice | Same + **`AdminUtilitiesAccordion`** (Building edits, Seeders) | `settings/page.tsx` |

---

## 3. Target User Experience Profiles (Phase W1–W12 Design Differentiation)

1. **Resident Experience (`owner`, `tenant`):**
   - Centered around senior-citizen clarity (`17–18px` body text, `>= 48px` minimum targets, `60px` primary CTAs, `72px` Easy View CTAs, zero table clutter on primary views, prominent bKash / Listen / Report actions).
2. **Manager Operational Experience (`manager`):**
   - Optimized for fast triaging (`Tickets`, `Work Done` proof/receipt uploads, `Verify TrxID`, `Diesel Log`, `Feedback Inbox`, `Flat Assignments`), dense status filter pills, keyboard shortcuts, and clear lock/pending badges while enforcing OTP & Admin-Override separation.
3. **Admin Governance Experience (`admin`):**
   - Combines Manager operational oversight with financial controls (`CommitteeCashflowCard`, `AdjustmentNoteModal`, `NrbDigestModal`, Excel/PDF export tables, `GenerateBillsDrawer`, `/members`, `Admin Override Close`, and `AdminUtilitiesAccordion`), using high-readability responsive data tables on desktop and structured summary cards on mobile.

---

## 4. Capabilities to Strictly Preserve

- Multi-flat `flatIds` aggregation (`getAssignedFlats`) and flat filter pills on `/ledger` and `/billing`.
- Tenant privacy cutoff (`tenantMoveInDate` per `flats/{buildingId}_{flatId}`) on `/tickets`.
- Dual-gate ticket closure + non-blocking receipt audit + immutable `isLocked === true` enforcement.
- Server-only `mustChangePassword` redirect lock (`AuthContext` + page guards).
- All 14 serverless API endpoints under `/api/**` serving Web and Android simultaneously.
