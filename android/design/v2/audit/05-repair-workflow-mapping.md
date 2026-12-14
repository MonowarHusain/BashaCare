# 05 — Resident Repair Workflow Design Mapping

## 1. Inventory of Repair Workflow Design References (12 References)

| Stitch Reference | Target Composable | File Path | Functional Description & State |
|---|---|---|---|
| `01_my_repairs_standard` | `ResidentRepairsScreen` | `ui/screens/ResidentScreens.kt` | Standard repair list tab with category tabs & status filter pills |
| `02_report_a_problem` | `CreateTicketScreen` | `ui/screens/ResidentScreens.kt` | Problem report form with Dhaka problem chips & voice input |
| `03_photo_attachment` | `CreateTicketScreen` / `BashaCarePhotoAddSection` | `ui/components/BashaCarePhotoComponents.kt` | Photo attachment grid (camera/gallery picker, max 3 photos per bucket) |
| `04_submission_confirmation` | `CreateTicketScreen` / Confirmation Dialog | `ui/screens/ResidentScreens.kt` | Instant ticket creation confirmation (shows server sync or offline pending sync banner) |
| `05_repair_details` | `TicketDetailResidentScreen` | `ui/screens/ResidentScreens.kt` | Repair ticket details, status timeline, mistri assignment, photo gallery |
| `06_review_completed_repair` | `TicketDetailResidentScreen` | `ui/screens/ResidentScreens.kt` | Resident review of finished job, receipt breakdown & petty cash check |
| `07_repair_confirmation_code` | `TicketDetailResidentScreen` / `DualGateClosurePanel` | `ui/components/ResidentDialogs.kt` | 4-digit resident completion confirmation code (OTP) card |
| `08_closed_repair` | `TicketDetailResidentScreen` | `ui/screens/ResidentScreens.kt` | Permanently locked ticket view with closure audit (Resident vs Admin Override) |
| `09_my_repairs_easy_view` | `ResidentRepairsScreen` (Easy View) | `ui/screens/ResidentScreens.kt` | Senior Easy View repair list (72dp touch targets, simplified text) |
| `10_repair_details` | `TicketDetailResidentScreen` (Variant) | `ui/screens/ResidentScreens.kt` | Repair detail variant showing unverified receipt review state |
| `11_my_repairs_dark_mode` | `ResidentRepairsScreen` (Dark) | `ui/screens/ResidentScreens.kt` | OLED dark theme repair list (`#15130E` canvas) |
| `12_repair_system_states` | `EmptyStateCard` / System Cards | `ui/components/EmptyStateCard.kt` | Empty tickets list, loading skeleton, offline sync banner, sync error states |

---

## 2. Key Workflow Mechanics & Data Models

### 2.1 Ticket Status Lifecycle Mapping
The application supports a strict 5-stage backend lifecycle in `Ticket.kt`:
1. **Open (`open`):** Ticket reported by resident; awaiting manager/admin assignment.
2. **Approved (`in_progress` / `assigned`):** Manager assigned mistri/contractor.
3. **Working (`in_progress`):** Mistri performing repair work on site.
4. **Work Done (`awaiting_verification`):** Work completed; receipt uploaded; awaiting resident OTP verification.
5. **Closed (`closed`):** Resident verified with 4-digit OTP code or Admin executed authorized override.

---

### 2.2 Photo Pipeline & Attachment Caps
- **Attachment Grid:** Powered by `BashaCarePhotoAddSection` and `TicketPhotoComponents.kt`.
- **Photo Caps:** Maximum 3 photos for initial problem report (`problem_report`), 2 photos for work progress (`work_done`), 2 photos for receipts (`receipt`).
- **Compression & Offline Queue:** Images are compressed via `BashaCareImageCompressor.kt` and queued in `PendingMediaQueue` if offline. Background upload executed by `MediaClosureSyncWorker`.

---

## 3. Prototype Functional Corrections & Security Boundaries
1. **Petty Cash Limit vs Total Cost Label:** Prototype 06 mislabeled total repair cost with a BDT 500 limit. **Correction:** Total repair cost is unlimited; petty cash expense reimbursement limit is BDT 500 without prior admin approval.
2. **Confirmation Code Accessibility & Privacy:** The 4-digit completion code (`completionOtp`) is visible strictly to authorized resident ticket owners and building admins inside authorized detail views. Intentional "Listen to Code" playback is preserved for authorized residents. It MUST NEVER be exposed to manager or mistri accounts, rendered on the resident home dashboard, or included in general home audio summaries.
3. **Immutable Ticket Locking:** Once status is `closed`, the ticket becomes permanently immutable. No photo deletion, edits, or status changes are permitted in the UI.
4. **Offline vs Online Submission Distinction:** Upon ticket creation, the UI MUST distinguish between a server-confirmed submission (`isSynced == true`) and a locally queued offline ticket (`pendingSyncCount > 0`).
