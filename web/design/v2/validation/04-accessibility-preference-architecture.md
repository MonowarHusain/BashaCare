# W0.1.04 — Unified Accessibility & Localization Preference Architecture

**Phase:** W0.1 — Security Boundary Verification and UI Migration Readiness
**Scope:** Architecture specification resolving state conflicts between `PreferencesContext` and `SeniorPreferencesContext` while preserving 100% of existing stored user preferences (`W1` implementation target; zero code changes in W0.1).

---

## 1. Audited Conflict Root Cause

| Dimension | `PreferencesContext.tsx` | `SeniorPreferencesContext.tsx` | Observed Defect |
|---|---|---|---|
| Storage Key (`localStorage`) | `"bashacare_text_scale"` (`THEME_KEY`, `LANG_KEY` also here) | `"bashacare_text_scale"` (`SCALE_STORAGE_KEY`) + `"bashacare_easy_mode"` | **Direct Key Collision** on `"bashacare_text_scale"` |
| Allowed Scale Values | `"standard" \| "large"` | `"normal" \| "large" \| "xlarge"` | `"standard"` vs `"normal"` mismatch; `PreferencesContext` ignores `"xlarge"` |
| DOM Mutation Strategy | `classList.toggle("text-scale-large")` + `dark` class | `data-text-scale` + `data-easy-mode` attributes + `text-scale-large` class | Dual effects write to `document.documentElement`; header scale (`xlarge`) vs `/settings` scale (`standard \| large`) drift out of sync |
| Current Consumer Split | `settings/page.tsx` calls `usePreferences().textScale` | `AppShell.tsx`, `Navbar.tsx`, `AppleHealthSummary.tsx`, `ledger/page.tsx` call `useSeniorPreferences()` | Changing scale in `/settings` never updates React state in `AppShell`/`Navbar`, and `AppShell` `"A+"` (`xlarge`) shows as `"Standard"` in `/settings` |
| Hydration & Screen Readers | Mount-only `useEffect`; does not set `<html lang>` | Mount-only `useEffect` | Dark theme and text scale flash on initial paint; `<html lang="en">` stays English even when `"bn"` is active |

---

## 2. Proposed Single Source-of-Truth Architecture (`W1`)

Consolidate all client display & accessibility state into a single provider (`PreferencesProvider`), retaining `useSeniorPreferences()` and `useI18n()` as thin backwards-compatible hooks backed by that single context so zero existing consumer call sites break.

### 2.1 Canonical State Shape & Storage Migration

| Field | Canonical Values | `localStorage` Key | Legacy Compatibility Read Mapping |
|---|---|---|---|
| `theme` | `"light" \| "dark"` | `"bashacare_theme"` | Unchanged (`"dark"` -> dark class, else light) |
| `lang` | `"en" \| "bn"` | `"bashacare_lang"` | Unchanged + syncs `document.documentElement.lang = lang` |
| `scale` | `"normal" \| "large" \| "xlarge"` | `"bashacare_text_scale"` | Reads `"standard"` or `"normal"` -> `"normal"`; `"large"` -> `"large"`; `"xlarge"` -> `"xlarge"` |
| `easyMode` | `boolean` (`"true" \| "false"`) | `"bashacare_easy_mode"` | Unchanged |

### 2.2 DOM & Pre-Hydration Synchronization

1. **Single DOM Sync Function:** Sync `dark` class, `document.documentElement.lang`, `data-text-scale`, and `data-easy-mode` in one helper (retaining `.text-scale-large` only if needed for legacy selectors, with `globals.css` driving `html[data-text-scale]` cleanly).
2. **Pre-Hydration `<script>` in `layout.tsx`:** Execute a minimal synchronous `<script>` before first paint reading the 4 keys (`bashacare_theme`, `bashacare_lang`, `bashacare_text_scale` normalizing `"standard"` -> `"normal"`, `bashacare_easy_mode`) so users with saved Dark Mode, Bangla, `Large`/`XLarge` text, or Easy View experience zero theme or font-size flash on reload.
3. **Backwards-Compatible Hook Facades (`W1`–`W10` Smooth Transition):**
   - `usePreferences()` keeps `theme`, `lang`, `setTheme`, `toggleTheme`, `setLang`, `toggleLang`, exposes `scale`, `easyMode`, `setScale`, `setEasyMode`, `toggleEasyMode`, and maps legacy `textScale` (`scale === "normal" ? "standard" : scale`) & `setTextScale(val)` (`"standard"` -> `"normal"`).
   - `useSeniorPreferences()` delegates directly to `usePreferences()`, allowing `SeniorPreferencesProvider` in `layout.tsx` to become a thin pass-through or be safely removed in `W1` without breaking any import.
   - `settings/page.tsx` can subsequently upgrade to support `Normal` (`A-`), `Large` (`A`), and `Extra Large` (`A+`) plus `Easy View` cleanly in `W10`.
