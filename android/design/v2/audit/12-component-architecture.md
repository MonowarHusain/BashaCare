# 12 — Reusable Compose Design System Component Architecture

## 1. Architectural Strategy
To avoid UI fragmentation and code duplication, Phase 1 & 2 of the Organic Expressive migration will standardize existing components in `ui/components/BashaCareDesignComponents.kt` rather than creating duplicate component files.

---

## 2. Centralized Semantic Design Tokens (`ui/theme/`)

1. **Colors (`Color.kt` & `Theme.kt`):**
   - Forest Green Primary (`#144227` / `#A1D2AD`)
   - Sage Secondary (`#2E543B` / `#B4D6BC`)
   - Warm Peach Tertiary (`#6E3211` / `#F6C2A1`)
   - Warm Ivory Canvas (`#FFF8F0` / `#15130E`)
   - Surface Container Lowest Card (`#FFFFFF` / `#100E09`)
   - bKash Brand Pink (`#E2136E`)
2. **Typography (`Type.kt`):**
   - `Hedvig Letters Sans` for Headlines (`display-lg`, `headline-lg`, `headline-md`)
   - `Lato` for Titles, Labels, Body (`title-lg`, `body-lg`, `body-md`, `label-lg`)
   - `Spline Sans Mono` for Numeric Display (`mono-tabular`)
   - `Noto Sans Bengali` for Bangla Text (`bangla-headline`, `bangla-body`)
3. **Geometry & Touch Targets (`Theme.kt` & `Shape.kt`):**
   - `touch-min` = 48dp
   - `touch-primary` = 60dp
   - `touch-easy` = 72dp
   - Icon container radius = 12dp (`sm`)
   - Standard button radius = 16dp
   - Standard card radius = 20dp (`md`)
   - Large feature card radius = 24dp (`lg`)
   - Status chips & payment CTAs = Fully rounded (`full` / 9999dp)

---

## 3. Reusable Component Inventory (`BashaCareDesignComponents.kt`)

| Component Name | Description | Key Parameters |
|---|---|---|
| `BashaCareCard` | Standard Organic Expressive card | `borderColor`, `containerColor`, `padding`, `shape`, `content` |
| `BashaCarePrimaryButton` | Solid 60dp primary action CTA | `text`, `onClick`, `modifier`, `icon`, `enabled`, `isLoading`, `containerColor` |
| `BashaCareSecondaryButton` | Outlined 60dp secondary CTA | `text`, `onClick`, `modifier`, `icon`, `enabled` |
| `BashaCareBkashButton` | Signature bKash Tokenized Checkout CTA | `amount`, `onClick`, `modifier`, `isLoading` |
| `BashaCareStatusBadge` | Accessible status pill (Text + Icon + Color) | `statusText`, `statusType` (`Verified`, `Pending`, `Urgent`, `Open`) |
| `BashaCareHeaderCard` | Home & section header card | `user`, `building`, `onMenuClick`, `onAudioClick` |
| `BashaCareSyncStatusPill` | Top bar sync status indicator | `pendingSyncCount`, `isSynced` |
| `RepairProgressTracker` | 5-stage repair lifecycle stepper | `currentStatus`, `onStageClick` |
| `BashaCarePhotoAddSection` | Photo attachment grid (max 3/2/2 caps) | `photos`, `onAddPhoto`, `onRemovePhoto`, `maxPhotos` |
| `BillPaymentInfoSheet` | Payment options & verification modal | `bill`, `onSelectBkash`, `onSelectManual`, `onDismiss` |
| `EmptyStateCard` | Standard empty / offline / error state card | `title`, `description`, `icon`, `actionText`, `onActionClick` |
