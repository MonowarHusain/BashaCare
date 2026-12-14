# W0.1.02 — Repair-Code Privacy & Confirmation Workflow Audit

**Phase:** W0.1 — Security Boundary Verification and UI Migration Readiness
**Scope:** Cross-platform inspection of `completionOtp` display and speech narration across `web/` and read-only `android/`.
**Constraint:** Inspection and remediation planning only; zero edits to Android or Web source files.

---

## 1. Confirmed `completionOtp` Exposure Surfaces

### 1.1 Web Surfaces (`web/src/`)

| Component / Function | Current Behavior | Privacy / Policy Assessment |
|---|---|---|
| `AppleHealthSummary.tsx` (`handleReadSummary`, lines 225–227, 244–247) | Narrates `activeOtpTicket.completionOtp` inside the general Home `"Read Summary"` speech output (EN & বাংলা) | **Privacy Defect:** Violates policy prohibiting closure codes inside general Home summary audio; loudspeaker playback can expose codes nearby. |
| `AppleHealthSummary.tsx` (Active OTP Card, lines 370–424) | Renders full spaced 4-digit `completionOtp` directly on Resident Home (`!isManager`) + `"Listen to Code"` button | **Over-Exposure on Home:** Should display an actionable `"Ready to Confirm Repair"` CTA linking into `TicketDrawer` instead of rendering raw OTP digits directly on Home. |
| `DashboardView.tsx` (`Needs Attention`, lines 86–102, 312–317) | Renders `completionOtp` digits + copy button on the Dashboard attention row (`!isManager`) | **Over-Exposure on Home:** Replace inline OTP digits on Dashboard with `"Open & Confirm"` button opening `TicketDrawer`. |
| `TicketsView.tsx` (lines 325–355) | Shows `"OTP Ready"` pill badge only (`!isManager`), zero raw digits | **Compliant** |
| `TicketDrawer.tsx` (lines 329–334, 1621, 1658) | Displays `completionOtp` strictly for `!isManager && (isCommon ? isAdmin : isMyFlat)` with explicit `"Listen to Code"` (`speakOtp`) and Copy | **Authoritative Preserved Workflow** (note: paired with post-W0.1 server-side OTP separation in W0.1.01). |

### 1.2 Android Surfaces (Read-Only Cross-Check)

| File / Composable | Current Behavior | Privacy / Policy Assessment |
|---|---|---|
| `ResidentScreens.kt` (`ResidentTileHubScreen.summaryText`, lines 260–265) | General Home audio summary covers bill, repair count, and notice title — **excludes** `completionOtp` | **Compliant** (Web should match this). |
| `ResidentScreens.kt` (`ResidentTileHubScreen`, lines 249–251, 390–462) | Renders `otpReadyTicket` card with 4-digit code & `"Listen to Code"` directly on Home; `myTickets.find` matches `status == "awaiting_verification"` without excluding `common` scope for non-admin residents | **Home Display + Common-Scope Gap:** Review moving Home OTP digits to `TicketDetailResidentScreen` and guarding `!isCommon` for non-admin residents. |
| `ResidentScreens.kt` (`ResidentRepairsScreen` card & `TicketDetailResidentScreen`, lines 1314–1344, 2012–2165) | Repair list item (`showOtp`) & Ticket Detail screen display OTP digits with `"Listen to Code"` button (`!isPureManager`) | Detail view = **Preserved Workflow**; Repair list card optional reveal should be reviewed during Android Phase 4 follow-up. |
| `AdminFusedHomeScreen.kt` (lines 506–532) | Renders `myOtpTicket.completionOtp` + `"Listen to Code"` inside Home bill card | **Over-Exposure on Home** (same as Web Home card). |
| `ManagerScreens.kt` (lines 1236, 1609–1642) | Shows Common Area OTP strictly when `showCommonOtpForAdmin = callerIsAdmin` (`false` for Manager) | **UI-Compliant** (still depends on underlying Firestore document separation). |
| `MainViewModel.kt` (lines 658–664) | Triggers local notification containing plaintext `completionOtp` when ticket reaches `"awaiting_verification"` | **Lock-Screen Exposure Risk:** Recommend omitting plaintext digits from notification body (`"Your repair is ready to confirm — open BashaCare to view your code"`). |

---

## 2. Safe Cross-Platform Remediation Proposal (Preserving Authorized Flows)

1. **Keep Home Audio Strictly Summary-Only (`W4` Web):** Remove `completionOtp` from `AppleHealthSummary.handleReadSummary()` (matching Android `ResidentTileHubScreen.summaryText`).
2. **Replace Home OTP Digits with Contextual Action Cards (`W4` Web / Optional Android Follow-up):** On `AppleHealthSummary` and `DashboardView`, show `"Repair Ready for Confirmation — Flat X"` with a high-contrast `60px`/`72px` `"Verify Repair & View Code"` button that opens `TicketDrawer` directly.
3. **Preserve Full Senior OTP Tools Inside Ticket Detail (`W5` Web):** Inside `TicketDrawer.tsx` (and Android `TicketDetailResidentScreen`), preserve:
   - Large `Spline Sans Mono` tabular 4-digit display (`formatSpacedOtp`).
   - Explicit `"Listen to Code"` / `"Stop"` button (`speech.speakOtp`), strictly initiated by direct resident tap.
   - Copy action (`!isManager`) and server-verified OTP closure (`POST /api/tickets/close-gate`).
4. **Backend Code Isolation (Post-W0.1 Pre-Hardening Gate):** Move `completionOtp` storage out of client-readable `tickets/{ticketId}` documents into a server-only collection served by a role-authenticated API endpoint that rejects `manager` calls.
