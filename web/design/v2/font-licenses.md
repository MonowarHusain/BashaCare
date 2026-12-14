# BashaCare Web — Organic Expressive v2.0 Font Licensing & Fallback Architecture

**Phase:** `W1` Task 3  
**Framework Integration:** Next.js `14.2.18` built-in `next/font/google` (self-hosted `.woff2` bundles emitted into `.next/static/media` at build time with `display: "swap"` — zero external browser requests to `fonts.googleapis.com` at runtime).

---

## 1. Bundled Google Fonts & Licenses

All four families are licensed under the **SIL Open Font License, Version 1.1 (OFL 1.1)**:

1. **`Hedvig Letters Sans`** (`Hedvig_Letters_Sans`, weight `400`, `latin`)
   - **Role:** Headings & display titles (`h1`, `h2`, `.font-headline`, `.type-headline-lg`, `.type-headline-md`).
   - **Fallback Chain:** `var(--font-noto-sans-bengali)`, `var(--font-lato)`, `sans-serif`.
2. **`Lato`** (`Lato`, weights `400`, `700`, `900`, `latin`)
   - **Role:** Primary English body text, card titles, buttons, and labels (`.font-sans`).
   - **Fallback Chain:** `var(--font-noto-sans-bengali)`, `-apple-system`, `BlinkMacSystemFont`, `"Segoe UI"`, `sans-serif`.
3. **`Spline Sans Mono`** (`Spline_Sans_Mono`, weights `400`, `600`, `700` variable, `latin`)
   - **Role:** Tabular numerical amounts, apartment codes, OTP digits, dates (`.font-mono`, `.type-display-lg`, `.type-mono-tabular`, `font-variant-numeric: tabular-nums`).
   - **Fallback Chain (with `৳` Taka glyph support):** `var(--font-noto-sans-bengali)`, `ui-monospace`, `SFMono-Regular`, `Menlo`, `monospace`.
4. **`Noto Sans Bengali`** (`Noto_Sans_Bengali`, weights `400`–`700` variable, `bengali`, `latin`)
   - **Role:** All Bengali UI text (`html[lang="bn"]`), Bengali headlines (`line-height: 1.42`), Bengali body (`line-height: 1.62`), and the Bangladeshi Taka currency sign (`৳`, `U+09F3`) paired next to `Spline Sans Mono` numerals.
   - **Fallback Chain:** `var(--font-lato)`, `"Noto Sans Bengali"`, system Bengali font stack.

---

## 2. Zoom, Scaling, and Legacy Compatibility

- All Organic Expressive scale utilities (`.type-display-lg` through `.type-label-sm`) use `rem` units rather than fixed `px` where user preferences or `200%` browser zoom apply, ensuring headings and currency displays scale proportionally without horizontal truncation or vertical matra clipping.
- Existing font files under `web/src/app/fonts/` (`GeistVF.woff`, `GeistMonoVF.woff`) remain untouched on disk without runtime bloat.
