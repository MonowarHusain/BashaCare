# BashaCare Web — Phase W0 Final Validation Report

**Date:** 2026-12-14
**Branch:** `main` (tracking `origin/main`)
**Baseline HEAD at W0 Start:** `3818488`
**Audited Scope:** Strictly documentation and sanitized visual baseline artifacts under `web/design/v2/`.

---

## 1. Automated Verification Commands & Results

Executed cleanly inside `/Users/monowarhusain/Development/BashaCare/web` after completing `W0.01`–`W0.17`:

| Check | Exact Command | Outcome | Observed Result |
|---|---|---|---|
| TypeScript Check | `npx tsc --noEmit` | **PASS** | Exit code `0`; zero type errors across `web/src/**` |
| ESLint Check | `npm run lint` (`next lint`) | **PASS** | Exit code `0`; `✔ No ESLint warnings or errors` |
| Domain Unit Tests | `node --test scripts/test-domain.mjs` | **PASS** | Exit code `0`; `6` passed, `0` failed, `0` skipped (`417.58ms`) |
| Next.js Production Build | `npm run build` (`next build`) | **PASS** | Exit code `0`; `25/25` static pages + `14` API route handlers compiled |
| Visual Baseline Server | `npm run start -- -p 3100` (headless Brave CDP) | **PASS** | `0` horizontal overflow at `1440px`, `390px`, `320px`; `10` sanitized PNGs captured |

---

## 2. Repository Integrity & Protected Boundaries Verification

- Verified across all 17 W0 commits (`b10b545` through `b8f7b9f`) via `git show --pretty="" --name-only` that **100% of W0 modifications are confined strictly to `web/design/v2/**`**.
- Zero modifications to:
  - Production Next.js pages, components, contexts, or styles (`web/src/**`)
  - Package manifests or pinned dependencies (`web/package.json`, `web/package-lock.json`, `firebase-admin@12.7.0`)
  - Backend utilities or API routes (`web/src/lib/firebaseAdmin.ts`, `web/src/app/api/**`)
  - Firebase infrastructure (`firebase/firestore.rules`, `firebase/firestore.indexes.json`)
  - Android codebase (`android/**`) — concurrent Android Phase 4 commits (`91cdcc6`..`bffd22d`) pushed by Android Studio agent on `main` were preserved untouched and isolated cleanly.
- Verified pre-existing working tree items (`M website/public/.nojekyll`, `?? Doc/notes/*`, `?? scripts/`) remain unstaged and untouched.
- Confirmed zero `.env*`, service account credentials, API secrets, OTP codes, or private resident PII exist inside any W0 documentation or screenshot asset.

---

## 3. Known Baseline Deficiencies & Environment Constraints Recorded for W1–W12

1. **Theme & Palette Debt:** `344` legacy blue hex uses + `74` Tailwind `blue/sky` classes; `error.tsx`, `global-error.tsx`, `Navbar.tsx` Dark Mode `"Sign In"` ink, `onboarding`, `flats`, and `verify-email` contain light-only styles.
2. **State Collision:** `PreferencesContext` and `SeniorPreferencesContext` share `bashacare_text_scale` with conflicting enum strings.
3. **Mobile Table & Header Density:** `Navbar` wraps onto 4 rows at `320px`; `<table` views across `/billing`, `/tickets`, `/ledger`, `/operations` lack mobile stacked card fallbacks for residents.
4. **Accessibility Deficits:** `0` `role="dialog"` / `aria-modal`, `0` explicit `<label htmlFor>`, `0` `prefers-reduced-motion` media rules, and `<html lang="en">` does not update dynamically to `bn`.
5. **Security & Privacy Audit Notes (For Post-W0 Hardening):** `completionOtp` stored directly on `tickets/{id}` is accessible via client Firestore reads to building `manager` accounts despite UI hiding; `service_bills` and `tickets` queries filter flat/move-in isolation in client memory; `AppleHealthSummary` renders/speaks `completionOtp` on Resident Home.
6. **Authenticated Visual Baseline Deferral:** Live authenticated portal screenshots require an isolated staging/emulator environment without mutating production resident records and are scheduled for `W12`.
