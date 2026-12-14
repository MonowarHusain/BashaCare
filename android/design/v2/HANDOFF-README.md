# BashaCare Organic Expressive — resident UI Stitch handoff

This bundle consolidates three unique uploaded archives. All 28 original HTML files are unchanged.
The design-tokens.json file is extracted from the identical Tailwind configuration in all 28 files.
Values are web-reference CSS units; map to Android dp/sp and validate on device. Bangla screens also import Noto Sans Bengali via Google Fonts; the shared font family tokens do not explicitly assign it.
These are visual references only; do not integrate the HTML, demo JavaScript, remote fonts or remote sample images as production Android functionality.

## Missing
- Original Organic Expressive DESIGN.md and component kit export (a reconstructed DESIGN.md draft is included)
- Individual PNG screenshots (none were included)

## Implementation review
- Home: all four variants have five navigation destinations; no home code button. Use live data: bill breakdown/date and repair progress examples differ from other modules. Offline and overdue home variants not present. Easy View caretaker call requires repository confirmation.
- Read DESIGN.md and ANDROID-AUDIT-PROMPT.md before implementation. The draft is not a Stitch-authored document.
- Keep current Kotlin/Compose architecture and business logic. Map actual routes and states first.
- Submission confirmation includes separate hidden online/offline banners; use actual sync state.
- Closed repair includes hidden admin override variant; bind closure method to actual audit data and role.
- Photo attachment caps, receipt enforcement and permissions remain source-of-truth rules.
- Review repair currently mislabels total repair cost with a 500 taka cap; cap applies to petty cash only.
- Audio demo scripts toggle display, not actual speech. Use existing native TTS; test stop action.
- Payment verification includes hidden variants; derive from trusted backend, never demo state selectors.
- Payment failure/cancellation wording about no charge requires verified final outcome; uncertain outcomes must not offer a new payment.
- Payment success lacks sandbox label; test checkout must never settle live bills.
- Billing history example has November paid while main list shows overdue; use authoritative billing data.
- Soften saturated dark-mode overdue container after checking contrast; preserve semantic error color.
- Validate method-specific transaction reference requirements, tenant isolation and idempotency in actual code.
- Sample IDs, dates, amounts, names and confirmation codes are not production values.

No app code was inspected or modified.
