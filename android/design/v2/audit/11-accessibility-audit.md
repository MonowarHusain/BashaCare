# 11 — Accessibility and Localization Audit

## 1. Senior-Focused Accessibility Requirements
BashaCare's primary target demographic includes senior citizens in Bangladesh. The Organic Expressive redesign enforces senior accessibility standards:

### 1.1 Touch Target Geometry
- **Minimum Interactive Target:** 48dp (`touch-min`).
- **Primary Solid Action CTAs:** 60dp (`touch-primary`).
- **Senior Easy View CTAs:** 72dp (`touch-easy`).

---

### 1.2 Font Scaling & Dynamic Density Guard
- **Font Scaling Options (`AppThemeState`):**
  - `NORMAL` (1.0x)
  - `LARGE` (1.15x)
  - `EXTRA_LARGE` (1.3x)
- **Density Wrapper (`LocalDensity`):** Caps system font scaling at a maximum scale of `1.8f` to prevent line wrapping distortion and layout overflow on small devices.
- **Base Body Text:** 17sp–18sp (`body-md` / `body-lg`).

---

### 1.3 Easy View Mode (`LocalEasyMode`)
- Managed via StateFlow `easyModeEnabled`.
- When enabled:
  - Increases button heights to 72dp.
  - Hides secondary decorative icons.
  - Simplifies financial breakdown cards into clear high-contrast summary text.

---

## 2. Bilingual Localization & Typography
- **Languages Supported:** English (`EN`) and Bengali (`BN`).
- **String Architecture:** Centralized in `com.imono.bashacare.ui.i18n.Strings.kt` (1,346 lines).
- **Bangla Typography:** Noto Sans Bengali local font fallback for high legibility of Bengali script.

---

## 3. TalkBack Semantics & Audio Assistance
- **Multi-Modal Status Indicators:** All status badges (e.g., `Paid`, `Overdue`, `In Progress`) combine text label + vector icon + high-contrast color container (satisfying WCAG AA non-text contrast).
- **TalkBack Semantics:** All interactive cards and custom buttons use explicit Compose `Modifier.semantics { role = Role.Button }` and detailed `contentDescription` properties.
- **Text-to-Speech Engine (`SpeechHelper.kt`):**
  - On-device Google TTS integration supporting English (`en-US`) and Bengali (`bn-BD`).
  - Reads home summaries, bill totals, and notice announcements.
  - **Privacy Rule:** Prohibits reading 4-digit repair completion codes or passwords aloud.
