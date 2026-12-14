# W0.02 — Frontend Architecture Inventory

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Status:** Verified against `web/src/**`

---

## 1. Next.js App Router Structure (`web/src/app/`)

BashaCare Web uses Next.js `14.2.18` App Router (`src/app/`) without route groups (`(portal)` is not used; all portal pages sit directly at top-level routes wrapped with `<AppShell>` inside each client page).

### 1.1 Root Files & Error Boundaries

| File | Component Type | Responsibility |
|---|---|---|
| `web/src/app/layout.tsx` | Server Component | Loads local `GeistVF.woff` & `GeistMonoVF.woff` via `next/font/local`, mounts 7 global client providers |
| `web/src/app/globals.css` | Stylesheet | Tailwind directives, CSS variables (`--bg`, `--surface`, `--accent`, etc.), `data-text-scale`, `data-easy-mode`, `@media print` |
| `web/src/app/error.tsx` | Client Component | Segment-level error boundary with `reset()` retry & `/dashboard` link |
| `web/src/app/global-error.tsx` | Client Component | Root layout fallback error boundary |

### 1.2 Page Routes (18 Routes) & Loading Boundaries (10 `loading.tsx`)

| Route | Page File | Component Type | Has `loading.tsx` | Shell | Primary Role Access |
|---|---|---|---|---|---|
| `/` | `src/app/page.tsx` | Client | No | Public | Landing / redirect entry |
| `/login` | `src/app/login/page.tsx` | Client | No | Public | Unauthenticated (`Phone+Password`, `Email+Password`, `SMS OTP` activate/reset/emergency) |
| `/register` | `src/app/register/page.tsx` | Client | No | Public | Unauthenticated email/building registration |
| `/verify-email` | `src/app/verify-email/page.tsx` | Client | No | Public | Email verification gate |
| `/complete-profile` | `src/app/complete-profile/page.tsx` | Client | No | Public | Forced password change (`mustChangePassword`) & profile completion |
| `/onboarding` | `src/app/onboarding/page.tsx` | Client | No | Public | Join building by 8-char code or register new building |
| `/dashboard` | `src/app/dashboard/page.tsx` | Client | Yes (`DashboardPageSkeleton`) | `AppShell` | All approved roles (Resident Hub vs Manager/Admin Dashboard) |
| `/tickets` | `src/app/tickets/page.tsx` | Client | Yes (`TableLedgerSkeleton`) | `AppShell` | All approved roles (`TicketsView`) |
| `/billing` | `src/app/billing/page.tsx` | Client | Yes (`TableLedgerSkeleton`) | `AppShell` | All approved roles (Admin/Manager manage + verify; Residents view own flat + pay) |
| `/operations` | `src/app/operations/page.tsx` | Client | Yes (`DashboardPageSkeleton`) | `AppShell` | All approved roles (Tenant sees schedules only; Owner/Manager/Admin see Diesel & Payroll) |
| `/notices` | `src/app/notices/page.tsx` | Client | Yes (`DashboardPageSkeleton`) | `AppShell` | All approved roles (Manager/Admin post; Admin delete) |
| `/feedback` | `src/app/feedback/page.tsx` | Client | Yes (`DashboardPageSkeleton`) | `AppShell` | All approved roles (Private threaded chat) |
| `/flats` | `src/app/flats/page.tsx` | Client | Yes (`TableLedgerSkeleton`) | `AppShell` | `admin`, `manager`, `owner` (`tenant` blocked/hidden) |
| `/ledger` | `src/app/ledger/page.tsx` | Client | Yes (`TableLedgerSkeleton`) | `AppShell` | `admin`, `manager`, `owner` (`tenant` redirected to `/dashboard`) |
| `/members` | `src/app/members/page.tsx` | Client | Yes (`DashboardPageSkeleton`) | `AppShell` | `admin`, `manager` only |
| `/settings` | `src/app/settings/page.tsx` | Client | Yes (`DashboardPageSkeleton`) | `AppShell` | All approved roles |
| `/bkash-sandbox-checkout` | `src/app/bkash-sandbox-checkout/page.tsx` | Client | No (`Suspense`) | Standalone | Server-nonce-authenticated sandbox fallback checkout |
| `/bkash-return` | `src/app/bkash-return/page.tsx` | Client | No (`Suspense`) | Standalone | Android Custom Tab bKash return display page |

### 1.3 Serverless API Route Handlers (`web/src/app/api/`, 14 Files)

All route handlers run on the Node.js runtime (`export const runtime = "nodejs"`):

- `auth/phone-login/route.ts`, `auth/sms-otp/send/route.ts`, `auth/sms-otp/verify/route.ts`
- `bkash/create/route.ts`, `bkash/callback/route.ts`, `bkash/sandbox-session/route.ts`
- `tickets/close-gate/route.ts`, `tickets/verify-receipt/route.ts`
- `imagekit/auth/route.ts`, `upload-sign/route.ts`
- `invite-member/route.ts`, `verify-bill-payment/route.ts`, `send-monthly-digest/route.ts`, `tts/route.ts`

---

## 2. Server vs. Client Component Architecture

- **Server Components:** Only `web/src/app/layout.tsx` and the 10 `loading.tsx` skeleton boundaries (`DashboardPageSkeleton`, `TableLedgerSkeleton`) render on the server.
- **Client Components:** All 18 `page.tsx` files, both `error.tsx` / `global-error.tsx`, all 5 React contexts, and all shared components under `src/components/**` carry `"use client"` because authentication guards, role resolution, and real-time `onSnapshot` subscriptions run directly against the client Firebase SDK.

---

## 3. Context Provider Tree & Client State Management

Mounted in strict order inside `web/src/app/layout.tsx`:

```text
SeniorPreferencesProvider       (scale: normal|large|xlarge, easyMode, localStorage)
 └─ PreferencesProvider         (theme: light|dark, lang: en|bn, textScale: standard|large)
     └─ I18nProvider            (reads PreferencesContext.lang, exposes t(key))
         └─ ToastProvider       (non-blocking toast queue)
             └─ AuthProvider    (Firebase Auth user, Firestore users/{uid}, activeBuildingId)
                 └─ NavigationLoadingProvider  (top 3px progress bar + link interceptor)
                     └─ WorkspaceDataProvider  (live tickets, notices, adjustments, pending, tenant cutoff)
```

### 3.1 Detected Provider Overlap / State Conflict (Migration Risk)

- **`SeniorPreferencesContext` (`src/context/SeniorPreferencesContext.tsx`) vs `PreferencesContext` (`src/context/PreferencesContext.tsx`):** Both contexts read/write the **exact same `localStorage` key** (`"bashacare_text_scale"`) and both toggle `.text-scale-large` on `document.documentElement` using incompatible enum strings (`"normal" | "large" | "xlarge"` vs `"standard" | "large"`).
- `SeniorPreferencesProvider` initializes first on mount, and `PreferencesProvider` mounts inside it and overwrites `textScale` logic. Consolidating `textScale` into a single source of truth is recommended during `W1` / `W3`.

---

## 4. Firestore Subscriptions Map

Live `onSnapshot` listeners execute across three layers:

1. **`WorkspaceDataContext.tsx` (Building-Wide Core):**
   - `tickets` (`where("buildingId", "==", activeBuildingId)`) — mapped via `mapFirestoreTicket`, sorted desc by `createdAt`, then filtered by `filterTicketsForTenantPrivacy` for `tenant` accounts (`scope === "common"` OR own flat at/after `tenantMoveInMs`).
   - `notices` (`where("buildingId", "==", activeBuildingId)`).
   - `adjustment_notes` (`where("buildingId", "==", activeBuildingId)`).
   - `join_requests` & `users` pending memberships (attached **only** when `isManagerOrAdmin`).
   - `flats/{buildingId}_{flat}` (attached **only** when `isTenant` to read `tenantMoveInDate`).
2. **`AppShell.tsx` (Global Navigation Badges):**
   - `service_bills` (`where("buildingId", "==", bId)`) for submitted/unpaid badge count.
   - `feedback_threads` (role-scoped: `buildingId` for `isManagerOrAdmin`; `buildingId` + `createdByUid == user.uid` for residents) for unread count.
3. **Feature Pages & Embedded Components:**
   - `AppleHealthSummary.tsx` subscribes independently to `service_bills` for resident home bill cards (overlapping with `AppShell` and `billing/page.tsx`).
   - `billing/page.tsx` subscribes to `service_bills`, `flats`, `users`.
   - `operations/page.tsx` subscribes to `building_expenses` (when `!isTenant`) and `maintenance_schedules`.
   - `ledger/page.tsx` subscribes to `service_bills` and `building_expenses` (when `!isTenant`).
   - `feedback/page.tsx` subscribes to `feedback_threads` and active `feedback_threads/{threadId}/messages`.
   - `members/page.tsx` & `flats/page.tsx` subscribe to `users`, `flats`, `join_requests`, `invitations` (role-gated).

---

## 5. Styling, Tailwind & Localization Architecture

- **Tailwind Configuration (`web/tailwind.config.ts`):** Uses `darkMode: "class"` toggled on `<html>` (`PreferencesContext`). Maps utility colors `background`, `surface`, `surface-muted`, `border`, `border-subtle`, `muted`, and `accent` to CSS variables in `globals.css`. Fonts map `font-sans` -> `--font-geist-sans` and `font-mono` -> `--font-geist-mono`.
- **Global CSS (`web/src/app/globals.css`):** Currently implements Apple Health-inspired cool neutral tokens (`--bg: #f2f2f7` light / `#000000` dark; `--accent: #007aff` / `#0a84ff`), 3 text-scale rules via `html[data-text-scale]`, `html[data-easy-mode="true"]` line-height scaling, and `@media print` receipt suppression rules.
- **Localization Architecture:**
  - Two coexisting patterns: `src/lib/i18n.ts` dictionary accessed via `useI18n().t(key)` (used primarily on landing/navbar/legacy surfaces) and inline `lang === "bn" ? "..." : "..."` ternaries across `AppShell`, `DashboardView`, `billing`, `tickets`, `feedback`, etc.
  - Number & currency formatting centralized in `src/lib/formatters.ts` (`toLocaleDigits`, `formatTaka`, `formatNumber`, `formatShortDate`, `formatSpacedOtp`).

---

## 6. Reusable Component Inventory (`web/src/components/`)

- **Shell & Global Overlays:** `AppShell.tsx`, `Navbar.tsx`, `CommandPalette.tsx`, `CreateTicketModal.tsx`, `TicketDrawer.tsx`, `GoogleOnboardingModal.tsx`, `ConfirmModal.tsx`, `ToastProvider.tsx`, `IMonoAttribution.tsx`, `Badges.tsx`.
- **UI Primitives (`ui/`):** `TopNavigationLoader.tsx` (`NavigationLoadingProvider`, `useTabTransition`), `BashaCareSkeleton.tsx` (`BashaCareSkeletonCard`, `DashboardPageSkeleton`, `TableLedgerSkeleton`).
- **Dashboards:** `DashboardView.tsx`, `AppleHealthSummary.tsx`, `TicketsView.tsx`.
- **Billing (`billing/`):** `GenerateBillsDrawer.tsx`, `RecordCashModal.tsx`, `SubmitTrxDrawer.tsx`, `printBillReceipt.ts`.
- **Ledger (`ledger/`):** `AdjustmentNoteModal.tsx`, `CommitteeCashflowCard.tsx`, `NrbDigestModal.tsx`.
- **Members & Settings (`members/`, `settings/`):** `InviteMemberDrawer.tsx`, `AccountModals.tsx`, `AdminUtilitiesAccordion.tsx`.
- **Operations (`operations/`):** `AddScheduleDrawer.tsx`, `DieselLogSection.tsx`, `LogDieselDrawer.tsx`, `LogExpenseDrawer.tsx`.
