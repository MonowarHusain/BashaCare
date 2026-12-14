# BashaCare Organic Expressive v2.0 — Compose Component Catalog & API Contracts

## 1. Executive Summary
This document defines the component architecture and API contracts for BashaCare's reusable Compose component library (`com.imono.bashacare.ui.components`).

To prevent UI code duplication and preserve backwards compatibility with existing application screens, Phase 2 upgrades existing composables in-place within `BashaCareDesignComponents.kt` and associated component files rather than creating parallel V2 component files.

---

## 2. Shared Geometry & Accessibility Token Specs

- **Icon Container Radius:** 12dp (`RoundedCornerShape(12.dp)`)
- **Standard Button Radius:** 16dp (`RoundedCornerShape(16.dp)`)
- **Standard Card Radius:** 20dp (`RoundedCornerShape(20.dp)`)
- **Large Feature Card Radius:** 24dp (`RoundedCornerShape(24.dp)`)
- **Status Chip & Payment CTA Radius:** Fully Rounded (`CircleShape` / `RoundedCornerShape(9999.dp)`)
- **Interactive Touch Target Minimum:** 48dp (`touchMin`)
- **Primary CTA Action Minimum Height:** 60dp (`touchPrimary`)
- **Senior Easy View CTA Minimum Height:** 72dp (`touchEasy`)

---

## 3. Reusable Component Catalog & API Contracts

### 3.1 Cards & Containers (`BashaCareCard`, `BashaCareFeatureCard`)
- **File:** `ui/components/BashaCareDesignComponents.kt`
- **Existing Usage:** Used across Resident Home, Repairs, Billing, Notices, and Settings.
- **Contract:**
  - `BashaCareCard`: Standard card with 20dp radius, 1.5dp outline border, 0dp elevation, and `surfaceContainerLowest` background.
  - `BashaCareFeatureCard`: Large feature card with 24dp radius for prominent dashboard banners.
- **Parameters:** `modifier`, `onClick` (optional), `borderColor`, `containerColor`, `padding`, `shape`, `content`.

### 3.2 Primary Action Buttons (`BashaCarePrimaryButton`)
- **File:** `ui/components/BashaCareDesignComponents.kt`
- **Existing Usage:** Main call-to-action on forms, payment initiation, and ticket reporting.
- **Contract:**
  - Minimum height: 60dp (Standard) / 72dp (Easy View).
  - Shape: 16dp corner radius.
  - Colors: Forest Green (`#144227` light / `#A1D2AD` dark).
- **Parameters:** `text`, `onClick`, `modifier`, `icon`, `enabled`, `isLoading`, `containerColor`, `contentColor`.

### 3.3 Secondary & Destructive Buttons (`BashaCareSecondaryButton`, `BashaCareDestructiveButton`)
- **File:** `ui/components/BashaCareDesignComponents.kt`
- **Existing Usage:** Cancel, Back, Filter options, and Delete/Reject actions.
- **Contract:**
  - Outlined or soft tonal surface, 60dp minimum height, 16dp corner radius.
  - Destructive actions use `#B91C1C` light / `#FFB4AB` dark with clear readable text.
- **Parameters:** `text`, `onClick`, `modifier`, `icon`, `enabled`, `isLoading`.

### 3.4 Signature bKash Payment Button (`BashaCareBkashButton`)
- **File:** `ui/components/BashaCareDesignComponents.kt`
- **Existing Usage:** Payment modal sheet and bill summary card.
- **Contract:**
  - Fully rounded pill shape (`CircleShape`).
  - Signature brand color `#E2136E` (bKash Pink) with white text.
  - Displays formatted amount in tabular numerals (`Spline Sans Mono`).
- **Parameters:** `amount`, `onClick`, `modifier`, `enabled`, `isLoading`, `isSandbox`.

### 3.5 Dashboard Action Tiles (`BashaCareActionTile`)
- **File:** `ui/components/BashaCareDesignComponents.kt`
- **Existing Usage:** Resident & Manager Tile Hub dashboards.
- **Contract:**
  - 20dp card container, 12dp icon container, title, supporting subtitle, badge count.
  - Supports Standard 2-column grid and Easy View 1-column layout.
- **Parameters:** `title`, `subtitle`, `icon`, `iconTint`, `badgeCount`, `onClick`, `modifier`.

### 3.6 Semantic Status Badges (`BashaCareStatusBadge`)
- **File:** `ui/components/BashaCareDesignComponents.kt`
- **Existing Usage:** Ticket status pills, Bill payment status, Sync status.
- **Contract:**
  - Fully rounded pill shape (`CircleShape`).
  - Multi-modal: Text label + Vector Icon + High-contrast background (WCAG AA).
  - Categories: `Verified` / `Paid`, `Pending` / `Due`, `Urgent` / `Overdue` / `Error`, `Open` / `In Progress` / `Info`, `Offline` / `Syncing`.
- **Parameters:** `statusText`, `statusType`, `icon`, `modifier`.

### 3.7 Repair Progress Tracker (`RepairProgressTracker`)
- **File:** `ui/components/RepairProgressTracker.kt`
- **Existing Usage:** Active repair card on Resident Home and Ticket Details.
- **Contract:**
  - 5-stage lifecycle stepper (`Open` -> `Approved` -> `Working` -> `Work Done` -> `Closed`).
  - Labeled stages with accessible icons and step progress bar.
- **Parameters:** `currentStatus`, `modifier`.

### 3.8 Financial Display Components (`BashaCareFinancialRow`, `BashaCareTakaAmount`)
- **File:** `ui/components/BashaCareDesignComponents.kt`
- **Existing Usage:** Bills ledger, receipt sheet, financial itemization.
- **Contract:**
  - Formatted tabular numerals (`Spline Sans Mono` `tnum`) with Taka symbol (`৳`).
  - Clear label and amount alignment avoiding text clipping at large font sizes.
- **Parameters:** `label`, `amount`, `isTotal`, `amountColor`, `modifier`.

### 3.9 Offline & Synchronization Indicators (`BashaCareSyncStatusPill`, `BashaCareOfflineBanner`)
- **File:** `ui/components/BashaCareDesignComponents.kt`
- **Existing Usage:** Top bar header, ticket submission confirmation, bills ledger.
- **Contract:**
  - Dynamic sync pill: Emerald (`CheckCircle`, "Saved & Synced") vs Amber (`CloudUpload`, "Pending Offline Sync (X)").
  - Stale offline cache banner for billing and notices.
- **Parameters:** `pendingSyncCount`, `isSynced`, `modifier`.

### 3.10 Loading & Skeleton States (`BashaCareLoadingCard`, `BashaCareButtonProgress`)
- **File:** `ui/components/BashaCareLoadingComponents.kt`
- **Existing Usage:** Initial screen load, form submission.
- **Contract:**
  - Restrained tonal skeleton card indicators without distracting shimmer animations.
- **Parameters:** `modifier`.

### 3.11 Empty & Recoverable Error States (`EmptyStateCard`)
- **File:** `ui/components/EmptyStateCard.kt`
- **Existing Usage:** Empty ticket lists, empty bills, network retry screens.
- **Contract:**
  - Standardized empty card with explicit vector icon, title, description, and optional retry CTA.
- **Parameters:** `icon`, `title`, `description`, `actionText`, `onActionClick`, `modifier`.

### 3.12 Confirmation Dialogs (`BashaCareConfirmDialog`)
- **File:** `ui/components/BashaCareDesignComponents.kt`
- **Existing Usage:** Repair closure confirmation, payment authorization, notice posting.
- **Contract:**
  - 24dp rounded dialog container, explicit title, readable description, 60dp action buttons.
- **Parameters:** `title`, `description`, `confirmText`, `dismissText`, `onConfirm`, `onDismiss`, `isDestructive`, `modifier`.

### 3.13 Audio Assistance Controls (`BashaCareAudioButton`)
- **File:** `ui/components/BashaCareDesignComponents.kt`
- **Existing Usage:** Header audio summary playback, notice speech, ticket code speech.
- **Contract:**
  - Labeled "Read Summary" / "Stop" button with `VolumeUp` / `Stop` icons.
- **Parameters:** `isSpeaking`, `onAudioClick`, `modifier`.

### 3.14 Shared Photo Attachment Grid (`BashaCarePhotoAddSection`)
- **File:** `ui/components/BashaCarePhotoComponents.kt`
- **Existing Usage:** Ticket creation, proof of work, receipt attachment.
- **Contract:**
  - Attachment grid enforcing max photo caps (3/2/2), photo preview thumbnails, and source picker sheet.
- **Parameters:** `photos`, `onAddPhoto`, `onRemovePhoto`, `maxPhotos`, `modifier`.

### 3.15 Navigation Components (`AppTopBar`, `AppBottomBar`, `AppNavigationDrawer`)
- **Files:** `ui/components/AppTopBar.kt`, `AppBottomBar.kt`, `AppNavigationDrawer.kt`
- **Existing Usage:** Main application scaffold navigation.
- **Contract:**
  - Standardized Warm Ivory / Warm Dark containers, 60dp navigation tab items, and accessible badge counts.
- **Parameters:** `selectedTab`, `onTabSelected`, `openRepairsCount`, `unreadNoticesCount`.
