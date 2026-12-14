# 00 — Repository Baseline

## 1. Environment & Git Baseline
- **Current Git Branch:** `main`
- **Remote Configuration:** `origin https://github.com/MonowarHusain/BashaCare.git` (fetch & push)
- **Baseline Head Commit:** `52143d6` (feat(web,bkash): add resilient token cache, timeout retries, and server-backed sandbox fallback checkout)
- **Working Tree Status:** Clean working copy relative to repository root (`android/design/` staged/unstaged untracked audit docs).

## 2. Design Handoff Package Verification (`design/v2/`)
The `design/v2/` directory contains all required reference materials:
- `DESIGN.md` (Organic Expressive v2.0 design system draft)
- `design-tokens.json` (Tailwind token extraction for colors, typography, geometry, radius, transitions)
- `HANDOFF-README.md` (Handoff summary & known prototype delta analysis)
- `ANDROID-AUDIT-PROMPT.md` (Phase 0 audit requirements)

### Reference HTML Files Inventory (28 Stitch references)
1. **Resident Home (4 references):**
   - `resident/organic_expressive_standard_view/code.html`
   - `resident/organic_expressive_easy_view/code.html`
   - `resident/organic_expressive_bangla/code.html`
   - `resident/organic_expressive_dark_mode/code.html`

2. **Repairs Workflow (12 references):**
   - `repairs/01_my_repairs_standard/code.html`
   - `repairs/02_report_a_problem/code.html`
   - `repairs/03_photo_attachment/code.html`
   - `repairs/04_submission_confirmation/code.html`
   - `repairs/05_repair_details/code.html`
   - `repairs/06_review_completed_repair/code.html`
   - `repairs/07_repair_confirmation_code/code.html`
   - `repairs/08_closed_repair/code.html`
   - `repairs/09_my_repairs_easy_view/code.html`
   - `repairs/10_repair_details/code.html` (variant/state reference)
   - `repairs/11_my_repairs_dark_mode/code.html`
   - `repairs/12_repair_system_states/code.html`

3. **Billing Workflow (12 references):**
   - `billing/01_my_bills_standard/code.html`
   - `billing/02_bill_details/code.html`
   - `billing/03_payment_options/code.html`
   - `billing/04_manual_payment_submission/code.html`
   - `billing/05_bkash_payment_initiation/code.html`
   - `billing/06_payment_verification/code.html`
   - `billing/07_payment_success/code.html`
   - `billing/08_payment_history/code.html`
   - `billing/09_my_bills_easy_view/code.html`
   - `billing/10_my_bills/code.html` (variant reference)
   - `billing/11_my_bills_dark_mode/code.html`
   - `billing/12_billing_system_states/code.html`

## 3. Directory Structure Baseline
- **Android Root:** `/Users/monowarhusain/Development/BashaCare/android`
- **Gradle Subproject:** `:app`
- **Package Name:** `com.imono.bashacare`
