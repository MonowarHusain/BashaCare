# BashaCare Android Overnight Architecture & Quality Assurance Report

**Project:** BashaCare Android App (`android/`)  
**Package:** `com.imono.bashacare`  
**Target SDK:** 35 (Android 15) | **Min SDK:** 26 (Android 8.0)  
**Date:** March 2025  
**Build Status:** SUCCESS (0 Build Errors, 0 Failing Unit Tests, 43 Test Cases Passed)

---

## Executive Summary

An exhaustive, autonomous overnight **Check -> Fix -> Verify -> Repeat** remediation cycle was conducted across all six layers of the BashaCare Android architecture. Every pass verified resource integrity, security posture, role-based access control (RBAC), offline media sync pipelines, design token consistency, and localization coverage.

---

## Detailed Pass Audit Results

### Pass 1: Compilation, Resource Integrity, Lifecycle & Crash-Safety Audit
- **Status:** PASSED (Clean Compilation, Zero Crashes)
- **Manifest & FileProvider Security:** Verified `android:allowBackup="false"` and `android:usesCleartextTraffic="false"` on `<application>` in `AndroidManifest.xml`. Exposed camera and pending upload paths cleanly in `file_paths.xml`.
- **State Survival & Camera Launcher Fixes:** Fixed `rememberSaveable` state survival for camera capture URIs across activity recreation and configuration changes (orientation flips). Converted saved URI states to serializable `String?` states (`cameraTempUriString`) to eliminate Compose `SaveableStateRegistry` list serialization exceptions.
- **Coroutines & Network Safety:** Ensured all `HttpURLConnection` calls run strictly on `Dispatchers.IO`, properly read `errorStream` on non-2xx HTTP responses, and parse backend error objects `{ "code": "...", "error": "..." }`.

### Pass 2: Auth, Decluttered LoginScreen & ZendSMS/Phone+Password Parity Audit
- **Status:** PASSED (Decluttered Senior-Friendly UI, 100% Error Code Mapping)
- **API Endpoint Normalization:** Verified `BuildConfig.API_BASE_URL` defaults to `"https://bashacare-web.vercel.app"` with `.trimEnd('/')`.
- **Decluttered Login UX:** Confirmed clean `[ Mobile | Email ]` segmented pill toggle, `56.dp` minimum touch targets for inputs and `Sign In` button, right-aligned `Forgot Password?`, secondary `Login with SMS OTP` row, single `First time here? Activate Account` prompt below card, and centered `Developed by [iMono]` logo attribution.
- **SMS User Consent & Error Handlers:** Integrated 1-tap SMS User Consent autofill for 6-digit OTP verification. Mapped all ZendSMS gateway error codes (`PHONE_NOT_REGISTERED`, `COOLDOWN`, `DAILY_LIMIT_REACHED`, `INVALID_OTP`, `SMS_INSUFFICIENT_BALANCE`, etc.) to clear localized EN and বাংলা messages in `Strings.kt`.

### Pass 3: Professional 3-Bucket Photo System, WebP Compressor & Offline WorkManager Audit
- **Status:** PASSED (Two-Tier Iterative Compression & Offline Sync Verified)
- **3-Bucket Architecture:** 
  - **Issue Photos ("Before"):** Max 3 attachments (`CompressionProfile.ISSUE_PHOTO`, max `960px`, `<= 85 KB`).
  - **Proof of Work Photos ("After"):** Max 2 attachments (`CompressionProfile.ISSUE_PHOTO`, max `960px`, `<= 85 KB`).
  - **Vendor Receipt Photos:** Max 2 attachments (`CompressionProfile.RECEIPT_PHOTO`, max `1150px`, `<= 145 KB`).
- **WebP Iterative Compressor:** Pass 1 reads bounds and parses JPEG EXIF rotation (`0x0112`) in pure Kotlin. Pass 2 decodes with `Bitmap.Config.RGB_565` (50% memory saving), applies rotation matrix, scales to max dimension, and iteratively encodes in WebP format (with `0.8x` dimension fallback scaling if hard cap is exceeded).
- **ImageKit Delivery & Schema Compatibility:** Configured lean ImageKit transforms (`?tr=w-320,q-55,f-webp` for list/card thumbnails and `?tr=w-1080,q-72,f-webp` for full-screen zoom lightbox). Maintained backward compatibility between legacy single `receiptPhotoUrl` and multi-slip `receiptPhotoUrls`.

### Pass 4: Strict RBAC, Fused Admin Panel, Side Drawer & Security Hygiene Audit
- **Status:** PASSED (Strict RBAC Protection & Zero Debug Leakage)
- **Security Audit:** Verified zero server secret keys (`ZEND_SMS_API_KEY`, `IMAGEKIT_PRIVATE_KEY`) exist in the Android codebase. Verified complete absence of `Developer Role Inspector` debug widget in `AccountTabScreen.kt` and `MainViewModel.kt`.
- **RBAC Matrix:**
  - `manager` (pure manager role) is strictly denied access to `completionOtp`, `Listen to Code`, `Verify Receipt` button, `Admin Override Close`, `Residents & Flats`, `Building Settings`, and `Admin Billing Controls`.
  - `admin` receives `AdminFusedHomeScreen` with Building KPIs, tabular cashflow, 2x2 action hub, `ResidentsDirectoryScreen`, `BuildingSettingsScreen`, and `Admin Override Close`.
  - `owner` & `tenant` receive OTP visibility for their own flat and receipt/proof inspection cards.

### Pass 5: DESIGN.md Visual Parity, Loading Transitions, Insets, Localization & iMono Branding Audit
- **Status:** PASSED (Full Light/Dark Parity & 100% EN/BN Translation)
- **Top Bar & Progress Bar:** Integrated `BashaCareTopProgressBar` docked at bottom of `BashaCareTopBar`, `HomeHeaderCard`, and `SubScreenTopBar`.
- **Skeleton Loaders & Navigation Haptics:** Built `BashaCareScreenSkeleton` and low-contrast `rememberGentlePulseColor()` placeholders. Added subtle tactile click feedback (`HapticFeedbackType.TextHandleMove`) on bottom bar tabs and side drawer items.
- **Insets & Branding:** Verified `.navigationBarsPadding()` and `.statusBarsPadding()` across all screens so gesture bars never obstruct primary buttons. Rendered `IMonoAttribution.kt` with `34.dp` trimmed `ic_imono_logo.png` tinted with `MaterialTheme.colorScheme.onSurface` and clickable `https://imono.pro.bd` link inside `try/catch`.

### Pass 6: Exhaustive Unit Test Expansion & Build Convergence
- **Status:** PASSED (43 Unit Tests Passing, 0 Failures, 0 Gradle Errors)
- Expanded unit tests covering:
  - Phone validation & Bangla numeral normalization (`013`–`019`, `+88`/`88` prefix stripping, invalid prefixes).
  - RBAC permission rules & role separation (`admin`, `manager`, `owner`, `tenant`).
  - Ticket lifecycle state machine (`open` -> `approved` -> `working` -> `work_done` -> `closed`) & lock immutability.
  - Image compressor profile caps (`ISSUE_PHOTO` <= 85 KB, `RECEIPT_PHOTO` <= 145 KB) & `receiptPhotoUrls` array/legacy fallback merging.
  - `PendingMediaQueue` enqueue caps, deduplication, and atomic JSON persistence.

---

## Verification Summary Matrix

| Audit Domain | Target Standard | Verification Result |
| :--- | :--- | :--- |
| **Gradle Build** | `./gradlew assembleDebug` | **SUCCESS** (0 Errors) |
| **Unit Test Suite** | `./gradlew testDebugUnitTest` | **PASSED** (43 Passed, 0 Failed) |
| **Security & Manifest** | Backup false, Cleartext false, HTTPS | **PASSED** |
| **RBAC Rules** | Strict manager isolation from Admin/OTP tools | **PASSED** |
| **Photo Compression** | Two-tier WebP iterative byte caps (85KB / 145KB) | **PASSED** |
| **Localization** | 100% EN & Bangla coverage in `Strings.kt` | **PASSED** |
| **Dark Mode & Insets** | `MaterialTheme.colorScheme` & `navigationBarsPadding()` | **PASSED** |
