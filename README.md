# BashaCare — Cross-Platform Residential Maintenance, Billing & Audit System

**Developed by [iMono](https://imono.pro.bd)** • **CSE 489 Final Submission (`Monowar Husain Omi — 22301098`)**

BashaCare is a dual-platform (Android + Web) residential building operations, maintenance, and transparent financial accounting suite tailored to apartment buildings in urban Bangladesh—built around offline-first basement operation, bKash/Nagad/Cash TrxID billing, 4-role RBAC isolation, dual-gate completion OTP + receipt photo audits, and bilingual EN/বাংলা accessibility.

---

## Repository Structure

```text
BashaCare/
├── android/          # Native Kotlin + Jetpack Compose offline-first Android app (Room DB, WorkManager, Coil, ImageKit)
├── web/              # Next.js App Router web portal + Vercel serverless APIs (Resend, ZendSMS, ImageKit, Excel/PDF ledger)
├── firebase/         # Firestore Security Rules (`firestore.rules`) & composite query indexes (`firestore.indexes.json`)
├── Doc/              # CSE 489 academic submission folder (Report links, Diagrams, AI Declaration & Prompts Log)
├── docs/             # Project static site & reference docs (`ARCHITECTURE.md`, `SECURITY.md`)
├── project-docs/     # Original LaTeX-compiled diagrams & declarations
└── README.md         # Repository overview & evaluator guide
```

---

## Submission Documentation (`Doc/`)

| Document | Link |
| :--- | :--- |
| **Documentation Index** | [`Doc/README.md`](./Doc/README.md) |
| **System Architecture Report** | [`Doc/notes/ARCHITECTURE.md`](./Doc/notes/ARCHITECTURE.md) |
| **Security & RBAC Specification** | [`Doc/notes/SECURITY.md`](./Doc/notes/SECURITY.md) |
| **Wireframe Diagram (PDF)** | [`Doc/bashacare-wireframe.pdf`](./Doc/bashacare-wireframe.pdf) |
| **Firestore Schema / ER Diagram (PDF)** | [`Doc/bashacare-schema-detailed.pdf`](./Doc/bashacare-schema-detailed.pdf) |
| **AI Usage Declaration** | [`Doc/AI_DECLARATION.md`](./Doc/AI_DECLARATION.md) |
| **AI Prompts Log** | [`Doc/AI_Prompts_Log.md`](./Doc/AI_Prompts_Log.md) |
| **Android QA & Convergence Report** | [`Doc/notes/ANDROID_QA_REPORT.md`](./Doc/notes/ANDROID_QA_REPORT.md) |

---

## Tech Stack & Core Architecture

| Layer | Technology |
| :--- | :--- |
| **Android App (`android/`)** | Kotlin, Jetpack Compose, Material 3, Room SQLite, WorkManager, Play Services SMS User Consent, CameraX / Photo Picker, Android TTS |
| **Web App (`web/`)** | Next.js (App Router), React, TypeScript, Tailwind CSS, SheetJS (`.xlsx`), jsPDF, Azure/Gemini/Web Speech TTS |
| **Backend & APIs (`web/src/app/api/**`)** | Vercel Serverless Functions (`firebase-admin`), Resend Email + Batch API, ZendSMS OTP REST API, ImageKit Signed WebP Uploads |
| **Database & Security (`firebase/`)** | Firebase Authentication (Email/Password + Phone OTP Custom Tokens), Cloud Firestore, strict `firestore.rules` |

---

## Role-Based Access Control (4-Role Summary)

| Role | Primary Responsibilities | Key Guardrails |
| :--- | :--- | :--- |
| **`admin`** *(Committee / Founding Owner)* | Full building governance, member invites/merges, `admin_override` ticket closure, NRB Monthly Digest, receipt audit, operations & cashflow ledger | Multi-flat `flatIds` support; full financial visibility; strict confirmation dialogs & audit logging |
| **`manager`** *(On-Site Caretaker)* | Log/dispatch proxy tickets, enter material/labor costs, upload up to 2 Proof-of-Work & 2 Receipt WebP photos, record cash/TrxID bills, log Diesel & Staff Payroll | **Never sees `completionOtp`**; cannot verify receipts or override lock; `<= ৳500` petty cash cap |
| **`owner`** *(Flat Owner / NRB Landlord)* | Monitor owned flats + read-only Common Fund ledger, approve/reject `> ৳2,000` estimates, verify receipts, view completion OTP, submit service bill TrxIDs | Strictly scoped to owned `flatIds` and `common` fund; never sees other private flats |
| **`tenant`** *(Resident Renter)* | Raise flat/common tickets, read/listen (EN/বাংলা TTS) to completion OTP, verify own receipt, view & pay monthly service charge bills | **Move-in cutoff** (`tenantMoveInDate`) filters prior tickets; blocked from building expense/accounting ledgers |

---

## Setup & Verification Commands

### 1. Web (`web/`)
```bash
cd web
cp .env.example .env.local   # Configure Firebase client/admin, Resend, ZendSMS & ImageKit keys
npm install
npx tsc --noEmit
npm run lint
npm run build
node --test scripts/test-domain.mjs
```

### 2. Android (`android/`)
1. Place Firebase client config at `android/app/google-services.json` (ignored by git).
2. Run JVM unit tests and build the Debug APK:
```bash
cd android
./gradlew testDebugUnitTest assembleDebug
```

### 3. Firebase (`firebase/`)
```bash
firebase deploy --only firestore:rules,firestore:indexes
```
