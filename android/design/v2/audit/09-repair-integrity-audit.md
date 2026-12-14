# 09 — Repair Lifecycle and Financial Integrity Audit

## 1. Ticket Lifecycle & Transition Enforcement
- **Backend Lifecycle (`TicketRepository.kt` & `Ticket.kt`):**
  1. `open` — Newly created ticket.
  2. `in_progress` / `assigned` — Manager/Admin approved and assigned mistri.
  3. `work_done` / `awaiting_verification` — Mistri completed work; uploaded receipt.
  4. `closed` — Resident verified via 4-digit OTP OR Admin executed authorized override.

---

## 2. Confirmation Code & Admin Override Rules
- **4-Digit Resident Completion Code (`completionOtp`):**
  - Generated securely when ticket is created.
  - Visible ONLY on authorized resident ticket detail views (hidden from manager accounts and never rendered on resident home dashboard).
  - Intentional "Listen to Code" playback is preserved for authorized residents (never included in general audio summaries).
  - Required to confirm closure in `DualGateClosurePanel`.
- **Admin Override Closure:**
  - Building Admins can bypass OTP closure if resident is absent or unresponsive.
  - Closed tickets MUST explicitly display closure type audit badge:
    - `"Closed by Resident Verification (OTP)"`
    - `"Closed by Admin Override (Manager/Admin: User Name)"`

---

## 3. Financial Rules & Receipt Enforcement
- **Petty Cash Limit (BDT 500):** Petty cash disbursements without prior admin approval are capped at BDT 500. Total repair costs can exceed BDT 500, but require admin approval and itemized receipts. (Corrects prototype 06 mislabel).
- **Mandatory Receipt Photo:** When logging job completion with parts/labor expenses, uploading a receipt photo is strictly mandatory (`TicketPhotoComponents.kt`).
- **Immutable Ticket Locking:** Tickets marked as `closed` are permanently locked. Modifying status, deleting photos, or editing amounts is prohibited in the UI.
