# BashaCare — W12 + F2-V Final Release Readiness Report

**Repository:** `~/Development/BashaCare`  
**Branch:** `main`  
**Baseline Checkpoint:** `0de0392`  
**Final Integration Commit:** `79985f3`  
**Decision:** **GO (Staged Release Candidate)** — All 6 release blockers resolved and verified across Android unit/instrumentation, Web build/policy, isolated Firebase Auth/Firestore emulators, shared Bengali PDF rendering, and live Next API integration suites. No production Firebase deploy or real-money gateway charges executed.

---

## 1. Known Blockers Resolution Summary

| # | Blocker | Resolution & Commit `79985f3` Evidence | Status |
|---|---|---|---|
| 1 | Missing Android `service_bill` PDF action & fail-closed HTTP policy | Added `Bill PDF` (`type = "service_bill"`, `fallbackLocalPrint = null`) in [ServiceBillingScreen.kt](file:///Users/monowarhusain/Development/BashaCare/android/app/src/main/java/com/imono/bashacare/ui/screens/ServiceBillingScreen.kt#L828-L853). Added `httpStatus` on `PdfException` and `PdfService.shouldBlockLocalFallback(err)` failing closed on **all** `PdfException` / HTTP errors including `UNKNOWN_ERROR` & `HTTP_*` in [PdfService.kt](file:///Users/monowarhusain/Development/BashaCare/android/app/src/main/java/com/imono/bashacare/util/PdfService.kt#L34-L353). Verified by `W12IntegrationPolicyTest`. | **PASS** |
| 2 | `SyncWorker` retaining `CREATE_TICKET` until OTP provisioning + idempotent retry | Extracted `SyncWorker.processCreateTicketOperation` shared by `flushPendingTicketCreates` and `syncPendingInternal` in [SyncWorker.kt](file:///Users/monowarhusain/Development/BashaCare/android/app/src/main/java/com/imono/bashacare/data/local/SyncWorker.kt#L35-L210): strips `completionOtp`, checks `!exists()` before Firestore `.set()` to avoid overwriting server edits, and retains `PendingSyncEntity` if `provisionTicketOtpApi` fails or returns `false`. Updated [TicketRepository.kt](file:///Users/monowarhusain/Development/BashaCare/android/app/src/main/java/com/imono/bashacare/data/repository/TicketRepository.kt#L130-L137). Verified by `W12IntegrationPolicyTest` & live `/api/tickets/otp` emulator tests. | **PASS** |
| 3 | Real SQLite / Room v3-to-v4 database migration test (no mock SQL) | Replaced mocked `SupportSQLiteDatabase` in [RoomMigrationTest.kt](file:///Users/monowarhusain/Development/BashaCare/android/app/src/test/java/com/imono/bashacare/RoomMigrationTest.kt) with real `org.xerial:sqlite-jdbc:3.41.2.2` v3-to-v4 execution (`PRAGMA table_info` + legacy row quarantine assertions). Added [RealRoomMigrationAndSessionTest.kt](file:///Users/monowarhusain/Development/BashaCare/android/app/src/androidTest/java/com/imono/bashacare/RealRoomMigrationAndSessionTest.kt) running on Android emulator `Medium_Phone_API_37.0` with real Android `SQLiteOpenHelper` v3 + `Room.databaseBuilder(...).addMigrations(AppDatabase.MIGRATION_3_4)` + `PendingSyncDao`. | **PASS** |
| 4 | Persistent payment recovery across restart & account/building switch | Updated `MainViewModel.checkActivePaymentSession()` and `signOut()` in [MainViewModel.kt](file:///Users/monowarhusain/Development/BashaCare/android/app/src/main/java/com/imono/bashacare/ui/viewmodel/MainViewModel.kt#L1127-L1716) to clear stale `_activePaymentSession` when `userDoc` is `null` or active `buildingId` is blank. Instrumented `PaymentSessionManager` persistence, account isolation (`uid_alpha` vs `uid_beta`), building isolation (`bldg_1` vs `bldg_2`), and 30m TTL purge in `RealRoomMigrationAndSessionTest`. | **PASS** |
| 5 | Bidirectional ticket messaging, auth, dedup & unread isolation | Verified Firestore rules via [test-ticket-chat-emulator.mjs](file:///Users/monowarhusain/Development/BashaCare/web/scripts/test-ticket-chat-emulator.mjs) (`6/6` PASS) and live Next API roundtrips (`/api/tickets/conversation`, `/api/tickets/conversation/message`, `/api/tickets/conversation/read`) in Auth+Firestore emulators (`verify-w12-live-e2e.mjs`): cross-flat `403`, `clientMessageId` dedup (`deduplicated: true`), peer `readAtByUid` isolation between Admin and Manager, and bidirectional resident/manager messages. | **PASS** |
| 6 | All 5 shared PDF types, Bengali fonts, financials, QR verify & RBAC | Verified all 5 PDF types (`service_bill` unpaid/paid, `payment_receipt`, `repair_expense_receipt`, `committee_monthly_statement`, `flat_financial_statement`) in EN/BN with embedded `NotoSansBengali-Regular` via [generate-and-verify-pdfs.mjs](file:///Users/monowarhusain/Development/BashaCare/web/scripts/generate-and-verify-pdfs.mjs) (`11` sample PDFs + live API `401`/`403`/`400`/`409`/`200` + OTP zero-leak + `/api/documents/verify` + branding snapshot immutability) and live `verify-w12-live-e2e.mjs`. | **PASS** |

---

## 2. Executed Validation Results (Post-Final-Code-Edit)

| Suite / Check | Environment / Command | Result | Observed Count / Notes |
|---|---|---|---|
| Android JVM Unit Tests | `./gradlew :app:testDebugUnitTest --no-daemon` | **PASS** | `69 / 69` tests across 15 suites (`0` failed, `0` skipped), including real `sqlite-jdbc` v3-to-v4 migration (`RoomMigrationTest`), `W12IntegrationPolicyTest`, `FinalIntegrationAndOwnershipTest`, `SecurityAndBillingRegressionTest`, `DomainMathTest` |
| Android Instrumentation Tests | `./gradlew :app:connectedDebugAndroidTest --no-daemon` on `Medium_Phone_API_37.0(AVD) - 17` | **PASS** | `3 / 3` tests (`0` failed, `0` skipped): `ExampleInstrumentedTest` (`1`) + `RealRoomMigrationAndSessionTest` (`2`: real SQLite Room v3-to-v4 schema+quarantine & `PaymentSessionManager` persistence/isolation) |
| Web TypeScript Check | `cd web && npx tsc --noEmit` | **PASS** | `0` errors |
| Web ESLint | `cd web && npm run lint` | **PASS** | `0` warnings, `0` errors |
| Web Policy Unit Suites | `cd web && node --test scripts/test-domain.mjs scripts/test-security-policy.mjs scripts/test-pdf-policy.mjs scripts/test-ticket-chat-policy.mjs scripts/test-preferences-migration.mjs` | **PASS** | `24 / 24` tests passed (`0` failed, `0` skipped) |
| Web Production Build | `cd web && npm run build` | **PASS** | Compiled & generated `28 / 28` static pages + all API routes |
| Security Rules Emulator Suite | `firebase emulators:exec --only auth,firestore --project demo-bashacare-s1` -> `test-security-emulator.mjs` | **PASS** | `11 / 11` tests (`0` failed, `0` skipped): roles, cross-flat, move-in cutoff, locked tickets, `ticket_secrets` lockdown |
| Ticket Chat Emulator Suite | Same isolated emulator -> `test-ticket-chat-emulator.mjs` | **PASS** | `6 / 6` tests (`0` failed, `0` skipped): flat/common chat isolation, spoof denial, `readAtByUid` self-only updates |
| Shared PDF Suite (Samples + Live API E2E) | Local Chromium (`/Applications/Brave Browser.app`) + Auth/Firestore emulators -> `generate-and-verify-pdfs.mjs` (`RUN_LIVE_API_E2E=1`) | **PASS** | `11 / 11` sample PDFs (`1–2` pages, `121–500 KB`, `NotoSansBengali-Regular` embedded) + `LIVE_PDF_API_E2E: PASS` (`401`/`403`/`400`/`409`/`200`, QR `/api/documents/verify`, OTP redaction) |
| Live Bidirectional Messaging + OTP + Close-Gate + 5 PDFs API E2E | Isolated Auth/Firestore emulators + `next start` -> `verify-w12-live-e2e.mjs` | **PASS** | `W12_LIVE_API_E2E: PASS`: `/api/tickets/otp` provision & Manager `403`, `/api/tickets/conversation*` dedup & unread isolation, all 5 PDFs EN/BN (`200`), `/api/tickets/close-gate` receipt/OTP enforcement (`closed` + `isLocked=true`) |
| Android Interactive Compose APK Walkthrough vs Live Emulator | Android APK UI flows on emulator | **NOT TESTED** | Core repositories/Room/SharedPreferences/policies tested via JVM + `connectedDebugAndroidTest`, and backend endpoints tested via `next start` + Auth/Firestore emulators; full interactive Compose UI click-through against live emulator not run in W12 |
| Web Authenticated UI Browser Regression (W2–W11) | Headless browser workflows | **NOT TESTED IN W12** | Previously validated at `822878d` / `6ec4fb0` (`web/design/v2/PHASE-W2-W7-COMPLETION-REPORT.md` & `PHASE-W8-W11-COMPLETION-REPORT.md`); zero `web/` source files modified in W12 |
| Live Production bKash Gateway & Production Firebase Deploy | Production environment | **BLOCKED (By Safety Policy)** | Prohibited by sandbox/safety constraints; sandbox simulation (`isSandbox: true`) tested only |

---

## 3. Changed Files & Commit Hashes (W12)

Prior checkpoint commits: `6ec4fb0` (Web W8–W11 report), `55737c1` -> `da77292` -> `0de0392` (Android A7–A8 & hardening).  
W12 integration commit on `main`: **`79985f3`**:
- Modified: `android/app/build.gradle.kts`, `android/app/src/main/java/com/imono/bashacare/util/PdfService.kt`, `android/app/src/main/java/com/imono/bashacare/ui/screens/ServiceBillingScreen.kt`, `android/app/src/main/java/com/imono/bashacare/data/local/SyncWorker.kt`, `android/app/src/main/java/com/imono/bashacare/data/repository/TicketRepository.kt`, `android/app/src/main/java/com/imono/bashacare/ui/viewmodel/MainViewModel.kt`, `android/app/src/test/java/com/imono/bashacare/RoomMigrationTest.kt`
- Created: `android/app/src/test/java/com/imono/bashacare/W12IntegrationPolicyTest.kt`, `android/app/src/androidTest/java/com/imono/bashacare/RealRoomMigrationAndSessionTest.kt`

---

## 4. Unresolved Blockers & Release Decision

- **Unresolved Technical Blockers:** None observed across all executed W12 integration suites.
- **Release Decision:** **GO (for staged release candidate on `main` at `79985f3`)**, subject to standard pre-production staging checks:
  1. Interactive Android APK sanity smoke test against Firebase staging/emulator before Play Store upload (`NOT TESTED` end-to-end via UI automation in W12).
  2. Live bKash production credentials & webhook callback smoke check in staging/production window (forbidden during local validation).
