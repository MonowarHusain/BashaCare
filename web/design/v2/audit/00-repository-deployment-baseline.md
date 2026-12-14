# W0.01 — Repository and Deployment Baseline

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Status:** Verified against repository source
**Scope Constraint:** Documentation and audit baseline only; zero source code or config edits.

---

## 1. Repository Root & Git State

| Property | Verified Value |
|---|---|
| Repository Root | `/Users/monowarhusain/Development/BashaCare` |
| Active Branch | `main` (tracking `origin/main`) |
| GitHub Remote (`origin`) | `https://github.com/MonowarHusain/BashaCare.git` |
| Baseline HEAD at W0 Start | `3818488` (`docs(migration): update implementation log with Task 3.15 commit hash`) |
| Pre-Existing Uncommitted Changes | `M website/public/.nojekyll`, `?? Doc/notes/ANDROID_FEATURE_INVENTORY.md`, `?? Doc/notes/WEB_FIREBASE_FEATURE_INVENTORY.md`, `?? scripts/` (preserved untouched) |

### Monorepo Directory Overview

- `web/` — **Verified active Next.js 14 App Router application** (`bashacare-web.vercel.app`) and shared serverless API backend serving both Web and Android.
- `android/` — Native Kotlin/Jetpack Compose Android application (separate active migration; `android/design/v2/` holds the Organic Expressive v2.0 source of truth and Phase 1–3 outputs). Must remain untouched during Web W0.
- `firebase/` — Firestore Security Rules (`firebase/firestore.rules`, 639 lines) and composite index definitions (`firebase/firestore.indexes.json`).
- `website/` — Standalone Vite + React static marketing showcase site (`bashacare-website`, deployed to GitHub Pages at `https://monowarhusain.github.io/BashaCare/`). **Not** the production resident/committee portal.
- `docs/` & `Doc/` — Project documentation, academic deliverables, diagrams, and architecture notes.
- `scripts/` — Operational/seeding scripts (untracked local files preserved untouched).

---

## 2. `web/` vs `website/` Discrepancy Resolution

| Criterion | `web/` (Active Production Portal) | `website/` (Static Showcase Site) |
|---|---|---|
| Package Name | `web` (`v0.1.0`) | `bashacare-website` (`v1.0.0`) |
| Framework | Next.js `14.2.18` (App Router) | React `18.3.1` + Vite `4.3.4` (`vite.config.ts`) |
| Styling | Tailwind CSS `3.4.1` + `globals.css` CSS vars | Tailwind CSS `3.4.17` |
| Authentication & DB | Firebase Web SDK + Firebase Admin SDK | None (static promotional landing page) |
| API Routes | 13 Next.js Route Handlers under `src/app/api/**` | None |
| Target Deployment | Vercel (`bashacare-web.vercel.app`) | GitHub Pages (`/BashaCare/`) |

**Conclusion:** All Phase W0–W12 migration work targets `web/` exclusively, and the W0 documentation directory resides at `web/design/v2/`.

---

## 3. Package Manager, Runtime & Dependency Baseline (`web/`)

| Tool / File | Observed Value |
|---|---|
| Node Runtime (local audit environment) | `v26.13.1` |
| Package Manager | `npm` `11.20.0` (lockfile: `web/package-lock.json`, `343,139` bytes) |
| Next.js Configuration | `web/next.config.mjs` (`images.remotePatterns`: `https://ik.imagekit.io`) |
| TypeScript Configuration | `web/tsconfig.json` (`strict: true`, `noEmit: true`, path alias `@/* -> ./src/*`) |
| ESLint Configuration | `web/.eslintrc.json` (`eslint-config-next: 14.2.18`) |
| Tailwind Configuration | `web/tailwind.config.ts` (`darkMode: "class"`, CSS variable theme colors) |

### Production Dependencies (`web/package.json`)

| Package | Version Spec | Role |
|---|---|---|
| `next` | `14.2.18` | App Router framework & serverless API routes |
| `react` / `react-dom` | `^18` | UI rendering |
| `firebase` | `^13.4.0` | Client Firebase Auth & real-time Firestore SDK |
| `firebase-admin` | `^12.7.0` | Server Admin SDK (deliberately pinned for Vercel CJS/ESM stability — DO NOT upgrade) |
| `lucide-react` | `^1.83.0` | Vector icon library |
| `jspdf` / `jspdf-autotable` | `^4.2.1` / `^5.0.9` | Client-side PDF balance sheet & receipt exports |
| `xlsx` | `^0.18.5` | Client-side Excel workbook exports |
| `resend` | `^6.41.0` | Transactional invite, bill receipt, and NRB monthly digest emails |

### Dev Dependencies (`web/package.json`)

- `@types/node` (`^20`), `@types/react` (`^18`), `@types/react-dom` (`^18`), `eslint` (`^8`), `eslint-config-next` (`14.2.18`), `postcss` (`^8`), `tailwindcss` (`3.4.1`), `typescript` (`^5`).

---

## 4. Build, Lint, Type-Check & Test Commands

| Check | Command | Source |
|---|---|---|
| Dev Server | `npm run dev` (`next dev`) | `web/package.json` |
| Production Build | `npm run build` (`next build`) | `web/package.json` |
| Start Production Server | `npm run start` (`next start`) | `web/package.json` |
| Lint | `npm run lint` (`next lint`) | `web/package.json` |
| Type Check | `npx tsc --noEmit` | `web/tsconfig.json` |
| Domain Unit Tests | `node --test scripts/test-domain.mjs` | `web/scripts/test-domain.mjs` (176 lines; uses `node:test` + `typescript` transpilation; not currently bound to `npm test`) |

---

## 5. Deployment Configuration & Production Push Implications

- **Vercel Configuration Files:** No `vercel.json` exists at repository root or inside `web/`, and `.github/workflows/` does not exist in the repository.
- **Deployment Mechanism:** Production deployment to `bashacare-web.vercel.app` is managed by Vercel's GitHub repository integration connected to `MonowarHusain/BashaCare` on branch `main` with Root Directory configured to `web/`.
- **Push Implication During W0:**
  - Because `web/design/v2/**` lives inside `web/`, pushing `main` with changes under `web/` triggers a Vercel production build for `bashacare-web.vercel.app`.
  - Pure Markdown/PNG documentation files inside `web/design/v2/` are **not** imported by `web/src/**` and do not alter compiled bundles, routes, or runtime API behavior.
  - **Safety Gate:** Before pushing `main` at the end of W0, `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `node --test scripts/test-domain.mjs` must all pass with exit code `0`, and `git diff` against `3818488` must confirm zero changes outside `web/design/v2/`.
- **Environment Variable Baseline (`web/.env.example` — values omitted):**
  - Client public keys: `NEXT_PUBLIC_FIREBASE_*`, `NEXT_PUBLIC_APP_URL`.
  - Server-only secrets: `ZEND_SMS_API_KEY` (optional `ZEND_SMS_SENDER_ID`, `ZEND_SMS_API_URL`), `BKASH_BASE_URL`, `BKASH_USERNAME`, `BKASH_PASSWORD`, `BKASH_APP_KEY`, `BKASH_APP_SECRET`, plus runtime `FIREBASE_*` Admin credentials, `IMAGEKIT_*`, `RESEND_API_KEY`, and optional `BKASH_FORCE_SIMULATOR`, `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, `GEMINI_API_KEY`. (`web/.env.local` stays gitignored and unread/uncommitted.)
