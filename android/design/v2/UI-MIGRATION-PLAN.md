# BashaCare — Organic Expressive v2.0 UI Migration Master Plan

## 1. Executive Summary
This document defines the comprehensive UI/UX migration plan for BashaCare (`com.imono.bashacare`), a residential management Android application targeting senior citizens in Bangladesh. 

The application is migrating from its current Native Utilitarian design language to the approved **Organic Expressive Design System v2.0**. This is a strictly controlled UI/UX migration that preserves all existing Kotlin architecture, MVVM ViewModels, Room offline persistence, WorkManager background jobs, Firebase Auth/Firestore rules, ZendSMS OTP integration, and bKash tokenized checkout backend payment logic.

The design specification is backed by 28 approved Google Stitch HTML reference screens across Resident Home, Resident Repairs, and Billing & Payments workflows.

---

## 2. Current Architecture Inventory
- **Application ID:** `com.imono.bashacare` (Single `:app` subproject module)
- **Compile / Target SDK:** 35 (Android 15), Min SDK 26 (Android 8.0)
- **Build Infrastructure:** AGP 9.4.1, Kotlin 2.1.10, KSP 2.1.10-1.0.30
- **UI Stack:** Jetpack Compose BOM `2025.02.00` with Material 3, Navigation Compose `2.8.7`, Coil `2.7.0`
- **Architecture Pattern:** MVVM with a centralized `MainViewModel` (2,371 lines) and 8 repositories (`AuthRepository`, `AccountingRepository`, `TicketRepository`, `TicketMediaRepository`, `BuildingRepository`, `NoticeRepository`, `FeedbackRepository`, `InviteRepository`)
- **Offline & Storage Stack:** Room SQLite (`AppDatabase` v6, `CacheDao`, `PendingSyncDao`), WorkManager (`SyncWorker`, `MediaClosureSyncWorker`), `PendingMediaQueue`
- **Theme Baseline:** `BashaCareTheme`, `AppThemeState` (SharedPreferences `bashacare_mac_prefs`), `LocalEasyMode`, `LocalBashaCareColors`, `LocalDensity` (1.8x font scale cap)

Detailed Audit Document: [01-architecture-inventory.md](file:///Users/monowarhusain/Development/BashaCare/android/design/v2/audit/01-architecture-inventory.md)

---

## 3. Existing UI and Navigation Inventory
The application uses Jetpack Navigation Compose (`NavHost`) with 23 registered routes and top-level tab navigation (`navigateToTab`):
- **Tab 0 (Home):** `"resident_home"` / `"manager_home"`
- **Tab 1 (Repairs):** `"resident_repairs"` / `"manager_repairs"`
- **Tab 2 (Billing):** `"bills_ledger"`
- **Tab 3 (Settings):** `"settings"`
- **Authentication & Setup Routes:** `"login"`, `"register"`, `"verify_email"`, `"onboarding"`, `"complete_profile"`, `"pending_approval"`
- **Workflow Routes:** `"create_ticket"`, `"log_proxy_ticket"`, `"ticket_detail/{ticketId}"`, `"complete_job/{ticketId}"`, `"receipt/{ticketId}"`, `"service_billing"`, `"operations"`, `"notices"`, `"member_requests"`, `"feedback_list"`, `"feedback_chat/{threadId}"`
- **Admin Overlays:** `ResidentsDirectoryScreen`, `BuildingSettingsScreen`

Detailed Audit Document: [02-screen-navigation-inventory.md](file:///Users/monowarhusain/Development/BashaCare/android/design/v2/audit/02-screen-navigation-inventory.md)

---

## 4. Complete Stitch-to-Compose Mapping

### 4.1 Resident Home (4 References)
- `organic_expressive_standard_view/code.html` -> `ResidentTileHubScreen` (Standard Light View)
- `organic_expressive_easy_view/code.html` -> `ResidentTileHubScreen` (Easy View 72dp targets)
- `organic_expressive_bangla/code.html` -> `ResidentTileHubScreen` (Bengali language view)
- `organic_expressive_dark_mode/code.html` -> `ResidentTileHubScreen` (Dark Warm `#15130E` view)

### 4.2 Repair Workflow (12 References)
- `01_my_repairs_standard` -> `ResidentRepairsScreen` (Tab 1 list)
- `02_report_a_problem` -> `CreateTicketScreen` (Dhaka problem chips & voice input)
- `03_photo_attachment` -> `CreateTicketScreen` / `BashaCarePhotoAddSection` (Max 3/2/2 caps)
- `04_submission_confirmation` -> `CreateTicketScreen` / Confirmation Dialog (Online vs Offline sync banners)
- `05_repair_details` -> `TicketDetailResidentScreen` (5-stage lifecycle timeline)
- `06_review_completed_repair` -> `TicketDetailResidentScreen` (Job completion review & receipt verification)
- `07_repair_confirmation_code` -> `TicketDetailResidentScreen` / `DualGateClosurePanel` (4-digit OTP card)
- `08_closed_repair` -> `TicketDetailResidentScreen` (Locked ticket with Resident vs Admin Override closure badge)
- `09_my_repairs_easy_view` -> `ResidentRepairsScreen` (Easy View 72dp targets)
- `10_repair_details` -> `TicketDetailResidentScreen` (Variant state)
- `11_my_repairs_dark_mode` -> `ResidentRepairsScreen` (Dark theme)
- `12_repair_system_states` -> `EmptyStateCard` / State Cards (Empty, loading, offline sync, error)

### 4.3 Billing Workflow (12 References)
- `01_my_bills_standard` -> `BillsLedgerScreen` (Active service bills list)
- `02_bill_details` -> `BillDetailBottomSheet` (Itemized maintenance, water, elevator, generator, trash)
- `03_payment_options` -> `BillPaymentInfoSheet` (bKash Tokenized vs Manual Bank/Cash selection)
- `04_manual_payment_submission` -> `BillPaymentInfoSheet` (Manual transaction ID & receipt photo)
- `05_bkash_payment_initiation` -> `BillPaymentInfoSheet` (bKash initiation sheet with `#E2136E` pink CTA)
- `06_payment_verification` -> `PaymentVerificationDialog` (Real-time backend polling indicator)
- `07_payment_success` -> `PaymentSuccessDialog` (Digital receipt confirmation)
- `08_payment_history` -> `BillsLedgerScreen` (Paid bills history tab with PDF generator)
- `09_my_bills_easy_view` -> `BillsLedgerScreen` (Easy View 72dp targets)
- `10_my_bills` -> `BillsLedgerScreen` (Filtered view)
- `11_my_bills_dark_mode` -> `BillsLedgerScreen` (Dark theme)
- `12_billing_system_states` -> `EmptyStateCard` / System Cards (All Paid state, Overdue banner, Stale cache)

Detailed Audit Documents: [04-resident-home-mapping.md](file:///Users/monowarhusain/Development/BashaCare/android/design/v2/audit/04-resident-home-mapping.md), [05-repair-workflow-mapping.md](file:///Users/monowarhusain/Development/BashaCare/android/design/v2/audit/05-repair-workflow-mapping.md), [06-billing-workflow-mapping.md](file:///Users/monowarhusain/Development/BashaCare/android/design/v2/audit/06-billing-workflow-mapping.md)

---

## 5. Design Token Comparison Summary
- **Color Tokens:**
  - Light Primary: `#144227` (Forest Green), Primary Container: `#2D5A3D`, On-Primary Container: `#E8F5EB`
  - Light Secondary: `#2E543B` (Sage), Secondary Container: `#E4EDE5`
  - Light Tertiary: `#6E3211` (Peach), Tertiary Container: `#FFE4D1`
  - Canvas: `#FFF8F0` (Warm Ivory Light) / `#15130E` (Warm Dark OLED)
  - Card Surface: `#FFFFFF` (Light) / `#100E09` (Dark)
  - Brand Accent: `#E2136E` (bKash Pink)
- **Typography Tokens:**
  - Headlines: Hedvig Letters Sans (`display-lg` 36sp/44sp 700, `headline-lg` 26sp/34sp 400)
  - Titles & Body: Lato (`title-lg` 20sp/28sp 700, `body-lg` 18sp/27sp 400, `body-md` 17sp/25sp 400)
  - Numeric Display: Spline Sans Mono (`mono-tabular` 20sp/26sp 700 `tnum`)
  - Bangla Text: Noto Sans Bengali (`bangla-headline` 24sp/34sp 700, `bangla-body` 17sp/26sp 400)
- **Geometry & Touch Targets:**
  - `touch-min` = 48dp, `touch-primary` = 60dp, `touch-easy` = 72dp
  - Page margin = 20dp (`gutter-lg`), Section spacing = 24dp (`section`)
  - Card corner radius = 16dp (`DEFAULT`), Button radius = 16dp / Pill (`full`)

Detailed Audit Document: [03-design-system-gap-analysis.md](file:///Users/monowarhusain/Development/BashaCare/android/design/v2/audit/03-design-system-gap-analysis.md)

---

## 6. Reusable Component Inventory
Centralized in `com.imono.bashacare.ui.components.BashaCareDesignComponents.kt`:
- `BashaCareCard` (Standard 16dp radius, 1.5dp outline border, flat elevation)
- `BashaCarePrimaryButton` (60dp primary solid action CTA)
- `BashaCareSecondaryButton` (60dp outlined CTA)
- `BashaCareBkashButton` (60dp bKash brand pink `#E2136E` CTA)
- `BashaCareStatusBadge` (Multi-modal WCAG AA pill with text + icon + color)
- `BashaCareHeaderCard` (Top bar header with resident avatar, building name & TTS)
- `BashaCareSyncStatusPill` (Dynamic top bar sync status pill: `CheckCircle` vs `CloudUpload`)
- `RepairProgressTracker` (5-stage repair lifecycle stepper)
- `BashaCarePhotoAddSection` (Photo attachment grid with max 3/2/2 caps)
- `BillPaymentInfoSheet` (bKash & manual payment modal)
- `EmptyStateCard` (Standard empty/loading/error/offline state card)

Detailed Audit Document: [12-component-architecture.md](file:///Users/monowarhusain/Development/BashaCare/android/design/v2/audit/12-component-architecture.md)

---

## 7. Functional & Security Preservation Requirements

### 7.1 Security Preservation
1. **Firestore Authorization:** UI styling MUST NOT replace Firestore Security Rules.
2. **OTP Secrecy:** 4-digit repair completion OTP (`completionOtp`) MUST remain hidden from managers/mistris and MUST NEVER be read over TTS.
3. **Password Profile Lockout:** Users with `mustChangePassword == true` MUST be strictly blocked from home/ledger routes.

### 7.2 Financial & Payment Preservation
1. **Trusted Backend Verification:** Bill status `paid` MUST be driven strictly by server verification (`/api/bkash/execute-payment`), NEVER by client web view returns or animations.
2. **bKash Sandbox Isolation:** Sandbox payments MUST render explicit "Sandbox Test Payment" badges and MUST NEVER settle real production bills.
3. **Petty Cash BDT 500 Limit:** Petty cash disbursements are capped at BDT 500 without prior admin approval. Total repair cost has no 500 taka limit.
4. **Immutable Ticket Locking:** Closed tickets are permanently locked against edits, photo deletion, or status modification.

Detailed Audit Documents: [07-authentication-security-audit.md](file:///Users/monowarhusain/Development/BashaCare/android/design/v2/audit/07-authentication-security-audit.md), [09-repair-integrity-audit.md](file:///Users/monowarhusain/Development/BashaCare/android/design/v2/audit/09-repair-integrity-audit.md), [10-payment-integrity-audit.md](file:///Users/monowarhusain/Development/BashaCare/android/design/v2/audit/10-payment-integrity-audit.md)

---

## 8. File-Level Implementation Roadmap

```mermaid
graph TD
    Phase1[Phase 1: Organic Expressive Theme Tokens] --> Phase2[Phase 2: Reusable Compose Components]
    Phase2 --> Phase3[Phase 3: Resident Home Redesign]
    Phase3 --> Phase4[Phase 4: Resident Repair Workflow]
    Phase4 --> Phase5[Phase 5: Billing and Payments Workflow]
    Phase5 --> Phase6[Phase 6: Auth & Auxiliary Modules]
    Phase6 --> Phase7[Phase 7: Testing & Final Validation]
```

### Phase 1 — Organic Expressive Theme Tokens
- **Target Files:**
  - `ui/theme/Color.kt` (Introduce Forest Green, Sage, Peach, Warm Ivory, Warm Dark tokens)
  - `ui/theme/Type.kt` (Configure Hedvig Letters Sans, Lato, Spline Sans Mono, Noto Sans Bengali typography)
  - `ui/theme/Theme.kt` (Update `BashaCareTheme`, `bashacareLightColorScheme`, `bashacareDarkColorScheme`, geometry defaults)

### Phase 2 — Reusable Compose Components
- **Target Files:**
  - `ui/components/BashaCareDesignComponents.kt` (Update `BashaCareCard`, `BashaCarePrimaryButton` to 60dp, status badges, sync pills)
  - `ui/components/UtilitarianComponents.kt` (Deprecate legacy blue components in favor of centralized design components)

### Phase 3 — Resident Home Redesign
- **Target Files:**
  - `ui/screens/ResidentScreens.kt` (`ResidentTileHubScreen`, header card, due bill card, active repair progress card, quick action tiles)

### Phase 4 — Resident Repair Experience
- **Target Files:**
  - `ui/screens/ResidentScreens.kt` (`ResidentRepairsScreen`, `CreateTicketScreen`, `TicketDetailResidentScreen`)
  - `ui/components/TicketPhotoComponents.kt` & `BashaCarePhotoComponents.kt` (Photo picker grid)

### Phase 5 — Billing and Payments Workflow
- **Target Files:**
  - `ui/screens/BillsLedgerScreen.kt` (`BillsLedgerScreen`)
  - `ui/components/BillPaymentInfoSheet.kt` (`BillPaymentInfoSheet`, bKash payment initiation, manual submission)
  - `ui/screens/ReceiptScreen.kt` (`ReceiptScreen`)

### Phase 6 — Auth & Remaining Auxiliary Modules
- **Target Files:**
  - `ui/screens/AuthScreens.kt` (`LoginScreen`, `RegisterScreen`, `VerifyEmailScreen`)
  - `ui/screens/OnboardingScreens.kt` (`OnboardingScreen`, `PendingApprovalScreen`)
  - `ui/screens/AccountTabScreen.kt` (`SettingsScreen`)
  - `ui/screens/FeedbackScreens.kt` (`FeedbackListScreen`, `FeedbackChatScreen`)

### Phase 7 — Testing, Accessibility & Final Validation
- **Target Files:**
  - Unit test suite (`app/src/test/java/com/imono/bashacare/`)
  - Verification of TalkBack accessibility, 1.8x font scaling, offline sync, and bKash sandbox verification

---

## 9. Granular Task Breakdown (Phases 1 - 7)

- **Phase 1 Tasks:**
  - Task 1.1: Implement Organic Expressive light & dark color tokens in `Color.kt`.
  - Task 1.2: Implement Hedvig Letters Sans, Lato, Spline Sans Mono, and Noto Sans Bengali font scales in `Type.kt`.
  - Task 1.3: Update `BashaCareTheme` color schemes, density scaling, and geometry defaults in `Theme.kt`.
- **Phase 2 Tasks:**
  - Task 2.1: Update `BashaCareCard` with 16dp radius, 1.5dp outline, and Warm Ivory / Warm Dark surfaces.
  - Task 2.2: Implement 60dp `BashaCarePrimaryButton`, `BashaCareSecondaryButton`, and `BashaCareBkashButton` (`#E2136E`).
  - Task 2.3: Implement multi-modal `BashaCareStatusBadge` and dynamic `BashaCareSyncStatusPill`.
- **Phase 3 Tasks:**
  - Task 3.1: Redesign `HomeHeaderCard` with Organic Expressive warm background, resident flat info, and TTS speech button.
  - Task 3.2: Redesign Monthly Bill Summary card with Spline Sans Mono tabular amounts and bKash CTA.
  - Task 3.3: Redesign Active Repair Progress card with 5-stage lifecycle tracker.
  - Task 3.4: Redesign Quick Action tiles for Report Problem, My Bills, Notices, and Care Chat.
- **Phase 4 Tasks:**
  - Task 4.1: Redesign `ResidentRepairsScreen` ticket list with filter tabs and status pills.
  - Task 4.2: Redesign `CreateTicketScreen` with Dhaka problem chips, voice input, and 3-photo attachment grid.
  - Task 4.3: Redesign `TicketDetailResidentScreen` with 5-stage timeline, receipt verification, 4-digit OTP card, and closed ticket audit badge.
- **Phase 5 Tasks:**
  - Task 5.1: Redesign `BillsLedgerScreen` with active bills list, paid history tab, and PDF receipt download.
  - Task 5.2: Redesign `BillPaymentInfoSheet` with bKash tokenized initiation, manual bank/cash submission, and real-time backend verification dialog.
- **Phase 6 Tasks:**
  - Task 6.1: Redesign `LoginScreen`, `RegisterScreen`, and `VerifyEmailScreen` with Organic Expressive inputs and 60dp buttons.
  - Task 6.2: Redesign `OnboardingScreen`, `SettingsScreen`, and `FeedbackScreens`.
- **Phase 7 Tasks:**
  - Task 7.1: Run `gradle_build("test")` unit test suite to verify zero regressions.
  - Task 7.2: Perform TalkBack accessibility audit and verify 1.8x font scaling on physical devices.
  - Task 7.3: Perform Airplane mode offline sync verification and bKash sandbox verification.

---

## 10. Recommended Phase 1 Scope & Immediate Next Step
- **Recommended Phase 1 Scope:** Phase 1 — Organic Expressive Theme Tokens (`Color.kt`, `Type.kt`, `Theme.kt`).
- **Immediate Next Step:** Once this Phase 0 Migration Plan is reviewed and approved by the user, transition to Phase 1 implementation.
