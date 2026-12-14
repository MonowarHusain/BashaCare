# W0.05 — Navigation and Workspace Shell Audit

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Status:** Verified against `AppShell.tsx`, `Navbar.tsx`, `CommandPalette.tsx`, `TopNavigationLoader.tsx`, and portal route consumers.

---

## 1. Shell Split Across Routes

BashaCare Web renders two distinct chrome shells:
1. **`AppShell.tsx`** (`src/components/AppShell.tsx`, 581 lines) — Wraps all **10** authenticated portal pages (`/dashboard`, `/tickets`, `/billing`, `/operations`, `/notices`, `/feedback`, `/flats`, `/ledger`, `/members`, `/settings`).
2. **`Navbar.tsx`** (`src/components/Navbar.tsx`, 502 lines) — Wraps all **6** public / onboarding routes (`/`, `/login`, `/register`, `/verify-email`, `/complete-profile`, `/onboarding`).

`/bkash-sandbox-checkout` and `/bkash-return` render standalone minimal cards without either shell.

---

## 2. `AppShell.tsx` Navigation & Workspace Controls

### 2.1 Desktop Left Sidebar (`lg:w-[248px]`, Fixed `inset-y-0`)
- **Building Switcher Dropdown (`switcherRef`):** Displays `activeMembership.buildingName` + `apartmentCode`, copies code to clipboard (`navigator.clipboard.writeText`), switches between approved `profile.memberships`, and provides `+ Join or Register` (`/onboarding?mode=new`).
- **Role-Scoped Destinations (`navItems`, 7–10 items depending on role):**
  - Always visible: `Home` (`/dashboard`), `Tickets` (`/tickets` — active count badge), `Bills` (`/billing` — unpaid/submitted count badge), `Operations` (`/operations`), `Notices` (`/notices` — unread badge), `Feedback & Chat` (`/feedback` — unread thread count), `Settings` (`/settings`).
  - Hidden for `tenant`: `Flats` (`/flats`), `Ledger` (`/ledger`).
  - Visible only for `isManagerOrAdmin`: `Members` (`/members` — pending join requests badge).
- **Bottom User Card:** Initials badge, fullName, `ROLE • Flat(s)` mono subtitle, `Sign Out` button (`py-1.5` — below 48px minimum), and `pb-9` bottom clearance above `<IMonoAttribution compact />`.

### 2.2 Mobile Navigation (`< lg`, < 1024px)
- Renders a slide-out overlay drawer triggered by a `Menu` button in the top sticky header.
- **Gap Identified:** Unlike the Android Stitch 5-tab bottom navigation (`Home`, `Bills`, `Repairs`, `Notices`, `Messages` in Easy View / Standard View), Mobile Web currently has **no bottom navigation bar** — seniors on 390px viewports must open the top-left hamburger drawer for every screen transition. Furthermore, the sticky top header holds **5 control groups** (`Menu` + title, `A- / A / A+` segmented pill, `Easy View`, `Search` on `xl+`, `বাংলা / EN`, `Light / Dark`) that wrap onto 2–3 rows on narrow `320px–390px` screens.

### 2.3 Top Header Accessibility & Utility Controls
- Contains `headerActions` slot, `A- / A / A+` scale selector (`100%` / `115%` / `130%`), `Easy View` toggle, `Search` (`⌘K` on `xl` screens only — inaccessible via click on `< 1280px` except keyboard shortcut!), `বাংলা / EN` language button, and `Light / Dark` toggle.
- Note: Uses `min-h-[44px]` rather than the v2.0 `48px` target minimum.

### 2.4 Global Overlays & Keyboard Shortcuts
- **`CommandPalette.tsx`:** Triggered globally via `Cmd+K` / `Ctrl+K` (`Escape`, `ArrowUp`, `ArrowDown`, `Enter`). Searches up to 5–8 visible tickets, role-gated Quick Actions (`+ New Repair Ticket`, `Generate Bills`, `Log Diesel Refill`, `Invite Member`, `Send NRB Monthly Digest`, `Toggle Theme`, `Switch Language`), and all role-allowed Pages (`/feedback` included).
- **`CreateTicketModal.tsx` & `TicketDrawer.tsx`:** Mounted globally inside `AppShell.tsx` and controlled via `WorkspaceDataContext` (`openCreateTicketModal`, `openTicketDrawer`). Deep-linking from `CommandPalette` or `DashboardView` works seamlessly across all portal routes.
- **Global Notifications (`ToastProvider.tsx`):** Bottom-right toast stack (`z-[100]`, 4s auto-dismiss).
- **`TopNavigationLoader.tsx`:** Intercepts internal link clicks and programmatic `triggerRouteLoading()` calls to display a fixed top `3px` progress bar.

---

## 3. Recommended Responsive Navigation Strategy (Phase W3)

1. **Senior Residents (`owner` / `tenant`):**
   - **Mobile (`< lg`):** Introduce a fixed 5-destination bottom navigation bar (`Home`, `Repairs`, `Bills`, `Notices`, `Messages`) with `>= 60px` touch height, icon + short label (`Home`/`হোম`), active `#E4EDE5`/`#24382A` Sage indicator pill, plus `"More"` / drawer access to `Flats`, `Operations`, `Ledger`, and `Settings` so Android and Mobile Web feel unified.
   - **Desktop (`>= lg`):** Keep the fixed sidebar (`256px`–`272px` Warm Ivory / Warm Dark) with `>= 48px`–`56px` nav items, `A- / A / A+` and `Easy View` streamlined cleanly into a top utility cluster or header sheet on mobile so the header stays single-row on `390px`.
2. **Manager & Admin:**
   - Keep full left sidebar (`<= 10` grouped items: *Core*, *Finance & Operations*, *Administration*) with visible `⌘K` search trigger on `md+` tablet/desktop viewports (`min-h-[48px]`).
3. **`Navbar.tsx` Harmonization:** Upgrade `Navbar.tsx` on `/login`, `/register`, `/onboarding` to consume the exact same semantic CSS variables as `AppShell.tsx` and add `dark:` variants + `>= 48px` touch targets.
