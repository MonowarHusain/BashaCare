# W0.1.05 — Authenticated Visual Testing Strategy (Pre-Migration Readiness)

**Phase:** W0.1 — Security Boundary Verification and UI Migration Readiness
**Goal:** Enable sanitized visual baseline and regression captures for **Resident (`owner`/`tenant`)**, **Manager**, and **Admin** screens **before** each corresponding migration phase (`W3`–`W11`), rather than deferring until `W12`, with **zero connections to production resident records**.

---

## 1. Safety Invariants (Non-Negotiable)

1. **Zero Production Firebase Connectivity in Automation:** Automated screenshot scripts must NEVER authenticate against or query the production Firebase project (`web/.env.local` production config must be overridden via explicit `.env.test` / local project ID `demo-bashacare-local`).
2. **100% Synthetic Fixtures Only:** All displayed names (`Rafiqul Alam`, `Shapla Nibash`, `Flat 4B`), phones (`01700-000001`–`000004`), amounts (`৳ 3,550`, `৳ 2,000`), and TrxIDs (`SIMDEMO...`) must be synthetic fixtures derived from `web/src/lib/seedDemoData.ts`.
3. **Production Build Stripping:** Any local UI fixture harness must hard-fail or return `404` when `NODE_ENV === "production"` (unless explicitly running against a local emulator build).

---

## 2. Two-Tier Synthetic Fixture Execution Strategy

### Tier A — Firebase Local Emulator Suite (Full End-to-End Parity)
- **Existing Code Hook:** `web/src/lib/firebase.ts` line 22 already wires `connectAuthEmulator(auth, "http://127.0.0.1:9099")` when `NEXT_PUBLIC_USE_EMULATOR === "true"`. Extending that guard during test setup with `connectFirestoreEmulator(db, "127.0.0.1", 8080)` and `NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-bashacare-local` isolates all Auth & Firestore reads/writes completely from production.
- **Workstation Prerequisite:** Install `openjdk` and `firebase-tools` (`firebase emulators:start --only auth,firestore` — external developer CLI, zero changes to `web/package.json`).
- **Automated Seeding:** Seed synthetic `admin`, `manager`, `owner`, `tenant` accounts + `"Shapla Nibash"` building + representative `tickets` (all 5 stages + receipt audit + locked), `service_bills` (`unpaid`, `submitted`, `paid`, `bKash sandbox`), `building_expenses` (`diesel` + `staff_salary`), `maintenance_schedules`, `notices`, `feedback_threads` + `messages`, and `flats`.

### Tier B — Dev-Only In-Memory Component / Route Fixture Harness (Zero-JDK Fallback)
- If a workstation lacks JDK / Firebase CLI (as observed during W0.1), create a development-only (`process.env.NODE_ENV === "development"`) route harness under `src/app/dev-preview/[role]/[screen]` wrapped in mocked `AuthContext` & `WorkspaceDataContext` values feeding pure synthetic `Shapla Nibash` data.
- Because `NODE_ENV === "production"` immediately calls `notFound()` (returning HTTP 404 on Vercel builds) and uses zero network Firebase calls, **100% of Resident, Manager, and Admin portals, drawers (`TicketDrawer`, `CreateTicketModal`, `GenerateBillsDrawer`, `SubmitTrxDrawer`), and charts can be screenshot-captured locally across viewports cleanly without touching Firestore**.

---

## 3. Mandatory Pre-Phase Visual Verification Schedule (`W3`–`W11`)

Before editing UI for each phase, capture "Before" + post-edit "After" screenshots under `web/design/v2/references/` across `1440x900` (Desktop) and `390x844` / `320x640` (Mobile), Light & Dark, EN & বাংলা, Standard & Easy View:

| Gate Before Phase | Required Authenticated Captures (`owner`, `manager`, `admin`) |
|---|---|
| **Before `W3` / `W4`** | Resident Home Desktop & Mobile (`Standard`, `Easy View`, `Dark`, `বাংলা`) + Manager/Admin Executive Dashboard |
| **Before `W5`** | `/tickets` Resident List, `CreateTicketModal`, `TicketDrawer` (`awaiting_approval`, `work_done`, `locked`), Photo Grid + Lightbox |
| **Before `W6`** | `/billing` Resident Bills & Multi-Flat chips, `SubmitTrxDrawer`, `/bkash-sandbox-checkout`, `/bkash-return`, Paid Receipt view |
| **Before `W8`** | `/notices` (Normal + Urgent + Read Aloud) and `/feedback` Split-Pane Desktop + Mobile Thread & Chat Composer |
| **Before `W9`** | Manager Repair Queue, Manager `TicketDrawer` (`Mark Work Done`, Proof/Receipt upload, OTP hidden), `/operations` Diesel & Payroll |
| **Before `W10` / `W11`** | `/members` + `InviteMemberDrawer`, `/flats`, `/settings` + `AdminUtilitiesAccordion`, `/ledger` (`CommitteeCashflowCard` + `NrbDigestModal`) |
