# W0.06 — Repair Workflow Audit

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Status:** Verified against `TicketsView.tsx`, `CreateTicketModal.tsx`, `TicketDrawer.tsx`, `constants.ts`, `domainMath.ts`, `exportUtils.ts`, and `firebase/firestore.rules`.

---

## 1. Inspected Components & Lifecycle State Machine

- **List & Filter Surface:** `web/src/components/TicketsView.tsx` (status filters: `all`, `open`, `awaiting_approval`, `in_progress`, `awaiting_verification`, `completed`, `unverified_receipts`; category filters: `ALL`, `Plumbing`, `Electrical`, `Lift`, `General`; text search + CSV/Excel/PDF ledger export).
- **Creation Surface:** `web/src/components/CreateTicketModal.tsx` (8 Dhaka presets, voice input via `useSpeechInput`, category selector, `Flat Private` vs `Common Area` scope, multi-flat select, optional inter-flat leak toggle, preferred time slot).
- **Detail & Execution Surface:** `web/src/components/TicketDrawer.tsx` (2,185 lines — live Firestore ticket subscription, vendor assignment, cost estimation, `> ৳2,000` approval, 3-bucket photo upload/lightbox, `Mark Work Done`, Dual-Gate OTP closure + `Admin Override Close`, Receipt Audit, PDF receipt download & print).

### Canonical `TicketStatus` Values (`web/src/lib/constants.ts`)

`open` -> `awaiting_approval` / `pending_approval` -> `in_progress` -> `work_done` / `awaiting_verification` -> `completed` / `closed` (with `isLocked: true`), plus `rejected`.

**Lifecycle Stepper Gap:** `TicketDrawer.tsx` currently collapses `in_progress`, `awaiting_verification`, and `work_done` into step 2 of 4 (`["Reported", "Approved", "Working", "Locked"]`). Android Organic Expressive v2.0 defines a **5-stage stepper** (`Open -> Approved -> Working -> Work Done -> Closed`). Mapping `work_done`/`awaiting_verification` to its own explicit stage preserves exact backend statuses while clarifying progress for older residents.

---

## 2. Preserved Governance & Financial Rules

| Rule / Constraint | Authoritative Constant / Enforcement |
|---|---|
| `> ৳2,000` Approval Gate | `APPROVAL_THRESHOLD_BDT = 2000`; estimates exceeding ৳2,000 move to `awaiting_approval` requiring Owner (for private flat) or Admin approval, unless Manager triggers `isEmergencyOverride: true` with non-empty `emergencyReason`. |
| `<= ৳500` Petty Cash Cap | `PETTY_CASH_CAP_BDT = 500`; applies strictly to `pettyCashCost` (never to `totalCost`). Enforced client-side (`isPettyCashWithinCap`) and in `firebase/firestore.rules`. |
| Photo Caps (`3 / 2 / 2`) | `MAX_ISSUE_PHOTOS_PER_TICKET = 3` (`issuePhotoUrls` + `photoUrls`), `MAX_PROOF_PHOTOS_PER_TICKET = 2` (`proofPhotoUrls`), `MAX_RECEIPT_PHOTOS_PER_TICKET = 2` (`receiptPhotoUrls` + legacy `receiptPhotoUrl`). Total cap `7`. |
| Dual-Gate Ticket Closure | `/api/tickets/close-gate`: Manager `mark_work_done` sets `status: "work_done"`; `verify_otp` requires valid 4-digit `completionOtp` **and** at least 1 receipt photo when `totalCost > 0`; `admin_override` requires `isAdmin` + non-empty `overrideReason`. Permanent lock sets `isLocked: true`, `status: "completed"`. |
| Receipt Audit Separation | `/api/tickets/verify-receipt`: Admin (any ticket) or Owner/Tenant (own flat / common) verifies uploaded receipts (`receiptVerificationStatus = "verified"`). **Manager is strictly blocked** from self-verifying receipts. |
| OTP Visibility Restriction | Web UI hides `completionOtp` from `manager` (`!isManager`). **Security gap audited in W0.11:** Firestore client `tickets` rule returns full ticket doc fields if queried via SDK. |
| Tenant Move-In Privacy | `WorkspaceDataContext` applies `filterTicketsForTenantPrivacy`: Tenants see `scope === "common"` tickets plus own flat tickets where `createdAt >= tenantMoveInMs`. |
| Locked Ticket Immutability | When `isLocked === true` or `status in ["completed", "closed"]`, Firestore rules and `TicketDrawer` block all cost edits, status changes, and photo uploads/removals. |

---

## 3. Mapping to Android Stitch Repair Designs (`12` References) vs. Web Scope

| Stitch Reference | Web Equivalent & Required Adaptation |
|---|---|
| `01_my_repairs_standard` & `09_my_repairs_easy_view` & `11_my_repairs_dark_mode` | `TicketsView.tsx` — Retain Manager/Admin KPI summary & category filters on Web; adopt Organic Expressive `20px` cards, 5-stage progress pill, clear `Open / Work Done / Locked` multi-modal badges, and 72px primary CTA in Easy View for Residents. |
| `02_report_a_problem` & `03_photo_attachment` & `04_submission_confirmation` | `CreateTicketModal.tsx` — Currently omits issue photo picker at initial creation (`TicketDrawer` opens immediately after create to add photos, unlike Android's inline 3-photo upload in `CreateTicketScreen`). Documented for parity decision in W12 plan; preserve Dhaka presets + Bangla voice dictation (`useSpeechInput`). |
| `05_repair_details`, `06_review_completed_repair`, `07_repair_confirmation_code`, `08_closed_repair`, `10_repair_details` | `TicketDrawer.tsx` — Decompose dense 2,185-line drawer UI cleanly during `W5` / `W9` into distinct Resident Detail Card (5-stage stepper, high-contrast 4-digit OTP box, receipt verification CTA, locked banner) vs. Manager/Admin Execution Controls (vendor/cost form, `Mark Work Done`, `Admin Override Close`), keeping all handlers intact. |
| `12_repair_system_states` | Unified empty, loading skeleton, offline warning, and error retry cards (`EmptyStateCard` equivalent). |

### Web-Only Features Outside Android Repair Stitch Exports
- Excel & PDF ledger export buttons directly on `TicketsView.tsx`.
- Single-ticket PDF receipt download (`downloadSingleTicketReceiptPdf`) and print receipt (`window.print()`) in `TicketDrawer.tsx`.
- `Unverified Receipts` status filter pill (`unverified_receipts`).
- Inter-flat leak flag (`isInterFlat`) & Manager `Admin Override` / emergency override workflows.
