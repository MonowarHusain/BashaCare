# BashaCare Web — Phase W2–W7 Completion Report

**Scope:** `web/` Resident UI completion (`W2`–`W7`) on `main` (stopped before `W8`).  
**Dependencies Reused:** `W1` Organic Expressive tokens, `F1-W` (`TicketConversationPanel`, `useTicketConversation`, `ticketConversationClient/Policy/Copy`), and `F2-W` (`DocumentPreviewModal`, `documentClient`, `pdfEngine`).  
**Protected Boundaries Preserved:** Zero edits to `firebase/`, `web/src/app/api/**`, `web/package.json`, `web/package-lock.json`, `web/src/lib/{firebaseAdmin,serverAuth,bkash,domainMath,rbac,constants,zendSms,imageCompression,imageUpload}.ts`, `android/`, or `website/`. No GitHub push or Firebase deployment performed.

---

## 1. Atomic Commits & Changed Files

| Phase | Commit | Summary & Changed Files |
|---|---|---|
| **W2** | `ff002e1` | `feat(web-components): complete W2 Organic Expressive UI primitives, dialogs, and states` — Added `web/src/components/ui/{Button,Card,FinancialAmount,EmptyStateCard,StatusBanner,AccessibleDialog,FormField,AudioReadButton,RepairProgressTracker}.tsx`; upgraded `Badges.tsx`, `ConfirmModal.tsx`, `ToastProvider.tsx`, `BashaCareSkeleton.tsx`, `IMonoAttribution.tsx`. |
| **W3** | `1a3ea2f` | `feat(web-nav): complete W3 responsive desktop sidebar, mobile bottom nav, and Account menu` — Updated `web/src/components/AppShell.tsx` (desktop sidebar + mobile 5-tab fixed bottom nav `Home, Bills, Repairs, Notices, Messages` + labeled `Account` menu + mobile-scrolling header + `OfflineStatusBanner`) and `web/src/components/Navbar.tsx`. |
| **W4** | `e0bfe45` | `feat(web-resident): complete W4 Organic Expressive resident Home, bill honesty, and OTP removal` — Updated `web/src/components/AppleHealthSummary.tsx`, `web/src/components/DashboardView.tsx`, `web/src/app/dashboard/page.tsx` (greeting, building/flat context, Language/Listen/Easy View strip, bill feature card that never displays `Paid` on missing/loading/error data, green `Pay Bill`, Sage `Report a Problem`, Peach `Message Management`, recent repairs/notices, zero OTP exposure on Home or general audio). |
| **W5** | `d6d434a` | `feat(web-repairs): complete W5 Active/Completed repairs, 5-stage progress, protected OTP, and F1-W flow` — Updated `web/src/app/tickets/page.tsx`, `web/src/components/TicketsView.tsx` (Active/Completed tabs keeping `work_done` in Active until verified closure, mobile cards), `web/src/components/CreateTicketModal.tsx` (`AccessibleDialog`, `FormField`, presets, dictation), `web/src/components/TicketDrawer.tsx` (5-stage `RepairProgressTracker`, protected `GET /api/tickets/otp`, `Listen to Code`, `Problem is not fixed` opening F1-W chat without mutating status/costs/OTP, immutable closed banner). |
| **W6** | `d987c47` | `feat(web-billing): complete W6 resident billing, ledgers, payment states, and F2-W PDF UI` — Updated `web/src/app/billing/page.tsx` (mobile cards, fee breakdown, Payment History, green `Pay / Submit TrxID`, bKash pink strictly on branded checkout, pending/verified/failed/cancelled/duplicate `409` handling, `isSandboxPaymentRecord` Sandbox badge, F2-W PDF buttons), `web/src/components/billing/SubmitTrxDrawer.tsx`, `web/src/components/billing/printBillReceipt.ts`, `web/src/app/bkash-sandbox-checkout/page.tsx`, `web/src/app/bkash-return/page.tsx`, `web/src/app/ledger/page.tsx` (My Flat & Common Fund, mobile cards, F2-W PDFs), `web/src/components/ledger/CommitteeCashflowCard.tsx`. |
| **W7** | `b6df494` | `feat(web-messaging): complete W7 Organic Expressive notices, messaging retry states, and lint cleanup` — Updated `web/src/app/notices/page.tsx` (unread dots, urgent Warm Peach cards, `AudioReadButton`, `AccessibleDialog` drawer, `EmptyStateCard`), `web/src/app/feedback/page.tsx` (optimistic send/retry states for general chat alongside F1-W ticket conversations, `AccessibleDialog` modal, `EmptyStateCard`), plus lint cleanup in `DashboardView.tsx`, `TicketDrawer.tsx`, `TicketsView.tsx`. |
| **W6 a11y** | `6a40b2a` | `fix(web-documents): add dialog semantics to DocumentPreviewModal` — Added `role="dialog"` and `aria-modal="true"` to `web/src/components/documents/DocumentPreviewModal.tsx`. |

---

## 2. Verification Results

| Check | Classification | Details |
|---|---|---|
| `cd web && npx tsc --noEmit` | **PASS** | `0` TypeScript errors after final edit (`6a40b2a`). |
| `cd web && npm run lint` | **PASS** | `✔ No ESLint warnings or errors` after final edit. |
| `cd web && npm run build` | **PASS** | Compiled `28/28` static/dynamic routes and all API handlers cleanly. |
| Unit & Policy Tests (`test-domain.mjs`, `test-security-policy.mjs`, `test-preferences-migration.mjs`, `test-ticket-chat-policy.mjs`, `test-pdf-policy.mjs`) | **PASS** | `24 / 24` passing (`0` failures). |
| Firestore Emulator Authorization (`test-security-emulator.mjs`, `test-ticket-chat-emulator.mjs` run sequentially) | **PASS** | `11 / 11` (`S1`) + `6 / 6` (`F1-W`) = `17 / 17` passing (`0` failures). Note: running both files in parallel against one emulator instance causes cross-suite state interference; sequential execution passes `17/17`. |
| Authenticated Resident Browser Integration (Local Auth + Firestore Emulators, synthetic `"Shapla Nibash"` / `"Rafiqul Alam"` / `"Flat 4B"`, Brave Chromium) | **PASS** | `9 / 9` functional checks passing (`0` console errors, `0` failed HTTP responses): Home `1440px` Light (bill `৳ 3,550`, Pay Bill, Sage Report, Peach Message, zero OTP exposure), Mobile `390px` Nav & header scroll (`header` static, bottom nav fixed), Tablet `768px` Bengali + Easy View, Repairs `Active` `work_done` + `Problem is not fixed` chat + `GET /api/tickets/otp` `4 8 2 9` + `Listen to Code`, Closed ticket immutability, F2-W PDF `Receipt (A4/A5)` preview/download/print dialog, Billing `390px` Dark + Payment History + Sandbox badge + Ledger `My Flat` & `Common Fund`, Notices + Messages live send, `200%` zoom (`720x450`) + `xlarge` scale (`scrollWidth === clientWidth`). |
| Live External Gateways (bKash production, ImageKit upload, ZendSMS, Resend, Azure TTS) & Interactive `/bkash-sandbox-checkout` redirect loop | **NOT TESTED** | Intentionally withheld per safety rules (no live payments, production data, or external credentialed calls); `/bkash-sandbox-checkout` and `/bkash-return` verified via TypeScript/build/code review and `bkashPolicy` unit tests. |

---

## 3. Sanitized Runtime Screenshots (`web/design/v2/references/w2-w7-validated/`)

- `01-home-desktop-1440-light.png` — Resident Home (`1440x900` Light, greeting, building/flat, bill card, Sage & Peach tiles, zero OTP)
- `02-home-mobile-390-light.png` — Mobile Home (`390x844` Light, fixed 5-tab bottom nav, scrolling header, Account menu)
- `03-home-tablet-768-bn-easy.png` — Tablet Home (`768x1024` Bengali + Easy View)
- `04-repairs-detail-otp-chat-1440.png` — Repair Details (`Work Done`, F1-W chat composer + `4 8 2 9` + `Listen to Code`)
- `05-billing-mobile-390-dark.png` — Resident Billing (`390x844` Dark, mobile card & fee breakdown)
- `06-ledger-desktop-1440-light.png` — Owner Ledger (`My Flat (4B)` & `Common Fund`, cashflow & F2-W PDFs)
- `07-notices-desktop-1440-light.png` — Notices (`1440x900` Light, Urgent Warm Peach card, unread dot, Listen CTA)
- `08-messages-desktop-1440-light.png` — Messages (`1440x900` Light, live message sent & timestamped)
- `09-home-200pct-zoom-xlarge.png` — 200% Zoom + `xlarge` Text Scale (`720x450`, zero horizontal overflow)

---

## 4. Unresolved Blockers

None for `W2`–`W7`. `F1-W` and `F2-W` were both present and integrated cleanly. Stopped before `W8` as instructed.
