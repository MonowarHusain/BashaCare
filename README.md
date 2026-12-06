# BashaCare (বাসা-কেয়ার)

> **Residential Building Maintenance, Service-Charge Billing & Financial Governance System (Bangladesh Context)**

BashaCare is a multi-platform apartment operations and accounting platform engineered for the operational realities of residential apartment buildings in urban Bangladesh (Dhaka, Chattogram, Sylhet): daily-wage technicians (*mistris*) who do not use apps, on-site caretakers/managers working in cellular deadzones (basements and pump rooms), NRB (Non-Resident Bangladeshi) flat owners auditing remotely, bKash/Nagad/Cash TrxID reconciliation, and multi-flat ownership.

---

## Core Architecture & 4-Role Model

BashaCare operates as a unified monorepo using a **zero-cost serverless architecture**: **Firebase Spark** (Auth + Cloud Firestore), **Vercel Node.js API routes** (`web/src/app/api/**`) + **Resend** transactional email, and an offline-first **Native Kotlin / Jetpack Compose Android app** (`android/`) backed by Room DB and WorkManager.

### Role-Based Access Control (RBAC) Matrix

| Capability | `admin` (Committee / Founding Owner) | `manager` (Caretaker) | `owner` (Flat Owner / NRB) | `tenant` (Resident Renter) |
| :--- | :---: | :---: | :---: | :---: |
| Create Flat / Common Tickets | Yes | Proxy & Own | Own Flat(s) + Common | Post-Move-In + Common |
| View `completionOtp` (4-digit lock code) | Yes (`common` & own) | **Never (Hidden)** | Yes (Own Flat(s)) | Yes (Post-Move-In Flat) |
| Approve `> ৳2,000` Repair Estimates | Yes | Triggered only | Yes (Own Flat(s)) | Blocked |
| Emergency Override (`> ৳2,000` bypass) | Audit Queue | Yes (Immediate audit flag) | Blocked | Blocked |
| Expense Logging & Petty Cash (`<= ৳500` cap) | Full Ledger | Yes (Itemized + Proof) | Read Only (Own / Common) | Blocked |
| Service Charge Generation & TrxID Verify | Yes + Email Receipt | Yes + Record Cash | Submit TrxID | Submit TrxID |
| Diesel L/hr Log, Staff Payroll & AMC Schedules | Yes | Yes | Read Only | Blocked |
| Send Resend Email Invites & Multi-Flat Merge | All Roles | `owner` / `tenant` only | Blocked | Blocked |
| Dispatch NRB Monthly Email Digest | Yes | Blocked | Blocked (Recipient) | Blocked |

---

## Financial & Anti-Fraud Guardrails

Every threshold is enforced across Firestore Security Rules (`firebase/firestore.rules`), Next.js API guards (`web/src/lib/serverAuth.ts`), Web Domain Math (`web/src/lib/domainMath.ts`), and Android JVM Domain Math (`android/.../util/DomainMath.kt`):

- **`> ৳2,000` Repair Pre-Approval Gate:** Estimates exceeding `৳2,000` lock transition to `in_progress` until explicitly approved by an `owner` or `admin` (unless flagged as `isEmergencyOverride`, which enters high-priority Committee audit).
- **`<= ৳500` Petty Cash Ceiling:** Unvouched petty cash purchases per ticket cannot exceed `৳500`.
- **4-Digit Completion OTP Privacy:** Managers never receive `completionOtp` from client view models; residents read or listen (Bangla/English TTS) to their OTP only after verifying repair quality, and enter/share it to lock settled tickets (`isLocked = true`).
- **Tenant Move-In Cutoff (`tenantMoveInDate`):** Flat tickets created prior to a tenant's move-in timestamp are automatically filtered out from tenant views while preserving full history for flat owners.
- **Vacant Flat Discount Calculation:** Percentage discounts (`default 40%`) apply strictly to `baseCharge`, leaving fixed WASA, generator, and utility shares intact.
- **Zero-Image Spark Compliance:** Uses zero Firebase Storage uploads—payment proofs use uppercase bKash/Nagad/Rocket/Bank `trxId` strings and text audit logs.

---

## Monorepo Repository Layout

```text
BashaCare/
├── firebase/
│   ├── firestore.rules                   # Strict 4-role RBAC rules & immutable ledger guards
│   └── firestore.indexes.json            # Composite Firestore query indexes
├── android/
│   ├── build.gradle.kts
│   └── app/src/main/java/com/imono/bashacare/
│       ├── MainActivity.kt               # Single-activity Navigation & Safe state routing
│       ├── data/
│       │   ├── local/                    # Room DB, CacheEntities, PendingSyncDao, SyncWorker, MistriBookStore
│       │   ├── model/                    # Models (Membership + flatIds) & AccountingModels
│       │   └── repository/               # Auth, Building, Ticket, Notice, Invite, Accounting repositories
│       ├── ui/
│       │   ├── components/               # UtilitarianComponents, SettingsComponents, Resident/Manager dialogs & bottom sheets
│       │   ├── screens/                  # Auth, CompleteProfile, Resident, Manager, ServiceBilling, Operations, Ledger, Account
│       │   ├── i18n/                     # Bilingual EN / বাংলা strings
│       │   └── viewmodel/                # MainViewModel orchestration
│       └── util/                         # BashaCareConstants, DomainMath (pure JVM), FormatUtils, SpeechHelper, ReceiptPdfHelper
│   └── app/src/test/java/com/imono/bashacare/
│       ├── DomainMathTest.kt             # JUnit 4 guardrail, billing, burn-rate & cashflow tests
│       └── FormatUtilsTest.kt            # EN/বাংলা Taka & digit formatting tests
├── web/
│   ├── scripts/test-domain.mjs           # Node test runner verifying shared TS domain math & formatters
│   └── src/
│       ├── app/
│       │   ├── api/
│       │   │   ├── invite-member/        # Resend temporary password invites & multi-flat merge API
│       │   │   ├── verify-bill-payment/  # TrxID verification, Cash confirmation & Resend PDF-style email receipt
│       │   │   └── send-monthly-digest/  # Resend Batch API monthly NRB financial digest
│       │   ├── dashboard/ billing/ operations/ ledger/ flats/ members/ notices/ settings/
│       │   └── login/ register/ verify-email/ onboarding/ complete-profile/ tickets/
│       ├── components/                   # AppShell, CommandPalette, ToastProvider, Badges, domain drawers & modals
│       ├── context/                      # AuthContext, I18nContext, PreferencesContext, WorkspaceDataContext
│       ├── lib/                          # constants, domainMath, rbac, serverAuth, firebase, firebaseAdmin, formatters, exportUtils
│       └── types/                        # accounting.ts domain interfaces
├── project-docs/                         # Wireframes PDF, detailed schema PDF & engineering declaration
└── docs/                                 # Static showcase + ARCHITECTURE.md & SECURITY.md guides
```

See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for cross-platform data flows, Firestore schemas, and offline sync architecture, and [`docs/SECURITY.md`](./docs/SECURITY.md) for the threat model, RBAC enforcement, and `completionOtp` isolation guarantees.

---

## Environment Variables (`web/`)

Copy `web/.env.example` to `web/.env.local` for client config and configure server secrets in `.env.local` or Vercel Project Settings:

| Variable | Scope | Required For | Notes |
| :--- | :---: | :--- | :--- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Client | Firebase Web SDK | Public project API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Client | Firebase Auth | `<project>.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Client | Firestore Web SDK | Firebase project ID |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Client | Firebase Config | Project bucket ID |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Client | Firebase Config | Numeric sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Client | Firebase Web SDK | Web app ID |
| `NEXT_PUBLIC_APP_URL` | Client/Email | Invite & digest links | e.g. `https://bashacare-web.vercel.app` |
| `FIREBASE_PROJECT_ID` | Server | Admin SDK (`firebase-admin`) | Normalized in `firebaseAdmin.ts` |
| `FIREBASE_CLIENT_EMAIL` | Server | Admin SDK (`firebase-admin`) | Service account client email |
| `FIREBASE_PRIVATE_KEY` | Server | Admin SDK (`firebase-admin`) | Multiline PEM key (quoted/escaped safe) |
| `RESEND_API_KEY` | Server | Email APIs | Invites, bill receipts, NRB monthly digests |
| `RESEND_FROM_EMAIL` | Server | Email APIs | Optional sender override (defaults to verified domain) |
| `AZURE_SPEECH_KEY` | Server | `/api/tts` (Optional Priority 1) | Azure AI Speech F0 subscription key (`bn-BD-NabanitaNeural` / `PradeepNeural`) |
| `AZURE_SPEECH_REGION` | Server | `/api/tts` (Optional Priority 1) | Azure Speech resource region (e.g. `southeastasia`, `eastus`) |
| `GEMINI_API_KEY` | Server | `/api/tts` (Optional Priority 2) | Google AI Studio key for `gemini-3.8-flash-lite-tts` free tier (`Kore` / `Charon`) |

---

## Local Verification & Build Commands

### Web (`web/`)
```bash
cd web
npm install
npx tsc --noEmit
npm run lint
npm run build
node --test scripts/test-domain.mjs
```

### Android (`android/`)
1. Place `google-services.json` into `android/app/google-services.json`.
2. Build and run JVM unit tests:
```bash
cd android
./gradlew testDebugUnitTest assembleDebug
```

### Firebase (`firebase/`)
```bash
firebase deploy --only firestore:rules,firestore:indexes
```
