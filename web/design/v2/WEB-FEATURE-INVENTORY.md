# BashaCare Web — Complete Feature Inventory

**Scope:** Verified across `web/src/app/**`, `web/src/components/**`, and `web/src/lib/**`.
**Purpose:** Preservation baseline ensuring zero feature or RBAC regressions during Organic Expressive v2.0 UI migration.

---

## 1. Public & Authentication Journeys

| Route | Capabilities |
|---|---|
| `/` (`src/app/page.tsx`) | Public overview, bilingual EN/বাংলা toggle, theme toggle, direct links to Login & Register, `iMono` footer attribution |
| `/login` (`src/app/login/page.tsx`) | Phone+Password primary sign-in (`/api/auth/phone-login`), Email+Password sign-in, Google OAuth + onboarding modal (`GoogleOnboardingModal`), Purpose-driven ZendSMS OTP flows (`activate`, `reset_password`, `emergency_login` via `/api/auth/sms-otp/send` & `verify`), BD 11-digit mobile normalization (`013`–`019`, Bangla `০-৯`), bilingual friendly auth errors |
| `/register` (`src/app/register/page.tsx`) | Email + Password registration, username uniqueness reservation (`usernames/{username}`) |
| `/verify-email` (`src/app/verify-email/page.tsx`) | Firebase email verification prompt, resend cooldown, automatic check loop |
| `/complete-profile` (`src/app/complete-profile/page.tsx`) | Forced password change (`mustChangePassword`) & required profile setup for invited accounts |
| `/onboarding` (`src/app/onboarding/page.tsx`) | Join existing building via 8-character `apartmentCode` (creates pending `join_requests` + pending membership) or create new building workspace as Founding Owner (`admin`) |
| `/bkash-sandbox-checkout` | Hosted `#E2136E` Sandbox Fallback Checkout validated by server-issued `simNonce` (`/api/bkash/sandbox-session` -> `/api/bkash/callback`), supporting web and Android Custom Tab returns |
| `/bkash-return` | Android deep-link/Custom Tab return display (`status`, `trxId`, `amount`, `flat`, `message`) |

---

## 2. Authenticated Portal Modules (`AppShell`)

### 2.1 Global Shell & Accessibility Utilities (`AppShell.tsx`, `TopNavigationLoader.tsx`, `CommandPalette.tsx`)
- Multi-building workspace switcher (`switchBuilding`), 8-char `apartmentCode` copy, live sidebar badges (`Tickets`, `Bills`, `Notices`, `Feedback & Chat`, `Members` pending count).
- Persistent header utility bar: `A- / A / A+` scale (`100%` / `115%` / `130%`), `Easy View` toggle (`data-easy-mode="true"`), `⌘K` Command Palette (`Pages`, `Tickets`, `Quick Actions`), `বাংলা / EN` language switch, `Light / Dark` theme toggle, top 3px route progress bar (`TopNavigationLoader`), `iMono` clickable footer attribution.

### 2.2 Dashboards (`/dashboard` — `DashboardView.tsx` & `AppleHealthSummary.tsx`)
- **Resident (`owner` / `tenant`):** Senior-friendly `AppleHealthSummary` hero bill card, Easy View vs Standard tile layout, read-aloud audio summary button (`useWebSpeech` -> `/api/tts` + browser `speechSynthesis` fallback), active repair cards with 4-step visual stepper and flat `completionOtp` card for residents only, urgent/recent notices preview, and `+ Report Problem` shortcut.
- **Manager / Admin (`manager` / `admin`):** Executive KPI cards, `Needs Attention` queue (`> ৳2,000` approvals awaiting owner/admin, `awaiting_verification` / `work_done` closures, unverified receipts), pending join requests quick link, urgent notices, and active repair pipeline.

### 2.3 Maintenance Tickets (`/tickets` — `TicketsView.tsx`, `CreateTicketModal.tsx`, `TicketDrawer.tsx`)
- Quick Issue Presets (`Tap / Pipe Leak`, `Electrical Fault`, `AC Servicing`, `Lift Problem`, `Lock / Door`, `Water Shortage`), scope selector (`Flat Private` vs `Common Area`), BD mobile / description voice dictation (`useSpeechInput`), multi-flat picker, optional **up to 3 Before/Issue photos** compressed client-side to WebP (`imageCompression.ts` -> `/api/imagekit/auth` -> ImageKit `ik.imagekit.io`).
- `TicketDrawer`: Role-based cost breakdown (`partsCost`, `laborCost`/`mozuriCost`, `pettyCashCost` capped `<= ৳500`), `> ৳2,000` major-repair owner/admin approval gate, Manager `Mark Work Done` with up to 2 After Proof photos & 2 Vendor Receipt photos (`receiptPhotoUrls`, mandatory if `totalCost > 0`), Dual-Gate OTP verification + Admin Override Close (`/api/tickets/close-gate`), non-blocking Receipt Audit badge (`unverified` / `verified` by Admin, Owner, or Tenant via `/api/tickets/verify-receipt`, blocked for Manager), full-screen photo lightbox with raw-URL fallback, and immutable `isLocked === true` state.

### 2.4 Service Charge Billing & Payments (`/billing`)
- Month strip selector, role-scoped bill table/cards (Admin/Manager see all building flats; Owners/Tenants see assigned `flatIds` only).
- **Resident payment paths:** Online **Pay with bKash** (`/api/bkash/create` -> live bKash or auto/manual Sandbox Fallback Checkout), plus manual **Submit TrxID** drawer (`SubmitTrxDrawer`: `bKash`, `Nagad`, `Bank`, `Cash`).
- **Admin/Manager controls:** **Bulk Generate Bills** (`GenerateBillsDrawer` with base charge, WASA, generator share, vacant flat discount `%`), **Record Cash Payment** (`RecordCashModal`), **Verify & Mark Paid** (`/api/verify-bill-payment` + automated Resend email receipt), printable receipt (`printBillReceipt.ts`).

### 2.5 Financial Ledger & Committee Balance Sheet (`/ledger`)
- **Strict Tenant Block:** `tenant` redirects immediately to `/dashboard`; `Ledger` nav & Command Palette items hidden.
- **Owner:** Two tabs (`My Flat(s)` with multi-flat filter strip + `Common Fund` read-only `scope === "common"` spend).
- **Admin / Manager:** Full spend breakdown tabs (`All Spend`, `Flat Repairs`, `Common Fund`, `Petty Cash`, `Adjustments`), `CommitteeCashflowCard` unifying Service Charges Collected vs Locked Repairs + Generator Diesel + Staff Overheads, `AdjustmentNoteModal` (Admin), `NrbDigestModal` (`/api/send-monthly-digest` batch email to NRB owners), Excel (`exportLedgerToExcel`) & PDF (`exportLedgerToPdf`) exports, and browser print ledger.

### 2.6 Operations & Preventive Maintenance (`/operations`)
- **Tenant:** Restricted strictly to **Preventive Maintenance Schedules** read-only tab (tank cleaning, lift servicing, generator AMC, fire safety).
- **Owner:** View Diesel Log, Staff Payroll/Overheads, and Maintenance Schedules.
- **Manager / Admin:** Log Generator Diesel entries with L/hr burn-rate computation (`DieselLogSection`, `LogDieselDrawer`), log Staff Payroll / Overheads (`LogExpenseDrawer`) & 1-click Copy Previous Month Payroll, add/complete schedules (`AddScheduleDrawer`), post schedule reminder to Notices; Admin delete permissions.

### 2.7 Notices, Feedback, Flats, Members & Settings
- **Notices (`/notices`):** Urgent keyword highlighting, read/unread persistence per building/user, Read Aloud (`useWebSpeech` + `/api/tts`), Manager/Admin post drawer, Admin delete.
- **Feedback & Chat (`/feedback`):** Private split-pane threaded messaging between residents (`owner`/`tenant`) and building management (`admin`/`manager`), category badges (`future_issue`, `feedback`, `billing`, `general`), `All`/`Open`/`Resolved` filters, live unread badges, resident reopen on follow-up, Manager/Admin `Mark Resolved`/`Reopen`.
- **Flats Directory (`/flats`):** Blocked for `tenant` (redirects to `/dashboard`); Owners view only assigned flats; Manager/Admin edit flat owner/tenant assignments and `tenantMoveInDate`.
- **Members & Invites (`/members`):** Strictly `admin` and `manager` (residents redirect to `/dashboard`); pending `join_requests` & user membership approval/rejection, `InviteMemberDrawer` (Email invite via `/api/invite-member`, Phone-only SMS OTP member creation, or multi-flat assignment/merge).
- **Settings (`/settings`):** Account profile edit & Change Password (`AccountModals`), Building Switcher, Display & Accessibility (`theme`, `lang`, `textScale`, voice preview via `useWebSpeech`), Sign Out confirmation, and Admin Utilities (`AdminUtilitiesAccordion` — building settings, demo data seeders, reset helpers).

---

## 3. Web-Only Capabilities Absent from Android Stitch v2 References

The 28 Android Stitch HTML exports cover **Resident Home (4)**, **Resident Repairs (12)**, and **Resident Billing (12)** exclusively. All of the following Web capabilities have **zero Stitch mockups** and require custom Organic Expressive Web adaptation using the frozen tokens:

1. **Admin/Manager Financial Ledger (`/ledger`)** — Balance sheet card (`CommitteeCashflowCard`), multi-tab audit tables, `AdjustmentNoteModal`, `NrbDigestModal`, Excel/PDF exports, print sheet.
2. **Bulk Service Bill Generation & Manual Cash/TrxID Verification (`/billing` admin flows)** — `GenerateBillsDrawer`, `RecordCashModal`, `Verify & Mark Paid`, `printBillReceipt`.
3. **Operations Suite (`/operations`)** — Generator Diesel L/hr analytics, Staff Payroll copy/logging, Preventive Maintenance schedules.
4. **Resident Feedback & Split-Pane Chat (`/feedback`)** — Desktop 2-pane thread inbox & live chat stream.
5. **Flats Directory (`/flats`)** & **Members / Invite / Join Approvals (`/members`, `InviteMemberDrawer`)**.
6. **Notices (`/notices`)**, **Settings (`/settings`, `AdminUtilitiesAccordion`)**, **Auth / Onboarding (`/login`, `/register`, `/verify-email`, `/complete-profile`, `/onboarding`)**, **Hosted bKash Sandbox Checkout (`/bkash-sandbox-checkout`)**, and **Desktop Shell (`AppShell`, `CommandPalette`)**.
