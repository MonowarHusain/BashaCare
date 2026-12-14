# W0.13 — Responsive Layout Audit

**Phase:** BashaCare Web — Phase W0 (Cross-Platform UI Migration Audit)
**Target Breakpoints Evaluated:** `320px`, `390px` (Mobile), `768px` (Tablet), `1024px` (Laptop / `lg`), `1440px`, `1920px` (Desktop).
**Status:** Verified via CSS/layout inspection across `web/src/app/**`, `web/src/components/**`, and Tailwind `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`) breakpoints.

---

## 1. Breakpoint-by-Breakpoint Findings

### 1.1 Mobile (`320px` & `390px`)
1. **Tables Without Card Fallbacks (`billing`, `TicketsView`, `ledger`, `operations`, `members`, `flats`):** Every primary list renders `<div className="overflow-x-auto"><table className="w-full text-xs ...">`, forcing older Residents on `320px`–`390px` phones to horizontally scroll multi-column `12px` data tables to reach `Pay with bKash` or repair actions.
2. **Wrapping Sticky Header (`AppShell.tsx` lines 440–567):** The sticky top bar packs `Menu`, Page Title, `A- | A | A+`, `Easy View`, `বাংলা / EN`, `Light / Dark`, and page `headerActions` using `flex-wrap`, consuming ~110px–136px vertically on `320px` screens.
3. **Viewport-Locked Feedback Split Container (`feedback/page.tsx:596`):** Uses `h-[calc(100vh-148px)] min-h-[540px]`. When the soft mobile keyboard opens inside the chat composer or when the header wraps past `148px`, `calc(100vh-148px)` can misalign or clip cleanly visible composer space on short phones.
4. **Sidebar & Drawer Widths (`AppShell.tsx`, `TicketDrawer.tsx`):** Mobile drawer is `w-[272px]` (`320px - 272px = 48px` backdrop on 320px phones — tight but functional). Slide-over drawers use `w-full sm:max-w-[440px..520px]`, spanning full width on mobile cleanly, except `<html[data-text-scale="xlarge"]>` (`130%`) inflates header/button text so single-line action clusters risk overflowing `320px`.

### 1.2 Tablet (`768px`, `md`) & Laptop (`1024px`, `lg`)
1. **Navigation Cliff at `1024px`:** `AppShell.tsx` keeps the mobile hamburger menu all the way up to `1023px`, then switches abruptly to a fixed `248px` left sidebar at `1024px` (`lg`).
2. **Command Palette Button Hidden Below `1280px`:** Top bar `Search ⌘K` trigger uses `hidden xl:inline-flex` (`AppShell.tsx:537`), making `Cmd+K` undiscoverable by touch/mouse on `768px` tablet and `1024px` laptop screens.
3. **Two-Column Split Pane at `1024px` (`feedback/page.tsx`):** `lg:col-span-5` + `lg:col-span-7` inside `1024px - 248px = 776px` leaves ~300px for thread list and ~440px for chat pane — compact, especially at `130%` `xlarge` text scale.
4. **Grid Breakpoints (`max-w-7xl`):** Summary grids (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`) scale comfortably at `768px` (2 cols) and `1024px+` (4 cols).

### 1.3 Wide Desktop (`1440px` & `1920px`)
1. **Centered Main Container (`AppShell.tsx:570`):** `max-w-7xl` (`1280px`) caps content nicely inside `1920px - 248px = 1672px`, preventing stretched 1920px lines of prose while allowing wide ledger/billing tables room to breathe.
2. **Oversized `12px` Table Density:** Financial figures in `ledger/page.tsx` and `billing/page.tsx` use `text-xs` (`12px`) inside `max-w-7xl`, underutilizing desktop space compared to `15px–17px` readable financial figures.

---

## 2. Role-Specific Responsive Strategies (For `W3`–`W11`)

Do **not** simply stretch Android 390px single-column phone layouts onto `1440px` desktops, and do **not** force `320px` phones to scroll `900px` desktop accounting tables:

| Role | Mobile (`320px–767px`) Strategy | Tablet (`768px–1023px`) Strategy | Desktop (`1024px–1920px`) Strategy |
|---|---|---|---|
| **Resident (`owner` / `tenant`)** | Fixed 5-item Bottom Nav (`Home`, `Repairs`, `Bills`, `Notices`, `Messages`), single-column stacked cards (`20px–24px`), card-based Bills & Repairs (zero `<table` scroll), `60px`/`72px` full-width CTAs, compact header moving scale controls into a single `"Display / Easy"` sheet or Settings | 2-column action grid & bill summary cards, rail/top drawer navigation, visible `Search` button | Left sidebar (`256px`), centered max-width reading flow (`max-w-5xl` on Resident views so prose & bill cards never stretch painfully across 1920px), side-by-side summary + quick actions |
| **Manager** | Hamburger / persistent quick filter bar, stacked mobile repair & cash-verify queue cards, full-screen TicketDrawer (`w-full`) | 2-column Ops/Queue summary + slide-over `TicketDrawer` (`480px–520px`) | Fixed sidebar (`256px`), visible `⌘K` search at `md+`, desktop filterable queue table alongside `TicketDrawer`, split-pane `/feedback` inbox |
| **Admin** | Mobile alert summary cards + responsive card list for urgent approvals & bill verification | Compact sidebar/drawer + 2-col financial KPI cards (`CommitteeCashflowCard`) | Full `max-w-7xl` multi-column KPI strip, structured desktop accounting tables in `/ledger`, `/billing`, `/operations`, `/members` with `>= 14px–16px` tabular numerals & export toolbar |
