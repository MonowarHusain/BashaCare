# BashaCare Organic Expressive v2.0 — Cross-Platform Design Mapping (Android ↔ Web)

**Authority:** `android/design/v2/design-tokens.json`, `android/design/v2/DESIGN.md`, `android/design/v2/COMPONENT-CATALOG.md`.
**Web Target Stack:** Next.js `14.2.18` + Tailwind CSS `3.4.1` (`web/tailwind.config.ts`, `web/src/app/globals.css`).

---

## 1. Shared Semantic Token Architecture (Tailwind 3.4 CSS Variable System)

Instead of maintaining duplicate `MaterialTheme` vs. hardcoded hex `#007AFF` / `#F2F2F7` utility classes, `W1` should unify Web around **space-separated RGB CSS variables** in `:root` (Light) and `.dark` (Dark) inside `globals.css`, mapped inside `web/tailwind.config.ts` (`rgb(var(--oe-...) / <alpha-value>)`) so Tailwind alpha modifiers (`bg-primary/10`, `border-outline/30`) switch themes automatically with zero competing theme systems.

| Semantic Token (`tailwind.config.ts`) | CSS Variable | Light Hex | Dark Hex | Usage |
|---|---|---|---|---|
| `primary` / `on-primary` | `--oe-primary` / `--oe-on-primary` | `#144227` / `#FFFFFF` | `#A1D2AD` / `#07381E` | Primary CTAs, active chips, focus rings, outgoing chat bubbles |
| `primary-container` / `on-primary-container` | `--oe-primary-container` / `--oe-on-primary-container` | `#2D5A3D` / `#E8F5EB` | `#244D34` / `#D6F2DC` | High-emphasis banner / featured active states |
| `secondary` / `secondary-container` / `on-secondary-container` | `--oe-secondary` / `--oe-secondary-container` / `--oe-on-secondary-container` | `#2E543B` / `#E4EDE5` / `#183623` | `#B4D6BC` / `#24382A` / `#D3EBDA` | Soft Sage tiles, active bottom/sidebar nav indicator |
| `tertiary` / `tertiary-container` / `on-tertiary-container` | `--oe-tertiary` / `--oe-tertiary-container` / `--oe-on-tertiary-container` | `#6E3211` / `#FFE4D1` / `#4D2007` | `#F6C2A1` / `#4F2B16` / `#FFE4D1` | Warm Peach building notices & gentle callouts |
| `background` / `surface` / `on-surface` | `--oe-background` / `--oe-surface` / `--oe-on-surface` | `#FFF8F0` / `#FFF8F0` / `#1E1B16` | `#15130E` / `#15130E` / `#E8E2D9` | Page canvas & base ink |
| `surface-card` (`surface-container-lowest`) | `--oe-surface-card` | `#FFFFFF` | `#1E1B16` (`container-low`) or `#100E09` (`lowest`) | Standard cards & modal panels (use restrained contrast in dark) |
| `surface-container` / `surface-container-high` | `--oe-surface-container` / `--oe-surface-container-high` | `#F4EDE4` / `#EEE7DE` | `#24211B` / `#2E2A23` | Nested sub-cards, table headers, input fills |
| `on-surface-variant` / `outline` / `outline-variant` | `--oe-on-surface-variant` / `--oe-outline` / `--oe-outline-variant` | `#3D453E` / `#6D756D` / `#C1C9C0` | `#C7D2C7` / `#8B938B` / `#3D453E` | Secondary text, input borders, `1.5px` card dividers |
| `success` / `success-container` / `on-success-container` | `--oe-success` / `--oe-success-container` | `#047857` / `#ECFDF5` / `#064E3B` | `#34D399` / `#064E3B` / `#A7F3D0` | Paid bills, Locked repairs, Verified receipts |
| `warning` / `warning-container` / `on-warning-container` | `--oe-warning` / `--oe-warning-container` | `#B45309` / `#FFFBEB` / `#78350F` | `#FBBF24` / `#78350F` / `#FDE68A` | Pending TrxID verification, Unverified receipts, Awaiting approval |
| `error` / `error-container` / `on-error-container` | `--oe-error` / `--oe-error-container` | `#B91C1C` / `#FFDAD6` / `#93000B` | `#FFB4AB` / `#93000B` / `#FFDAD6` | Unpaid overdue alerts, rejected repairs (soften dark card fill!) |
| `bkash` | `--oe-bkash` | `#E2136E` (`#FFFFFF` text) | `#E2136E` (`#FFFFFF` text) | Signature bKash payment button (`brand exception`) |

---

## 2. Shared Component & Terminology Parity

| Concept / Component | Android (`BashaCareDesignComponents.kt`) | Web Target (`web/src/components/ui/**` + feature views) |
|---|---|---|
| **Cards** | `BashaCareCard` (`20dp`, `1.5dp` border, `0dp` elevation), `BashaCareFeatureCard` (`24dp`) | `rounded-[20px]` & `rounded-[24px]`, `border-[1.5px] border-outline-variant`, `shadow-none` default |
| **Buttons** | `BashaCarePrimaryButton` (`60dp`/`72dp`, `16dp`), `BashaCareSecondaryButton`, `BashaCareBkashButton` (`CircleShape`, `#E2136E`) | `<Button variant="primary \| secondary \| destructive \| bkash" />` (`min-h-[48px]`, primary `min-h-[60px]`, Easy View `min-h-[72px]`, `rounded-2xl` or `rounded-full` bKash) |
| **Status Badges** | `BashaCareStatusBadge` (Full pill, Icon + Text + Color) | Upgrade `Badges.tsx` (`rounded-full`, mandatory Lucide icon + localized text + semantic container/ink) |
| **Repair Stepper** | `RepairProgressTracker` (`Open -> Approved -> Working -> Work Done -> Closed`) | Shared 5-stage `RepairProgressTracker.tsx` matching exact canonical labels in EN/বাংলা |
| **Financial Display** | `BashaCareFinancialRow`, `BashaCareTakaAmount` (`Spline Sans Mono` `tnum`) | `FinancialAmount.tsx` (`font-mono tabular-nums`, non-breaking `৳`, localized Bangla digits) |
| **Sync / Status Banners** | `BashaCareSyncStatusPill`, `EmptyStateCard`, `BashaCareConfirmDialog`, `BashaCareAudioButton` | `StatusBanner.tsx`, `EmptyStateCard.tsx`, upgraded `ConfirmModal.tsx`, accessible `AudioReadButton.tsx` (with Stop button) |
| **Terminology Parity** | `Open`, `Approved`, `Working`, `Work Done`, `Closed`; `Paid`, `Verification Pending`, `Due` | Standardize Web labels (`"OTP Ready"` / `"Work Done"` -> `"Work Done"`, `"Locked"` -> `"Closed (Locked)"`, `"Unpaid"` -> `"Due"`) cleanly alongside Bangla equivalents |

---

## 3. Desktop-Specific & Web-Only Component Equivalents

Android Jetpack Compose components that intentionally diverge on Responsive Web:
1. **`AppShell` Adaptive Navigation (`W3`):** Desktop `lg+` fixed sidebar (`256px`) + Mobile `< lg` 5-tab Bottom Navigation Bar (Resident parity with Android `AppBottomBar.kt`) + compact single-row sticky Header.
2. **Slide-Over Drawers vs. Bottom Sheets:** `TicketDrawer`, `SubmitTrxDrawer`, `GenerateBillsDrawer`, `InviteMemberDrawer`, `LogDieselDrawer`, `LogExpenseDrawer`, `AddScheduleDrawer` remain right-aligned desktop slide-over drawers (`sm:max-w-[520px]`) and full-height mobile modals (`w-full`) with `role="dialog"`, focus trap, and `24px` corners on desktop cards.
3. **`CommandPalette` (`⌘K`):** Desktop keyboard productivity layer exposed cleanly in top header at `md+` alongside desktop accounting tables (`ledger`, `operations`, `members`, `billing`).
4. **Split-Pane `/feedback` Inbox:** Dual-column desktop workspace collapsing gracefully to master/detail view on `< lg` mobile screens.
5. **Financial Export & Admin Toolbars:** Excel/PDF export action strips (`ledger`, `TicketsView`), `CommitteeCashflowCard`, `NrbDigestModal`, `AdminUtilitiesAccordion`, and hosted `/bkash-sandbox-checkout`.
