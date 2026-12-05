# BashaCare (বাসা-কেয়ার)

> **Residential Building Maintenance & Financial Management System (Bangladesh Context)**  
> **Platform:** Production-Grade Multi-Role Property Operations & Financial Governance System

[![Architecture: Monorepo](https://img.shields.io/badge/Architecture-Monorepo-2563eb?style=flat-square)](#repository-layout)
[![Android: Kotlin + Compose](https://img.shields.io/badge/Android-Kotlin%20%7C%20Jetpack%20Compose-3DDC84?style=flat-square&logo=android&logoColor=white)](#tech-stack)
[![Web: Next.js 14 App Router](https://img.shields.io/badge/Web-Next.js%2014%20App%20Router-black?style=flat-square&logo=next.js&logoColor=white)](#tech-stack)
[![Backend: Firebase Suite](https://img.shields.io/badge/Backend-Cloud%20Firestore%20%7C%20Firebase%20Auth-FFCA28?style=flat-square&logo=firebase&logoColor=black)](#tech-stack)
[![Status: Active Development](https://img.shields.io/badge/Status-Active%20Development-f59e0b?style=flat-square)](#development-roadmap)

---

## Executive Summary

**BashaCare (বাসা-কেয়ার)** is an end-to-end, multi-platform property operations and financial governance platform built specifically for the socio-technical realities of multi-family apartment buildings in urban Bangladesh (Dhaka, Chittagong, Sylhet).

Traditional facility management software assumes corporate property managers, tech-literate certified tradespeople, and cashless online billing. In contrast, residential multi-story buildings in Bangladesh rely on:
1. **Informal, daily-wage technicians (*mistris*):** Electricians, plumbers, and mechanics who do not carry smartphones, speak English, or install technician applications.
2. **On-site Building Managers (Caretakers):** The single operational nexus who coordinates repairs, makes emergency cash purchases, and supervises vendors.
3. **Severe connectivity deadzones:** Underground water pump stations and basement generator rooms devoid of cellular data or Wi-Fi.
4. **Petty cash friction & opaque auditing:** Disputes between Flat Owners, Tenants, and the voluntary Building Committee over unvouched cash purchases, split private vs. common expenses, and emergency repair overrides.

BashaCare reconciles these challenges through a unified **3-role architecture**: an offline-first **Native Android Application** (for Flat Owners, Tenants, and the Building Manager) and a governance-grade **Next.js Web Admin Panel** (for the Building Committee).

---

## Specification & Architectural Documents

All foundational engineering specifications, UI wireframes, data schemas, and academic compliance disclosures are stored in the [`project-docs/`](./project-docs) directory:

| Document | Format | Description | Direct Link |
| :--- | :---: | :--- | :--- |
| **UI/UX Wireframes & 3-Role Workflows** | `PDF` | 3-Role screen flows, state machines, OTP modals, and offline sync UI | [View Wireframe PDF](./project-docs/bashacare-wireframe.pdf) |
| **Cloud Firestore Schema & ERD** | `PDF` | Formal Entity-Relationship Diagram, collection schemas, subcollections, and security boundaries | [View Schema PDF](./project-docs/bashacare-schema-detailed.pdf) |
| **Engineering & AI Disclosure** | `TXT` | System design and AI-assisted workflow disclosure record | [View Disclosure](./project-docs/AI_DECLARATION.txt) |

---

## Repository Layout (Monorepo)

BashaCare is organized as a unified monorepo separating mobile client, committee web governance, database security rules, and project specifications:

```text
BashaCare/
├── project-docs/                       # Engineering specifications & design artifacts
│   ├── bashacare-wireframe.pdf         # Complete 3-role wireframe system
│   ├── bashacare-schema-detailed.pdf   # Detailed Firestore NoSQL ERD & schema
│   └── AI_DECLARATION.txt              # Academic AI usage disclosure record
├── website/                            # Product showcase source (Vite + React + Tailwind)
├── docs/                               # Built GitHub Pages static bundle (from website/)
├── firebase/                           # Shared Cloud Firestore infrastructure
│   ├── firestore.rules                 # Granular role-based security rules
│   └── firestore.indexes.json          # Composite index configurations
├── android/                            # Native Kotlin / Jetpack Compose Android client
│   ├── app/src/main/java/              # Kotlin source (Jetpack Compose UI, MVVM, Room DB)
│   │   └── com/imono/bashacare/
│   │       ├── data/                   # Room DB, WorkManager, Firebase repositories, models
│   │       │   ├── local/              # Room AppDatabase, PendingSyncDao, SyncWorker
│   │       │   ├── model/              # Ticket, Building, User, Flat, Notice data classes
│   │       │   └── repository/         # Auth, Building, Ticket, Notice repositories
│   │       └── ui/                     # Declarative Compose UI & Material 3
│   │           ├── components/         # Reusable widgets (AppTopBar, etc.)
│   │           ├── i18n/               # Bilingual strings & language switcher (Bangla/English)
│   │           ├── screens/            # Resident, Manager, Auth, Onboarding, Receipt screens
│   │           ├── theme/              # Color, Type, Theme tokens
│   │           └── viewmodel/          # MainViewModel (state orchestration)
│   └── build.gradle.kts                # Android build dependencies (API 26+)
├── web/                                # Committee Web Management Panel & Auth API
│   ├── src/app/                        # Next.js 14 App Router pages & server components
│   │   ├── dashboard/                  # Executive KPIs, approval queues, flats directory
│   │   ├── flats/                      # Flats registry and tenant turnover directory
│   │   ├── ledger/                     # Immutable ledger & Treasurer adjustments
│   │   ├── members/                    # Building members directory & approval gate panel
│   │   ├── onboarding/                 # Apartment setup (Option A / Option B) & pending screen
│   │   ├── register/                   # User & username registration with email verification
│   │   ├── verify-email/               # Firebase email verification gate
│   │   └── login/                      # Unified Email/Username + Google sign-in
│   ├── src/components/                 # Reusable UI components (Navbar, Modals, Switcher)
│   └── package.json                    # Next.js dependencies & scripts
```

---

## Tech Stack

| Layer | Technologies | Key Capabilities & Rationale |
| :--- | :--- | :--- |
| **Mobile App (Android)** | **Kotlin**, **Jetpack Compose**, **Material 3** | Declarative modern UI; low-memory footprint; fast rendering across budget Android devices. |
| **Local Offline Cache** | **Room DB**, **WorkManager** | Persistent SQLite store with background queue for basement/pump room offline ticket and routine sync. |
| **Web Admin Panel** | **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS** | Server-side rendering, responsive desktop administration, zero-config API routes. |
| **Authentication** | **Firebase Auth** | Google OAuth (`signInWithPopup`), Email/Password & Username/Password with built-in Firebase Email Verification (`sendEmailVerification()`). |
| **Backend & Database** | **Cloud Firestore** | Lightweight, structured text & numeric records for zero-latency mobile sync without image storage overhead. |
| **Reporting & Exports** | **SheetJS / ExcelJS**, **Bilingual PDF Engine** | Instant `.xlsx` spreadsheet generation and print-ready Bengali (`বাংলা`) / English financial statements. |

---

## 3-Role System & Domain Rules

```
┌────────────────────────────────────────────────────────────────────────────────┐
│                          BashaCare 3-Role Architecture                         │
└────────────────────────────────────────────────────────────────────────────────┘
             │                                              │
             ▼                                              ▼
┌─────────────────────────┐                    ┌─────────────────────────┐
│   Flat Owner / Tenant   │                    │    Building Manager     │
│      (Android App)      │                    │   (Android Workhorse)   │
├─────────────────────────┤                    ├─────────────────────────┤
│ • Passwordless Email/   │                    │ • Proxy ticket entry    │
│   Google Login          │                    │ • Saved Mistri list     │
│ • Tenant isolation by   │                    │ • Parts + Mozuri +      │
│   move-in date          │                    │   Petty Cash (<=500 BDT)│
│ • Preferred time slots  │                    │ • Offline basement sync │
│ • >2,000 BDT approval   │                    │ • Diesel & Tank logs    │
│ • 4-digit Completion OTP│                    │ • WhatsApp PDF receipts │
└─────────────────────────┘                    └─────────────────────────┘
             │                                              │
             └──────────────────────┬───────────────────────┘
                                    │
                                    ▼
                       ┌─────────────────────────┐
                       │   Building Committee    │
                       │     (Next.js Web)       │
                       ├─────────────────────────┤
                       │ • Monthly Fund KPIs     │
                       │ • >2,000 BDT approvals  │
                       │ • Emergency audit log   │
                       │ • Immutable ledger      │
                       │ • Excel & PDF exports   │
                       └─────────────────────────┘
```

### 1. Flat Owner & Tenant (Android App)
* **Dual Authentication:** One-click Google Sign-In with quick profile onboarding alongside Email/Username + Password with built-in Firebase email verification gate.
* **Tenant Isolation Boundary (`tenantMoveInDate`):** When a new tenant moves in, Firestore query constraints automatically restrict ticket visibility to items created on or after `tenantMoveInDate`. Flat Owners retain unbroken historical maintenance records across all tenancies.
* **Maintenance Scopes:** Submit tickets under three distinct categories:
  * `FLAT`: Private in-unit repairs (electrical sockets, taps, door hinges).
  * `COMMON`: Building amenities (lobby lighting, lift doors, roof garden gate).
  * `INTER_FLAT_LEAK`: Inter-floor issues (e.g., Flat 5A bathroom leaking into Flat 4A ceiling), linking both flats on a shared ticket.
* **Preferred Visit Windows:** Select from predefined visiting slots (`9:00 AM – 12:00 PM`, `12:00 PM – 5:00 PM`, `5:00 PM – 9:00 PM`) so work respects resident availability.
* **Major Repair Pre-Approval:** Any flat repair estimate exceeding **2,000 BDT** requires explicit in-app approval by the Flat Owner before the Manager can initiate work.
* **Structured Audit & 4-Digit Completion OTP:** Resident reviews itemized vendor, parts, and labor cost entries logged by the Manager. When satisfied, the resident generates a 4-digit Completion OTP that the Manager enters to lock and close the ticket.

### 2. Building Manager / Caretaker (Android App — *Replaces Technician Logins*)
* **Zero Technician Overhead:** Daily-wage *mistris* (electricians/plumbers) are not required to log into the system. The Building Manager manages ticket execution, material procurement, and vendor handoffs.
* **Proxy Ticket Creation:** The Manager can create tickets on behalf of elderly or non-smartphone residents upon verbal or phone request.
* **Saved Vendor & *Mistri* Directory:** Internal phonebook of verified local technicians, emergency electricians, and Annual Maintenance Contract (AMC) service providers.
* **Itemized Expense Logging:** Each expenditure is categorized into:
  $$\text{Total Cost} = \text{Parts (Materials)} + \text{Mozuri (Labor)} + \text{Petty Cash}$$
  * *Petty Cash Policy:* Incidental cash expenses (Teflon tape, screws, rickshaw fare) without vouchers are strictly capped at $\le 500\text{ BDT}$ per ticket.
* **Split Ledger Accounting:**
  * **Paid From:** `Manager Petty Cash` (reimbursable) vs. `Committee Fund` (direct committee advance/cheque).
  * **Charged To:** `Flat` (invoiced to resident) vs. `Common Fund` (deducted from building maintenance fund).
* **Emergency Override Protocol:** In critical situations (e.g., burst main water riser pipe, main electrical short circuit), the Manager can activate the `Emergency Override` flag to bypass the $>2,000\text{ BDT}$ pre-approval gate. This immediately flags the ticket for high-priority Committee post-audit.
* **Basement Offline Sync:** Underground water pump stations and basement generator rooms lack cellular coverage. The app caches lightweight structured maintenance records locally in Room DB, and leverages Android `WorkManager` to automatically sync when connectivity is restored.
* **Preventative Utility Logs:** Routine maintenance tracking for:
  * **Generator Diesel:** Fuel level, refill quantity (liters), cost, and run-hour meter readings.
  * **Water Tank:** Cleaning schedule for underground reservoir and rooftop overhead tanks.
  * **Lift AMC:** Routine technician service dates, oiling, and safety inspection logs.
* **1-Tap WhatsApp Receipt:** Automatically compiles a bilingual (Bangla & English) payment summary with cost breakdown and shares it directly to the resident's WhatsApp.

### 3. Building Committee (Next.js Web Admin Panel)
* **Financial Executive Dashboard:** High-level overview of monthly Common Fund collections, total spend, pending repair approvals, and outstanding Manager petty cash reimbursements.
* **Approval & Audit Queues:** Review and authorize pending estimates exceeding $2,000\text{ BDT}$ and audit emergency override expenses with itemized vendor and cost justification.
* **Immutable Financial Ledger:** Financial records are append-only. Settled tickets cannot be edited or deleted. Corrective adjustments require a formal **Treasurer Adjustment Note** (recording reverse credits or debit adjustments with mandatory audit reasons).
* **Building Directory & Tenancy History:** Central registry of flats, verified owners, active tenants, move-in dates, and historical turnover logs.
* **Comprehensive Exporting:**
  * **Excel (`.xlsx`):** Raw financial data export formatted for spreadsheet auditing.
  * **Bilingual Audit PDF:** Official statements formatted in English and Bengali (`বাংলা`) for Annual General Meetings (AGM).

---

## Multi-Building Architecture & Approval-Gated Apartment IDs

BashaCare supports true multi-tenancy: users can belong to multiple apartment complexes (e.g. landlords owning units across different buildings). Access is strictly approval-gated:

```
┌────────────────────────────────────────────────────────────────────────┐
│               Approval-Gated Apartment ID Workflow                     │
└────────────────────────────────────────────────────────────────────────┘
                       │
        ┌──────────────┴──────────────┐
        ▼                             ▼
┌───────────────────────────┐   ┌───────────────────────────┐
│ Option A: Register New    │   │ Option B: Join Existing   │
│ Apartment (Founding Owner)│   │ Apartment (Owner/Tenant)  │
├───────────────────────────┤   ├───────────────────────────┤
│ • Name & Address          │   │ • Enter Apartment Code    │
│ • Flat Unit (e.g. 4A)     │   │   (e.g. BSH-4821)         │
│ • Generates unique code   │   │ • Select Role & Flat Unit │
│   (e.g. BSH-4821)         │   │ • Queued as "Pending"     │
│ • Role: admin (Approved)  │   │ • Gated waiting screen    │
└───────────────────────────┘   └───────────────────────────┘
                                              │
                                              ▼
                                ┌───────────────────────────┐
                                │ Member Approval Panel     │
                                │ (/members)                │
                                ├───────────────────────────┤
                                │ • Committee reviews queue │
                                │ • "Approve" links flat    │
                                │ • Founding Owner can      │
                                │   promote/assign Manager  │
                                └───────────────────────────┘
```

1. **Unique Apartment Codes (`BSH-XXXX`):** Each registered building receives an uppercase, human-readable identifier (e.g. `BSH-4821`). Committee members and founding owners can copy and distribute this code to incoming residents.
2. **Per-Building Memberships Map:** User records in `users/{uid}` store isolated memberships keyed by `buildingId`:
   ```ts
   memberships: {
     [buildingId]: {
       buildingId: string,
       apartmentCode: string,
       buildingName: string,
       role: "admin" | "manager" | "owner" | "tenant",
       flatId: string,
       status: "pending" | "approved" | "rejected",
       isFoundingOwner: boolean,
       joinedAt: number,
       approvedAt?: number
     }
   }
   ```
3. **Pending Approval Gate (`/onboarding`):** When residents enter an Apartment Code to join, their request enters `join_requests` and their membership is marked `pending`. Access to the building dashboard, ledger, and ticket system is blocked with a clean "Pending Committee Approval" status card and a "Check / Refresh Status" button.
4. **Member & Manager Approval Panel (`/members`):**
   - **Pending Join Queue:** Authorized committee admins/managers inspect applicants and approve (linking them to `flats/{buildingId}_{flatId}`) or reject.
   - **Manager Promotion:** The Founding Owner has administrative privilege to assign or promote approved members to `role: "manager"`.
5. **Multi-Building Switcher:** The top navigation bar showcases the active building name and copyable Apartment Code with copy feedback. Users belonging to multiple apartments can switch workspaces with one click or register another building.

---

## Development Roadmap & Progress Tracker

Implementation tasks are tracked below across completed codebase scaffolding & local builds vs. remaining live deployment, index publishing, and end-to-end QA tasks.

### Completed Codebase Scaffolding & Local Builds (`[x]`)
- [x] ~~**Monorepo Setup & Secret Isolation:** Monorepo directory structure (`web/`, `android/`, `firebase/`, `project-docs/`, `website/`) and comprehensive secret ignore rules in root `.gitignore`~~
- [x] ~~**Local Cloud Firestore Security Rules & Indexes:** Role-based security rules (`firebase/firestore.rules`) with username uniqueness and composite index specifications (`firebase/firestore.indexes.json`)~~
- [x] ~~**Next.js 14 Web Panel Scaffold & Local Build:** Committee web management panel (`web/`) with Next.js 14 App Router, TypeScript, Tailwind CSS, approval queues, immutable ledger, and export modules~~
- [x] ~~**Native Kotlin / Jetpack Compose Android Client Scaffold & Build:** Mobile application architecture (`android/`) with Material 3 UI screens, Room DB offline cache, WorkManager background sync, and bilingual support~~
- [x] ~~**System Specifications & AI Disclosures:** 3-role wireframe designs (`project-docs/bashacare-wireframe.pdf`), Firestore schema ERD (`project-docs/bashacare-schema-detailed.pdf`), and AI usage documentation (`project-docs/AI_DECLARATION.txt`)~~

### Remaining Tasks & Production Deployment (`[ ]`)
- [ ] **Live Firebase Security Rules Publishing:** Deploy security rules to live Firebase Console (`firebase deploy --only firestore:rules`)
- [ ] **Live Firestore Composite Index Creation:** Publish and build composite query indexes in live Firebase Console (`firebase deploy --only firestore:indexes`)
- [ ] **End-to-End Multi-Building & Approval QA Testing:** Verify multi-apartment switching, pending join approval queues, and manager promotions across web and mobile against live Firestore
- [ ] **End-to-End Offline Sync QA Testing:** Test basement/pump room offline ticket creation and WorkManager automatic sync on live devices/emulators
- [ ] **Standalone Release APK / AAB Generation:** Configure release signing keys and build standalone production release APK / Android App Bundle (`./gradlew assembleRelease`)
- [ ] **Vercel Web Production Deployment:** Deploy Next.js Web Panel to Vercel with production environment variables and custom domain configuration

---

## Demo Accounts & Test Credentials

Admins and Building Managers can populate a full Dhaka demo dataset (**8 users, 8 flats, 14 tickets, and 6 EN/বাংলা notices**) directly from **Settings > Seed Demo Data** on [https://bashacare-web.vercel.app/](https://bashacare-web.vercel.app/).

- **Shared Password:** `BashaCare@2026`
- **Sign-In Identifier:** Username or `@bashacare.demo` email (email verification prompt is skipped automatically for `@bashacare.demo` accounts on Web).

| Username | Email | Full Name | Role | Flat | Approval Status | Workflow Tested |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `rafiq_mgr` | `rafiq.mgr@bashacare.demo` | Rafiqul Alam | `manager` | `Office` | `approved` | Submit estimates, trigger Emergency Override (`৳4,200`), and lock completed tickets via OTP (`7314` / `4829`) |
| `kamrul_2a` | `kamrul.2a@bashacare.demo` | Kamrul Hasan | `owner` | `2A` | `approved` | Raise flat tickets, view OTP `4829` for flush tank valve verification (`৳1,150`), and test owner permissions |
| `salma_3b` | `salma.3b@bashacare.demo` | Salma Begum | `owner` | `3B` | `approved` | Approve or reject `> ৳2,000` estimates (e.g., `৳2,850` balcony sliding track) and view locked `৳950` ledger entry |
| `nusrat_5b` | `nusrat.5b@bashacare.demo` | Nusrat Jahan | `owner` | `5B` | `approved` | Approve `> ৳2,000` inter-flat leak estimate (`৳3,550`) and verify owner retains full Oct 15 pre-tenancy history |
| `tanvir_5b` | `tanvir.5b@bashacare.demo` | Tanvir Ahmed | `tenant` | `5B` | `approved` | Test Nov 1, 2026 `tenantMoveInDate` isolation (Oct 15 `৳1,500` historical ticket is hidden; post-Nov 1 tickets remain visible) |
| `farhana_6a` | `farhana.6a@bashacare.demo` | Farhana Rahman | `tenant` | `6A` | `approved` | Track active `in_progress` repair (`৳1,350` kitchen exhaust rewiring) with Sep 15, 2026 move-in boundary |
| `mahmud_6a` | `mahmud.6a@bashacare.demo` | Mahmudul Haque | `owner` | `6A` | `pending` | Test the Pending Approval Gate on `/onboarding` and approve/reject workflow in `/members` |
| `sajjad_7b` | `sajjad.7b@bashacare.demo` | Sajjad Hossain | `tenant` | `7B` | `pending` | Test pending tenant join request queue in `/members` and automatic unlock upon Admin/Manager approval |

---

## Local Setup & Development Guide

### Prerequisites
* **Node.js:** `v18.17.0` or higher
* **Java Development Kit (JDK):** Version 17 (recommended: Azul Zulu or OpenJDK 17)
* **Android Studio:** Ladybug (2024.2) or Koala (2024.1)+
* **Firebase CLI:** `npm install -g firebase-tools`

---

### 1. Web Administration Panel (`web/`)

```bash
# Navigate to the web workspace
cd web

# Install dependencies
npm install

# Create environment configuration
cp .env.example .env.local
```

#### Environment Variables Template (`web/.env.local`)
```env
# Firebase Client SDK Configuration
NEXT_PUBLIC_FIREBASE_API_KEY="your_firebase_api_key_here"
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN="your_project_id.firebaseapp.com"
NEXT_PUBLIC_FIREBASE_PROJECT_ID="your_project_id"
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET="your_project_id.firebasestorage.app"
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID="your_messaging_sender_id"
NEXT_PUBLIC_FIREBASE_APP_ID="1:your_messaging_sender_id:web:abcdef"

# Firebase Admin SDK (Server-Side)
FIREBASE_CLIENT_EMAIL="firebase-adminsdk@your_project_id.iam.gserviceaccount.com"
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgk..."

# App URL
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

```bash
# Start the local development server
npm run dev
# The application will be accessible at http://localhost:3000
```

---

### 2. Android Mobile Application (`android/`)

1. Launch **Android Studio**.
2. Select **Open** and choose the `android/` directory inside this repository.
3. Download your `google-services.json` file from the [Firebase Console](https://console.firebase.google.com/) and place it in:
   ```text
   android/app/google-services.json
   ```
4. Run a Gradle project sync (**File > Sync Project with Gradle Files**).
5. Run the application on an Android device or emulator running **API 26 (Android 8.0 Oreo)** or higher.

---

### 3. Firebase Security Rules & Indexes (`firebase/`)

```bash
# Login to Firebase
firebase login

# Set the active project
firebase use your_project_id

# Deploy Firestore rules and database indexes
firebase deploy --only firestore:rules,firestore:indexes
```

---

## Engineering Standards & Architecture Compliance

BashaCare is engineered with strict separation of concerns, offline-first data consistency, role-based access control, and immutable financial accounting. For design methodologies and tool disclosure records, consult the [AI & Architecture Declaration Document](./project-docs/AI_DECLARATION.txt).
