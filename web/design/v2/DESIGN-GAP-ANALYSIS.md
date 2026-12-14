# BashaCare Web — Design System Gap Analysis (Native Utilitarian vs. Organic Expressive v2.0)

**Target Identity:** Organic Expressive Design System v2.0 (source: `android/design/v2/DESIGN.md` & `android/design/v2/design-tokens.json`)
**Current Web Baseline:** Mixed Apple Health / Native Utilitarian (`web/src/app/globals.css`, Tailwind `3.4.1`)

---

## 1. Executive Summary of Gaps

BashaCare Web currently blends three eras of visual styling: Apple Health cool grays (`#F2F2F7` / `#000000`), legacy iOS/Utilitarian blue (`#007AFF` / `#0A84FF` / `sky-*`), and older Tailwind `slate-50`/`sky-700` pages (`onboarding`, `flats`, `verify-email`, `error.tsx`, `global-error.tsx`). Compared against the frozen Organic Expressive v2.0 identity, **five systemic design gaps** must be resolved during `W1`–`W12`:

1. **Legacy Blue Accents Across UI:** **344** occurrences of `#007AFF` / `#0A84FF` / `#0066CC` across 40+ UI files (plus `sky-*`/`blue-*` classes in 12 files), whereas Organic Expressive v2.0 mandates **Forest Green `#144227`** (Light) and **Soft Mint `#A1D2AD`** (Dark), preserving `#E2136E` strictly for bKash.
2. **Cool Gray vs. Warm Ivory / Warm Dark Palette:** Current CSS variables (`--bg: #f2f2f7` light, `#000000` dark) diverge from `#FFF8F0` Warm Ivory / `#E4EDE5` Soft Sage / `#FFE4D1` Warm Peach (Light) and `#15130E` Warm Dark / `#24382A` Dark Sage / `#4F2B16` Dark Peach (Dark).
3. **Typography Stack & Micro-Text Density:** Current Web loads `GeistVF.woff` & `GeistMonoVF.woff`, instead of `Hedvig Letters Sans` (headlines), `Lato` (titles/body/labels), `Spline Sans Mono` (`tnum` figures), and `Noto Sans Bengali` (Bangla copy). Micro labels (`text-[10px]` / `text-[11px]`) appear 250+ times across `TicketDrawer.tsx`, `billing/page.tsx`, `ledger/page.tsx`, `Badges.tsx`, etc.
4. **Inconsistent Geometry, Borders & Touch Targets:** Small buttons (`py-1`, `py-1.5`, `py-2`, ~28–36px tall) are widespread in modals, drawers, and table rows, whereas v2.0 sets minimums at **48px** (interactive), **60px** (primary CTA), and **72px** (Easy View CTA), with standardized radii (`12px` icon, `16px` button, `20px` card, `24px` feature card, `9999px` pill).
5. **Dark-Mode Gaps & Lessons from Android Hotfix:** Android's migration uncovered hardcoded `PrimaryBlue`/`DarkAccentBlue` constants and low-contrast container pairings (`android/design/v2/validation/COLOR-MIGRATION-HOTFIX.md`). Web exhibits equivalent risks where pages use light-only classes (`error.tsx`, `global-error.tsx`, `onboarding`, `flats`, `verify-email`, `Navbar`), raw hex fills without semantic tokens, or `#007AFF` blue badges inside dark surfaces.

---

## 2. Token-Level Delta Matrix

| Semantic Role | Current Web Value (`globals.css`) | Organic Expressive v2.0 Light | Organic Expressive v2.0 Dark |
|---|---|---|---|
| Canvas / Background | `#F2F2F7` / `#000000` | `#FFF8F0` (Warm Ivory) | `#15130E` (Warm Dark) |
| Card Surface (`lowest`) | `#FFFFFF` / `#1C1C1E` | `#FFFFFF` | `#100E09` (`#1E1B16` low / `#24211B` container) |
| Muted / Soft Sage Surface | `#F2F2F7` / `#2C2C2E` | `#E4EDE5` (`secondary-container`) | `#24382A` (`secondary-container`) |
| Warm Accent Container | None | `#FFE4D1` (`tertiary-container`) | `#4F2B16` (`tertiary-container`) |
| Primary Brand Ink / Fill | `#007AFF` / `#0A84FF` | `#144227` (`on: #FFFFFF`) | `#A1D2AD` (`on: #07381E`) |
| Primary Text | `#111114` / `#F2F2F7` | `#1E1B16` | `#E8E2D9` |
| Secondary Text | `#48484A` / `#AEAEB2` | `#3D453E` (`on-surface-variant`) | `#C7D2C7` (`on-surface-variant`) |
| Hairline Outline | `#D1D1D6` / `#2C2C2E` | `#C1C9C0` (`outline-variant`) | `#3D453E` (`outline-variant`) |
| Success / Verified | Tailwind `emerald-600/500` | `#047857` (bg `#ECFDF5`, ink `#064E3B`) | `#34D399` (bg `#064E3B`, ink `#A7F3D0`) |
| Warning / Pending | Tailwind `amber-600/500` | `#B45309` (bg `#FFFBEB`, ink `#78350F`) | `#FBBF24` (bg `#78350F`, ink `#FDE68A`) |
| Error / Urgent | Tailwind `red-600/500` | `#B91C1C` (bg `#FFDAD6`, ink `#93000B`) | `#FFB4AB` (bg `#93000B`, ink `#FFDAD6`) |
| Payment Signature (Exception) | `#E2136E` | `#E2136E` (bKash, white ink) | `#E2136E` (bKash, white ink) |

---

## 3. Component & State Audit Summary

- **`Badges.tsx`:** `StatusBadge` uses `#007AFF` (`work_done`, `awaiting_verification`) and `blue-700` (`in_progress`), omits icons on 5 ticket states (`awaiting_approval`, `awaiting_verification`, `in_progress`, `rejected`, `open`), uses `text-[11px]`/`text-[10px]`, and mixes `rounded-md` with `rounded-full`.
- **`ConfirmModal.tsx`:** Primary button hardcodes `#007AFF`, info icon uses `bg-sky-50 text-[#007AFF]`, buttons use `py-2` (~36px, below 48px target), and outer radius is `rounded-xl` (`12px`) vs v2.0 `24px` dialogs.
- **`ToastProvider.tsx`:** Info icon hardcodes `text-[#007AFF]`; card uses `dark:bg-[#141417]`.
- **`BashaCareSkeleton.tsx` & `TopNavigationLoader.tsx`:** Skeletons hardcode `#FBFBFD` / `#0B0B0D` and `#007AFF` pulse dot; progress bar hardcodes `bg-blue-600 dark:bg-blue-500`.
- **Error Boundaries (`error.tsx`, `global-error.tsx`):** Hardcode light-only `bg-slate-50`, `bg-white`, `text-slate-900`, `bg-sky-700`, producing blinding white screens when dark mode is enabled.
- **Data Tables & Drawers:** Heavy `1px` inner dividers + `11px` headers across `/ledger`, `/billing`, `/operations`, `/members` without unified `surface-container` hierarchy.
