# BashaCare — Cross-Platform Senior-Accessible Residential Maintenance, Billing & Audit System

> **Developed by [iMono](https://imono.pro.bd)** • **Live Web Portal:** [https://bashacare-web.vercel.app](https://bashacare-web.vercel.app) • **GitHub:** [https://github.com/MonowarHusain/BashaCare](https://github.com/MonowarHusain/BashaCare)

[![Platform](https://img.shields.io/badge/Platform-Android%20(Kotlin)%20%2B%20Web%20(Next.js%2014)-007AFF?style=flat-square)](#11-tech-stack-summary)
[![Backend](https://img.shields.io/badge/Backend-Firebase%20Spark%20%2B%20Vercel%20Node.js-10B981?style=flat-square)](#7-system-architecture--monorepo-structure)
[![Accessibility](https://img.shields.io/badge/Accessibility-EN%20%2F%20%E0%A6%AC%E0%A6%BE%E0%A6%82%E0%A6%B2%E0%A6%BE%20%7C%20A--%20A%20A%2B%20%7C%20TTS-F59E0B?style=flat-square)](#6-complete-feature-breakdown)
[![Tests](https://img.shields.io/badge/Android%20JVM%20Tests-69%20Passed%20(15%20Suites)-16A34A?style=flat-square)](#13-testing-engineering-challenges-solved--future-roadmap)

| Academic Submission Metadata | Details |
| :--- | :--- |
| **Course** | `CSE 489 — Mobile Application Development` |
| **Student Name** | Monowar Husain Omi |
| **Student ID** | `22301098` |
| **BRACU Email** | [`monowar.husain@g.bracu.ac.bd`](mailto:monowar.husain@g.bracu.ac.bd) |
| **Institution** | Department of Computer Science and Engineering, BRAC University |
| **Developer Credit** | [iMono](https://imono.pro.bd) |

---

## Table of Contents

1. [Overview & Quick Links](#1-overview--quick-links)
2. [Mandatory `/docs` Submission Deliverables Index](#2-mandatory-docs-submission-deliverables-index)
3. [Evaluator Demo Accounts & Dummy Credentials](#3-evaluator-demo-accounts--dummy-credentials)
4. [Problem Statement & Solution Overview](#4-problem-statement--solution-overview)
5. [4-Role RBAC Permissions Matrix](#5-4-role-rbac-permissions-matrix)
6. [Complete Feature Breakdown](#6-complete-feature-breakdown)
7. [System Architecture & Monorepo Structure](#7-system-architecture--monorepo-structure)
8. [Screen Map & Web Route Map](#8-screen-map--web-route-map)
9. [Backend REST API Reference (All 11 Endpoints)](#9-backend-rest-api-reference-all-11-endpoints)
10. [Database Schema & Security Architecture](#10-database-schema--security-architecture)
11. [Tech Stack Summary](#11-tech-stack-summary)
12. [Local Setup, Build & Deployment Guide](#12-local-setup-build--deployment-guide)
13. [Testing, Engineering Challenges Solved & Future Roadmap](#13-testing-engineering-challenges-solved--future-roadmap)

---

## 1. Overview & Quick Links

**BashaCare** (বাসা-কেয়ার) is an offline-first Android application (`Kotlin + Jetpack Compose`) paired with a companion Next.js Web Portal (`TypeScript + App Router + Vercel APIs`) built for apartment committees, caretakers/managers, flat owners (including Non-Resident Bangladeshis / NRBs), and tenants in urban Bangladesh.

- **Live Web Application:** [https://bashacare-web.vercel.app](https://bashacare-web.vercel.app)
- **Source Repository:** [https://github.com/MonowarHusain/BashaCare](https://github.com/MonowarHusain/BashaCare)
- **Submission & Docs Folder:** [`./docs/`](./docs/)
- **Android Build Target:** `minSdk = 26` (Android 8.0), `targetSdk = 35` (Android 15), `compileSdk = 35`

---

## 2. Mandatory `/docs` Submission Deliverables Index

All academic submission artifacts, diagrams, technical specifications, and AI disclosures are unified in [`docs/`](./docs/):

| Deliverable | File Path | Status | Description |
| :--- | :--- | :--- | :--- |
| **Submission Index** | [`docs/README.md`](./docs/README.md) | Included | Master index of submission artifacts and engineering reports |
| **System Architecture Report** | [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | Included | Firebase Spark + Vercel Node.js + Room/WorkManager architecture & Resend workflows |
| **Security & RBAC Spec** | [`docs/SECURITY.md`](./docs/SECURITY.md) | Included | 4-role RBAC rules, OTP privacy guarantees, and server verification gates |
| **Wireframe Diagrams (PDF)** | [`docs/bashacare-wireframe-v2.pdf`](./docs/bashacare-wireframe-v2.pdf) · [`docs/bashacare-wireframe.pdf`](./docs/bashacare-wireframe.pdf) | Included | Complete multi-screen UI wireframes and role user flows |
| **Detailed ER / Schema Diagrams (PDF)** | [`docs/bashacare-schema-v2.pdf`](./docs/bashacare-schema-v2.pdf) · [`docs/bashacare-schema-detailed.pdf`](./docs/bashacare-schema-detailed.pdf) | Included | Firestore document collections, relationships, and Room cache schema |
| **Firestore Schema Docs** | [`docs/firestore-schema.md`](./docs/firestore-schema.md) · [`docs/firestore-schema.json`](./docs/firestore-schema.json) | Included | Extracted live + source-cross-checked Firestore schema specification |
| **AI Usage Declaration** | [`docs/AI_DECLARATION.md`](./docs/AI_DECLARATION.md) | Included | Formal CSE 489 AI usage disclosure and signed responsibility declaration |
| **AI Prompts Log** | [`docs/AI_Prompts_Log.md`](./docs/AI_Prompts_Log.md) | Included | Chronological prompt phase index and artifact mapping |
| **Android Design Spec** | [`docs/notes/ANDROID_DESIGN.md`](./docs/notes/ANDROID_DESIGN.md) | Included | Apple Health / Native Utilitarian Jetpack Compose design system & Stitch tokens |
| **Android QA Report** | [`docs/notes/ANDROID_QA_REPORT.md`](./docs/notes/ANDROID_QA_REPORT.md) | Included | Multi-pass security, Compose stability, media pipeline, and unit test audit |
| **Android Feature Inventory** | [`docs/notes/ANDROID_FEATURE_INVENTORY.md`](./docs/notes/ANDROID_FEATURE_INVENTORY.md) | Included | Complete screen directory, Room SQLite schema, and showcase files |
| **Web & Firebase Feature Inventory** | [`docs/notes/WEB_FIREBASE_FEATURE_INVENTORY.md`](./docs/notes/WEB_FIREBASE_FEATURE_INVENTORY.md) | Included | Complete Next.js route map, REST APIs, and Firestore rules/indexes breakdown |

---

## 3. Evaluator Demo Accounts & Dummy Credentials

All seeded demo resident/manager accounts share the password **`BashaCare@2026`** (defined in [`web/src/lib/seedDemoData.ts`](./web/src/lib/seedDemoData.ts) and accessible via **Settings -> Admin Utilities -> Seed Dhaka Demo Data** on any Admin building). Email verification is automatically bypassed for `@bashacare.demo` demo accounts.

| Role | Full Name | Assigned Flat(s) | Apartment Code | Mobile Number | Email / Username | Password | What to Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Admin / Founding Owner** | `<ENTER_ADMIN_NAME>` | `<ENTER_ADMIN_FLAT>` | `<ENTER_APARTMENT_CODE>` *(e.g. `BSH-XXXX`)* | `<ENTER_ADMIN_PHONE>` | `<ENTER_ADMIN_EMAIL>` | `<ENTER_PASSWORD>` | `AdminFusedHomeScreen`, Verify/Flag Receipts, `Admin Override Close`, Bills & Ledger, NRB Monthly Digest, Seed/Clear Demo Data, Members Invite/Merge |
| **Manager** *(Approved)* | Rafiqul Alam | `Office` | `<ENTER_APARTMENT_CODE>` | `01711-100201` (`01711100201`) | `rafiq.mgr@bashacare.demo` (`rafiq_mgr`) | `BashaCare@2026` | Log Proxy Ticket, mark `Work Done`, upload Proof (`max 2`) & Receipt (`max 2`) WebP photos, verify **`completionOtp` & `Admin Override` are strictly hidden**, log Diesel/Payroll, petty cash `<= ৳500` cap |
| **Flat Owner** *(Approved)* | Kamrul Hasan | `2A` | `<ENTER_APARTMENT_CODE>` | `01712-304050` (`01712304050`) | `kamrul.2a@bashacare.demo` (`kamrul_2a`) | `BashaCare@2026` | Submit ticket + compressed Issue photos (`max 3`), view 4-digit `completionOtp` & **Listen (TTS)**, approve `> ৳2,000` estimates, verify receipts, view own flat + read-only Common Fund ledger |
| **Flat Owner** *(Approved)* | Salma Begum | `3B` | `<ENTER_APARTMENT_CODE>` | `01817-556677` (`01817556677`) | `salma.3b@bashacare.demo` (`salma_3b`) | `BashaCare@2026` | Multi-owner isolation check (cannot view `2A` or `5B` private repair bills), submit monthly service bill `bKash`/`Nagad` TrxID |
| **Flat Owner** *(Approved)* | Nusrat Jahan | `5B` | `<ENTER_APARTMENT_CODE>` | `01715-889900` (`01715889900`) | `nusrat.5b@bashacare.demo` (`nusrat_5b`) | `BashaCare@2026` | Owner of tenant-occupied `5B`; sees pre-move-in history (`Oct 2026`) that tenant `tanvir_5b` cannot see |
| **Tenant** *(Approved, Post-Nov-1 Cutoff)* | Tanvir Ahmed | `5B` | `<ENTER_APARTMENT_CODE>` | `01911-223344` (`01911223344`) | `tanvir.5b@bashacare.demo` (`tanvir_5b`) | `BashaCare@2026` | Verify **Tenant Move-In Cutoff** (hides `5B` tickets before `Nov 1, 2026`, shows `common` area tickets), verify `/ledger`, `/flats`, and `building_expenses` are blocked, view OTP & raise tickets |
| **Tenant** *(Approved, Post-Sep-15 Cutoff)* | Farhana Rahman | `6A` | `<ENTER_APARTMENT_CODE>` | `01670-445566` (`01670445566`) | `farhana.6a@bashacare.demo` (`farhana_6a`) | `BashaCare@2026` | Submit service bill TrxID, verify receipt on flat `6A`, test Bangla (`বাংলা`) UI + Large Text (`A+`) & Easy Mode |
| **Owner** *(Pending Approval)* | Mahmudul Haque | `6A` | `<ENTER_APARTMENT_CODE>` | `01718-778899` (`01718778899`) | `mahmud.6a@bashacare.demo` (`mahmud_6a`) | `BashaCare@2026` | Pending join request gating (`PendingApprovalScreen`); Admin/Manager can approve from `/members` or `MemberRequestsScreen` |
| **Tenant** *(Pending Approval)* | Sajjad Hossain | `7B` | `<ENTER_APARTMENT_CODE>` | `01819-332211` (`01819332211`) | `sajjad.7b@bashacare.demo` (`sajjad_7b`) | `BashaCare@2026` | Pending join request gating (`PendingApprovalScreen`); approve/reject flow |

> **Note:** On a brand-new Firebase project, sign up via `/register` or `/onboarding` -> **Register New Building** to become the Founding Admin (`BSH-XXXX` code auto-generated), then click **Settings -> Admin Utilities -> Seed Dhaka Demo Data** to provision all 8 accounts above plus 8 flats, 14 realistic Dhaka tickets, 6 notices, service bills, diesel logs, payroll, and maintenance schedules in one click.

> **Local Emulator Demo:** For offline evaluation with `firebase emulators:start --only auth,firestore --project demo-bashacare-s1`, run `node web/scripts/seed-emulator.mjs` to create isolated building `bldg_demo` (Code: `DEMO1234`) with `admin@bashacare.test`, `manager@bashacare.test`, `owner@bashacare.test`, and `tenant@bashacare.test` (password: `Password123!`). Never run demo seeders against production buildings.

### 2-Minute Evaluator Walkthrough

1. **Signing In (Android & Web):**
   - Switch between **`Mobile`** (`11-digit BD number`, e.g. `01712304050` + Password) and **`Email`** (`email` or `@username` + Password) on [`/login`](./web/src/app/login/page.tsx) or Android `LoginScreen`.
   - *ZendSMS OTP note:* 6-digit SMS OTP is reserved for **Activate Account** (first-time invited mobile users without email), **Forgot Password** (`reset_password`), and **Emergency OTP Login** (`emergency_login`). Standard daily sign-in uses **Mobile + Password** or **Email + Password**.
2. **Test Owner Flow (`kamrul.2a@bashacare.demo` / `BashaCare@2026`):**
   - Create a repair ticket with up to **3 WebP-compressed Issue photos**, check the **4-digit Completion OTP**, tap **Listen to Code (EN/বাংলা TTS)**, approve an estimate `> ৳2,000`, and inspect Common Fund ledger read-only.
3. **Test Manager Flow (`rafiq.mgr@bashacare.demo` / `BashaCare@2026`):**
   - Open the same ticket in `CompleteJobScreen` / `TicketDrawer` — verify `completionOtp`, `Verify Receipt`, and `Admin Override` are **completely absent**. Upload up to **2 Proof-of-Work photos** + **2 Vendor Receipt photos**, mark **`Work Done`**, enter the resident's 4-digit OTP to lock the ticket, or test petty cash cap validation (`<= ৳500`).
4. **Test Tenant Privacy Isolation (`tanvir.5b@bashacare.demo` / `BashaCare@2026`):**
   - Verify Flat `5B` tickets created before `Nov 1, 2026` are hidden, while `COMMON` tickets and post-move-in tickets remain visible, and Financial Ledger / Flats Directory are completely blocked.
5. **Test Admin Command Center & Cross-Platform Sync (Founding Admin):**
   - Switch between Android and [https://bashacare-web.vercel.app](https://bashacare-web.vercel.app): verify receipts uploaded on Android render immediately on Web, click **Verify Receipt**, test **`Admin Override Close`**, generate monthly service bills with **40% vacant discount**, export `.xlsx` / `.pdf` ledger reports, and preview the **NRB Monthly Email Digest**.

---

## 4. Problem Statement & Solution Overview

### Urban Apartment Challenges in Bangladesh
1. **Fragmented WhatsApp Communication:** Repair requests, plumbing emergencies, and lift breakdowns get buried inside noisy building WhatsApp groups with no audit trail or status accountability.
2. **Cash-Memo & Petty-Cash Trust Gaps:** Caretakers handle parts, labor, and cash purchases without verified receipts or resident sign-off, sparking committee disputes—especially with NRB flat owners abroad.
3. **Senior-Citizen Accessibility Barriers:** Elderly flat owners struggle with English-only micro-UI apps, small touch targets, and tiny 4-digit codes.
4. **Unverified bKash / Nagad Utility Payments & Basement Dead Zones:** Monthly service charge reconciliation relies on manual paper registers, and caretakers in generator rooms/basements frequently lose mobile data mid-update.

### How BashaCare Solves Every Gap
- **Structured Repair State Machine + Anti-Fraud Dual Gate:** Every repair moves through `open -> awaiting_approval (> ৳2,000) -> in_progress -> work_done -> completed/closed (isLocked = true)`, requiring **both** compressed vendor cash-memo photo(s) (when cost `> ৳0`) **and** resident 4-digit OTP confirmation (or Admin-logged override).
- **Zero-Cost Offline-First Architecture:** Android persists tickets, notices, and compressed `.webp` photos in **Room SQLite + `PendingMediaQueue`**, syncing automatically via **WorkManager** on reconnect—while Web and Android compress receipts client-side to `<= 145 KB` so ImageKit.io stays within Spark-era zero-cost quotas.
- **Bilingual Senior Accessibility (`EN / বাংলা`):** Instant language switching, `A- / A / A+` font scaling, `68.dp` Easy View buttons, offline EN/বাংলা Text-to-Speech read-aloud (`Listen to Code`), and printed/WhatsApp-ready large-text receipts.

---

## 5. 4-Role RBAC Permissions Matrix

Permissions are enforced across **3 independent layers**: Client UI -> Vercel Node.js API (`serverAuth.ts`) -> Cloud Firestore Security Rules (`firebase/firestore.rules`).

| Capability / Action | `admin` *(Committee / Founding Owner)* | `manager` *(Caretaker)* | `owner` *(Flat Owner / NRB)* | `tenant` *(Resident Renter)* |
| :--- | :---: | :---: | :---: | :---: |
| **Raise Maintenance Ticket (Flat / Common)** | Yes (All flats) | Yes (`LogProxyTicket`) | Yes (Assigned `flatIds` + Common) | Yes (Assigned `flatIds` + Common) |
| **Upload Issue ("Before") Photos (Max 3)** | Yes | Yes | Yes (Own/Common/Created) | Yes (Own/Common/Created) |
| **Tenant Pre-Move-In Ticket Isolation** | Sees all history | Sees all history | Sees all own flat history | **Strict cutoff (`>= tenantMoveInDate`)** |
| **Approve / Reject Repairs `> ৳2,000`** | Yes (Fallback + Common) | **No** (Emergency Override w/ reason only) | Yes (Own `flatIds`) | **No** |
| **Enter Costs, Vendor & Mark `Work Done`** | Yes | Yes (`<= ৳500` petty cash cap) | **No** | **No** |
| **Upload Proof ("After", Max 2) & Receipt (Max 2)** | Yes | Yes | **No** | **No** |
| **View 4-Digit Completion OTP & TTS Listen** | Yes (Common + own flats) | **NEVER (Hidden)** | Yes (Own `flatIds`) | Yes (Own `flatIds`) |
| **Verify / Flag Uploaded Vendor Receipts** | Yes (Any ticket) | **NEVER (`403` blocked)** | Yes (Own `flatIds`) | Yes (Own `flatIds`) |
| **Force-Close Ticket (`Admin Override`)** | Yes (With logged reason) | **NEVER (`403` blocked)** | **No** | **No** |
| **Monthly Service Bills & TrxID Verification** | Full (Generate, Verify, Paid, Undo) | Generate, Verify TrxID, Record Cash | View own flats & submit TrxID | View own flats & submit TrxID |
| **Common Fund Ledger, Diesel & Payroll** | Full (`All`, `Common`, `Petty Cash`, Notes) | Operational + Petty Cash Due | Read-only Common + own flats | **STRICTLY BLOCKED** |
| **Preventive Maintenance Schedules** | Full CRUD | Full CRUD | Read-only | Read-only (`Schedules` tab only) |
| **NRB Monthly Email Digest (Resend Batch)** | Yes (`admin` only) | **No** | Receives email digest | **No** |
| **Members Directory, Invite & Multi-Flat Merge** | Full (All roles + delete) | Approve/Invite `owner` & `tenant` only | **No** | **No** |
| **Building Settings & Demo Utilities** | Yes | **No** | **No** | **No** |

---

## 6. Complete Feature Breakdown

### 6.1 Authentication, Activation & Account Recovery
- **Phone + Password Primary Login (`POST /api/auth/phone-login`):** Accepts 11-digit Bangladesh mobile numbers (`^01[3-9]\d{8}$` for `013`–`019`), automatically converts Bangla digits (`০-৯` -> `0-9`), strips `+88`/`88`/spaces/dashes, verifies password via Identity Toolkit, and mints Firebase Custom Tokens.
- **Email / `@username` + Password & Google Sign-In:** Includes `GoogleOnboardingModal`, `@username` lookup via `usernames/{username}`, and email password reset links.
- **Single-Key ZendSMS Purpose-Based OTP (`activate`, `reset_password`, `emergency_login`):**
  - Requires only `ZEND_SMS_API_KEY` (auto-fetches & caches active `sender_id` from ZendSMS).
  - Enforces **60-second cooldown**, **6 OTPs / 24h cap**, **5-minute expiration**, **5 verify attempt lock**, SHA-256 hashed OTP storage in `sms_otp_challenges`, and URL-free SMS copy (`- Developed by iMono`) to avoid Teletalk `015` operator spam filtering.
- **Android SMS User Consent API:** Zero-permission 1-tap SMS OTP autofill (`SmsRetriever.startSmsUserConsent`).
- **Mandatory Profile Completion (`/complete-profile`):** Forces first-time invited members (`mustChangePassword: true`) to set a personal password before entering the workspace.

### 6.2 Senior-Citizen Accessibility & UX (`DESIGN.md`)
- **Bilingual `EN / বাংলা` Toggle:** Live localization across Android (`Strings.kt`) and Web (`i18n.ts`), plus `formatTaka` (`৳ ২,৫০০` / `৳ 2,500`) and `toLocaleDigits` with `tabular-nums`.
- **Dynamic Text Scaling & Easy View:** Persistent `A-` (`0.85x` / `100%`), `A` (`1.0x` / `115%`), `A+` (`1.15x` / `130%`) font scaling, plus Android `Easy Mode` boosting interactive controls to `68.dp` minimum height (`48px–56px` on Web).
- **OLED Dark & High-Contrast Light Surfaces:** Light (`#FBFBFD` / `#FFFFFF`, dark slate `#111114` ink) and OLED Dark (`#0B0B0D` / `#1C1C1E`), `1px` hairline borders, zero faint low-contrast body text.
- **Bilingual Read-Aloud TTS:**
  - *Web (`/api/tts`):* `speechNormalizer.ts` converts currency, flat names, and OTP digits (`"4829"` -> `"চার, আট, দুই, নয়"`) before synthesizing neural audio via **Azure AI Speech F0** (`bn-BD-NabanitaNeural` / `PradeepNeural`) or **Gemini 3.8 Flash-Lite TTS**, falling back cleanly to browser Web Speech.
  - *Android (`SpeechHelper.kt` & `SpeechTextNormalizer.kt`):* Lazy-initialized offline `TextToSpeech` with Voice Picker & Google TTS fallback.
- **Calm Navigation Feedback:** `TopNavigationLoader` (`3px` `#007AFF` top progress bar) + App Router skeleton loaders on Web; `BashaCareTopProgressBar`, `BashaCareScreenSkeleton`, and tactile haptics on Android.

### 6.3 Offline-First 3-Bucket Photo Pipeline & WebP Compression
Zero Firebase Storage usage (works 100% on Firebase Spark free tier) using two-profile iterative WebP compression + Firebase-authenticated HMAC-SHA1 ImageKit signing:

| Bucket | Who Uploads | Max Photos | Compression Profile | Dimensions & Byte Budget |
| :--- | :--- | :---: | :--- | :--- |
| **Issue ("Before") Photos** | `owner`, `tenant`, `manager`, `admin` | **3** | `ISSUE_PHOTO` / `"issue"` | Max `960px` • Target `<= 65 KB` • Hard Cap `<= 85 KB` (`q 68 -> 38`) |
| **Proof of Work ("After")** | `manager`, `admin` | **2** | `ISSUE_PHOTO` / `"issue"` | Max `960px` • Target `<= 65 KB` • Hard Cap `<= 85 KB` (`q 68 -> 38`) |
| **Vendor Receipts / Cash Memos** | `manager`, `admin` *(Required if cost `> ৳0`)* | **2** | `RECEIPT_PHOTO` / `"receipt"` | Max `1150px` • Target `<= 115 KB` • Hard Cap `<= 145 KB` (`q 76 -> 48`) |

- **End-to-End Reliability:** Immediate persistent compression to `filesDir/pending_uploads/*.webp` on Android (with `ImageDecoder` API 28+ fallback for HEIC), foreground upload when online, atomic disk `PendingMediaQueue` + `WorkManager` retry on basement drops, Base64 data URI multipart upload with exact `Content-Length`, explicit `[1/4]`–`[4/4]` `PhotoUploadDebug` telemetry + inline retry banners, ImageKit CDN transforms (`?tr=w-320,q-55,f-webp` thumbs, `?tr=w-1080,q-72,f-webp` zoom) with automatic raw-URL fallback on error, and pinch-to-zoom lightbox.

### 6.4 Repair Lifecycle & Anti-Fraud Closure
- **Stages:** `open` -> `awaiting_approval` (`totalCost > ৳2,000` unless `isEmergencyOverride`) -> `in_progress` -> `work_done` -> `completed` / `closed` (`isLocked = true`).
- **Dual-Gate Closure (`/api/tickets/close-gate`):**
  1. `mark_work_done`: Marks work finished + attaches proof/receipt photos without blocking on resident availability.
  2. `verify_otp`: Enforces mandatory receipt (`totalCost > 0`), verifies timing-safe 4-digit OTP, and permanently locks the ticket.
  3. `admin_override`: `admin`-only audited force-close when resident is unreachable (requires reason; can optionally waive receipt with reason).
- **Non-Blocking Receipt Audit (`/api/tickets/verify-receipt`):** Receipts start as `"unverified"` and are audited by `admin` or the flat's `owner`/`tenant` (`manager` strictly blocked). Both platforms include an `Unverified Receipts` filter pill.

### 6.5 Billing, Common Fund Ledger, Operations & NRB Digest
- **Service Charge Billing:** Generate monthly bills (`baseCharge`, `wasaShare`, `generatorShare`, `otherCharge`), auto-apply `40%` vacant-flat discount strictly to `baseCharge`, submit resident `bKash`/`Nagad`/`Rocket`/`Bank`/`Cash` TrxIDs, and atomically verify inside a Firestore transaction to issue `BC-YYYYMM-FLAT-XXXX` + email receipt via Resend.
- **Accountant Ledger & Committee Cashflow:** Tracks collected service charges vs. locked ticket repairs, generator diesel refills (with `L/hr` burn-rate tracking), staff payroll (`Copy Previous Month`), lift AMC/utilities, Treasurer adjustment notes, and exports to **Excel (`.xlsx`)** and **PDF** (`jsPDF`).
- **Preventive Maintenance & Notices:** Tracks recurring intervals (`Water Tank`, `Lift`, `Generator`, `Fire Safety`, `Civil`) with overdue indicators, one-tap Notice posting, urgent-first notice sorting, and WhatsApp/Print receipt sharing.
- **NRB Monthly Email Digest (`/api/send-monthly-digest`):** Admin-triggered Resend Batch API report summarizing monthly balance sheet + per-flat dues with dry-run HTML preview.

---

## 7. System Architecture & Monorepo Structure

```mermaid
flowchart TB
    subgraph Clients["Client Applications (EN / বাংলা | Offline-First & Senior-Accessible)"]
        AND["Android App (Kotlin + Jetpack Compose)<br/>Room v3 SQLite • WorkManager • ImageDecoder/WebP • TTS"]
        WEB["Next.js 14 Web Portal (App Router + Tailwind)<br/>Canvas WebP Compressor • SheetJS Excel • jsPDF • ⌘K Palette"]
    end

    subgraph Vercel["Vercel Node.js API Layer (web/src/app/api/**)"]
        AUTH_API["/api/auth/* (phone-login, sms-otp/send, sms-otp/verify)"]
        TICKET_API["/api/tickets/* (close-gate, verify-receipt) & /api/upload-sign & /api/imagekit/auth"]
        ACCT_API["/api/invite-member • /api/verify-bill-payment • /api/send-monthly-digest • /api/tts"]
    end

    subgraph Cloud["External & Cloud Services"]
        FB["Firebase Auth + Cloud Firestore<br/>(Spark Tier • Strict RBAC firestore.rules)"]
        IK["ImageKit.io CDN<br/>(HMAC-SHA1 Signed Uploads • w-320 / w-1080 WebP)"]
        ZEND["ZendSMS REST API<br/>(6-Digit Bangladesh OTP & Invites)"]
        RESEND["Resend Email & Batch API<br/>(Member Invites, TrxID Receipts, NRB Digest)"]
        TTS["Azure Speech F0 / Gemini 3.8 Flash-Lite TTS"]
    end

    AND <-->|"Real-time Listeners + Offline Sync"| FB
    WEB <-->|"Real-time Snapshots + WebAuth"| FB
    AND -->|"Bearer ID Token"| Vercel
    WEB -->|"Bearer ID Token"| Vercel
    AND -->|"Direct Signed POST (Base64 WebP)"| IK
    WEB -->|"Direct Signed POST (Blob WebP)"| IK
    Vercel -->|"Firebase Admin SDK"| FB
    Vercel --> ZEND
    Vercel --> RESEND
    Vercel --> TTS
```

### Annotated Monorepo Directory Tree

```text
BashaCare/
├── android/                          # Native Kotlin + Jetpack Compose Android client (Min SDK 26, Target SDK 35)
│   ├── app/build.gradle.kts          # Compiles API_BASE_URL (https://bashacare-web.vercel.app), Compose, Room, WorkManager
│   └── app/src/
│       ├── main/java/com/imono/bashacare/
│       │   ├── data/local/           # AppDatabase (v4 + legacy quarantine), CacheEntities, CacheDao, PendingSyncDao, PendingMediaQueue, SyncWorker
│       │   ├── data/model/           # Safe Firestore document mappers (Models.kt, AccountingModels.kt)
│       │   ├── data/repository/      # Auth, Building, Invite, Notice, Ticket, TicketMedia, Accounting repositories
│       │   ├── ui/components/        # BashaCarePhotoComponents, TicketPhotoComponents, RepairProgressTracker, IMonoAttribution
│       │   ├── ui/screens/           # Auth, Onboarding, AdminFusedHome, ResidentScreens, ManagerScreens, ServiceBilling, Operations, BillsLedger, AccountTab
│       │   ├── ui/viewmodel/         # MainViewModel (state flows, upload stage telemetry, immediate + offline upload orchestration)
│       │   ├── util/                 # BashaCareImageCompressor, MediaPickerHelper, DomainMath, PhoneValidation, SpeechHelper, PdfService, PaymentSessionManager, FirebaseEmulatorConfig
│       │   └── worker/               # MediaClosureSyncWorker (Mutex-locked non-blocking background photo & OTP sync)
│       └── test & androidTest/       # 15 JUnit JVM suites (69 tests incl. sqlite-jdbc) + instrumented Room v3->v4 tests
├── web/                              # Next.js 14 App Router Web Portal + Vercel Serverless APIs
│   ├── next.config.mjs               # ImageKit CDN pattern (`ik.imagekit.io`), `@sparticuz/chromium-min`, bundled Bengali PDF fonts
│   ├── package.json                  # Pinned dependencies (`firebase-admin@12.7.0`, `next@14.2.18`, `puppeteer-core`, `qrcode`, `resend`, `xlsx`)
│   ├── scripts/                      # Automated policy, security emulator, ticket chat emulator, PDF E2E & `seed-emulator.mjs`
│   └── src/
│       ├── app/                      # App Router pages (/, /login, /register, /dashboard, /tickets, /billing, /operations, /notices, /flats, /ledger, /members, /settings, /verify/document/[token])
│       ├── app/api/                  # 21 Node.js serverless endpoints (auth, tickets/otp, tickets/conversation*, documents/pdf|verify|branding, bkash/*, billing, digest, tts)
│       ├── components/               # AppShell, CommandPalette, CreateTicketModal, TicketDrawer, TicketsView, Ledger/Billing/Operations drawers
│       ├── context/                  # AuthContext, WorkspaceDataContext, I18nContext, PreferencesContext, SeniorPreferencesContext
│       └── lib/                      # serverAuth.ts, firebaseAdmin.ts, constants.ts, domainMath.ts, imageCompression.ts, imageUpload.ts, zendSms.ts, exportUtils.ts
├── firebase/
│   ├── firestore.rules               # Comprehensive 4-role RBAC rules, ticket lock immutability & server-only OTP lock
│   └── firestore.indexes.json        # 14 composite Firestore query indexes
├── docs/                             # Unified CSE 489 submission deliverables (Diagrams, Schema, Architecture, Security, AI Declaration, QA & GitHub Pages assets)
├── project-docs/                     # Original LaTeX-exported diagrams and declaration archive
├── scripts/                          # Local administrative demo seed helper (`seed-demo.mjs`)
├── website/                          # Promotional static Vite micro-site
└── README.md                         # Project documentation & evaluator guide
```

---

## 8. Screen Map & Web Route Map

### 8.1 Android Jetpack Compose Screens (`android/`)
| Route / Screen | Role Visibility | Primary Purpose |
| :--- | :--- | :--- |
| `login`, `register`, `verify_email`, `complete_profile` | Guest / Onboarding | `[ Mobile \| Email ]` login, ZendSMS OTP recovery, registration, forced initial password reset |
| `onboarding`, `pending_approval` | Unassigned / Pending | Create building (`BSH-XXXX`) or join via apartment code with pending manager approval |
| `resident_home` / `manager_home` | All Approved | Role-switched hub: `AdminFusedHomeScreen` (Admin KPI & Quick Hub), `ManagerTileHubScreen`, or `ResidentTileHubScreen` |
| `resident_repairs` / `manager_repairs` | All Approved | Role-scoped repair queues with status & unverified receipt filters |
| `create_ticket` / `log_proxy_ticket` | Resident / Manager / Admin | Bilingual step-by-step ticket creation, voice input, immediate pre-compressed 3 Issue photo picker |
| `ticket_detail/{id}` / `complete_job/{id}` | Resident / Manager / Admin | 3-bucket photo sections + lightbox, OTP display/TTS (hidden from Manager), cost entry, `Work Done`, `Admin Override`, Receipt Audit |
| `bills_ledger`, `service_billing`, `operations` | Scoped by RBAC | Monthly bills, TrxID submission/verification, diesel burn-rate log, payroll, PM schedules, NRB digest |
| `notices`, `member_requests`, `receipt/{id}`, `settings` | Scoped by RBAC | Urgent-first notices + TTS, member approvals, shareable receipt + PDF export, accessibility (`A-`/`A`/`A+`, Easy Mode, Dark Mode) |
| *Admin Sub-Screens* | `admin` only | `ResidentsDirectoryScreen` (manage members & roles), `BuildingSettingsScreen` (monthly fees, payment info, banner notice) |

### 8.2 Web Portal Routes (`web/src/app/**`)
| Route | Role Visibility | Primary Purpose |
| :--- | :--- | :--- |
| `/` | Public | Product overview, 3-tier role architecture showcase, `iMono` footer |
| `/login`, `/register`, `/verify-email`, `/complete-profile`, `/onboarding` | Guest / Auth Flows | Phone+Password, ZendSMS OTP (`activate`/`reset_password`/`emergency_login`), Email/Username/Google sign-in, Apartment Code join/create |
| `/dashboard` | All Approved | `AppleHealthSummary`, priority approvals `> ৳2,000`, resident OTP + TTS cards, urgent notices, recent activity |
| `/tickets` | All Approved (Scoped) | Filter chips (including `Unverified Receipts`), Excel/PDF exports, `+ Raise Ticket` (`CreateTicketModal`), slide-over `TicketDrawer` |
| `/billing` | All Approved (Scoped) | Monthly service charge table, `GenerateBillsDrawer`, `SubmitTrxDrawer`, `RecordCashModal`, printable receipts (`BC-YYYYMM-FLAT-XXXX`) |
| `/operations` | All Approved (**`tenant` -> Schedules tab only**) | `Diesel Log` (`L/hr`), `Payroll & Fixed Overheads` (copy prev month), and `Preventive Maintenance Schedules` |
| `/notices` | All Approved (Create: `manager`/`admin`; Delete: `admin`) | Urgent/unread notice filtering + Neural/Web Speech TTS playback |
| `/flats` | `admin`, `manager`, `owner` (**`tenant` redirected**) | Flat directory, owner/tenant assignment, `tenantMoveInDate` boundary management |
| `/ledger` | `admin`, `manager`, `owner` (**`tenant` blocked**) | Accountant ledger tabs, `CommitteeCashflowCard`, `AdjustmentNoteModal`, `NrbDigestModal`, Excel (`.xlsx`) & PDF export |
| `/members` | `admin`, `manager` (**residents redirected**) | Building code banner, pending `join_requests`, member role/flat directory, `InviteMemberDrawer` (Email, Phone-only, or Multi-flat Merge) |
| `/settings` | All Approved (`AdminUtilitiesAccordion`: `admin` only) | Profile edit, building switcher, EN/বাংলা, Dark/Light, `A-/A/A+`, Neural TTS persona/speed test, password change, Dhaka Demo Seeder |

---

## 9. Backend REST API Reference (21 Serverless Endpoints)

All routes run on the Node.js runtime (`web/src/app/api/**`) using Firebase Admin SDK and native `fetch()`. Highlights across the 21 endpoints:

| Endpoint Group | Method | Auth / Role Guard | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/auth/*` (`phone-login`, `sms-otp/send`, `sms-otp/verify`) | `POST` | Public / SHA-256 OTP (`timingSafeEqual`) | BD 11-digit phone+password login & ZendSMS OTP recovery/activation minting Firebase Custom Tokens |
| `/api/upload-sign`, `/api/imagekit/auth` | `POST` / `GET` | Bearer + `requireBuildingRole` | Folder-scoped (`/bashacare/{buildingId}/tickets/{ticketId}`) ImageKit HMAC-SHA1 upload signatures |
| `/api/tickets/otp` | `POST` / `GET` | Bearer + `requireBuildingRole` (`manager` **blocked `403`** on `GET`) | Server-seals 4-digit completion OTPs inside server-only `ticket_secrets/{id}`; never exposed to Managers |
| `/api/tickets/close-gate`, `/api/tickets/verify-receipt` | `POST` | `close-gate`: `admin`/`manager`; `verify-receipt`: `admin`/`owner`/`tenant` (`manager` **`403`**) | Dual-gate repair closure (`mark_work_done`, `verify_otp`, `admin_override`) and cash memo audit separation |
| `/api/tickets/conversation`, `.../message`, `.../read` | `POST` | Bearer + `authorizeTicketConversationCaller` | F1-W 1-to-1 ticket threads (`feedback_threads/ticket_{id}`), `clientMessageId` dedup & per-user `readAtByUid` |
| `/api/documents/pdf`, `branding`, `verify` | `POST`/`GET`/`PUT` | Bearer + RBAC (`verify` public QR lookup) | F2-W 5 shared bilingual PDFs via Puppeteer/Chromium + HarfBuzz Bengali shaping & QR authenticity verification |
| `/api/bkash/create`, `callback`, `sandbox-session` | `POST`/`GET` | Bearer + Server verification | Sandbox/simulator tokenized checkout clearly marked `isSandbox: true` (no real-money charges in academic build) |
| `/api/invite-member`, `/api/verify-bill-payment`, `/api/send-monthly-digest`, `/api/tts` | `POST` | Bearer + `requireBuildingRole` (`digest`: `admin` only) | Member invite/merge, atomic `service_bills` receipt + email, Resend NRB digest, EN/বাংলা Neural TTS |

---

## 10. Database Schema & Security Architecture

### 10.1 Cloud Firestore Collections (`firebase/firestore.rules`) & 14 Composite Indexes (`firebase/firestore.indexes.json`)
| Collection | Doc ID Pattern | Access Control Summary |
| :--- | :--- | :--- |
| `users` | `{uid}` | Self or approved same-building member read (`pending` readable by `admin`/`manager`). Self-profile fields + committee membership updates strictly bounded; `delete: false`. |
| `usernames` | `{username}` | Direct `get` enabled for login resolution; `list: false`, immutable once created. |
| `buildings` | `{buildingId}` | Authenticated read (for apartment code lookup); `createdBy == auth.uid \|\| isBuildingAdmin`. |
| `join_requests` | auto ID | Self or `admin`/`manager` read; pending resident requests create/edit constrained to `owner`/`tenant`. |
| `flats` | `{buildingId}_{flatId}` | Approved member read; `admin`/`manager` create/update; `admin`-only delete. |
| `tickets` | auto ID | Approved member read; create enforces `isLocked != true`, `otpVerified != true`, `pettyCashCost <= 500`, `issue/photoUrls <= 3`, `proof <= 2`, empty receipt; **update permanently blocked once `isLocked == true` or `status in ['closed','completed']`**, and client mutation of `receiptVerification*` audit fields is forbidden. |
| `tickets/{ticketId}/audit_logs` | Subcollection | Append-only (`read, create` for approved members; `update, delete: false`). |
| `service_bills` | `{buildingId}_{monthKey}_{flatNumber}` | Approved member read; residents can only transition `status` to `'submitted'` with `paymentMethod`/`trxId` without altering `totalDue` or `baseCharge`. |
| `building_expenses` | auto ID | **Tenants strictly blocked from reading** (`admin`/`manager`/`owner` only); `admin`/`manager` create; `admin`-only edit/delete. |
| `maintenance_schedules` | auto ID | Approved member read; `admin`/`manager` write. |
| `notices` | auto ID | Approved member read; `admin`/`manager` write; `admin`-only delete. |
| `adjustment_notes` | auto ID | Approved member read; `admin`-only create/update/delete. |
| `routine_logs` | `{logId}` | Approved member read/create/update; `delete: false`. |
| `digest_logs` | `{buildingId}_{monthKey}_{sentAt}` | **`admin`-only read**; client writes forbidden (`allow write: if false`). |
| `memberships` | `{membershipId}` | Self (`userId`/`uid == auth.uid`) or approved member read; `admin`-only write. |
| `invitations` | `{inviteId}` | `admin`/`manager` read; client writes forbidden (Admin SDK only). |
| `sms_otps`, `sms_otp_challenges`, `sms_otp_rate_limits` | `{phone}` | `allow read, write: if false;` (strictly server Admin SDK only). |

*Composite Indexes (`14` defined in `firebase/firestore.indexes.json`):* Indexed across `tickets` (4), `join_requests`, `flats`, `buildings`, `adjustment_notes`, `memberships` (2), `service_bills`, `building_expenses`, `bills`, and `invitations`.

### 10.2 Android Offline Persistence (`AppDatabase` v4 & `PendingMediaQueue`)
- **Room Database (`AppDatabase.kt`, `version = 4`, `MIGRATION_3_4`):**
  - `tickets_cache` (`TicketEntity`): Caches full ticket metadata **plus** `issuePhotoUrlsJson`, `proofPhotoUrlsJson`, `receiptPhotoUrlsJson`, `receiptPhotoUrl`, `receiptUploadedAt`, `otpVerified`, `otpVerifiedAt`, and receipt verification audit columns so photos render reliably offline and online.
  - `notices_cache` (`NoticeEntity`): Caches building notices offline.
  - `pending_sync` (`PendingSyncEntity`): Queues offline `CREATE_TICKET`, `UPDATE_TICKET`, `COMPLETE_JOB`, and `CREATE_NOTICE` mutations for `SyncWorker` with `originatingUid`, `originatingBuildingId`, and `isQuarantined` fields so switching accounts never leaks offline writes (`MIGRATION_3_4` quarantines legacy unattributed operations automatically). `SyncWorker` strips `completionOtp`, creates tickets idempotently without overwriting server edits, and retains pending creates until server OTP provisioning succeeds.
- **Disk Queue (`PendingMediaQueue.kt` -> `filesDir/pending_uploads/queue.json`):** Quote/escape-safe JSON persistence for queued `ISSUE_PHOTO`, `PROOF_PHOTO`, `RECEIPT_PHOTO`, and `OFFLINE_OTP` jobs processed under a shared `Mutex` by `MediaClosureSyncWorker`.
- **Security Hardening:** `android:allowBackup="false"`, `android:usesCleartextTraffic="false"`, strict `FileProvider` path scoping (`res/xml/file_paths.xml`), and zero server API keys in Android source/APK.

---

## 11. Tech Stack Summary

| Layer | Technologies & Libraries |
| :--- | :--- |
| **Android App (`android/`)** | Kotlin `2.1.10`, Jetpack Compose (BOM `2025.02.00`), Material 3, Navigation Compose, Room SQLite (`2.6.1`), WorkManager (`2.10.0`), Coil Compose (`2.7.0`), Play Services SMS Auth (`18.1.0`), Google Credentials/ID, Android TTS, `ImageDecoder` / `BitmapFactory` WebP |
| **Web Portal (`web/`)** | Next.js `14.2.18` (App Router), React `18`, TypeScript `5`, Tailwind CSS `3.4`, Lucide React, SheetJS (`xlsx@0.18.5`), `jspdf@4.2.1` + `jspdf-autotable@5.0.9` |
| **Serverless & Auth** | Vercel Node.js Functions, `firebase-admin@12.7.0` (pinned for Vercel CJS stability), Firebase Auth (Email/Password, Google OAuth, Custom Tokens) |
| **Database & Rules** | Cloud Firestore (Spark Tier), `firestore.rules` (v2 CEL), `firestore.indexes.json` |
| **Media, SMS, Email & Speech** | ImageKit.io (HMAC-SHA1 signed uploads + CDN WebP transforms), ZendSMS REST API, Resend + Batch API, Azure AI Speech F0 / Gemini 3.8 Flash-Lite TTS |
| **Testing Tooling** | JUnit 4 (Android JVM), Node.js built-in `node:test` + `typescript` transpiler (`web/scripts/test-domain.mjs`), `eslint-config-next` |

---

## 12. Local Setup, Build & Deployment Guide

### Prerequisites
- **Android:** Android Studio (Ladybug+ with JDK 17 / Studio JBR), Android SDK `35`
- **Web:** Node.js `20+` and `npm`
- **Cloud Services:** Firebase project (Auth + Firestore), ImageKit.io account, ZendSMS API Key *(for SMS OTP)*, Resend API Key *(for transactional emails/digest)*

### Step 1: Web Portal & Serverless APIs (`web/`)
1. Install dependencies:
   ```bash
   cd web
   npm install
   ```
2. Copy `web/.env.example` to `web/.env.local` and fill in your credentials (**never commit real secrets**). Essential variables:
   ```env
   # Firebase Client SDK
   NEXT_PUBLIC_FIREBASE_API_KEY=
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
   NEXT_PUBLIC_FIREBASE_APP_ID=
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   NEXT_PUBLIC_ENABLE_TICKET_CHAT=true

   # Firebase Admin SDK (Vercel / Node.js API Routes)
   FIREBASE_PROJECT_ID=
   FIREBASE_CLIENT_EMAIL=
   FIREBASE_PRIVATE_KEY=

   # ImageKit.io Signed Uploads
   IMAGEKIT_PUBLIC_KEY=
   IMAGEKIT_PRIVATE_KEY=
   IMAGEKIT_URL_ENDPOINT=

   # bKash Tokenized Checkout (Sandbox / Simulator Only)
   BKASH_ENVIRONMENT=sandbox
   BKASH_FORCE_SIMULATOR=true
   BKASH_BASE_URL=https://tokenized.sandbox.bka.sh/v1.2.0-beta
   BKASH_USERNAME=
   BKASH_PASSWORD=
   BKASH_APP_KEY=
   BKASH_APP_SECRET=

   # ZendSMS OTP Gateway & Resend Email
   ZEND_SMS_API_KEY=
   RESEND_API_KEY=
   RESEND_FROM_EMAIL=
   ```
3. Run development server, isolated emulator demo seeding, and production verification:
   ```bash
   npm run dev
   npx tsc --noEmit
   npm run lint
   npm run build
   node --test scripts/test-domain.mjs scripts/test-security-policy.mjs scripts/test-pdf-policy.mjs scripts/test-ticket-chat-policy.mjs scripts/test-preferences-migration.mjs

   # Optional isolated local Firebase Emulator demo (never touches production):
   firebase emulators:start --only auth,firestore --project demo-bashacare-s1
   node scripts/seed-emulator.mjs
   ```

### Step 2: Android App (`android/`) & Compatibility
- **Android Compatibility:** `minSdk = 26` (Android 8.0+), `targetSdk = 35` (Android 15), `compileSdk = 35`, Kotlin `2.1.10`, Compose BOM `2025.02.00` (font scale up to `2.0f` / 200%).
- **Web Compatibility:** Next.js `14.2.18` (React `18`), Node.js `20+`, desktop/mobile browsers (verified at `390px`, `768px`, `1440px`, Dark Mode, EN/বাংলা, Easy View, 200% zoom).
1. Place your Firebase Android config file at `android/app/google-services.json` (git-ignored).
2. By default, both `debug` and `release` builds point to `https://bashacare-web.vercel.app` and live Firebase (`USE_EMULATOR = false`). Pass Gradle flags only for local emulator testing:
   ```bash
   cd android
   # Production/Staging build (default):
   ./gradlew testDebugUnitTest assembleDebug

   # Isolated Android Emulator + local Web dev build:
   ./gradlew assembleDebug -PBASHACARE_USE_EMULATOR=true -PBASHACARE_API_BASE_URL=http://10.0.2.2:3000
   ```
   *(On macOS without a global JDK on `PATH`, point `JAVA_HOME` to `/Applications/Android Studio.app/Contents/jbr/Contents/Home`.)*

### Step 3: Firebase Rules & Indexes (`firebase/`)
Deploy rules and composite indexes via Firebase CLI (or paste `firebase/firestore.rules` directly in Firebase Console -> Firestore -> Rules -> Publish):
```bash
firebase deploy --only firestore:rules,firestore:indexes
```

---

## 13. Testing, Engineering Challenges Solved & Future Roadmap

### Automated Test Verification
- **Android JVM Unit Tests (`./gradlew :app:testDebugUnitTest`): 69 / 69 Passed (15 Test Classes, 0 Failures, 0 Skipped)** — including `RoomMigrationTest` (real `sqlite-jdbc` v3-to-v4 migration + quarantine), `W12IntegrationPolicyTest` (`PdfService` fail-closed HTTP gate & `SyncWorker` OTP retry), `FinalIntegrationAndOwnershipTest`, `SecurityAndBillingRegressionTest`, `BashaCareFeatureSimulationTest`, `DomainMathTest`, `PendingMediaQueueTest`, `TicketMediaAndRbacTest`, `PhoneValidationTest`, `BashaCareImageCompressorTest`, `SpeechTextNormalizerTest`, `FormatUtilsTest`, `MessagingContractTest`, `OtpSecurityTest`, `ExampleUnitTest`.
- **Android Instrumentation Tests (`./gradlew :app:connectedDebugAndroidTest`): 3 / 3 Passed on Android AVD** — `RealRoomMigrationAndSessionTest` (real Android SQLite v3->v4 schema validation + `PendingSyncDao` quarantine + `PaymentSessionManager` restart/account/building isolation) and `ExampleInstrumentedTest`.
- **Web Automated & Emulator Suites:**
  - `cd web && npx tsc --noEmit && npm run lint && npm run build`: **PASS** (`0` TS/ESLint errors, `28/28` pages built).
  - `node --test`: **24 / 24 Passed** (`test-domain`, `test-security-policy`, `test-pdf-policy`, `test-ticket-chat-policy`, `test-preferences-migration`).
  - Firebase Auth/Firestore Emulator E2E: **11 / 11** Security Rules (`test-security-emulator.mjs`), **6 / 6** Ticket Chat (`test-ticket-chat-emulator.mjs`), Shared PDF Generator (`11` EN/BN PDFs + live API E2E + QR verify), and Live Bidirectional Messaging / OTP / Close-Gate API E2E.

### Known Limitations (Academic Release Scope)
- **bKash Sandbox / Simulator Only:** Payment checkout is configured for sandbox/simulator (`BKASH_ENVIRONMENT=sandbox`, `isSandbox: true` watermark/tags) with zero real-money transactions. Production merchant credentials are intentionally omitted.
- **Cold-Start Serverless Chromium (`@sparticuz/chromium-min`):** On Vercel serverless `/api/documents/pdf`, the first cold request downloads the headless Chromium pack into `/tmp` (`maxDuration = 30`). Warm requests and local desktop Chrome/Brave render sub-second.
- **Android Interactive Emulator UI Walkthrough:** Backend endpoints, Firestore rules, Room migrations, and policy helpers were runtime-tested, while full interactive Compose APK UI click-through against a live emulator remains manual smoke-test scope.
- **FCM Push Notifications:** Real-time updates rely on Firestore snapshot listeners in-app rather than background FCM push notifications (listed under Future Enhancements).

### Key Engineering Challenges Solved
1. **Teletalk `015` & Non-Masking Carrier SMS Filtering:** Bangladeshi operators drop OTP SMS containing unwhitelisted domains. Removing the URL from ZendSMS copy (`- Developed by iMono`), implementing single-key `sender_id` auto-resolution, and separating Phone+Password login from purpose-driven OTPs eliminated delivery blocks.
2. **Android Photo Pipeline Reliability (`Android <-> ImageKit <-> Room v3`):** Solved Room `TicketEntity` stripping remote photo URLs (`v2 -> v3`), fixed an `existingRemoteCount + idx` loop cap bug that dropped the 3rd issue photo, eliminated `queue.json` corruption when `lastError` contained JSON braces `{}`/`\"`, removed a broken `CAMERA` runtime permission request missing from `AndroidManifest.xml`, switched ImageKit uploads to Base64 data URI with exact `Content-Length`, and eliminated worker double-upload races with `Mutex`.
3. **Spark Free-Tier Photo Storage Without Quality Loss:** Built a zero-dependency two-profile WebP compressor on both browser `<canvas>` and Android `BitmapFactory` + `ImageDecoder` (`<= 85 KB` issue photos, `<= 145 KB` crisp vendor cash memos) paired with `?tr=w-320` / `?tr=w-1080` CDN transforms and automatic raw-URL `onError` fallbacks.
4. **Non-Blocking Closure & Anti-Fraud Separation:** Decoupled manager field completion (`mark_work_done` + proof photos) from dual-gate closure (`verify_otp` + mandatory receipt or audited `admin_override`), while guaranteeing managers can never view `completionOtp` or verify their own uploaded receipts.
5. **Android `PickMultipleVisualMedia` Crash & URI Expiry:** Fixed the Jetpack ActivityResult framework crash when `remainingSlots == 1` by switching dynamically to `PickVisualMedia()`, and immediately compressed picked photos to persistent `filesDir/pending_uploads/` storage so temporary gallery URI permissions never expire.

### Future Enhancements
- Firebase Cloud Messaging (FCM) push notifications for `> ৳2,000` approval alerts and new urgent notices.
- Automated monthly PDF statement archive generation inside `/ledger` with QR code receipt verification.
- Multi-building consolidated portfolio dashboard for owners holding flats across multiple Dhaka apartments.

---

<p align="center">
  <strong>Developed by <a href="https://imono.pro.bd" target="_blank" rel="noopener noreferrer">iMono</a></strong> • BashaCare (`CSE 489` — BRAC University)
</p>
