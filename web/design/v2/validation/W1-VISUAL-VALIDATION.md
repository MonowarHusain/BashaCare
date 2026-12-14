# W1 Task 8 — Authenticated Synthetic Browser Visual Validation

**Phase:** `W1` — Organic Expressive Theme & Unified Accessibility Architecture  
**Browser Engine:** Headless Brave Chromium (`159.0.8154.59`) via Playwright  
**Preview Fixture Route:** `http://127.0.0.1:3199/dev-preview/theme` (dev-only synthetic fixture harness using `"Shapla Nibash"`, `"Flat 4B"`, `"Rafiqul Alam"`, `৳ 3,550`; returns `404` when `NODE_ENV !== "development"`). Cloud Firestore/Firebase requests are aborted via `page.route` during automation.

---

## 1. Captured Viewport & Accessibility Matrix (`web/design/v2/references/w1-validated/`)

| Capture File | Viewport | Theme / Lang | Scale / Easy View | ScrollWidth / ClientWidth | Observed Runtime Metrics |
|---|---|---|---|---|---|
| `01-desktop-1440-light-en.png` | `1440x900` | Light / `en` | `normal` / off | `1440 / 1440` (Pass) | `bodyBg: rgb(255, 248, 240)`, `Lato` body + `Hedvig Letters Sans` heading, bKash CTA `56px` |
| `02-desktop-1440-dark-en.png` | `1440x900` | Dark / `en` | `normal` / off | `1440 / 1440` (Pass) | `bodyBg: rgb(21, 19, 14)`, crisp `#E8E2D9` ink, `#A1D2AD` active pills, inverted `iMono` mark |
| `03-tablet-768-light-en.png` | `768x1024` | Light / `en` | `normal` / off | `768 / 768` (Pass) | Clean responsive card stack & menu drawer button (`48px`) |
| `04-mobile-390-light-en.png` | `390x844` | Light / `en` | `normal` / off | `390 / 390` (Pass) | Zero overflow, `56px` bKash pill CTA |
| `05-mobile-390-dark-en.png` | `390x844` | Dark / `en` | `normal` / off | `390 / 390` (Pass) | Semantic dark surfaces + restrained dark danger/warning pills |
| `06-desktop-1440-light-bn.png` | `1440x900` | Light / `bn` | Legacy `"standard"` -> `"normal"` | `1440 / 1440` (Pass) | `<html lang="bn">`, `Noto Sans Bengali` body/headings, localized `StatusBadge` pills, runtime migration verified |
| `07-mobile-390-easy-view-bn.png` | `390x844` | Light / `bn` | `xlarge` / on | `390 / 390` (Pass) | Fixed initial `430px` header overflow (`shrink-0` -> `min-w-0 max-w-full`), `72px` Easy View CTA, single-line `৳ ৩,৫৫০` |
| `08-desktop-200pct-zoom.png` | `720x450` CSS (`1440px` @ `200%`) | Light / `en` | `normal` / off | `720 / 720` (Pass) | Zero clipped buttons or horizontal overflow at 200% zoom |
| `09-navbar-login-dark-1440.png` | `1440x900` | Dark / `en` | `normal` / off | `1440 / 1440` (Pass) | Confirmed W0.16 Dark Mode `Sign In` header contrast fix (`#E8E2D9` text + Mint `Register` CTA) |

---

## 2. Keyboard Navigation & WCAG Contrast Verification

- **Keyboard Tab Traversal (`page.keyboard.press("Tab")` across 6 stops):** Traversed `<a> BashaCare Annex`, `<button> Shapla Nibash SHAP14`, `<a> Home`, `<a> Tickets`, `<a> Bills`, `<a> Operations` with `outlineStyle: "solid"`, `outlineWidth: "2px"`.
- **WCAG AA Contrast Verification:**
  - Light Primary (`#1E1B16` on `#FFF8F0`): `16.29:1`
  - Light Secondary (`#526158` on `#FFF8F0` / `#FFFFFF`): `6.21:1` / `6.54:1`
  - Light Forest Green Button (`#FFFFFF` on `#144227`): `11.42:1`
  - bKash Signature Button (`#FFFFFF` on `#E2136E`): `4.61:1`
  - Dark Primary (`#E8E2D9` on `#15130E`): `14.42:1`
  - Dark Mint Button (`#07381E` on `#A1D2AD`): `7.74:1`
  - Dark Secondary Container (`#D3EBDA` on `#24382A`): `9.95:1`
  - Dark Restrained Error Text (`#FFB4AB` on `#1E1B16`): `10.11:1`
