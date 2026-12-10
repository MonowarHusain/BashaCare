# BashaCare Design System (`DESIGN.md`)

Extracted from Stitch Project `projects/100797272562481797` ("BashaCare Residential Management App").

## 1. Overview & Senior Accessibility Principles

BashaCare is a utilitarian, high-legibility residential apartment management application for Dhaka apartment communities. Designed specifically with older adults (senior flat owners and residents) and building managers in mind, the visual language prioritizes maximum contrast, structural clarity, zero visual clutter, and instant legibility.

### Core Accessibility Rules:
- **Minimum Touch Targets**: Primary action buttons must have a minimum touch target height of `56.dp`.
- **Explicit Action Labels**: Zero icon-only action buttons. All interactive actions must be paired with clear, explicit, readable text labels (e.g., "Listen", "Pay Service Bill", "View All Tickets").
- **High-Contrast Ink Strategy**: 
  - Primary Text: `#111827` (WCAG AAA compliant contrast against white surfaces).
  - Secondary Text: `#374151` (WCAG AA compliant contrast; no faint light-grey body text).
- **Tabular Numerals**: All Bangladeshi Taka currency amounts (`৳ 3,550`), counts, and 4-digit completion codes must use tabular numerals (`fontFeatureSettings = "tnum"`) to prevent character jumping and ensure rapid scanning.
- **Flat Surface Strategy**: Flat `Surface` defaults with zero heavy drop shadows (`shadowElevation = 0.dp`), zero glassmorphism, and crisp `1.5.dp` outline borders (`#CBD5E1`) for tactile visual demarcation.

---

## 2. Color Palette & Tokens

### Light Mode High-Contrast Senior Palette
| Token Name | Hex Value | Role / Usage |
|---|---|---|
| `LightPageBackground` (Canvas) | `#FBFBFD` | Page background canvas (`MaterialTheme.colorScheme.background`) |
| `LightCardBackground` (Surface) | `#FFFFFF` | Card & container surface (`MaterialTheme.colorScheme.surface`) |
| `LightHairlineBorder` (Outline) | `#CBD5E1` | Crisp 1.5dp card border (`MaterialTheme.colorScheme.outline`, `outlineVariant`) |
| `LightTextPrimary` (OnSurface) | `#111827` | Primary text & titles (`MaterialTheme.colorScheme.onSurface`) |
| `LightTextSecondary` (OnSurfaceVariant) | `#374151` | Secondary text & labels (`MaterialTheme.colorScheme.onSurfaceVariant`) |
| `PrimaryBlue` (Primary Action) | `#0066CC` | Primary action buttons & key links (`MaterialTheme.colorScheme.primary`) |
| `PrimaryContainerLight` | `#EFF6FF` | Soft blue container fill for key action cards |
| `ColorSuccess` (Verified / Paid) | `#047857` | Emerald status ink for paid bills & verified items |
| `EmeraldContainerLight` | `#ECFDF5` | Soft emerald status pill container fill |
| `ColorWarning` (Pending / Due) | `#B45309` | Amber status ink for pending tickets & due bills |
| `AmberContainerLight` | `#FFFBEB` | Soft amber status pill container fill |
| `ColorDanger` (Urgent / Danger) | `#B91C1C` | Red status ink for urgent maintenance & errors |
| `RedContainerLight` | `#FEF2F2` | Soft red container fill for urgent alerts |

### Dark Mode Palette (Preserved & Safe)
| Token Name | Hex Value | Role / Usage |
|---|---|---|
| `DarkPageBackground` | `#0F172A` | Dark canvas background |
| `DarkCardBackground` | `#1E293B` | Dark card surface |
| `DarkHairlineBorder` | `#334155` | Dark card outline border |
| `DarkTextPrimary` | `#F8FAFC` | Dark primary text |
| `DarkTextSecondary` | `#94A3B8` | Dark secondary text |
| `DarkAccentBlue` | `#38BDF8` | Dark mode primary accent |
| `DarkColorSuccess` | `#34D399` | Dark mode emerald status |
| `DarkColorWarning` | `#FBBF24` | Dark mode amber status |
| `DarkColorDanger` | `#F87171` | Dark mode red status |

---

## 3. Typography Scale

Extracted from Stitch Design System typography tokens and updated for high legibility:

| Token | Size | Line Height | Weight | Usage |
|---|---|---|---|---|
| `displayLarge` | `36.sp` / `34.sp` | `44.sp` | Bold (700) | Main numeric displays (e.g. 4-digit OTP codes) |
| `headlineLarge` | `28.sp` | `34.sp` | Bold (700) | Major screen headers |
| `headlineMedium` | `22.sp` | `28.sp` | Bold (700) | Section headers & card titles |
| `titleLarge` | `20.sp` | `26.sp` | Bold (700) | Card headers & modal titles |
| `titleMedium` | `18.sp` | `24.sp` | Bold (700) | Subtitles & list item titles |
| `titleSmall` | `18.sp` | `24.sp` | Bold (700) | Compact item headers |
| `bodyLarge` | `17.sp` | `25.sp` | Normal (400) | Primary body text & form inputs |
| `bodyMedium` | `17.sp` | `24.sp` | Normal (400) | Standard body copy & descriptions |
| `bodySmall` | `15.sp` | `22.sp` | Normal (400) | Secondary body copy |
| `labelLarge` | `16.sp` | `22.sp` | Bold (700) | Primary button text & active tab labels |
| `labelMedium` | `15.sp` | `20.sp` | Bold (700) | Secondary button text & chip labels |
| `labelSmall` | `13.sp` | `18.sp` | Bold (700) | Captions & status badges |

### Tabular Numeral Helpers
For currency amounts (`৳ 3,550`), counts, dates, and 4-digit verification codes, apply `fontFeatureSettings = "tnum"`:
- `TabularTakaAmount`: `TextStyle(fontSize = 22.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum")`
- `TabularOtpDigits`: `TextStyle(fontSize = 34.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.16.sp, fontFeatureSettings = "tnum")`
- `TabularMonospace`: `TextStyle(fontFamily = FontFamily.Monospace, fontFeatureSettings = "tnum")`

---

## 4. Spacing, Geometry & Borders

### Spacing Scale
- `gutter-xs`: `4.dp`
- `gutter-sm`: `8.dp`
- `gutter-12`: `12.dp`
- `gutter-md`: `16.dp`
- `gutter-lg`: `20.dp`
- `gutter-xl`: `24.dp`
- `section`: `28.dp`
- `page-margin`: `16.dp`
- `touch-target`: `56.dp` (Minimum height for primary action buttons)

### Corner Radii
- `sm`: `8.dp`
- `DEFAULT`: `12.dp`
- `md`: `16.dp`
- `lg`: `20.dp`
- `xl`: `24.dp`
- `full`: `9999.dp` (Pills & badges)

### Borders & Elevation
- **Border Width**: `1.5.dp` (`LightHairlineBorder` / `#CBD5E1`)
- **Default Shadow Elevation**: `0.dp` (Flat surface strategy)

---

## 5. Stitch Screen Inventory

The following screens were fetched from Stitch Project `projects/100797272562481797`:

| Screen Title | Stitch Screen ID | Resource Name | Viewport Dimensions |
|---|---|---|---|
| Resident Home Dashboard | `node_7825627329721177342` | `projects/100797272562481797/screens/node_7825627329721177342` | 390 x 1453 px |
| Raise Maintenance Ticket | `node_11187166873716504706` | `projects/100797272562481797/screens/node_11187166873716504706` | 390 x 1520 px |
| Sign In | `node_16018009169735683052` | `projects/100797272562481797/screens/node_16018009169735683052` | 390 x 884 px |
| Ticket Detail (Manager View) | `node_8864924421870242954` | `projects/100797272562481797/screens/node_8864924421870242954` | 390 x 1008 px |
| Completed Ticket & Receipt Audit | `node_17467585350651700431` | `projects/100797272562481797/screens/node_17467585350651700431` | 390 x 1104 px |
| Sign In — Mobile Number Entry | `node_3356113526964893866` | `projects/100797272562481797/screens/node_3356113526964893866` | 390 x 884 px |
| Sign In — Email Tab | `node_10952777389314878923` | `projects/100797272562481797/screens/node_10952777389314878923` | 390 x 884 px |
| Admin Navigation Side Drawer | `node_admin_side_drawer` | `projects/100797272562481797/screens/node_admin_side_drawer` | 310 x 884 px |
| Residents & Flats Directory | `node_residents_directory` | `projects/100797272562481797/screens/node_residents_directory` | 390 x 1200 px |
| Building & Payment Settings | `node_building_settings` | `projects/100797272562481797/screens/node_building_settings` | 390 x 1100 px |
| Admin Home — Fused Command & Resident Overview | `node_admin_fused_home` | `projects/100797272562481797/screens/node_admin_fused_home` | 390 x 1600 px |
| Interactive Admin Ticket Control Card | `node_admin_ticket_control` | `projects/100797272562481797/screens/node_admin_ticket_control` | 390 x 960 px |
| Interactive Admin Billing & Expense Manager | `node_admin_billing_manager` | `projects/100797272562481797/screens/node_admin_billing_manager` | 390 x 1400 px |
