# 03 — Existing Design System Audit & Gap Analysis

## 1. Executive Summary & Design System Delta
This audit compares BashaCare's current **Native Utilitarian** design implementation (`com.imono.bashacare.ui.theme`) against the approved **Organic Expressive v2.0** design specification (`design/v2/design-tokens.json` and `design/v2/DESIGN.md`).

The current UI relies on cool blue accents, high-contrast white/black surfaces, and system default sans-serif typography. Organic Expressive v2.0 introduces a warm ivory canvas, forest green primary actions, sage containers, restrained peach accents, custom Google typography, and dedicated touch target sizes tailored for senior citizens.

---

## 2. Token Comparison Matrix

### 2.1 Color Palette Gap Analysis

| Token Name | Current Utilitarian Light | Organic Expressive v2.0 Light | Current Utilitarian Dark | Organic Expressive v2.0 Dark | Status / Action Needed |
|---|---|---|---|---|---|
| `primary` | `#0066CC` (Primary Blue) | `#144227` (Forest Green) | `#3B82F6` (Accent Blue) | `#A1D2AD` (Soft Mint) | Replace blue with Forest Green / Mint |
| `on-primary` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | `#07381E` | Update on-primary contrast |
| `primary-container` | `#EFF6FF` (Light Blue) | `#2D5A3D` (Forest Container) | `#1E293B` | `#244D34` | Update container colors |
| `on-primary-container` | `#111827` | `#E8F5EB` | `#F9FAFB` | `#D6F2DC` | Update container text |
| `secondary` | `#374151` | `#2E543B` (Sage Green) | `#D1D5DB` | `#B4D6BC` | Introduce Sage Green |
| `secondary-container` | `#E2E8F0` | `#E4EDE5` | `#1F232B` | `#24382A` | Update secondary container |
| `tertiary` | `#B45309` (Amber) | `#6E3211` (Warm Peach/Brown) | `#FBBF24` | `#F6C2A1` | Introduce Peach/Brown accent |
| `tertiary-container` | `#FFFBEB` | `#FFE4D1` | `#451A03` | `#4F2B16` | Update tertiary container |
| `background` / `surface` | `#FBFBFD` (Cool Gray) | `#FFF8F0` (Warm Ivory) | `#0B0B0D` (Pure OLED) | `#15130E` (Warm Dark) | Migrate canvas to Warm Ivory / Warm Dark |
| `surface-container-lowest` | `#FFFFFF` | `#FFFFFF` (Light Card) | `#16181D` | `#100E09` (Dark Card) | Standardize card surface tones |
| `outline` / border | `#CBD5E1` (1.5dp) | `#6D756D` (Light Outline) | `#2E3440` | `#8B938B` (Dark Outline) | Update outline colors |
| `success` | `#047857` (Emerald) | `#047857` | `#34D399` | `#34D399` | Retain Emerald |
| `warning` | `#B45309` (Amber) | `#B45309` | `#FBBF24` | `#FBBF24` | Retain Amber |
| `error` | `#B91C1C` (Red) | `#B91C1C` | `#F87171` | `#FFB4AB` | Update dark error token |
| `bKash Brand` | `#E2136E` | `#E2136E` (Brand Accent) | `#E2136E` | `#E2136E` | Retain bKash brand color |

---

### 2.2 Typography Gap Analysis

| Token | Current Implementation (`Type.kt`) | Approved Organic Expressive v2.0 | Font Family Requirement |
|---|---|---|---|
| `display-lg` | 34sp / 42sp (System Default) | 36sp / 44sp, 700, -0.5sp spacing | Hedvig Letters Sans / Spline Sans Mono |
| `display-lg-mobile` | N/A (unmapped) | 32sp / 40sp, 700, -0.25sp spacing | Hedvig Letters Sans / Spline Sans Mono |
| `headline-lg` | 28sp / 34sp (System Default) | 26sp / 34sp, 400, -0.25sp spacing | Hedvig Letters Sans |
| `headline-md` | 22sp / 28sp (System Default) | 22sp / 28sp, 400 | Hedvig Letters Sans |
| `title-lg` | 20sp / 26sp (System Default) | 20sp / 28sp, 700 | Lato |
| `title-md` | 18sp / 24sp (System Default) | 18sp / 24sp, 700 | Lato |
| `body-lg` | 17sp / 25sp (System Default) | 18sp / 27sp, 400 | Lato |
| `body-md` | 17sp / 24sp (System Default) | 17sp / 25sp, 400 | Lato |
| `label-lg` | 16sp / 22sp (System Default) | 17sp / 22sp, 700 | Lato |
| `label-md` | 15sp / 20sp (System Default) | 15sp / 20sp, 700 | Lato |
| `label-sm` | 13sp / 18sp (System Default) | 13sp / 18sp, 700 | Lato |
| `mono-tabular` | 22sp / 28sp (`TabularTakaAmount`) | 20sp / 26sp, 700 (`fontFeatureSettings="tnum"`) | Spline Sans Mono |
| `bangla-headline` | N/A (uses system font) | 24sp / 34sp, 700 | Noto Sans Bengali |
| `bangla-body` | N/A (uses system font) | 17sp / 26sp, 400 | Noto Sans Bengali |

---

### 2.3 Geometry, Radius & Touch Targets

| Token | Current Implementation | Approved Organic Expressive v2.0 | Action Required |
|---|---|---|---|
| Card Radius (Standard) | 16dp (`BashaCareCard`) | 20dp (`md` card radius) | Update standard card radius from 16dp to 20dp |
| Large Feature Card | 16dp / variable | 24dp (`lg` card radius) | Update feature cards to 24dp radius |
| Button Radius | 14dp (`BashaCarePrimaryButton`) | 16dp / Full Pill (`full` for payment CTAs) | Update button radius to 16dp / Pill |
| Icon Container Radius | 12dp / variable | 12dp (`sm` container radius) | Standardize icon container radius to 12dp |
| Status Chips & Payment CTAs | Variable | Fully Rounded (`full` / 9999dp) | Standardize chips and payment CTAs to pill shape |
| Primary CTA Height | 56dp (`BashaCarePrimaryButton`) | 60dp (`touch-primary`) | Increase primary CTA height from 56dp to 60dp |
| Easy View Height | 64dp (variable) | 72dp (`touch-easy`) | Increase Easy View CTA height to 72dp |
| Minimum Touch Target | 48dp | 48dp (`touch-min`) | Enforce min 48dp for all interactive elements |
| Page Padding | 16dp | 20dp (`page-margin` / `gutter-lg`) | Update screen page padding from 16dp to 20dp |
| Section Spacing | 16dp / 24dp | 24dp (`section`) | Standardize section spacing to 24dp |
| Accessibility Scaling | 1.8x temporary cap | System scaling up to 200% | Support 200% system font scaling with staged cap removal |

---

## 3. Codebase Anti-Patterns & Hardcoded Items
1. **Hardcoded Colors:** Several screens use hardcoded hex values (e.g., `Color(0xFF0066CC)` for blue accents, `Color(0xFFB91C1C)` for banners) instead of referencing `MaterialTheme.colorScheme` tokens.
2. **Duplicated Pill / Badge Components:** `UtilitarianComponents.kt` defines `UtilitarianPillStyle` while `BashaCareDesignComponents.kt` defines separate badge composables. These must be unified into single semantic status badges.
3. **Typography Discrepancy:** All composables use system default fonts (`FontFamily.Default`). Font family overrides for Hedvig Letters Sans, Lato, Spline Sans Mono, and Noto Sans Bengali must be configured locally in Compose resources without external network dependencies.
