# W1 Task 1 — Organic Expressive Implementation Baseline

**Phase:** `W1` — Organic Expressive Theme & Unified Accessibility Architecture  
**Target Directory:** `web/` (static `website/` untouched)  
**Design Authorities:** `android/design/v2/DESIGN.md`, `android/design/v2/design-tokens.json`, `android/design/v2/font-licenses.md`, `web/design/v2/validation/04-accessibility-preference-architecture.md`, `web/design/v2/validation/05-authenticated-visual-testing-strategy.md`

---

## 1. Inspected Legacy Baseline Findings

| Surface / Module | Current Legacy State | W1 Target Transformation |
|---|---|---|
| `web/src/app/globals.css` & `tailwind.config.ts` | Cool gray (`#F2F2F7` / `#000000`), Apple `#007AFF` / `#0A84FF` focus & accent, no warm ivory/sage/peach semantic containers or geometry classes | Full Organic Expressive RGB CSS tokens (`#FFF8F0`, `#144227`, `#E4EDE5`, `#FFE4D1`, `#1E1B16`, `#15130E`, `#A1D2AD`, `#24382A`), geometry/touch utilities, `@media (prefers-reduced-motion: reduce)` |
| `web/src/app/layout.tsx` | Bundles `GeistVF.woff` & `GeistMonoVF.woff`; `<html lang="en">` hardcoded; dual `SeniorPreferencesProvider` + `PreferencesProvider` causes initial theme/scale flash and `bashacare_text_scale` collision | Bundle `Hedvig Letters Sans`, `Lato`, `Spline Sans Mono`, and `Noto Sans Bengali` via `next/font/google`; synchronous pre-paint preference script syncing `.dark`, `lang`, `data-text-scale`, and `data-easy-mode` |
| `PreferencesContext` + `SeniorPreferencesContext` | Collision on `"bashacare_text_scale"` (`"standard"\|"large"` vs `"normal"\|"large"\|"xlarge"`); `setLang` never syncs `<html lang>`; `settings/page.tsx` drifts from header `A- \| A \| A+` | Single source of truth inside `PreferencesProvider`, backwards-compatible facade on `useSeniorPreferences()`, safe migration of legacy `"standard"` values |
| `AppShell.tsx` & `Navbar.tsx` | Hardcodes `#007AFF`, `#F2F2F7`, `#D1D1D6`, `bg-white dark:bg-[#1C1C1E]`, `slate-*`/`sky-*`; Dark Mode `"Sign In"` ink defect in `Navbar.tsx` | Semantic Organic Expressive shell tokens, `>= 48px` primary nav targets, Warm Ivory / Dark sidebar & sticky bar |
| `error.tsx` & `global-error.tsx` | Light-only `bg-slate-50`, `bg-white`, `text-slate-900`, `bg-sky-700` | Semantic Organic Expressive error boundaries supporting Light & Dark |

---

## 2. Sanitized Authenticated Baseline Captures (`web/design/v2/references/w1-baseline/`)

Captured in headless Brave Chromium (`159.0.8154.59`) against `http://127.0.0.1:3199/dev-preview/theme` (dev-only synthetic fixture harness using `"Shapla Nibash"`, `"Flat 4B"`, `"Rafiqul Alam"`, `৳ 3,550`; zero Firebase/network calls — `NODE_ENV !== "development"` returns `404`):

| File | Route | Viewport | Observed Computed Baseline |
|---|---|---|---|
| `01-baseline-dev-preview-desktop-light.png` | `/dev-preview/theme` | `1440x900` Light | `bg: rgb(242, 242, 247)`, `font: __geistSans_...`, `#007AFF` active nav pill, `scrollWidth: 1440` |
| `02-baseline-dev-preview-desktop-dark.png` | `/dev-preview/theme` | `1440x900` Dark | `bg: rgb(0, 0, 0)`, cool `#1C1C1E` chrome |
| `03-baseline-dev-preview-mobile-light.png` | `/dev-preview/theme` | `390x844` Light | `bg: rgb(242, 242, 247)`, 2-row sticky utility strip |
| `04-baseline-login-desktop-light.png` | `/login` | `1440x900` Light | `bg: rgb(242, 242, 247)`, `#007AFF` auth submit controls |
