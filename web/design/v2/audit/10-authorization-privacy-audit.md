# W0.11 — Authorization and Resident Privacy Audit

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Status:** Verified against `firebase/firestore.rules`, `web/src/lib/serverAuth.ts`, `web/src/app/api/**`, `web/src/context/WorkspaceDataContext.tsx`, and `web/src/components/**`.
**Constraint:** Inspection and documentation only — no code or rule changes executed in W0.

---

## 1. Verified Backend vs. Frontend Enforcement Matrix

| Domain / Secret / Capability | Frontend Restriction | Backend / Firestore Enforcement | Classification |
|---|---|---|---|
| **Manager `admin_override` ticket close** | UI hides override button for `!isAdmin` (`TicketDrawer.tsx`) | `/api/tickets/close-gate` returns `403 ADMIN_ONLY` (`!roleFlags.isAdmin`) | **Server-Enforced** |
| **Manager Receipt Verification** | `canVerifyReceipt` checks `!isManager` (`TicketDrawer.tsx`) | `/api/tickets/verify-receipt` enforces `requireBuildingRole(..., ["admin", "owner", "tenant"])` (`403 FORBIDDEN_ROLE`) | **Server-Enforced** |
| **Locked Ticket Immutability** | UI disables inputs & photo controls when `isFinalized` | `/api/tickets/close-gate` returns `409 TICKET_ALREADY_LOCKED`; `firestore.rules` blocks updates when `isLocked == true` or `status in ['closed', 'completed']` | **Server-Enforced** |
| **Approval Gate (`> ৳2,000`) & Petty Cash (`<= ৳500`)** | UI disables & shows warning | `firestore.rules` enforces `pettyCashCost <= 500` and `canManagerUpdateTicket` / `canMemberUpdateTicket` | **Server-Enforced** |
| **Private Feedback Chat Threads** | Residents query `createdByUid == user.uid` (`feedback/page.tsx`) | `firestore.rules` `canReadFeedbackThread` allows only `isBuildingManagerOrAdmin` or `createdByUid == request.auth.uid` | **Server-Enforced** |
| **`building_expenses` & `digest_logs`** | UI redirects/hides Ops Diesel/Payroll for `tenant`, Digest for non-`admin` | `firestore.rules` restricts `building_expenses` to `["admin","manager","owner"]` and `digest_logs` reads to `isBuildingAdmin` | **Server-Enforced** |
| **Monthly Service Bills Verification** | Residents only see `Submit TrxID` / `bKash` | `firestore.rules` blocks client writes to `status: "paid"` / `receiptNumber`; `/api/verify-bill-payment` requires `admin` or `manager` | **Server-Enforced** |
| **Manager Hiding `completionOtp`** | `TicketDrawer.tsx` (`!isManager`), `DashboardView.tsx`, `TicketsView.tsx`, `AppleHealthSummary.tsx` | **NOT server-protected for Firestore reads:** `completionOtp` lives on `tickets/{ticketId}`, and `firestore.rules` line 362 allows `isApprovedMember` to read full `tickets` documents | **CRITICAL GAP (Frontend-Only Read Restriction)** |
| **Flat Isolation on `service_bills`** | `billing/page.tsx` & `AppleHealthSummary.tsx` filter `assignedFlats` in React | `firestore.rules` line 486 allows `isApprovedMember` to read **all** building `service_bills`, and client queries do not constrain `where("flatNumber", "in", ...)` | **HIGH GAP (Frontend-Only Read Filtering)** |
| **Tenant Cutoff & Flat Ticket Isolation** | `WorkspaceDataContext.tsx` filters `rawTickets` via `filterTicketsForTenantPrivacy` | `firestore.rules` line 362 allows any `isApprovedMember` to read **all** `tickets` in the building regardless of flat or `tenantMoveInDate` | **HIGH GAP (Frontend-Only Read Filtering)** |
| **`mustChangePassword` Lockout** | Client Auth guards redirect to `/complete-profile` | Firestore rules do not inspect `mustChangePassword` on collection reads/writes | **Frontend-Only Gate** |

---

## 2. Deep Dive: Can Managers Retrieve `completionOtp`?

1. **API Responses (`/api/tickets/close-gate`, `/api/tickets/verify-receipt`):**
   - **Verified Safe:** `close-gate/route.ts` reads `ticket.completionOtp` server-side at lines 401 & 441 solely to compare against `body.otp`, and never includes `completionOtp` in its JSON response.
2. **Firestore Client Reads (`tickets/{ticketId}`):**
   - **Confirmed Exposure Vector:** `CreateTicketModal.tsx` (line 258) and `seedDemoData.ts` store `completionOtp` directly as a plaintext field on `tickets/{ticketId}`.
   - Firestore Security Rules validate document access atomically and **cannot omit fields** on document `get` / `list`. Since `firestore.rules` line 362 states `allow read: if isApprovedMember(resource.data.buildingId);` and `WorkspaceDataContext.tsx` (lines 211–221) subscribes to all building `tickets` via `mapFirestoreTicket` (which copies `completionOtp` onto `rawTickets` and `visibleTickets` at `exportUtils.ts:177`), **any Manager inspecting browser DevTools, network payloads, or client Firestore cache can read every flat's `completionOtp`**.
   - **Post-W0 Remediation Note (Out of Scope for W0):** Long-term security requires moving `completionOtp` into an Admin-SDK-only collection (e.g., `ticket_secrets/{ticketId}` readable via a role-checked `/api/tickets/otp` endpoint excluding `manager`) rather than storing it on `tickets/{ticketId}`.

---

## 3. Home Dashboard OTP & Audio Summary Finding (Web vs. Android Parity)

- Android Phase 3 (`DESIGN.md` line 134) explicitly prohibits rendering `completionOtp` on Resident Home or speaking `completionOtp` inside general Home audio summaries to prevent accidental shoulder-surfing / loudspeaker disclosure.
- On Web currently, `AppleHealthSummary.tsx` (lines 225–227, 244–247, 392) **both renders `activeOtpTicket.completionOtp` directly on Resident Home and speaks it in `handleReadSummary()`**, and `DashboardView.tsx` (line 312) displays it in the `Needs Attention` list.
- During `W4` (Resident Home redesign), Home cards and general summary audio should route residents to Ticket Detail (`TicketDrawer` / `/tickets`) for intentional OTP reveal + `"Listen to Code"` playback, aligning with Android's privacy posture.

---

## 4. Safe Migration Boundaries for `W1`–`W12`

- Preserve `filterTicketsForTenantPrivacy` and `!isManager` OTP gating across every redesigned view.
- Do not introduce client queries that expose `service_bills` across flats in Resident views; keep `assignedFlats` filtering intact and prepare for post-migration server scoping.
- Never display `completionOtp` in `CommandPalette` search results, URLs, `localStorage`, or Home audio summaries.
