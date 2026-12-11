# BashaCare Android — QA & Hardening Report

## Summary
Executed 6 autonomous remediation passes plus final convergence verification across `android/` with strict scope isolation (`web/`, `firebase/`, `settings.gradle.kts`, Room schema, and Gradle dependencies untouched).

- **Build Tooling:** `export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"`
- **Final Verification Command:** `./gradlew testDebugUnitTest assembleDebug`
- **Build Outcome:** `BUILD SUCCESSFUL` (0 Kotlin compilation errors, 0 Kotlin/Compose deprecation warnings)
- **Unit Test Totals (JUnit XML):** **43 tests**, **0 failures**, **0 errors**, **0 skipped**
  - `BashaCareFeatureSimulationTest`: 9/9 passed
  - `DomainMathTest`: 7/7 passed
  - `PendingMediaQueueTest`: 6/6 passed
  - `PhoneValidationTest`: 5/5 passed
  - `BashaCareImageCompressorTest`: 5/5 passed
  - `SpeechTextNormalizerTest`: 4/4 passed
  - `FormatUtilsTest`: 3/3 passed
  - `TicketMediaAndRbacTest`: 3/3 passed
  - `ExampleUnitTest`: 1/1 passed

## Passes & Atomic Commits

### Pass 1 — Lifecycle, Camera URIs & Warnings (`c7275e3`)
- Updated `enqueueTicketPhoto` calls in `ResidentScreens.kt` and `ManagerScreens.kt` to use `kind` (`"ISSUE_PHOTO"` / `"RECEIPT_PHOTO"`), enforced 3-photo Issue limit in create flow, and migrated temporary camera URIs (`cameraTempUri`, `detailCameraTempUri`, `receiptCameraTempUri`, `tempCameraUri`) and `selectedPhotoUris` to `rememberSaveable`.
- Replaced deprecated `Icons.Default.Announcement` and `Icons.Default.VolumeUp` with `Icons.AutoMirrored.Filled.*`.
- Expanded `PendingMediaQueueTest` for 3-photo Issue and 2-photo Proof caps.

### Pass 2 — Auth & ZendSMS Parity (`62ed86b`)
- Added `DisposableEffect` dynamic `BroadcastReceiver` registration for `SmsRetriever.SMS_RETRIEVED_ACTION` (`SmsRetriever.SEND_PERMISSION`, `ContextCompat.RECEIVER_EXPORTED`) in `AuthScreens.kt` alongside `rememberSaveable` on `viewMode`, `phoneInput`, and `otpStep`, and double-tap protection on resend.
- Added `finally { conn.disconnect() }` across `AuthRepository` HTTP calls and mapped extended SMS/auth error codes in `AuthRepository.kt` and EN/বাংলা `Strings.kt`.

### Pass 3 — 3-Bucket Media, Dual-Gate Closure & Lock Immutability (`cfe1aea`)
- Updated `PendingMediaQueue.enqueueReceiptPhoto` to support up to 2 receipts (`existingRemoteCount + queuedReceiptCount < 2`) and added `retryJob`.
- Aligned `TicketMediaRepository.submitCloseGate` with Vercel `/api/tickets/close-gate` by sending `"overrideReason"` + `"note"` and reading `json.optString("code")`, plus closing all `HttpURLConnection`s in `finally`.
- Updated `MediaClosureSyncWorker` to drop stale `409` / `TICKET_ALREADY_LOCKED` jobs instead of retrying indefinitely.
- Updated `BashaCarePhotoComponents.kt`, `TicketPhotoComponents.kt`, `ResidentScreens.kt`, and `ManagerScreens.kt` so queued photo retry/remove actions are wired cleanly, `!isLocked` disables retry/remove, and `DualGateClosurePanel` + `ReceiptAuditCard` render up to 2 receipts from `ticket.getAllReceiptPhotoUrls()`.

### Pass 4 — RBAC, Drawer Navigation & Log Hygiene (`1e247f3`)
- Added `includeOtp: Boolean = false` to `ShareHelper.shareTicketRecord` and restricted OTP inclusion in `BillsLedgerScreen.kt` to authorized flat owners and admins (never `pure_manager`).
- Enforced tenant isolation in `BillsLedgerScreen.kt` so tenants only see personal Service Charge & Payment Info actions rather than committee cashflow totals or repair ledgers, and updated unverified receipt counts/cards to check `getAllReceiptPhotoUrls()`.
- Guarded `MainViewModel.navigateToAdminSubScreen` (admin-only) and `loadBuildingMemberships` (admin/manager-only).
- Fixed `AppNavigationDrawer.kt` (`Admin` role header pill + `if (isManager || isAdmin)`) and wired missing drawer actions (`Notices`, `Members`, `Operations`, `Contacts`, `QuickGuide`) across `MainActivity.kt`, `AccountTabScreen.kt`, `AdminFusedHomeScreen.kt`, and `BillsLedgerScreen.kt`.
- Removed `Log.d` debug logging from `BashaCareImageCompressor.kt` and migrated deprecated `Icons.Default.HelpOutline` to `Icons.AutoMirrored.Filled.HelpOutline`.

### Pass 5 — Theme Polarity, Insets & Tabular Numerals (`97e6e91`)
- Replaced hardcoded light-only surface hex fills (`0xFFECFDF5`, `0xFFFFFBEB`, `0xFFFEF2F2`, `0xFFEFF6FF`, `0xFFFFF3CD`) with theme-aware semantic colors (`ColorSuccess`, `ColorWarning`, `ColorDanger`, `PrimaryBlue`) in `AdminFusedHomeScreen.kt`, `AdminManagementScreens.kt`, `ManagerScreens.kt`, `ResidentScreens.kt`, and `TicketPhotoComponents.kt`.
- Added `navigationBarsPadding()` to `ServiceBillingScreen.kt` and `OperationsScreen.kt`.
- Added `fontFeatureSettings = "tnum"` to cashflow and KPI numeric displays in `AdminFusedHomeScreen.kt` and `BillsLedgerScreen.kt`.

### Pass 6 — Convergence Tests & Report (`HEAD`)
- Hardened `Ticket.getAllReceiptPhotoUrls()` in `Models.kt` to merge, trim, deduplicate, and cap both `receiptPhotoUrls` and legacy `receiptPhotoUrl` at 2 URLs.
- Added `TicketMediaAndRbacTest.kt` covering receipt URL merge/cap, 4-role `Membership` predicates + multi-flat resolution, and `CompressionProfile` byte/dimension caps.
