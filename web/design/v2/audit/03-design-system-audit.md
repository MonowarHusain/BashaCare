# W0.04 — Existing Web Design System Audit

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Status:** Verified against `web/src/**` and `android/design/v2/validation/COLOR-MIGRATION-HOTFIX.md`.

---

## 1. Hardcoded Palette & Legacy Blue Inventory

Automated source scan across `web/src/` identified **344** hardcoded legacy blue hex occurrences across **41** files (340 in UI components/pages + 4 in HTML email templates) plus **74** Tailwind `blue-*` / `sky-*` / `indigo-*` class usages across **12** files.

### Top Offending Files (Legacy Blue Hex `#007AFF` / `#0A84FF` / `#0062CC`)

| File | Occurrences | Affected Elements |
|---|---|---|
| `src/components/TicketDrawer.tsx` | 35 | Action buttons, OTP panel accents, focus rings, step active indicators, links |
| `src/app/login/page.tsx` | 31 | Auth tabs, primary CTA buttons, focus rings, links, SMS OTP accents |
| `src/app/ledger/page.tsx` | 20 | Active tabs, flat filter chips, focus rings, receipt/PDF icons |
| `src/app/feedback/page.tsx` | 20 | Outgoing chat bubbles (`bg-[#007AFF]`), unread dots, send CTA, active thread row |
| `src/components/AppleHealthSummary.tsx` | 19 | Primary CTAs, Read Summary button, hero step accents |
| `src/components/DashboardView.tsx` | 16 | Executive action links, section icons, queue buttons |
| `src/components/CreateTicketModal.tsx` | 15 | Preset active pills, submit CTA, scope toggles, voice mic button |
| `src/app/notices/page.tsx` | 13 | Listen CTA, Post Notice button, unread toggles |
| `src/components/AppShell.tsx` | 11 | Brand logo mark, active nav highlight, badge pill, Easy View active state |
| `src/app/register`, `operations`, `members`, `complete-profile` | 11 each (44) | Submit buttons, active tabs, form focus outlines |

Additional Tailwind blue/sky usage: `src/app/onboarding/page.tsx` (23), `src/components/Navbar.tsx` (12), `src/app/flats/page.tsx` (11), `src/app/page.tsx` (7), `src/app/verify-email/page.tsx` (4), `src/components/GoogleOnboardingModal.tsx` (4), `src/app/error.tsx` & `global-error.tsx` (2).

---

## 2. Dark Mode & Light-Constant Leakage Audit

Guided by Android's post-migration audit (`android/design/v2/validation/COLOR-MIGRATION-HOTFIX.md`), the following Web files contain **light-theme constants that leak into Dark Mode** or risk semantic contrast failures:

1. **Error Boundaries (`src/app/error.tsx`, `src/app/global-error.tsx`):** Zero `dark:` classes — hardcode `bg-slate-50`, `bg-white`, `text-slate-900`, and `bg-sky-700`.
2. **Legacy Pre-Phase-2 Routes (`src/app/onboarding/page.tsx`, `verify-email/page.tsx`, `flats/page.tsx`, `Navbar.tsx`, `GoogleOnboardingModal.tsx`):** Extensive `bg-white`, `bg-slate-50`, and `text-slate-900` utilities lacking `dark:` overrides.
3. **Unpaired Hex Surface Overrides:** Multiple newer files hardcode competing dark hex backgrounds (`#0B0B0D`, `#141417`, `#1C1C1E`, `#19191d`, `#26262c`) inline across components instead of consuming unified CSS variables (`--surface`, `--surface-container-low`, `--border`).
4. **Saturated Dark Error Container Warning (`DESIGN.md`):** Organic Expressive exports `dark-error-container: #93000B`. Repeating Android's safeguard: overdue bill cards and large alert banners in Dark Mode must **not** flood large cards with `#93000B`; instead use warm dark neutral cards (`#1E1B16` / `#24211B`) with `#FFB4AB` text/border, reserving saturated containers only for compact badges/buttons after contrast verification.

---

## 3. Typography & Font Resource Audit

- **Loaded Fonts (`src/app/layout.tsx`):** `GeistVF.woff` (`--font-geist-sans`) and `GeistMonoVF.woff` (`--font-geist-mono`). No dedicated Bangla font face (`Noto Sans Bengali`), `Hedvig Letters Sans`, `Lato`, or `Spline Sans Mono` is currently loaded.
- **Micro-Text Density:** `text-[10px]` and `text-[11px]` appear in **38** places inside `TicketDrawer.tsx`, **25** in `billing/page.tsx`, **23** in `ledger/page.tsx`, **20** in `members/page.tsx`, **19** in `DashboardView.tsx`, **18** in `settings/page.tsx`, **13** in `feedback/page.tsx`, and **12** in `Badges.tsx`. Under Organic Expressive v2.0 (`label-sm` = `13px`, `body-md` = `17px`), all micro labels `< 12px` must be eliminated or scaled cleanly.

---

## 4. Controls, Geometry & Feedback States

| UI Layer | Current Web Pattern | Migration Gap |
|---|---|---|
| **Buttons** | Frequent compact `py-1` / `py-1.5` / `py-2` (~28–36px) controls alongside `min-h-[44px]` Apple Health buttons | Below v2.0 `48px` minimum target, `60px` primary CTA, and `72px` Easy View CTA |
| **Card Surfaces** | `rounded-xl` (`12px`) or `rounded-2xl` (`16px`) with `1px`/`1.5px` slate borders and subtle shadows on dropdowns/modals | Needs `20px` standard cards, `24px` feature cards, `0` heavy shadows, `#C1C9C0` / `#3D453E` hairline outlines |
| **Form Controls** | Native `<input>` / `<select>` with `#007AFF` focus rings and `min-h-[44px]` or `py-2` | Needs `>= 48px` height, explicit labels, 3:1 outline boundary contrast (`#6D756D` / `#8B938B`) |
| **Status Badges** | `Badges.tsx` renders `rounded-md` (tickets) vs `rounded-full` (bills), missing icons on 5 ticket states | Needs uniform `full` pill radius (`9999px`) and mandatory **Text + Icon + Color** across every status |
| **Loading / Empty / Error** | `BashaCareSkeleton.tsx` uses `#FBFBFD`/`#0B0B0D` & `#007AFF` ping; empty states vary per page; `error.tsx` light-only | Needs Warm Ivory / Warm Dark skeleton surfaces, unified `EmptyStateCard` & recoverable Error state patterns |
| **Confirmation Dialogs** | `ConfirmModal.tsx` uses `rounded-xl` (`12px`), `py-2` buttons, `#007AFF` fill | Needs `24px` modal radius, `48px`–`60px` buttons, Forest Green / Mint primary and Red error tokens |
