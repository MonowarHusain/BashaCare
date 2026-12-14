# W0.14 — Senior Accessibility and Localization Audit

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Target Standard:** WCAG 2.2 Level AA + Organic Expressive Senior Usability Spec (`>= 48px` target, `>= 60px` primary CTA, `>= 72px` Easy View CTA, `17px–18px` resident body text).
**Status:** Verified against `web/src/**` (WCAG 2.2 AA full compliance is **not yet met** and requires remediation during `W1`–`W12`).

---

## 1. Visual Contrast & Semantic Pairing Audit

- **Focus Indicators (`globals.css:64-67`):** Global `*:focus-visible` sets `outline: 2px solid #007aff; outline-offset: 2px;`. Under v2.0, focus outline must transition cleanly to Forest Green `#144227` (light) / Mint `#A1D2AD` (dark) for `>= 3:1` non-text contrast.
- **High-Risk Contrast Violations Found in Code:**
  - `error.tsx` & `global-error.tsx`: Hardcode `bg-slate-50`, `bg-white`, `text-slate-900` with zero `dark:` rules.
  - `AppleHealthSummary.tsx` & `TicketDrawer.tsx` & `Badges.tsx`: Use `text-[10px]` / `text-[11px]` labels and icon-less color status pills (`Badges.tsx` omits icons on 5 ticket states).
  - Pre-Phase-2 pages (`onboarding`, `verify-email`, `flats`, `Navbar`): Incomplete `dark:` surface/border classes (`bg-slate-50`, `border-slate-200`).
  - `bkash` CTA (`#E2136E` + white text): Measured `4.6:1` (passes WCAG AA `4.5:1` for normal text cleanly, reinforced with larger `60px`/`72px` bold typography).

---

## 2. Keyboard Navigation, Semantic HTML & Dialog Accessibility

Verified by automated scan across `web/src/`:
- **Dialog Semantics & Focus Management:** Zero (`0`) occurrences of `role="dialog"` or `aria-modal="true"` exist across modals and drawers (`TicketDrawer`, `CreateTicketModal`, `ConfirmModal`, `GenerateBillsDrawer`, `SubmitTrxDrawer`, `InviteMemberDrawer`, `CommandPalette`, `AccountModals`, `/feedback` modal). While `Escape` closes drawers/modals, none implement keyboard focus trapping or focus restoration on close.
- **Form Labels & Error Announcements:** Zero (`0`) occurrences of explicit `<label htmlFor="...">` bindings were found; form errors rely on visual banners or `ToastProvider` (`aria-live="polite"`) rather than `aria-describedby` / `aria-invalid` field bindings.
- **Semantic Landmarks:** `AppShell.tsx` cleanly uses `<aside>`, `<nav>`, `<header>`, and `<main>`; however `<html lang="en">` in `layout.tsx` never updates dynamically to `lang="bn"` when switching languages.
- **Reduced Motion:** Zero (`0`) `prefers-reduced-motion` media queries exist in `web/src/app/globals.css`, leaving `animate-pulse`, `animate-ping`, and `animate-spin` active for vestibular-sensitive users.

---

## 3. Zoom, Scaling, Easy View & Reflow

- **Browser Zoom (`layout.tsx`):** Verified zero `user-scalable=no` or `maximum-scale=1` viewport restrictions — zooming up to 200%+ is unrestricted.
- **Typography Scaling Conflict (`globals.css` + `PreferencesContext` + `SeniorPreferencesContext`):**
  - `globals.css` uses `16px` (`1rem = 16px`), scaling via `html[data-text-scale="large"]` (`115%`) and `xlarge` (`130%`).
  - **Conflict:** `PreferencesContext` and `SeniorPreferencesContext` both read/write `localStorage` key `"bashacare_text_scale"` with conflicting value sets (`"standard" | "large"` vs `"normal" | "large" | "xlarge"`).
- **Fixed Container & Target Deficits:**
  - `feedback/page.tsx:596` fixes grid height (`h-[calc(100vh-148px)]`), which clips or tightens at `200%` zoom or `130%` xlarge text.
  - Sub-`48px` buttons (`py-1`, `py-1.5`, `py-2`) and `1px` icon-only `X` close controls (`p-0.5` / `p-1` in `ToastProvider`, `ConfirmModal`, `CommandPalette`) fail the `48px` minimum target specification (`60px` primary / `72px` Easy View).
- **Easy View (`easyMode`):** Currently wired mainly in `AppleHealthSummary.tsx` (`Dashboard`) and `globals.css` (`line-height: 1.65`) — **not yet wired consistently across `/tickets`, `/billing`, `/notices`, or `/feedback`**.

---

## 4. Bilingual Localization & Speech Synthesis (`webSpeech.ts`)

- **Mixed Translation Patterns:** `src/lib/i18n.ts` (`useI18n().t`) coexists with inline `lang === "bn" ? ... : ...` strings; some operational/error labels in `members`, `ledger`, `billing`, and `bkash-sandbox-checkout` remain English-only.
- **Taka & Bangla Numerals (`formatters.ts`):** `formatTaka`, `formatNumber`, `formatShortDate`, and `toLocaleDigits` convert digits (`০-৯`) properly; must preserve non-breaking Taka grouping (`৳ 3,550`) without wrapping across lines on large text scales.
- **Typography (`layout.tsx`):** Currently uses `GeistVF.woff` & `GeistMonoVF.woff`. Migrating to `Hedvig Letters Sans`, `Lato`, `Spline Sans Mono` (`tnum`), and `Noto Sans Bengali` will improve Bangla conjunct legibility.
- **Browser Speech (`web/src/lib/webSpeech.ts`):**
  - Calls protected `POST /api/tts` (Azure AI Speech F0 `bn-BD-NabanitaNeural`/`PradeepNeural` or Gemini TTS) when online + authenticated, caching up to 30 Blob URLs in memory (`MAX_AUDIO_CACHE_ENTRIES = 30`).
  - Falls back to `window.speechSynthesis` (`loadBrowserVoices()` + `scoreBrowserVoice()`). **Actual Limitation:** Offline speech availability and Bengali voice quality depend completely on OS/browser-installed local voices and cannot be guaranteed offline across all client environments. Explicit **Stop** controls must remain visible on every Play trigger, and Home general summary audio must exclude `completionOtp`.
