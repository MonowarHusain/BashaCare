# BashaCare Android Feature Inventory & System Architecture Documentation

**Target Module:** `android/` (`com.imono.bashacare`)  
**Target SDK:** 35 (Android 15) | **Min SDK:** 26 (Android 8.0)  
**Architecture:** Jetpack Compose, MVI/MVVM ViewModel, Kotlin Coroutines, Flow, Room SQLite, WorkManager, Firebase Auth & Firestore  
**Documentation Purpose:** CSE 489 Final Submission & Video Walkthrough Reference  
**Build & Verification Status:** **PASSED** (0 Build Errors, 43 Passed Unit Tests, 0 Failed Tests)

---

## 1. Implemented Android Features (Grouped by Role & Module)

### A. Auth & Recovery
- **Phone + Password Primary Authentication:** Direct 11-digit mobile phone and password login via POST `/api/auth/phone-login` returning Firebase custom tokens (`signInWithCustomToken`).
- **Email + Password Authentication:** Traditional email/username sign-in and registration with full input validation and duplicate username check.
- **ZendSMS Purpose-Based OTP Flow:** Purpose-scoped 6-digit SMS OTP sending and verification (`activate`, `reset_password`, `emergency_login`) via POST `/api/auth/sms-otp/send` and `/api/auth/sms-otp/verify`.
- **Zero-Permission SMS User Consent API:** 1-tap SMS OTP autofill via `SmsRetriever.getClient(context).startSmsUserConsent(null)` (zero SMS permission required).
- **Password Reset & Verification:** Email password reset link dispatch and email verification gating.
- **Multi-Building Onboarding:** Apartment creation (generating 8-char apartment code e.g. `BSH-4821`) or joining existing apartment via code with manager approval gating.

### B. Senior Accessibility & UX Standards
- **Bilingual EN / Bangla Localization:** 100% complete string mapping in `Strings.kt` with runtime `AppLanguageState` toggle chip (`EN / বাং`) accessible from top bar.
- **Dynamic Font Scaling:** `LocalTextScale` support (`A-` 0.85x, `A` 1.0x, `A+` 1.15x) updating all typography across screens dynamically.
- **Easy View Mode:** `LocalEasyMode` toggle boosting primary touch targets to minimum `68.dp` height and increasing body font sizes for senior citizens.
- **Theme-Aware Dark/Light Mode:** `AppThemeState` palette engine supporting OLED Dark (`#0B0B0D` canvas, `#16181D` card) and Light (`#FBFBFD` canvas, `#FFFFFF` card) with zero hardcoded light-only colors.
- **Offline Text-to-Speech (TTS) "Listen to Code":** `SpeechHelper.kt` with automatic fallback to Google TTS engine for reading completion OTPs and building summary digests out loud in English or Bangla.
- **Instant Top Progress Bar:** `BashaCareTopProgressBar` with 3.dp `LinearProgressIndicator` docked at the top bar bottom edge during background network/Firestore requests.
- **Low-Contrast Gentle Pulse Skeletons:** `BashaCareScreenSkeleton` and `rememberGentlePulseColor()` (1100ms smooth pulse between 0.35f and 0.75f alpha) eliminating empty-screen flicker.
- **Tactile Haptic Feedback:** `LocalHapticFeedback` triggering subtle tactile clicks (`TextHandleMove` / `LongPress`) on bottom bar navigation, drawer selection, and primary buttons.
- **Branded `iMono` Attribution:** `IMonoAttribution.kt` rendering trimmed `ic_imono_logo.png` tinted with `MaterialTheme.colorScheme.onSurface` and opening `https://imono.pro.bd` safely in `try/catch`.

### C. Role-Based Workflows & RBAC Matrix
- **Admin Role:**
  - `AdminFusedHomeScreen`: Building KPI summary, tabular `৳` cashflow overview, 2x2 Quick-Action Hub, conditional `My Flat` status card, priority `Needs Attention` queue, active `Building Notice` banner.
  - Interactive Admin Controls: Ticket stage selector (`Reported`, `Approved`, `Working`, `Work Done`), inline `৳` repair cost editor, receipt `Verify`/`Flag` auditor, flat monthly bill `Mark Paid` (`bKash`/`Nagad`/`Cash`/`Bank`) / `Undo`, `+ Record Common Expense`, `ResidentsDirectoryScreen` (search, role filter, member approve/edit/remove), `BuildingSettingsScreen` (monthly charge, due day, payment instructions, building notice banner), NRB Monthly Email Digest generator.
- **Manager Role:**
  - `ManagerHomeScreen` / `ManagerTileHubScreen`: Focuses on repair execution, vendor assignment, job completion cost entry (parts, labor, petty cash cap <= ৳500), payment source (`petty_cash` / `committee_fund`), charge target (`flat` / `common_fund`).
  - **Strict RBAC Restrictions:** Managers are strictly denied access to `completionOtp`, `Listen to Code`, `Verify Receipt` button, `Admin Override Close`, `Residents & Flats`, `Building Settings`, and `Admin Billing Controls`.
- **Owner & Tenant Roles:**
  - `RaiseTicketScreen`: Issue reporting for flat or common areas, category choice (`Plumbing`, `Electrical`, `Door/Lock`, `Lift`, `Other`), slot preference (`9AM-12PM`, `12PM-5PM`, `5PM-9PM`), voice problem description, photo attachments.
  - Major Repair Approval Gate: Estimates > ৳2,000 require flat owner pre-approval unless `isEmergencyOverride == true` (with logged reason).
  - Tenant Move-in Privacy Isolation: Tenants only see tickets logged on or after their move-in timestamp.
  - 4-Digit Completion OTP: In-app 4-digit code generated for ticket completion, visible only to owner/tenant/admin, spoken via TTS.

### D. Offline-First Media & Sync Pipeline
- **Camera `FileProvider`:** `androidx.core.content.FileProvider` (`${applicationId}.fileprovider`) exposing `filesDir/camera/` and `cacheDir/camera_temp/`.
- **Rotation-Safe Media Launchers:** `rememberBashaCareMediaLaunchers` storing `cameraTempUriString` via `rememberSaveable` to survive screen rotation; automatically switching between `PickMultipleVisualMedia` (`maxSlots >= 2`) and `PickVisualMedia` (`maxSlots == 1`).
- **3 Photo Buckets:**
  1. **Issue Photos ("Before"):** Max 3 attachments (`CompressionProfile.ISSUE_PHOTO`, max 960px, target <= 65 KB, hard cap <= 85 KB).
  2. **Proof of Work Photos ("After"):** Max 2 attachments (`CompressionProfile.ISSUE_PHOTO`, max 960px, target <= 65 KB, hard cap <= 85 KB).
  3. **Vendor Receipt Photos:** Max 2 attachments (`CompressionProfile.RECEIPT_PHOTO`, max 1150px, target <= 115 KB, hard cap <= 145 KB).
- **Iterative WebP Compressor:** `BashaCareImageCompressor.kt` performing 2-pass decode (`inJustDecodeBounds` + pure Kotlin EXIF orientation parser + `RGB_565` memory optimization + quality step loop + 0.8x fallback dimension scaling + metadata stripping).
- **Background `WorkManager` Sync:** `MediaClosureSyncWorker.kt` running on network reconnect to flush pending photos and close-gate requests.
- **Pinch-to-Zoom Lightbox:** `BashaCarePhotoZoomDialog` with full-screen dark modal, pinch-to-zoom & pan (`rememberTransformableState` + `graphicsLayer`), photo index caption, and top-right close button.
- **Lean ImageKit Delivery URLs:** Automatically requesting `?tr=w-320,q-55,f-webp` for list/card thumbnails and `?tr=w-1080,q-72,f-webp` for zoom lightbox.

---

## 2. Exact Screen & Navigation Flow Map (For Wireframe Diagram)

```mermaid
graph TD
    A[Start App] --> B{Auth Check}
    B -->|Unauthenticated| C[LoginScreen 'login']
    B -->|Email Unverified| D[VerifyEmailScreen 'verify_email']
    B -->|Password Change Required| E[CompleteProfileScreen 'complete_profile']
    B -->|No Building Membership| F[OnboardingScreen 'onboarding']
    B -->|Membership Pending| G[PendingApprovalScreen 'pending_approval']
    B -->|Authenticated & Approved| H{Resolve Effective Role}

    C -->|Register Link| C1[RegisterScreen 'register']
    C -->|Activate Account| C2[OTP Sub-Flow: Activate]
    C -->|Forgot Password| C3[OTP Sub-Flow: Reset Password]
    C -->|SMS OTP Sign-In| C4[OTP Sub-Flow: Emergency OTP]

    H -->|Admin Role| I[AdminFusedHomeScreen]
    H -->|Manager Role| J[ManagerTileHubScreen]
    H -->|Owner / Tenant Role| K[ResidentTileHubScreen]

    %% Main Navigation Tabs (Bottom Navigation Bar)
    I -->|Tab 0| I
    I -->|Tab 1| L[Repairs List / ManagerRepairsScreen 'manager_repairs']
    I -->|Tab 2| M[BillsLedgerScreen 'bills_ledger']
    I -->|Tab 3| N[SettingsScreen / AccountTabScreen 'settings']

    J -->|Tab 0| J
    J -->|Tab 1| L
    J -->|Tab 2| M
    J -->|Tab 3| N

    K -->|Tab 0| K
    K -->|Tab 1| O[ResidentRepairsScreen 'resident_repairs']
    K -->|Tab 2| M
    K -->|Tab 3| N

    %% Sub-Screens & Modals
    I -->|Click Quick Action / Drawer| P[ResidentsDirectoryScreen *Admin Sub-Screen*]
    I -->|Click Settings / Drawer| Q[BuildingSettingsScreen *Admin Sub-Screen*]

    K -->|Click '+ Log Problem'| R[CreateTicketScreen / RaiseTicketScreen 'create_ticket']
    J -->|Click '+ Log Job for Resident'| S[LogProxyTicketScreen 'log_proxy_ticket']

    O -->|Click Ticket Card| T[TicketDetailResidentScreen 'ticket_detail/{id}']
    L -->|Click Complete Job| U[CompleteJobScreen 'complete_job/{id}']
    M -->|Click View Receipt| V[ReceiptScreen 'receipt/{id}']

    J -->|Click Member Approvals| W[MemberRequestsScreen 'member_requests']
    J -->|Click Building Operations| X[OperationsScreen 'operations']
    J -->|Click Notice Board| Y[NoticesScreen 'notices']
    M -->|Click Service Billing| Z[ServiceBillingScreen 'service_billing']
```

### Complete Navigation Route Directory

| Route / Destination | Composable Screen | Accessible Roles | Primary Actions & Features |
| :--- | :--- | :--- | :--- |
| `login` | `LoginScreen` | Guest | Segmented pill toggle `[ Mobile \| Email ]`, Phone+Password login, ZendSMS OTP recovery, Google Sign-In |
| `register` | `RegisterScreen` | Guest | Full name, username, email, phone, password registration |
| `verify_email` | `VerifyEmailScreen` | Guest / User | Email verification check, resend email link |
| `onboarding` | `OnboardingScreen` | User | Create new apartment or join via 8-char code |
| `complete_profile` | `CompleteProfileScreen` | User | Mandatory initial password change and profile completion |
| `pending_approval` | `PendingApprovalScreen` | Pending User | Pending join request status screen |
| `resident_home` | `AdminFusedHomeScreen` / `ResidentTileHubScreen` | All Roles | Role-based home screen (Admin Command Center or Resident Hub) |
| `manager_home` | `AdminFusedHomeScreen` / `ManagerTileHubScreen` | Admin / Manager | Role-based home screen (Admin Command Center or Manager Hub) |
| `resident_repairs` | `ResidentRepairsScreen` | Owner / Tenant | Ticket list, filter by status (`All`, `Open`, `Awaiting OTP`), view details |
| `manager_repairs` | `ManagerRepairsScreen` | Manager / Admin | Repair list, filter by stage, complete job trigger |
| `member_requests` | `MemberRequestsScreen` | Manager / Admin | Approve or reject pending flat join requests |
| `notices` | `NoticesScreen` | All Roles | View notice board, post notice (Manager/Admin) |
| `bills_ledger` | `BillsLedgerScreen` | All Roles | Financial ledger, monthly bills, common expenses, NRB email digest |
| `service_billing` | `ServiceBillingScreen` | Manager / Admin | Service bill generation, vacant discounts, bKash/Nagad/Cash mark paid |
| `operations` | `OperationsScreen` | Manager / Admin | Building maintenance schedules, mistri directory |
| `settings` | `SettingsScreen` / `AccountTabScreen` | All Roles | User profile, text scaling (`A-`/`A`/`A+`), Easy Mode, Dark Mode toggle, Sign Out |
| `create_ticket` | `CreateTicketScreen` / `RaiseTicketScreen` | Resident / Admin | Log repair ticket, 3 issue photo slots, voice input |
| `log_proxy_ticket` | `LogProxyTicketScreen` | Manager / Admin | Log ticket on behalf of a resident |
| `ticket_detail/{id}` | `TicketDetailResidentScreen` | All Roles | Ticket details, 3 photo buckets, OTP view, lightbox |
| `complete_job/{id}` | `CompleteJobScreen` | Manager / Admin | Vendor cost entry, 2 proof photos, 2 receipt photos, Admin Override |
| `receipt/{id}` | `ReceiptScreen` | All Roles | Certified receipt memo, TTS voice output, share text/PDF |
| *Admin Sub-Screen* | `ResidentsDirectoryScreen` | Admin | Search residents, role filter, add/edit/remove members |
| *Admin Sub-Screen* | `BuildingSettingsScreen` | Admin | Monthly service charge, due day, bKash number, payment instructions, notice banner |

---

## 3. Exact Local Room SQLite & Data Model Schema (For Schema Diagram)

### Room Database Configuration
- **Database Class:** `AppDatabase.kt`
- **Room Version:** `2`
- **Export Schema:** `false`
- **Fallback Migration:** `fallbackToDestructiveMigration()`

```mermaid
erDiagram
    tickets_cache {
        TEXT id PK
        TEXT buildingId
        TEXT flatId
        TEXT title
        TEXT description
        TEXT category
        TEXT scope
        INTEGER isInterFlat
        TEXT preferredSlot
        TEXT status
        TEXT vendorName
        TEXT vendorPhone
        REAL partsCost
        REAL laborCost
        REAL pettyCashCost
        REAL totalCost
        TEXT paidFrom
        TEXT chargedTo
        INTEGER isEmergencyOverride
        TEXT emergencyReason
        INTEGER isLocked
        TEXT completionOtp
        TEXT createdBy
        INTEGER createdAt
        INTEGER completedAt
        INTEGER isSynced
    }

    notices_cache {
        TEXT id PK
        TEXT buildingId
        TEXT title
        TEXT body
        TEXT createdBy
        INTEGER createdAt
        INTEGER isSynced
    }

    pending_sync {
        INTEGER id PK
        TEXT type
        TEXT payloadJson
        INTEGER createdAt
    }
```

### Room SQLite Entities & Columns

#### 1. `tickets_cache` (`TicketEntity`)
- **Primary Key:** `id` (`TEXT`)
- **Columns:** `buildingId` (`TEXT`), `flatId` (`TEXT`), `title` (`TEXT`), `description` (`TEXT`), `category` (`TEXT`), `scope` (`TEXT`), `isInterFlat` (`INTEGER/Boolean`), `preferredSlot` (`TEXT`), `status` (`TEXT`), `vendorName` (`TEXT`), `vendorPhone` (`TEXT`), `partsCost` (`REAL/Double`), `laborCost` (`REAL/Double`), `pettyCashCost` (`REAL/Double`), `totalCost` (`REAL/Double`), `paidFrom` (`TEXT`), `chargedTo` (`TEXT`), `isEmergencyOverride` (`INTEGER/Boolean`), `emergencyReason` (`TEXT`), `isLocked` (`INTEGER/Boolean`), `completionOtp` (`TEXT`), `createdBy` (`TEXT`), `createdAt` (`INTEGER/Long`), `completedAt` (`INTEGER/Long`), `isSynced` (`INTEGER/Boolean`, default `1`).

#### 2. `notices_cache` (`NoticeEntity`)
- **Primary Key:** `id` (`TEXT`)
- **Columns:** `buildingId` (`TEXT`), `title` (`TEXT`), `body` (`TEXT`), `createdBy` (`TEXT`), `createdAt` (`INTEGER/Long`), `isSynced` (`INTEGER/Boolean`, default `1`).

#### 3. `pending_sync` (`PendingSyncEntity`)
- **Primary Key:** `id` (`INTEGER/Long`, `autoGenerate = true`)
- **Columns:** `type` (`TEXT` - `"CREATE_TICKET"` or `"COMPLETE_JOB"`), `payloadJson` (`TEXT`), `createdAt` (`INTEGER/Long`).

### Room DAOs & Operations
- **`CacheDao`:**
  - `getTicketsForBuildingFlow(buildingId: String): Flow<List<TicketEntity>>`
  - `getTicketById(ticketId: String): TicketEntity?`
  - `getUnsyncedTicketIds(buildingId: String): List<String>`
  - `upsertTicket(ticket: TicketEntity)` / `upsertTickets(tickets: List<TicketEntity>)`
  - `markTicketSynced(ticketId: String)`
  - `deleteSyncedTicketsNotIn(buildingId: String, remoteIds: List<String>)`
  - `deleteAllSyncedTicketsForBuilding(buildingId: String)`
  - `reconcileRemoteTickets(buildingId: String, remoteTickets: List<TicketEntity>)`
- **`PendingSyncDao`:**
  - `insert(entity: PendingSyncEntity): Long`
  - `getAllPending(): List<PendingSyncEntity>`
  - `getPendingCountFlow(): Flow<Int>` / `getPendingCount(): Int`
  - `delete(entity: PendingSyncEntity)` / `deleteById(id: Long)` / `clearAll()`

### Atomic Disk Storage: `PendingMediaQueue`
- **Disk File:** `context.filesDir/pending_media_queue.json`
- **`PendingMediaJob` Fields:** `id: String`, `buildingId: String`, `ticketId: String`, `kind: String` (`"ISSUE_PHOTO"`, `"PROOF_PHOTO"`, `"RECEIPT_PHOTO"`, `"OFFLINE_OTP"`), `localFilePath: String?`, `otp: String?`, `createdAt: Long`, `retryCount: Int`, `lastError: String?`.

---

### Core Firestore Data Models

```mermaid
classDiagram
    class User {
        +String uid
        +String fullName
        +String username
        +String email
        +String phone
        +String activeBuildingId
        +Map memberships
        +Boolean isFoundingOwner
        +Boolean mustChangePassword
        +Boolean profileCompleted
        +String invitedBy
    }

    class Membership {
        +String buildingId
        +String apartmentCode
        +String buildingName
        +String role
        +String flatId
        +List flatIds
        +String status
        +Boolean isFoundingOwner
        +Long joinedAt
        +Long approvedAt
    }

    class Building {
        +String buildingId
        +String apartmentCode
        +String name
        +String address
        +String createdBy
        +Double majorRepairThreshold
        +Double pettyCashCap
        +String managerPhone
        +Double monthlyServiceCharge
        +Int paymentDueDay
        +String bkashNumber
        +String paymentInstructions
        +String activeNotice
    }

    class Ticket {
        +String id
        +String buildingId
        +String flatId
        +String title
        +String description
        +String category
        +String scope
        +Boolean isInterFlat
        +String preferredSlot
        +String status
        +String vendorName
        +String vendorPhone
        +Double partsCost
        +Double laborCost
        +Double pettyCashCost
        +Double totalCost
        +String paidFrom
        +String chargedTo
        +Boolean isEmergencyOverride
        +String emergencyReason
        +Boolean isLocked
        +String completionOtp
        +String createdBy
        +Long createdAt
        +Long completedAt
        +List issuePhotoUrls
        +List proofPhotoUrls
        +List receiptPhotoUrls
        +String receiptPhotoUrl
        +Boolean otpVerified
        +String receiptVerificationStatus
    }

    class ServiceBill {
        +String id
        +String buildingId
        +String monthKey
        +String flatNumber
        +Double baseCharge
        +Double totalDue
        +String status
        +String paymentMethod
        +String trxId
    }

    class BuildingExpense {
        +String id
        +String buildingId
        +String monthKey
        +String type
        +String title
        +Double amount
        +Long date
    }

    User "1" *-- "many" Membership
    Building "1" -- "many" Ticket
    Building "1" -- "many" ServiceBill
    Building "1" -- "many" BuildingExpense
```

---

## 4. Test Coverage & Security Hygiene Summary

### Unit Test Suite Directory (`app/src/test/**`)
- **Total Test Files:** 9 Test Classes
- **Total Test Cases:** 43 Executed & Passed Tests (0 Failures, 0 Skipped)

| Test File Path | Primary Test Targets & Verification Scope |
| :--- | :--- |
| `app/src/test/java/com/imono/bashacare/BashaCareFeatureSimulationTest.kt` (720 lines) | **8 End-to-End Workflows:** Auth & username normalization/duplicate check, multi-building onboarding & approval gate, role guardrails & building switcher isolation, tenant move-in privacy isolation, ৳2000 approval gate vs. emergency override, petty cash ৳500 cap & 4-digit OTP bill lock, offline basement queue & reconnect flush, bilingual (EN/BN) Strings & receipt text formatting, RBAC permissions matrix & ticket lifecycle transitions (`open` -> `approved` -> `working` -> `work_done` -> `closed`). |
| `app/src/test/java/com/imono/bashacare/TicketMediaAndRbacTest.kt` (96 lines) | `getAllReceiptPhotoUrls()` legacy single URL & multi-URL array merging/deduplication, Membership RBAC role predicates (`isAdminRole`, `isPureManagerRole`, `isOwnerRole`, `isTenantRole`, `hasResidentialFlat`), `CompressionProfile` two-tier byte caps. |
| `app/src/test/java/com/imono/bashacare/util/BashaCareImageCompressorTest.kt` (92 lines) | `CompressionProfile` parameters, power-of-two `inSampleSize` reduction math, proportional aspect ratio target dimension scaling, 0.8x hard-cap fallback dimension reduction (36% pixel count reduction math). |
| `app/src/test/java/com/imono/bashacare/PhoneValidationTest.kt` (58 lines) | `isValidBdMobile` accepts valid prefixes (`013`–`019`), Bangla numerals (`০-৯`), spaces/dashes; rejects invalid prefixes (`010`, `011`, `012`), country codes (`+880`), non-digits; `normalizeInput` converts Bangla numerals and caps at 11 digits; `strip88Prefix` strips country code. |
| `app/src/test/java/com/imono/bashacare/PendingMediaQueueTest.kt` (153 lines) | Enqueue caps for `ISSUE_PHOTO` (max 3), `PROOF_PHOTO` (max 2), and `RECEIPT_PHOTO` (max 2); deduplication of `OFFLINE_OTP` jobs; atomic JSON serialization & disk reload; job removal & local file cleanup. |
| `app/src/test/java/com/imono/bashacare/DomainMathTest.kt` (154 lines) | Taka formatting with tabular numerals and Bangla/EN digit conversion, major repair threshold calculation (> ৳2,000) & emergency override exemption, service bill total calculation (base charge + WASA + generator + other - vacant discount). |
| `app/src/test/java/com/imono/bashacare/FormatUtilsTest.kt` (36 lines) | Date formatting, digit localization, currency formatting helper functions. |
| `app/src/test/java/com/imono/bashacare/SpeechTextNormalizerTest.kt` (81 lines) | Bangla voice-to-text normalizer (cleaning filler words, mapping spoken Bangla numbers to digits). |
| `app/src/test/java/com/imono/bashacare/ExampleUnitTest.kt` (17 lines) | Base JUnit initialization test. |

### Manifest & Security Hygiene Checklist
- **`AndroidManifest.xml` Security Configuration:**
  - `android:allowBackup="false"` — Prevents ADB backup extraction of offline SQLite database and SharedPreferences session tokens.
  - `android:usesCleartextTraffic="false"` — Enforces HTTPS TLS encrypted communication for all network endpoints.
  - `FileProvider` Authority: `android:authorities="${applicationId}.fileprovider"`, `android:exported="false"`, `android:grantUriPermissions="true"`.
  - Intent Visibility Queries: `<queries>` contains `<intent><action android:name="android.media.action.IMAGE_CAPTURE" /></intent>` and `<intent><action android:name="android.intent.action.TTS_SERVICE" /></intent>`.
- **Zero Secret Leakage:** Zero API keys (`ZEND_SMS_API_KEY`, `IMAGEKIT_PRIVATE_KEY`) or passwords stored in the Android source tree.
- **Debug Sanitation:** Zero `Developer Role Inspector` or debug role switcher widgets present in production code.

---

## 5. Best Files to Showcase in the 8–10 Min Video Walkthrough

| File Path | Why Showcase This File (1-Sentence Explanation) |
| :--- | :--- |
| **`app/src/main/java/com/imono/bashacare/util/BashaCareImageCompressor.kt`** | Highlights our zero-dependency 2-pass image compressor featuring pure Kotlin EXIF orientation parsing, `RGB_565` memory optimization, and an iterative quality loop meeting strict byte caps (`65 KB`/`85 KB` for issue photos and `115 KB`/`145 KB` for receipts). |
| **`app/src/main/java/com/imono/bashacare/ui/screens/AdminFusedHomeScreen.kt`** | Demonstrates the unified Admin Command Center featuring building KPI summary cards, tabular `৳` cashflow stats, a 2x2 quick-action hub, priority attention queue, and interactive admin management controls. |
| **`app/src/main/java/com/imono/bashacare/ui/components/BashaCarePhotoComponents.kt`** | Showcases our reusable 3-bucket photo section (`Issue`, `Proof of Work`, `Receipt`) featuring offline sync status pills (`Queued`, `Uploading`, `Saved`, `Retry`), compressed size badges (`KB`), action buttons, and full-screen pinch-to-zoom lightbox dialog. |
| **`app/src/main/java/com/imono/bashacare/util/MediaPickerHelper.kt`** | Demonstrates our rotation-surviving media launcher helper that saves camera URI strings across configuration changes and dynamically switches between multi-slot and single-slot photo pickers to eliminate Android framework crashes. |
| **`app/src/main/java/com/imono/bashacare/data/repository/AuthRepository.kt`** | Illustrates robust backend communication including Phone+Password custom token login, purpose-based ZendSMS OTP verification, and comprehensive HTTP error stream parsing mapped to localized EN/Bangla strings. |

---
*Report generated and verified against BashaCare `android/` codebase for final submission.*
