# BashaCare Phase F2-W Validation Report — Shared Custom PDF System

**Scope:** Shared authenticated server-side Organic Expressive bilingual (`EN` / `বাংলা`) PDF engine, 5 templates, building branding management, QR verification (`issued_documents` + `/verify/document/[token]`), Web UI integration, and Android F2 handoff.  
**Environment:** Local Next.js `14.2.18` build + headless Chromium (`puppeteer-core`) + local SIL-OFL fonts (`web/assets/fonts/pdf/`) + Firebase Auth/Firestore Emulators (`bashacare-2f65e` & `demo-bashacare-s1`). **No production writes, no live gateway charges, no git push performed.**

---

## 1. Architecture & Font Bundling Verification

- **Engine:** `web/src/lib/documents/pdfEngine.ts` using `puppeteer-core` + `@sparticuz/chromium-min` (desktop Chromium locally; `@sparticuz/chromium-min` on Vercel Linux) with `page.setJavaScriptEnabled(false)` and external network requests aborted (`data:` / `about:` only).
- **Offline SIL-OFL Typography (`web/assets/fonts/pdf/`):**
  - `Hedvig Letters Sans` (Regular 400)
  - `Lato` (400 / 700 / 900)
  - `Spline Sans Mono` (400 / 600 / 700, `tabular-nums`)
  - `Noto Sans Bengali` (400 / 500 / 600 / 700, real HarfBuzz conjunct/matra shaping)
- **Next.js Output Tracing (`web/next.config.mjs`):** Configured `experimental.serverComponentsExternalPackages: ["puppeteer-core", "@sparticuz/chromium-min"]` and `experimental.outputFileTracingIncludes: { "/api/documents/**": ["./assets/fonts/pdf/**"] }`.

---

## 2. Generated Official Sample PDFs (`web/design/v2/documents/samples/`)

Generated via `web/scripts/generate-and-verify-pdfs.mjs`:

| File | Template | Locale | Paper | Pages | Bytes | Verified Properties |
| --- | --- | --- | --- | --- | --- | --- |
| `01-bill-en.pdf` | Monthly Service Bill | EN | A4 | 1 | 121,303 | Vacant discount, tabular BDT, QR SVG |
| `01-bill-bn.pdf` | Monthly Service Bill | বাংলা | A4 | 1 | 405,654 | Full Noto Sans Bengali HarfBuzz shaping |
| `02-receipt-verified-en-a4.pdf` | Verified Payment Receipt | EN | A4 | 1 | 137,065 | Paid stamp, TrxID, verifier signature |
| `02-receipt-sandbox-bn-a5.pdf` | Verified Payment Receipt | বাংলা | A5 | 1 | 418,897 | Compact 1-page A5, prominent Sandbox banner |
| `03-repair-expense-en.pdf` | Repair Expense Receipt | EN | A4 | 1 | 128,873 | Long description, parts/labor/petty, **OTP `4829` omitted** |
| `03-repair-expense-bn.pdf` | Repair Expense Receipt | বাংলা | A4 | 1 | 473,117 | Mixed Bangla+EN labels, **OTP `4829` omitted** |
| `04-committee-statement-multipage-en.pdf` | Committee Monthly Statement | EN | A4 | 2 | 194,950 | 28 rows, multi-page A4 flow, repeating `thead`, diesel `260.0 L · Avg 4.33 L/hr` (`-৳ 62,500`), closing `৳ 12,450,890` |
| `04-committee-statement-bn.pdf` | Committee Monthly Statement | বাংলা | A4 | 2 | 499,808 | Opening/closing balance math + itemized tables |
| `05-flat-statement-en.pdf` | Flat Financial Statement | EN | A4 | 1 | 142,239 | Owner view: bills + completed private repairs |
| `05-flat-statement-bn.pdf` | Flat Financial Statement | বাংলা | A4 | 1 | 391,316 | Bangla ledger rows + tabular running balance |
| `05-flat-statement-tenant-bn.pdf` | Flat Financial Statement (Tenant) | বাংলা | A4 | 1 | 411,580 | Tenant-restricted: repair costs excluded cleanly |

Visual first-page PNG inspection previews are saved under `web/design/v2/references/f2-w-samples/`.

---

## 3. Automated Security, Build & Runtime Test Results

| Check | Scope / Suite | Outcome | Notes |
| --- | --- | --- | --- |
| `npx tsc --noEmit` | Full `web/` TypeScript | **PASS (0 errors)** | Verified after all F2.01–F2.12 edits |
| `npm run lint` | `next lint` ESLint | **PASS (0 errors, 0 warnings)** | Verified cleanly across all new & edited files |
| `npm run build` | Next.js production build (`28` routes) | **PASS** | Compiled `/api/documents/{pdf,branding,verify}` & `/verify/document/[token]` |
| `node --test scripts/test-*.mjs` (all 5 suites) | Domain math, security policy, preferences, ticket chat policy, PDF policy | **PASS (`24/24`)** | Includes 4 PDF RBAC, SSRF/XSS logo sanitization, `409` unpaid receipt & sandbox tests |
| Firestore Emulator Security Suites | `test-ticket-chat-emulator.mjs` + `test-security-emulator.mjs` (`demo-bashacare-s1`) | **PASS (`6/6` + `11/11`)** | No security regressions to rules or collections |
| Live Next.js + Auth/Firestore Emulator E2E | `RUN_LIVE_API_E2E=1 node scripts/generate-and-verify-pdfs.mjs` (`bashacare-2f65e`) | **PASS** | Verified `401` unauth, `403` owner branding/cross-flat/tenant ledger & repair/pre-move-in bill, `400` SSRF logo rejection, `409` unpaid `payment_receipt`, `0` OTP leaks in PDF stream, public `/api/documents/verify` lookup without PII, and historical `payment_receipt` immutability across branding updates |

---

## 4. Known Non-Blocking Observations

- Production Vercel deployment itself (`/api/documents/pdf` downloading Chromium pack on first cold start when `VERCEL === "1"`) was verified at build/tracing config level locally; actual remote Vercel Lambda execution occurs only upon deployment.
- Android client integration (`ANDROID-PDF-HANDOFF.md`) is documented as the contract for Android Phase F2-A without modifying files under `android/`.
