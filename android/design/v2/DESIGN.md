# BashaCare — Organic Expressive v2.0

**Status: reconstructed handoff draft, not the original Stitch DESIGN.md.** Based on the shared embedded Tailwind configuration in 28 supplied HTML exports and the design review decisions. Preserve existing root DESIGN.md until this draft is reviewed. CSS units below are references: use dp for geometry and sp for typography, then validate native layouts. This is not a source-code audit.

## Design principles
Warm ivory, forest green, sage, restrained peach; dark mint on warm dark surfaces. Prioritize older residents, high legibility, explicit actions, reassuring feedback and consistent navigation. Use native Material 3 and existing Compose architecture. Preserve role-specific access. No new business logic or routes solely because a prototype shows them.

## Exact exported color tokens
The following are the original shared configuration values. Verify semantic foreground/background pairs, particularly error and interactive boundaries. Use surface-container-lowest for white light cards; choose dark card tones deliberately. The saturated dark error container is an exported value, not a requirement to fill overdue cards: prefer a restrained dark neutral card with readable error text and border; validate contrast. bKash action uses the existing brand color #E2136E, with tested on-color. Sandbox styling and status must remain explicit.

| Semantic token | Light | Dark |
|---|---|---|
| `primary` | `#144227` | `#A1D2AD` |
| `on-primary` | `#FFFFFF` | `#07381E` |
| `primary-container` | `#2D5A3D` | `#244D34` |
| `on-primary-container` | `#E8F5EB` | `#D6F2DC` |
| `secondary` | `#2E543B` | `#B4D6BC` |
| `on-secondary` | `#FFFFFF` | `#12301D` |
| `secondary-container` | `#E4EDE5` | `#24382A` |
| `on-secondary-container` | `#183623` | `#D3EBDA` |
| `tertiary` | `#6E3211` | `#F6C2A1` |
| `on-tertiary` | `#FFFFFF` | `#4A2007` |
| `tertiary-container` | `#FFE4D1` | `#4F2B16` |
| `on-tertiary-container` | `#4D2007` | `#FFE4D1` |
| `success` | `#047857` | `#34D399` |
| `on-success` | `#FFFFFF` | `#022C22` |
| `success-container` | `#ECFDF5` | `#064E3B` |
| `on-success-container` | `#064E3B` | `#A7F3D0` |
| `warning` | `#B45309` | `#FBBF24` |
| `on-warning` | `#FFFFFF` | `#451A03` |
| `warning-container` | `#FFFBEB` | `#78350F` |
| `on-warning-container` | `#78350F` | `#FDE68A` |
| `error` | `#B91C1C` | `#FFB4AB` |
| `on-error` | `#FFFFFF` | `#690005` |
| `error-container` | `#FFDAD6` | `#93000B` |
| `on-error-container` | `#93000B` | `#FFDAD6` |
| `background` | `#FFF8F0` | `#15130E` |
| `on-background` | `#1E1B16` | `#E8E2D9` |
| `surface` | `#FFF8F0` | `#15130E` |
| `surface-dim` | `#DFD9D0` | `#15130E` |
| `surface-bright` | `#FFF8F0` | `#3C3933` |
| `surface-container-lowest` | `#FFFFFF` | `#100E09` |
| `surface-container-low` | `#F9F3EA` | `#1E1B16` |
| `surface-container` | `#F4EDE4` | `#24211B` |
| `surface-container-high` | `#EEE7DE` | `#2E2A23` |
| `surface-container-highest` | `#E8E2D9` | `#38342D` |
| `on-surface` | `#1E1B16` | `#E8E2D9` |
| `surface-variant` | `#E4EDE5` | `#24382A` |
| `on-surface-variant` | `#3D453E` | `#C7D2C7` |
| `outline` | `#6D756D` | `#8B938B` |
| `outline-variant` | `#C1C9C0` | `#3D453E` |
| `inverse-surface` | `#33302A` | `#E8E2D9` |
| `inverse-on-surface` | `#F6F0E7` | `#33302A` |
| `inverse-primary` | `#A1D2AD` | `#144227` |
| `shadow` | `#000000` | `#000000` |
| `scrim` | `#000000` | `#000000` |

## Typography
Headlines: Hedvig Letters Sans. Titles, labels, body: Lato. Numeric display: Spline Sans Mono. Bangla: Noto Sans Bengali (imported separately in HTML). Confirm font licensing and availability; use tested local Android fallbacks if necessary. No network font dependency. Use tabular numerals where the selected font supports them; preserve Bengali shaping and legibility. Keep currency and amount together where possible; avoid clipping at large system font sizes.

| Token | Size (sp reference) | Line height (sp reference) | Weight | Letter spacing (sp reference) |
|---|---:|---:|---:|---:|
| `display-lg` | 36 | 44 | 700 | -0.5 |
| `display-lg-mobile` | 32 | 40 | 700 | -0.25 |
| `headline-lg` | 26 | 34 | 400 | -0.25 |
| `headline-md` | 22 | 28 | 400 | 0 |
| `title-lg` | 20 | 28 | 700 | 0 |
| `title-md` | 18 | 24 | 700 | 0 |
| `body-lg` | 18 | 27 | 400 | 0 |
| `body-md` | 17 | 25 | 400 | 0 |
| `label-lg` | 17 | 22 | 700 | 0 |
| `label-md` | 15 | 20 | 700 | 0 |
| `label-sm` | 13 | 18 | 700 | 0 |
| `mono-tabular` | 20 | 26 | 700 | 0 |
| `bangla-headline` | 24 | 34 | 700 | 0 |
| `bangla-body` | 17 | 26 | 400 | 0 |

## Geometry, spacing and motion
| Token | Android reference |
|---|---|
| `gutter-xs` | 4 dp |
| `gutter-sm` | 8 dp |
| `gutter-md` | 16 dp |
| `gutter-lg` | 20 dp |
| `gutter-xl` | 24 dp |
| `section` | 24 dp |
| `page-margin` | 20 dp |
| `touch-min` | 48 dp |
| `touch-primary` | 60 dp |
| `touch-easy` | 72 dp |

Icon containers 12 dp; standard buttons 16 dp; cards 20 dp; large cards 24 dp; status chips and signature payment buttons full rounding. Default flat/tonal surfaces, no heavy shadows. Meaningful input/control boundaries should be discernible. Exported motion durations: state change 140 ms ease-out; surface enter 240 ms cubic-bezier(0.2,0,0,1). Respect reduced motion.

## Native component contract
Implement shared buttons, action tiles, bill/ticket/notice cards, status labels, inputs, photo buckets, progress indicators, banners, dialogs, navigation and empty/loading/error states. Use actual events and data; previews can use fictional sample state. Provide enabled, disabled, pressed, focus, loading and error states where relevant. Minimum 48 dp target, 60 dp primary, 72 dp Easy View; use minimum rather than fixed heights. Text + icon + color for statuses. Target WCAG AA text contrast and 3:1 for meaningful non-text boundaries; test TalkBack and large font settings. Maintain all essential destinations in Standard and Easy View: Home, Bills, Repairs, Notices, Messages. Use adaptive navigation if labels do not fit. Language selection and accessibility settings must remain reachable. Audio must have explicit stop and never include confirmation codes in general summaries.

## Screen inventory and implementation constraints

### Resident
- `resident/organic_expressive_bangla/code.html`
- `resident/organic_expressive_dark_mode/code.html`
- `resident/organic_expressive_easy_view/code.html`
- `resident/organic_expressive_standard_view/code.html`

### Repairs
- `repairs/01_my_repairs_standard/code.html`
- `repairs/02_report_a_problem/code.html`
- `repairs/03_photo_attachment/code.html`
- `repairs/04_submission_confirmation/code.html`
- `repairs/05_repair_details/code.html`
- `repairs/06_review_completed_repair/code.html`
- `repairs/07_repair_confirmation_code/code.html`
- `repairs/08_closed_repair/code.html`
- `repairs/09_my_repairs_easy_view/code.html`
- `repairs/10_repair_details/code.html`
- `repairs/11_my_repairs_dark_mode/code.html`
- `repairs/12_repair_system_states/code.html`

### Billing
- `billing/01_my_bills_standard/code.html`
- `billing/02_bill_details/code.html`
- `billing/03_payment_options/code.html`
- `billing/04_manual_payment_submission/code.html`
- `billing/05_bkash_payment_initiation/code.html`
- `billing/06_payment_verification/code.html`
- `billing/07_payment_success/code.html`
- `billing/08_payment_history/code.html`
- `billing/09_my_bills_easy_view/code.html`
- `billing/10_my_bills/code.html`
- `billing/11_my_bills_dark_mode/code.html`
- `billing/12_billing_system_states/code.html`

## Functional corrections to carry into Android implementation
- Home: use live bill items, dates and repair statuses, not sample data. Home references use a different breakdown and due date than the billing references; neither is authoritative. Home progress shows three stages; map to actual lifecycle Open, Approved, Working, Work Done, Closed (no invented transitions). Easy View caretaker calling is not confirmed: omit unless supported. Home HTML has no explicit offline/overdue state variants; use shared conditional components. Never expose closure codes in home or summary audio.
- Repairs: separate server-confirmed from locally saved requests; derive from actual sync, not connectivity alone. Preserve direct navigation into details after submission. Photo selection/upload phases and retries must reflect actual queue; bucket caps 3/2/2 and existing compression rules. No edit/upload for locked tickets. Petty cash cap BDT 500 applies to petty cash, not total repair cost. Distinguish resident code closure and admin override based on real audit information. Do not expose code to managers; only authorized users can see it. Preserve server closure and existing receipt/approval requirements. Do not add calling, reopening or photo deletion without confirming source support.
- Billing: use same authoritative records on home, bills and history. Match variant data and tenant scope. Manual transaction fields depend on existing contract. Payment success requires trusted backend confirmation, not return from checkout or cached state. Distinguish sandbox success; never settle live bills with simulated transactions. Disable duplicate initiation in UI and verify backend idempotency/reconciliation separately. Uncertain outcomes need status recheck, not blind retry. Offline bills are stale; do not imply fresh verification. Distinguish no bills issued vs all paid. Use restrained overdue styling.
- Do not copy demo JS, fake percentages, sample IDs, dates, codes, remote images, or hardcoded records. All reference HTML is unchanged; its prototype behavior is not production behavior.

## Implementation acceptance
Audit first; then theme + components, resident home, repair workflow, billing workflow, and remaining modules. Verify actual navigation, StateFlow callbacks, role restrictions, offline behavior, TTS, light/dark, EN/BN, Easy View, TalkBack, large system fonts, small screens, keyboard insets and regression tests. Preserve existing stable application and use small reversible commits. Original Stitch DESIGN.md/component kit and individual PNGs were not present in supplied exports. Remaining modules (auth, notices, messaging, manager, admin, settings) not exported in this bundle.
