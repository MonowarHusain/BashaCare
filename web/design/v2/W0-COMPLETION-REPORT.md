# BashaCare Web — Phase W0 Completion Report

**Phase:** W0 — Comprehensive Cross-Platform UI Migration Audit
**Status:** Complete & Validated (Pending explicit approval before starting `W1`)
**Target Application Directory:** `web/` (`Next.js 14.2.18`, Tailwind `3.4.1`, TypeScript `5`)

---

## 1. Executive Summary

Phase W0 completed a full 18-task forensic engineering, design, security, responsive, accessibility, and deployment baseline audit of BashaCare Web (`web/`) against the approved **Organic Expressive Design System v2.0** (`android/design/v2/`). No production UI, API, Firebase, or Android source code was modified during W0.

---

## 2. Produced Deliverables (`web/design/v2/`)

- **Master Documents:**
  - `WEB-UI-MIGRATION-PLAN.md` (12-phase roadmap `W1`–`W12` + 8 recommended Web-specific Stitch mockups)
  - `WEB-FEATURE-INVENTORY.md` (complete page, API, and Web-only capabilities catalog)
  - `DESIGN-GAP-ANALYSIS.md` (token & component gap matrix vs. Organic Expressive v2.0)
  - `CROSS-PLATFORM-MAPPING.md` (single Tailwind 3.4 RGB CSS variable architecture + shared/platform contracts)
  - `PROTECTED-BACKEND-BOUNDARIES.md` (locklist for UI migration agents + Android shared API dependencies)
  - `IMPLEMENTATION-LOG.md` & `validation/W0-VALIDATION.md`
- **Granular Audit Reports (`web/design/v2/audit/00`–`15`):**
  - `00-repository-deployment-baseline.md` through `15-visual-baseline.md`
- **Sanitized Visual Baseline (`web/design/v2/references/current/`):**
  - 10 screenshots (`01`–`10`) across `1440px`, `390px`, `320px`, Light/Dark, EN/বাংলা, and synthetic bKash sandbox return (`SIMDEMO1234`).

---

## 3. Critical Architectural Findings

1. **`web/` vs `website/` Clarification:** `web/` is the active Next.js 14 Vercel production portal (`bashacare-web.vercel.app`) & shared Android serverless backend; `website/` is a standalone Vite showcase landing page on GitHub Pages.
2. **Backend Endpoint Discrepancy:** Reported `GET /api/bkash/session` is implemented as `GET /api/bkash/sandbox-session`; all 14 serverless routes under `web/src/app/api/**` (including 10 consumed by Android) are locked behind `PROTECTED-BACKEND-BOUNDARIES.md`.
3. **Design & Contrast Deficits Quantified:** `344` hardcoded `#007AFF`/`#0A84FF`/`#0066CC` occurrences + `74` Tailwind `blue/sky` classes; live visual verification confirmed Dark Mode invisible `"Sign In"` text in `Navbar.tsx` and 4-row `Navbar` wrapping at `320px`.
4. **Provider & Accessibility Gaps:** `PreferencesContext` and `SeniorPreferencesContext` collide on `localStorage` key `"bashacare_text_scale"`; `0` `role="dialog"`, `0` `<label htmlFor>`, and `0` `prefers-reduced-motion` safeguards exist; residents on mobile must horizontally scroll `<table` components.
5. **Security & Privacy Findings Recorded:** Server enforces `admin_override`, receipt verification (`!isManager`), locked ticket immutability, private `feedback_threads`, `building_expenses` tenant isolation, and `simNonce`/production isolation on bKash; however `completionOtp` on `tickets/{id}`, cross-flat `service_bills`, and tenant cutoff filtering rely on client filtering after Firestore reads (`W0.11`), and `AppleHealthSummary` currently includes `completionOtp` in Home audio summary.

---

## 4. Validation Outcome

- `npx tsc --noEmit`: **0 errors**
- `npm run lint`: **✔ No ESLint warnings or errors**
- `node --test scripts/test-domain.mjs`: **6 passed, 0 failed**
- `npm run build`: **0 errors (`25/25` static pages + `14` API route handlers compiled)**

---

## 5. Immediate Next Step (Hold Point)

Phase W0 is complete. **Await explicit review and approval of `web/design/v2/WEB-UI-MIGRATION-PLAN.md`** before initiating **Phase W1 (Organic Expressive Web Theme)**.
