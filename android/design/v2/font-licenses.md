# BashaCare Organic Expressive v2.0 — Offline Bilingual Font Resources & Licenses

## 1. Font Family Specifications & Licensing
Organic Expressive v2.0 utilizes four Google Fonts under the SIL Open Font License (OFL 1.1):

1. **Hedvig Letters Sans (Headlines)**
   - **Role:** Screen headlines and display titles (`display-lg`, `headline-lg`, `headline-md`).
   - **License:** SIL Open Font License, Version 1.1 (Google Fonts).
   - **Fallback:** `FontFamily.SansSerif` (Android System Sans-Serif).

2. **Lato (Titles, Labels, Body Text)**
   - **Role:** Card titles, section labels, buttons, and English body text.
   - **License:** SIL Open Font License, Version 1.1 (Google Fonts / Łukasz Dziedzic).
   - **Fallback:** `FontFamily.SansSerif` (Android System Sans-Serif).

3. **Spline Sans Mono (Numeric & Tabular Displays)**
   - **Role:** Currency amounts (`৳`), OTP verification digits, dates, and tabular numbers (`fontFeatureSettings = "tnum"`).
   - **License:** SIL Open Font License, Version 1.1 (Google Fonts / Spline).
   - **Fallback:** `FontFamily.Monospace` (Android System Monospace).

4. **Noto Sans Bengali (Bengali Typography)**
   - **Role:** Bengali headings, Bengali body content, localized Bangladeshi Taka displays.
   - **License:** SIL Open Font License, Version 1.1 (Google Fonts / Google Noto Team).
   - **Fallback:** Native Android System Bengali font renderer (`FontFamily.SansSerif`).

---

## 2. Offline Bundling & Fallback Policy
- **Zero Runtime Network Font Dependencies:** Fonts are configured with zero external HTTP requests, supporting 100% offline rendering.
- **Glyph Safety:** System `FontFamily.SansSerif` and `FontFamily.Monospace` fallbacks ensure seamless glyph rendering for mixed English, Bengali, and currency symbols (`৳`) across all Android SDK versions (SDK 26+).
