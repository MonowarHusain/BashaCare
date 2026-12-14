# 01 — Architecture Inventory

## 1. Module Structure & Build Infrastructure
- **Subproject Module:** `:app` (`com.imono.bashacare`)
- **Android Gradle Plugin:** `9.4.1`
- **Kotlin:** `2.1.10` with Jetpack Compose plugin (`org.jetbrains.kotlin.plugin.compose`)
- **KSP:** `2.1.10-1.0.30`
- **Compile / Target SDK:** `35` (Android 15)
- **Min SDK:** `26` (Android 8.0)

## 2. Core Dependencies & Libraries
- **Compose BOM:** `2025.02.00`
  - `androidx.compose.material3:material3`
  - `androidx.compose.ui:ui`
  - `androidx.compose.material:material-icons-extended:1.7.8`
  - `androidx.navigation:navigation-compose:2.8.7`
  - `androidx.activity:activity-compose:1.10.0`
- **Firebase BOM:** `33.9.0`
  - `firebase-auth-ktx` (Firebase Auth)
  - `firebase-firestore-ktx` (Cloud Firestore)
- **Identity & Credentials:**
  - `androidx.credentials:credentials:1.5.0-rc01`
  - `com.google.android.libraries.identity.googleid:googleid:1.1.1`
  - `com.google.android.gms:play-services-auth-api-phone:18.1.0` (SMS Retriever)
- **Offline Persistence & Sync:**
  - `androidx.room:room-runtime:2.6.1` & `room-ktx:2.6.1`
  - `androidx.work:work-runtime-ktx:2.10.0` (WorkManager)
- **Image Handling & Coroutines:**
  - `io.coil-kt:coil-compose:2.7.0`
  - `org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.1`

## 3. Theme Architecture
- **Theme Entry Point:** `BashaCareTheme` in `com.imono.bashacare.ui.theme.Theme.kt`
- **State Management:** `AppThemeState` object (persists `isDarkMode` and `fontScaleOption` in `SharedPreferences` `bashacare_mac_prefs`)
- **CompositionLocals:**
  - `LocalEasyMode` (Boolean flag for senior Easy View UI mode)
  - `LocalBashaCareColors` (Provides `BashaCareColors` data class with status pill colors)
  - `LocalDensity` (Custom font scaling density wrapper capping maximum font scale at 1.8f)
- **Color Palettes:** `Color.kt` defines `LightPageBackground` (#FBFBFD), `PrimaryBlue` (#0066CC), `DarkPageBackground` (#0B0B0D), and legacy Utilitarian color schemes (`bashacareLightColorScheme` & `bashacareDarkColorScheme`).
- **Typography:** `Type.kt` defines standard Material 3 typography with default system font family, plus tabular numeral styles (`TabularTakaAmount`, `TabularOtpDigits`, `TabularMonospace`).

## 4. Architecture Pattern (MVVM + Repository)
- **ViewModel:** Centralized `MainViewModel` in `com.imono.bashacare.ui.viewmodel.MainViewModel.kt` (2,371 lines).
  - Exposes reactive StateFlows: `currentRoute`, `currentUser`, `selectedBuilding`, `bills`, `tickets`, `notices`, `tenantFeedbackState`, `managerFeedbackState`, `isEasyView`, `currentLanguage`, `isOnline`, etc.
  - Interacts with 8 repositories to execute business logic and UI callbacks.
- **Repositories:**
  - `AuthRepository.kt` (`com.imono.bashacare.data.repository.AuthRepository`) — Firebase Auth, ZendSMS OTP, Google Sign-In, Role verification.
  - `AccountingRepository.kt` (`com.imono.bashacare.data.repository.AccountingRepository`) — Service billing, manual payment submission, bKash tokenized payment initiation/verification.
  - `TicketRepository.kt` (`com.imono.bashacare.data.repository.TicketRepository`) — Repair ticket CRUD, status transitions, confirmation code validation.
  - `TicketMediaRepository.kt` (`com.imono.bashacare.data.repository.TicketMediaRepository`) — Photo compression, upload queue management, ImageKit / Firebase Storage integration.
  - `BuildingRepository.kt` (`com.imono.bashacare.data.repository.BuildingRepository`) — Building & apartment unit structure.
  - `NoticeRepository.kt` (`com.imono.bashacare.data.repository.NoticeRepository`) — Building notices & broadcasts.
  - `FeedbackRepository.kt` (`com.imono.bashacare.data.repository.FeedbackRepository`) — Resident-management real-time feedback chats.
  - `InviteRepository.kt` (`com.imono.bashacare.data.repository.InviteRepository`) — Account activation codes & resident invitations.

## 5. Data Sources & Synchronization Pipeline
- **Local Persistence (Room SQLite):**
  - `AppDatabase.kt` (Database version 6)
  - `CacheDao.kt` (Entities: `UserCacheEntity`, `BuildingCacheEntity`, `BillCacheEntity`, `TicketCacheEntity`, `NoticeCacheEntity`, `FeedbackMessageCacheEntity`, `FeedbackRoomCacheEntity`)
  - `PendingSyncDao.kt` (Entity: `PendingSyncEntity` for offline mutations)
  - `PendingMediaQueue.kt` (Manages offline photo upload queue & media files)
- **Background Synchronization:**
  - `SyncWorker.kt` — WorkManager job flushing offline pending mutations.
  - `MediaClosureSyncWorker.kt` — WorkManager job handling background photo uploads during ticket submission/closure.

## 6. Existing Reusable UI Components Architecture
- `BashaCareDesignComponents.kt` — Cards, badges, action buttons.
- `UtilitarianComponents.kt` — Legacy buttons, inputs, section headers.
- `BashaCarePhotoComponents.kt` & `TicketPhotoComponents.kt` — Image selection grid, attachment preview, photo viewer dialogs.
- `RepairProgressTracker.kt` — Stepper / progress indicators for repair ticket lifecycles.
- `BillPaymentInfoSheet.kt` & `ServiceBillingSheets.kt` — Payment sheets for manual & bKash transactions.
- `AppTopBar.kt`, `AppBottomBar.kt`, `AppNavigationDrawer.kt` — Top-level scaffold navigation bars.
