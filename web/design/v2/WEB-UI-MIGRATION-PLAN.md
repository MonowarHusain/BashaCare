# BashaCare Web — Organic Expressive v2.0 UI Migration Roadmap (`W1`–`W12`)

**Status:** Migration Plan Only (Phase W0 complete; awaiting explicit approval before beginning `W1`).
**Design Authority:** `android/design/v2/DESIGN.md`, `android/design/v2/design-tokens.json`, `web/design/v2/CROSS-PLATFORM-MAPPING.md`.
**Protected Backend Contract:** `web/design/v2/PROTECTED-BACKEND-BOUNDARIES.md`.

---

## 1. Execution Governance Across Phases `W1`–`W12`

- **Protected Boundaries:** Every phase MUST leave `web/package.json` (`firebase-admin@12.7.0`), `web/package-lock.json`, `web/src/lib/firebaseAdmin.ts`, `web/src/app/api/**`, `web/src/lib/{serverAuth,zendSms,bkash,domainMath,rbac,constants,phoneValidation,imageCompression,imageUpload}.ts`, and `firebase/firestore.rules` untouched unless explicitly re-scoped.
- **Deployment Safety:** Every phase targets branch `main` (which deploys `web/` to `bashacare-web.vercel.app`). Prior to pushing any phase, `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `node --test scripts/test-domain.mjs` MUST exit `0`.
- **Anti-Regression Rule (Android Lesson Learned):** Never hardcode light-only `bg-white`/`bg-slate-50`/`text-slate-900` or legacy `#007AFF` / `#0A84FF` / `sky-*` colors; use RGB CSS custom properties (`rgb(var(--oe-...) / <alpha-value>)`).

---

## 2. Recommended Additional Google Stitch Designs to Generate (Web Extensions)

Because the existing 28 Android Stitch HTML exports cover only Resident Home (4), Resident Repairs (12), and Resident Billing (12), generating **8 Web-specific Stitch mockups** before `W8`–`W11` will align desktop/tablet aesthetics:
1. **Desktop Sidebar & Mobile Bottom Nav Shell** (`1440x900` & `390x844` Light/Dark).
2. **Manager Operational Repair Queue & Work-Done Slide-Over Drawer** (`1440x900`).
3. **Admin Unified Committee Ledger & Cashflow Balance Sheet (`CommitteeCashflowCard` + Filters + Exports)** (`1440x900`).
4. **Operations Workspace — Generator Diesel L/hr Analytics & Staff Payroll** (`1440x900`).
5. **Resident Feedback & Management Chat Split-Pane Inbox** (`1440x900` & `390x844`).
6. **Members Directory, Join Approvals & Invite/Flat Merge Drawer** (`1440x900`).
7. **Building Notices & TTS Reader Page** (`1440x900` & `390x844`).
8. **Desktop Auth (`Phone+Password / SMS OTP`) & Building Onboarding Cards** (`1440x900`).

---

## 3. Detailed Phase Specifications (`W1`–`W12`)

### Phase W1 — Organic Expressive Web Theme
- **Affected Files:** `web/src/app/globals.css`, `web/tailwind.config.ts`, `web/src/app/layout.tsx`, `web/src/context/{Preferences,SeniorPreferences}Context.tsx`, `web/src/app/{error,global-error}.tsx`.
- **Dependencies:** None (foundation for W2–W12).
- **Logical Tasks & Atomic Commits:**
  1. `feat(web-theme): configure Organic Expressive RGB CSS tokens in globals.css and tailwind.config.ts` — Add exact Light (`#FFF8F0`, `#144227`, `#E4EDE5`, `#FFE4D1`, `#1E1B16`, `#FFFFFF`) and Dark (`#15130E`, `#A1D2AD`, `#07381E`, `#24382A`, `#4F2B16`, `#E8E2D9`) variables, `#E2136E` bKash variable, `@media (prefers-reduced-motion: reduce)`, and semantic focus-visible outline.
  2. `feat(web-theme): load Hedvig Letters Sans, Lato, Spline Sans Mono, and Noto Sans Bengali fonts` — Configure `next/font/google` in `layout.tsx`, remove `Geist` coupling, sync `<html lang={lang}>`.
  3. `refactor(web-theme): unify PreferencesContext and SeniorPreferencesContext textScale state` — Resolve `bashacare_text_scale` dual-context collision (`normal | large | xlarge`), setting `17px` base Resident typography option.
  4. `fix(web-theme): convert root error.tsx and global-error.tsx to semantic Organic Expressive tokens` — Remove light-only `bg-slate-50`/`bg-sky-700` leaks.
- **Preserved Features & Boundaries:** Preserve `darkMode: "class"`, `localStorage` keys (`bashacare_theme`, `bashacare_lang`, `bashacare_easy_mode`), `@media print` receipt suppression; zero edits to `AuthContext`/`WorkspaceDataContext`/API routes.
- **Accessibility / Responsive:** `>= 4.5:1` text contrast Light & Dark; `>= 3:1` outline/focus boundaries; browser zoom unrestricted; responsive at `320px–1920px`.
- **Acceptance & Testing:** `tsc --noEmit`, `npm run lint`, `npm run build`, grep confirms 0 legacy colors in `globals.css` / `error.tsx`.

---

### Phase W2 — Reusable React Components
- **Affected Files:** `web/src/components/{Badges,ConfirmModal,ToastProvider}.tsx`, `web/src/components/ui/{BashaCareSkeleton,TopNavigationLoader}.tsx`, new primitives under `web/src/components/ui/` (`Button.tsx`, `Card.tsx`, `FormField.tsx`, `FinancialAmount.tsx`, `StatusBanner.tsx`, `EmptyStateCard.tsx`, `AccessibleDialog.tsx`, `RepairProgressTracker.tsx`, `AudioReadButton.tsx`).
- **Dependencies:** `W1`.
- **Logical Tasks & Atomic Commits:**
  1. `feat(web-components): add Organic Expressive Button, Card, and FinancialAmount primitives` (`48px` min / `60px` CTA / `72px` Easy View, `20px`/`24px` cards, `#E2136E` pill CTA, `tnum` Taka formatting).
  2. `feat(web-components): upgrade Badges, EmptyStateCard, StatusBanner, and 5-stage RepairProgressTracker` (Text + Icon + Color across all statuses; `Open -> Approved -> Working -> Work Done -> Closed`).
  3. `feat(web-components): add accessible dialog focus trap and upgrade ConfirmModal, ToastProvider, Skeletons, and TopNavigationLoader` (`role="dialog"`, `aria-modal`, Esc/Tab trap, Forest Green loader bar).
  4. `feat(web-components): add labeled AudioReadButton with explicit Stop and FormField with htmlFor linkage`.
- **Preserved Features & Boundaries:** Existing `RoleBadge` / `StatusBadge` exported signatures kept backwards-compatible; `useWebSpeech` & `formatTaka` logic unchanged.
- **Accessibility / Responsive:** Zero sub-`48px` touch targets on reusable primitives; zero micro-text `< 13px`; full keyboard trap inside dialogs.
- **Acceptance & Testing:** `npm run build`, unit tests on formatter/component helpers, keyboard/contrast verification.

---

### Phase W3 — Responsive Workspace Shell
- **Affected Files:** `web/src/components/{AppShell,Navbar,CommandPalette,IMonoAttribution}.tsx`.
- **Dependencies:** `W1`, `W2`.
- **Logical Tasks & Atomic Commits:**
  1. `feat(web-components): redesign AppShell desktop sidebar and compact mobile header` — Warm Ivory/Dark sidebar (`256px`), `>= 48px` nav targets, Sage `secondaryContainer` active indicator (`#E4EDE5`/`#24382A`), single-row sticky mobile header (preventing 4-row wrap at `320px`), `⌘K` search button visible at `md+`.
  2. `feat(web-components): add mobile 5-tab Resident Bottom Navigation bar in AppShell` — `Home`, `Repairs`, `Bills`, `Notices`, `Messages` with `>= 60px` touch height + `"More"` menu drawer (`Flats`, `Operations`, `Ledger`, `Settings`).
  3. `feat(web-components): harmonize Navbar and CommandPalette with Organic Expressive tokens` — Fix Dark Mode `"Sign In"` invisible text on `Navbar`, collapse mobile `Navbar` controls into compact menu toggle (`320px–390px`), migrate `CommandPalette` `#007AFF` accents.
- **Preserved Features & Boundaries:** All building switcher actions, unread badges (`Bills`, `Notices`, `Feedback & Chat`, `Members`), `⌘K` shortcuts, role hiding (`tenant` blocked from `Flats`/`Ledger`; non-manager/admin blocked from `Members`), `iMono` link attribution (`https://imono.pro.bd`).
- **Accessibility / Responsive:** Tested cleanly at `320px`, `390px`, `768px`, `1024px`, `1440px`, `1920px`; `overflowX: false`.
- **Acceptance & Testing:** `tsc --noEmit && npm run lint && npm run build`; visual check of `Navbar` Light/Dark/320px.

---

### Phase W4 — Resident Home and Easy View
- **Affected Files:** `web/src/components/{AppleHealthSummary,DashboardView}.tsx`, `web/src/app/dashboard/{page,loading}.tsx`.
- **Dependencies:** `W2`, `W3`.
- **Logical Tasks & Atomic Commits:**
  1. `feat(web-resident): redesign Resident Home header, audio summary, and bill feature card` — Warm Peach / Ivory surfaces, `36px` Taka figure, single-bill vs paid state, `#E2136E` pill CTA, **remove `completionOtp` display & OTP speech from Resident Home summary audio** (route residents via `"Verify Repair"` action to ticket detail).
  2. `feat(web-resident): migrate Resident action tiles, compact repair progress cards, and notice previews` — Standard 2-column vs Easy View 1-column (`72px` primary actions), 5-stage `RepairProgressTracker` preview, Warm Peach notice preview.
- **Preserved Features & Boundaries:** `AppleHealthSummary` live `service_bills` + `notices` + `visibleTickets` binding, Manager/Admin fallback view routing untouched until W9/W10, `useWebSpeech` untouched.
- **Accessibility / Responsive:** Resident body `17px–18px`, `max-w-5xl` balanced desktop column, Easy View `72px` targets, explicit Stop on audio button.
- **Acceptance & Testing:** Verified EN/বাংলা switching, Light/Dark contrast, no OTP in summary speech.

---

### Phase W5 — Resident Repair Experience
- **Affected Files:** `web/src/components/{TicketsView,CreateTicketModal,TicketDrawer}.tsx`, `web/src/app/tickets/{page,loading}.tsx`.
- **Dependencies:** `W2`, `W3`.
- **Logical Tasks & Atomic Commits:**
  1. `feat(web-resident): redesign TicketsView Resident mobile cards and responsive desktop list` — Card-based layout on `< md` (`320px–767px`, eliminating horizontal table scroll for residents), upgraded 5-stage badges & category/status filters.
  2. `feat(web-resident): modernize CreateTicketModal with Dhaka presets, voice dictation, and Organic tokens` — Accessible `48px`–`60px` chips, explicit `htmlFor` fields, focus trap.
  3. `feat(web-resident): refactor TicketDrawer Resident detail panel, 5-stage stepper, and OTP verification box` — High-contrast 4-digit OTP box (`Spline Sans Mono`, `Listen` button with Stop), 3-bucket photo grid (`3/2/2`) + lightbox, Receipt Verify CTA, locked immutability banner.
- **Preserved Features & Boundaries:** `filterTicketsForTenantPrivacy`, `> ৳2,000` approval gate, `<= ৳500` petty cash cap, `imageCompression` + `imageUpload` (`arrayUnion` dual `issuePhotoUrls`/`photoUrls`), `/api/tickets/{close-gate,verify-receipt}`, PDF receipt export.
- **Accessibility / Responsive:** `role="dialog"` focus trap in drawer/modal, `>= 48px` photo add/remove & lightbox buttons.
- **Acceptance & Testing:** Manual + automated build verification; zero manager OTP leakage in UI.

---

### Phase W6 — Resident Billing and Payments
- **Affected Files:** `web/src/app/billing/{page,loading}.tsx`, `web/src/components/billing/{SubmitTrxDrawer,printBillReceipt.ts}`, `web/src/app/{bkash-sandbox-checkout,bkash-return}/page.tsx`.
- **Dependencies:** `W2`, `W3`.
- **Logical Tasks & Atomic Commits:**
  1. `feat(web-resident): redesign Resident Billing list with mobile bill cards and multi-flat chips` — Eliminates mobile `<table` scroll for residents, tabular fee breakdown (`calculateServiceBillTotal`), explicit `Paid / Verification Pending / Due` badges, **Sandbox Payment indicator** when `verifiedByUid` starts with `bkash_`.
  2. `feat(web-resident): upgrade SubmitTrxDrawer and bKash Checkout / Return / Receipt styling` — Replace `#007AFF` in `SubmitTrxDrawer` & `printBillReceipt.ts`, preserve `#E2136E` bKash CTA & `"Retry with Sandbox Fallback Checkout"` error action.
- **Preserved Features & Boundaries:** `/api/bkash/{create,callback,sandbox-session}`, `/api/verify-bill-payment`, `domainMath.calculateServiceBillTotal`, `bkash` duplicate-click guard (`payingBkashBillId`).
- **Accessibility / Responsive:** Restrained dark-mode overdue card styling (no `#93000B` full-card flood), `60px`/`72px` Easy View payment CTAs.
- **Acceptance & Testing:** Build clean; sandbox badge visible on sandbox-settled bills.

---

### Phase W7 — Authentication and Recovery
- **Affected Files:** `web/src/app/{login,register,verify-email,complete-profile,onboarding,page}/page.tsx`, `web/src/components/GoogleOnboardingModal.tsx`.
- **Dependencies:** `W1`, `W2`, `W3`.
- **Logical Tasks & Atomic Commits:**
  1. `feat(web-ui): modernize landing page and auth flows (login, register, verify-email) with Organic Expressive tokens` — Fix stale `"3-role platform"` -> `"4-role"` copy on `/`, convert 31 `#007AFF` occurrences in `/login` + 23 `sky-*` in `/onboarding`, fix Dark Mode parity on `/verify-email` & `GoogleOnboardingModal`.
  2. `feat(web-ui): upgrade complete-profile and onboarding multi-building flows` — Replace light-only `slate-50`/`sky-*` with semantic tokens, `48px+` inputs, clear error bindings.
- **Preserved Features & Boundaries:** `/api/auth/{phone-login,sms-otp/send,sms-otp/verify}`, BD 11-digit validation (`^01[3-9]\d{8}$` + Bangla `০-৯`), Google OAuth, `mustChangePassword` redirect lock.
- **Accessibility / Responsive:** Compact `Navbar` so `/login` CTA stays above fold on `320px` screens; full bilingual footer & labels.
- **Acceptance & Testing:** Visual re-capture matching W0.16 (`01`–`10`) across Light/Dark/BN/`320px`/`390px`/`1440px`.

---

### Phase W8 — Notices and Feedback Messaging
- **Affected Files:** `web/src/app/notices/{page,loading}.tsx`, `web/src/app/feedback/{page,loading}.tsx`.
- **Dependencies:** `W2`, `W3`.
- **Logical Tasks & Atomic Commits:**
  1. `feat(web-ui): redesign Building Notices with Warm Peach alerts and accessible audio controls` — Upgrade urgency cards, read/unread pills, `>= 48px` Listen/Stop CTA, post-notice drawer.
  2. `feat(web-ui): upgrade Feedback & Chat split-pane inbox to Organic Expressive tokens` — Fix `h-[calc(100vh-148px)]` rigid mobile height for keyboard/xlarge text safety, switch `#007AFF` chat bubbles to `bg-primary text-on-primary` (`#144227`/`#FFFFFF` Light, `#A1D2AD`/`#07381E` Dark), `role="dialog"` on new-thread modal.
- **Preserved Features & Boundaries:** `feedback_threads` + `messages` role-scoped `onSnapshot` queries, resident auto-reopen on follow-up, Manager/Admin `Mark Resolved / Reopen`, Admin notice delete.
- **Accessibility / Responsive:** Verified at `320px` mobile composer + `1024px–1920px` split pane + `xlarge` text scale.

---

### Phase W9 — Manager Operational Workspace
- **Affected Files:** `web/src/components/{DashboardView,TicketDrawer}.tsx` (manager sections), `web/src/app/operations/{page,loading}.tsx`, `web/src/components/operations/{DieselLogSection,LogDieselDrawer,LogExpenseDrawer,AddScheduleDrawer}.tsx`.
- **Dependencies:** `W5`, `W6`.
- **Logical Tasks & Atomic Commits:**
  1. `feat(web-ui): redesign Manager executive queue in DashboardView and TicketDrawer operational panels` — High-efficiency queue filters, vendor/cost entry (`> ৳2,000` warning & `<= ৳500` petty cash helper), `Mark Work Done` + Proof/Receipt upload drawers.
  2. `feat(web-ui): modernize Operations suite (Diesel L/hr analytics, Staff Payroll, Preventive Schedules)` — Organic Expressive KPI cards, mobile card fallbacks + clean desktop tables, `ConfirmModal` dialogs.
- **Preserved Features & Boundaries:** Manager strict blocks (`!isManager` OTP exclusion, receipt self-verification blocked, `admin_override` blocked, `tenant` restricted strictly to `schedules` in `/operations`), `calculateDieselBurnRateLph` unchanged.
- **Accessibility / Responsive:** `>= 48px` drawer inputs & buttons; mobile responsive list cards for schedules & diesel entries.

---

### Phase W10 — Admin Management Workspace
- **Affected Files:** `web/src/app/billing/page.tsx` (admin tools), `web/src/components/billing/{GenerateBillsDrawer,RecordCashModal}.tsx`, `web/src/app/members/{page,loading}.tsx`, `web/src/components/members/InviteMemberDrawer.tsx`, `web/src/app/flats/{page,loading}.tsx`, `web/src/app/settings/{page,loading}.tsx`, `web/src/components/settings/{AccountModals,AdminUtilitiesAccordion}.tsx`.
- **Dependencies:** `W6`, `W9`.
- **Logical Tasks & Atomic Commits:**
  1. `feat(web-ui): redesign Admin billing tools (GenerateBillsDrawer, RecordCashModal, Verify TrxID actions)`.
  2. `feat(web-ui): modernize Members directory, Join Approvals, and InviteMemberDrawer` (preserving email/phone-only & multi-flat merge UX).
  3. `feat(web-ui): overhaul Flats Directory (fixing dark mode) and Inset-Grouped Settings + AdminUtilitiesAccordion`.
- **Preserved Features & Boundaries:** `/api/invite-member`, `/api/verify-bill-payment`, `flatIds` multi-flat editing, `tenantMoveInDate`, Admin-only `Admin Override Close` & `Delete`.
- **Accessibility / Responsive:** Zero light-only leakage in `/flats`; `role="dialog"` focus trap on all drawers/modals.

---

### Phase W11 — Financial Ledger, Reports and Advanced Tools
- **Affected Files:** `web/src/app/ledger/{page,loading}.tsx`, `web/src/components/ledger/{CommitteeCashflowCard,AdjustmentNoteModal,NrbDigestModal}.tsx`, `web/src/lib/exportUtils.ts` (PDF/print color tokens only, zero calculation changes).
- **Dependencies:** `W6`, `W10`.
- **Logical Tasks & Atomic Commits:**
  1. `feat(web-ui): redesign Ledger role-scoped tabs (Owner My Flats/Common vs Admin/Manager Balance Sheet) & CommitteeCashflowCard`.
  2. `feat(web-ui): modernize AdjustmentNoteModal, NrbDigestModal, and printable/PDF theme accents`.
- **Preserved Features & Boundaries:** Strict `tenant` redirect to `/dashboard`, Owner flat isolation, `calculateCommitteeCashflow`, Excel (`xlsx`) & PDF (`jspdf`) exports, `/api/send-monthly-digest`.
- **Accessibility / Responsive:** Desktop `>= 14px–16px` readable financial figures (`tnum`) + mobile summary cards on `< md`.

---

### Phase W12 — Accessibility, Responsive Testing and Regression Validation
- **Affected Files:** `web/scripts/`, `web/design/v2/validation/`, minor targeted fixes from audit sweeps.
- **Dependencies:** `W1`–`W11`.
- **Logical Tasks & Atomic Commits:**
  1. `test(web): expand domain and UI token contract tests (0 legacy hex blue check, role matrix)`.
  2. `fix(web-accessibility): resolve remaining contrast, focus-trap, ARIA, and 200%-zoom reflow findings`.
  3. `docs(web-validation): record full Light/Dark/BN/Easy-View desktop & mobile verification report` (including sanitized authenticated staging/emulator screenshots covering all 14+ views absent in W0).
- **Acceptance Criteria:**
  - `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `node --test scripts/test-domain.mjs` exit `0`.
  - Zero `#007AFF` / `#0A84FF` / `#0066CC` occurrences in Web UI components.
  - Zero horizontal overflow at `320px`, `390px`, `768px`, `1024px`, `1440px`, `1920px`.
  - WCAG 2.2 AA contrast, keyboard navigation, and 48/60/72px touch target compliance verified across all 4 roles.
