# W0.16 — Actual Website Visual Baseline

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Capture Environment:** Local Next.js production server (`npm run start -- -p 3100`, `http://localhost:3100`) rendered in headless Chromium (Brave Browser CDP) at `2x` DPR.
**Screenshot Directory:** `web/design/v2/references/current/`

---

## 1. Captured Sanitized Screenshots (10 Assets)

| File | Route | Viewport | Theme | Lang | Horizontal Overflow | Key Visual Observations |
|---|---|---|---|---|---|---|
| `01-landing-desktop-light.png` | `/` | `1440x900` | Light | `en` | No (`1440px`) | Cool `#F2F2F7` canvas, mismatched `#007AFF` hero CTA vs `sky-700` navbar button, stale `"3-role platform"` subtitle |
| `02-auth-login-desktop-light.png` | `/login` | `1440x900` | Light | `en` | No (`1440px`) | Bright `#007AFF` tabs/CTA (`Sign In`), crisp white card, small `Register` sky button |
| `03-auth-login-desktop-dark.png` | `/login` | `1440x900` | Dark | `en` | No (`1440px`) | **Confirmed Dark-Mode Contrast Defect:** Top-right `"Sign In"` text (`Navbar.tsx`) renders dark-gray ink on `#1C1C1E` dark header (nearly invisible) |
| `04-auth-login-desktop-bn.png` | `/login` | `1440x900` | Light | `bn` | No (`1440px`) | Clean Bangla auth form copy; security footer (`"Role-Protected Access • Firebase Auth Security"`) & `iMono` tagline remain English |
| `05-auth-login-mobile-light.png` | `/login` | `390x844` | Light | `en` | No (`390px`) | `Navbar` wraps across 3 vertical rows (`~165px`), consuming screen space above the form |
| `06-auth-register-desktop-light.png` | `/register` | `1440x900` | Light | `en` | No (`1440px`) | Legacy `#007AFF` focus & submit styling matching pre-migration Apple Health tokens |
| `07-bkash-return-sandbox-desktop.png` | `/bkash-return` (synthetic params) | `1440x900` | Light | `en` | No (`1440px`) | Uses bKash `#E2136E` pill badge + tabular synthetic amount `৳ 2000`; clean centered layout |
| `08-landing-mobile-light.png` | `/` | `390x844` | Light | `en` | No (`390px`) | 3-row header wrap before hero headline |
| `09-auth-login-320-light.png` | `/login` | `320x640` | Light | `en` | No (`320px`) | **Confirmed Reflow Issue:** `Navbar` wraps onto 4 rows (`~230px` tall), pushing `"Sign In"` CTA entirely below the `640px` fold |
| `10-bkash-return-mobile-dark.png` | `/bkash-return` (synthetic params) | `390x844` | Dark | `en` | No (`390px`) | High-contrast dark card (`#1C1C1E`) with crisp white `iMono` inverted wordmark |

---

## 2. Documented Scope Limitation for Authenticated Portal Routes

Authenticated screenshots (`Resident Home` desktop/mobile, `Repairs`, `TicketDrawer`, `CreateTicketModal`, `Resident Billing`, `Payment Options`, `Feedback Inbox`, `Manager Dashboard`, `Admin Dashboard`, `Financial Ledger`) were **not captured** during W0 due to a verified environment constraint:
1. Local `.env.local` targets the shared Firebase project; signing in with the unseeded synthetic fixture (`kamrul.2a@bashacare.demo` from `seedDemoData.ts`) remained on `/login`.
2. Creating accounts, seeding demo documents into the live project, or logging into real resident/committee accounts is prohibited by W0 safety guardrails (`do not modify production resident records` / `never commit private resident PII`).
3. Rather than fabricating or mutating live data, all authenticated portal component gaps are grounded directly in source audits `W0.02`–`W0.14`, and full authenticated screenshot verification must run during Phase `W12` against an isolated Firebase staging/emulator environment.
