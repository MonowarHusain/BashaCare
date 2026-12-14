# W0.15 — Cross-Platform Design Mapping & Token Compatibility Audit

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Status:** Verified against `android/design/v2/design-tokens.json`, `android/design/v2/DESIGN.md`, `android/design/v2/font-licenses.md`, `web/tailwind.config.ts`, and `web/src/app/globals.css`.

---

## 1. Compatibility Analysis with Tailwind CSS `3.4.1`

- **Single Theme Architecture Decision:** Keep existing `darkMode: "class"` in `web/tailwind.config.ts` and refactor `web/src/app/globals.css` `:root` / `.dark` custom properties in place—do **not** introduce a second CSS-in-JS framework, Radix/MUI theme wrapper, or competing `v2-*` parallel stylesheets.
- **Opacity Modifier Support:** Because `web/tailwind.config.ts` currently binds hex strings (`"var(--bg)"`), classes like `bg-primary/15` cannot compute alpha channels. Exporting space-separated RGB triplets (`--oe-primary: 20 66 39;`) paired with `rgb(var(--oe-primary) / <alpha-value>)` restores native Tailwind `/10`, `/15`, `/25` opacity modifiers across both Light and Dark themes.
- **Unifying Scale State:** Collapse `PreferencesContext.textScale` (`standard | large`) into `SeniorPreferencesContext.scale` (`normal | large | xlarge`) on a single `localStorage` key (`bashacare_text_scale`) with CSS root scaling mapped cleanly so Resident body (`body-md` = `17px`, `body-lg` = `18px`) meets WCAG 2.2 AA and senior targets without shrinking desktop admin tables unreadably.

---

## 2. Typography Loading Strategy (`Hedvig Letters Sans`, `Lato`, `Spline Sans Mono`, `Noto Sans Bengali`)

- All four fonts are licensed under **SIL OFL 1.1** (`android/design/v2/font-licenses.md`).
- In Next.js `14.2.18`:
  - `next/font/google` (`Hedvig_Letters_Sans`, `Lato`, `Spline_Sans_Mono`, `Noto_Sans_Bengali`) bundles self-hosted font files automatically during `next build` with zero runtime calls to external font CDNs.
  - Fallback chain (`system-ui`, `-apple-system`, `"Segoe UI"`, sans-serif / monospace) ensures `৳` and Bengali glyphs never drop on offline or restricted networks.
- Expose CSS variables `--font-display`, `--font-headline`, `--font-body`, `--font-mono`, and `--font-bengali` in `layout.tsx` and `tailwind.config.ts` (`font-headline`, `font-sans`, `font-mono` with `font-variant-numeric: tabular-nums`).

---

## 3. Shared vs. Platform-Specific UI Boundaries

| Category | Cross-Platform Parity Required | Web-Specific Extension |
|---|---|---|
| **Color & Surfaces** | Exact `design-tokens.json` hex values (`#144227` / `#A1D2AD`, `#FFF8F0` / `#15130E`, `#E2136E` bKash) | Hover/focus-visible ring states for pointer & keyboard users |
| **Geometry & Motion** | `12px` / `16px` / `20px` / `24px` / `9999px` radii; `140ms` / `240ms` motion; `prefers-reduced-motion` | Drawer slide transitions (`240ms cubic-bezier(0.2,0,0,1)`) & top progress loader |
| **Navigation** | Same 5 Resident destinations (`Home`, `Bills`, `Repairs`, `Notices`, `Messages`) in mobile Bottom Bar | Fixed Desktop Left Sidebar (`AppShell`), `CommandPalette` (`⌘K`), `Navbar` unified on auth routes |
| **Components** | `BashaCareCard`, `StatusBadge` (5-stage repair + 3 billing states), `RepairProgressTracker`, `EmptyStateCard` | Responsive desktop tables (`ledger`, `operations`, `members`), slide-over drawers, Print/PDF views |
| **Accessibility & Audio** | `48px` min / `60px` CTA / `72px` Easy View CTA, explicit Stop audio button, no Home OTP leakage | `role="dialog"`, focus trapping, `htmlFor` labels, dynamic `<html lang={lang}>` |
