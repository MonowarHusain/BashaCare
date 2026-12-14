# Visual Gap Analysis — Organic Expressive UI Refinement (Phase A4.1)

## 1. Executive Summary & Design Directive
Following the completion of functional migrations in Phase 3 and Phase 4, a visual quality audit identified areas where screens risked retaining administrative utility patterns (heavy borders, repetitive labels, dense cards) rather than reproducing the refined, soothing, senior-friendly Organic Expressive aesthetic.

This document establishes the visual gap analysis comparing legacy administrative patterns against the approved "Intended Approach" reference.

---

## 2. Visual Gap Analysis Matrix

| Design Element | Administrative Utility Pattern (Avoid) | Organic Expressive Intended Approach | Refinement Strategy |
|---|---|---|---|
| **Card Boundaries** | Prominent dark outlines around every inner text block & container | Clean white surfaces on warm ivory canvas (`#FFF8F0`) with 0dp flat elevation & hairline border | Replace heavy 1.5dp borders with `MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)` or borderless tonal cards |
| **Repair Card Header** | "Status: Working", "Category: Plumbing", "Visit: Afternoon" inside boxes | Compact subtitle: `Plumbing • In progress` at top of card in primary mint/forest text | Remove repetitive field labels; present category, status, and time slot in concise inline text |
| **Progress Stepper** | 4 heavy circles with checkmarks and text boxes below | 5 subtle horizontal progress bars (active bars in forest green, inactive in soft sage) | Streamline `RepairProgressTracker` for list cards into sleek horizontal progress bars |
| **Action Buttons on Cards** | Heavy solid dark green button (`View Details`) occupying full width | Soft Sage container (`secondaryContainer` `#E4EDE5`) with forest green text `View details` and right chevron `>` | Use `BashaCareSecondaryButton` or soft sage container action tiles for secondary list actions |
| **Typography Hierarchy** | Uniform bold weight on all labels, small dense fonts | Hedvig Letters Sans (Headlines), Lato (Titles/Body 17-18sp), Spline Sans Mono (Financials `tnum`) | Establish clear typographic hierarchy with appropriate font weights & line heights |
| **Color Restraint** | Excessive dark green boxes on dark backgrounds | Restrained forest green/mint accents; soft sage (`#E4EDE5`) & warm peach (`#FFE4D1`) tonal containers | Eliminate dark green container clutter; maintain high contrast (**10.8:1+**) in light and dark mode |
