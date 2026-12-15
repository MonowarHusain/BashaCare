# BashaCare — Final Academic Submission Readiness Report

**Course Target:** CSE 489 Academic Submission (BRAC University) — Non-Commercial Sandbox Release  
**Repository:** `~/Development/BashaCare`  
**Branch:** `main`  
**Final Code Commit:** `a1e4136` *(builds on W12 integration `79985f3`, `7012740`, and 200% Android font scaling `798f7ce`)*  
**Submission Decision:** **GO (Academic Submission Ready)** — Zero exposed credentials, isolated demo workflow verified, Web/Android builds and automated test suites green, coordinated Firebase + Vercel deploy & rollback steps documented below (not executed pending explicit approval).

---

## 1. Git Audit & Hygiene Summary (Task 1)

- **Commit `2e215ee` vs `main`:** `798f7ce` cleanly keeps only the `2.0f` font-scaling fix in [Theme.kt](file:///Users/monowarhusain/Development/BashaCare/android/app/src/main/java/com/imono/bashacare/ui/theme/Theme.kt); the unintended generated sample PDFs (`web/design/v2/documents/samples/*.pdf`) and `website/public/.nojekyll` from `2e215ee` were excluded from `a1e4136` without rewriting Git history.
- **Credential & Secret Audit:** Verified `git ls-files` contains zero `.env*`, `*firebase-adminsdk*.json`, `serviceAccountKey.json`, `google-services.json`, `.jks`, or `.keystore` files (only `web/.env.example` template is tracked). `git grep` secret scan confirmed zero hardcoded private keys or API secrets in source.
- **Remaining Unstaged Working Tree Items (Intentionally Excluded):**
  - `M web/design/v2/documents/samples/*.pdf` (`11` regenerated PDF timestamps from verification)
  - `M website/public/.nojekyll` (unrelated landing micro-site marker)
  - Untracked drafts/helpers: `Doc/notes/ANDROID_FEATURE_INVENTORY.md`, `Doc/notes/WEB_FIREBASE_FEATURE_INVENTORY.md`, `android/design/v2/PHASE-A7-A8-COMPLETION-REPORT.md`, `scripts/seed-demo.mjs`, `scripts/seed-due-bills.mjs`

---

## 2. Production Configuration, Compatibility & Defect Fixes (Tasks 2–4)

- **Android Production-Safe Default (`a1e4136`):** Fixed uncommitted `build.gradle.kts` change that forced `USE_EMULATOR = true` and `http://10.0.2.2:3000` on all `debug` builds. Default `debug` and `release` builds in [build.gradle.kts](file:///Users/monowarhusain/Development/BashaCare/android/app/build.gradle.kts#L22-L47) now target `https://bashacare-web.vercel.app` (`USE_EMULATOR = false`), while passing `-PBASHACARE_USE_EMULATOR=true` opts into local emulator testing. Gated `@bashacare.test` email-verification bypass strictly behind `BuildConfig.USE_EMULATOR` in [MainActivity.kt](file:///Users/monowarhusain/Development/BashaCare/android/app/src/main/java/com/imono/bashacare/MainActivity.kt#L86-L90), [AuthRepository.kt](file:///Users/monowarhusain/Development/BashaCare/android/app/src/main/java/com/imono/bashacare/data/repository/AuthRepository.kt#L231-L233), and [AccountTabScreen.kt](file:///Users/monowarhusain/Development/BashaCare/android/app/src/main/java/com/imono/bashacare/ui/screens/AccountTabScreen.kt#L195-L197).
- **Compatibility Matrix:**
  - **Android:** `minSdk = 26`, `targetSdk = 35`, `compileSdk = 35`, Kotlin `2.1.10`, Compose BOM `2025.02.00` (font scaling up to `2.0f`), Room `v4` (`MIGRATION_3_4`), debug-only cleartext manifest in [android/app/src/debug/AndroidManifest.xml](file:///Users/monowarhusain/Development/BashaCare/android/app/src/debug/AndroidManifest.xml).
  - **Web / Vercel:** Next.js `14.2.18` (React `18`, Node.js `20+`), `experimental.serverComponentsExternalPackages` + `outputFileTracingIncludes` (`assets/fonts/pdf/**`) in [next.config.mjs](file:///Users/monowarhusain/Development/BashaCare/web/next.config.mjs), `@sparticuz/chromium-min` fallback + local Chromium auto-detection in [pdfEngine.ts](file:///Users/monowarhusain/Development/BashaCare/web/src/lib/documents/pdfEngine.ts), `14` Firestore indexes in [firestore.indexes.json](file:///Users/monowarhusain/Development/BashaCare/firebase/firestore.indexes.json), updated template at [web/.env.example](file:///Users/monowarhusain/Development/BashaCare/web/.env.example).
- **bKash Sandbox Guarantee:** [bkashPolicy.ts](file:///Users/monowarhusain/Development/BashaCare/web/src/lib/bkashPolicy.ts) isolates sandbox/simulator (`isSandbox: true`) and rejects simulator flags in production mode; no real-money payments are enabled.
- **Isolated Demo Accounts (Task 4):** Hardened [seed-emulator.mjs](file:///Users/monowarhusain/Development/BashaCare/web/scripts/seed-emulator.mjs) with strict loopback guard (never runs against production), S1-sealed `ticket_secrets`, F1-W `feedback_threads/ticket_tk_repair_101`, `isSandbox: true` bills, and 4 isolated accounts (`admin@bashacare.test`, `manager@bashacare.test`, `owner@bashacare.test`, `tenant@bashacare.test` / `Password123!` on building `bldg_demo`, code `DEMO1234`). Live/Vercel evaluations can alternatively register a new building and use the built-in **Seed Dhaka Demo Data** (`@bashacare.demo` / `BashaCare@2026`).

---

## 3. Final Verification Results (Task 5)

| Check | Scope / Timing | Result | Evidence |
|---|---|---|---|
| Web `npx tsc --noEmit` | Post-`a1e4136` code edits | **PASS** | `0` TypeScript errors |
| Web `npm run lint` | Post-`a1e4136` code edits | **PASS** | `0` ESLint warnings/errors |
| Web `node --test` policy suites | Post-`a1e4136` code edits | **PASS** | `24 / 24` tests (`test-domain`, `test-security-policy`, `test-pdf-policy`, `test-ticket-chat-policy`, `test-preferences-migration`) |
| Web `npm run build` | Post-`a1e4136` code edits | **PASS** | `28 / 28` static pages + `21` API routes compiled |
| Android `:app:testDebugUnitTest :app:assembleDebug` | Post-`a1e4136` code edits | **PASS** | `69 / 69` tests across 15 suites (`0` failed, `0` skipped; includes `sqlite-jdbc` `RoomMigrationTest`), Debug APK built |
| Emulator seed verification | Local `127.0.0.1:9099` / `8080` | **PASS** | `node web/scripts/seed-emulator.mjs` seeded `bldg_demo` cleanly |
| Android Instrumentation & Firebase Emulator E2E | Reused from `79985f3`/`7012740` (rules & Web server code unchanged) | **PASS** | See [FINAL-RELEASE-READINESS.md](file:///Users/monowarhusain/Development/BashaCare/FINAL-RELEASE-READINESS.md): `3/3` AVD `connectedDebugAndroidTest`, `11/11` security rules, `6/6` ticket chat, `11/11` PDF samples + `LIVE_PDF_API_E2E`, `W12_LIVE_API_E2E` |

---

## 4. Submission & Repository Links (Tasks 6 & 8)

- **Main Documentation:** [README.md](file:///Users/monowarhusain/Development/BashaCare/README.md)
- **W12 Integration Report:** [FINAL-RELEASE-READINESS.md](file:///Users/monowarhusain/Development/BashaCare/FINAL-RELEASE-READINESS.md)
- **Live Web URL (Target):** `https://bashacare-web.vercel.app`
- **Source Repository:** `https://github.com/MonowarHusain/BashaCare` (`main` branch)
- **Academic Artifacts (`docs/`):** [docs/README.md](file:///Users/monowarhusain/Development/BashaCare/docs/README.md), [docs/AI_DECLARATION.md](file:///Users/monowarhusain/Development/BashaCare/docs/AI_DECLARATION.md), [docs/bashacare-wireframe-v2.pdf](file:///Users/monowarhusain/Development/BashaCare/docs/bashacare-wireframe-v2.pdf), [docs/bashacare-schema-v2.pdf](file:///Users/monowarhusain/Development/BashaCare/docs/bashacare-schema-v2.pdf), [docs/bashacare-wireframe.pdf](file:///Users/monowarhusain/Development/BashaCare/docs/bashacare-wireframe.pdf), [docs/bashacare-schema-detailed.pdf](file:///Users/monowarhusain/Development/BashaCare/docs/bashacare-schema-detailed.pdf)

---

## 5. Coordinated Deployment, Push & Rollback Playbook (Task 7 — Not Executed)

> **Important:** Nothing has been pushed or deployed. Execute only after explicit approval.

### Step A — Verify Staging Secrets & Clean Push to GitHub (`main`)
1. Confirm `web/.env.local` or Vercel Environment Variables set all keys from [web/.env.example](file:///Users/monowarhusain/Development/BashaCare/web/.env.example), keeping `BKASH_ENVIRONMENT=sandbox` and `BKASH_FORCE_SIMULATOR=true`.
2. Push verified `main` commits to GitHub:
   ```bash
   git status --short
   git push origin main
   ```

### Step B — Deploy Firebase Rules & Composite Indexes First
Deploy security rules and indexes before new Web/Android clients invoke newly added collections (`ticket_secrets`, `feedback_threads`):
```bash
firebase use <YOUR_FIREBASE_PROJECT_ID>
firebase deploy --only firestore:rules,firestore:indexes
```

### Step C — Deploy Web Portal to Vercel
```bash
cd web
vercel --prod
```
*(Or trigger production deploy from Vercel dashboard connected to `MonowarHusain/BashaCare` -> `main` with Root Directory = `web`.)*

### Step D — Build Submission Android APK (Production Endpoints)
```bash
cd android
./gradlew clean testDebugUnitTest assembleRelease
# Or signed/evaluator debug APK targeting https://bashacare-web.vercel.app:
./gradlew assembleDebug
```

### Step E — Post-Deploy Smoke Check & Rollback Procedure
- **Smoke Check:** Hit `https://bashacare-web.vercel.app/api/documents/verify?token=0000`, verify `/login`, seed an isolated demo building via **Settings -> Admin Utilities -> Seed Dhaka Demo Data**, test 1 sandbox bKash checkout + 1 bilingual PDF export (`/api/documents/pdf`), and confirm cold-start Chromium completes within 30s.
- **Rollback Procedure:**
  1. **Vercel Web:** Promote previous healthy deployment immediately in Vercel Dashboard -> **Deployments -> Instant Rollback** (or `vercel rollback <previous-deployment-url>`).
  2. **Firebase Rules:** Re-publish previous rules revision from Firebase Console -> **Firestore Database -> Rules -> Version History** (or `git checkout <prior-commit> -- firebase/firestore.rules && firebase deploy --only firestore:rules`).
  3. **Git (`main`):** Never force-push; revert offending commit cleanly with `git revert <commit-hash> && git push origin main`.

---

## 6. Known Limitations & GO/NO-GO Decision

- **Known Limitations:** bKash is sandbox/simulator-only (`isSandbox: true`); first Vercel cold start on `/api/documents/pdf` fetches `@sparticuz/chromium-min` into `/tmp`; interactive Compose APK UI walkthrough against live emulator was not automated (`NOT TESTED`); no background FCM push notifications (in-app Firestore listeners used).
- **Decision:** **GO for Academic Submission (`CSE 489`)** once `git push origin main`, `firebase deploy --only firestore:rules,firestore:indexes`, and `vercel --prod` are approved and executed.
