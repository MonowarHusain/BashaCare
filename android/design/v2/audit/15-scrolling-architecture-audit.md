# 15 — Unified Scrolling Architecture Audit

## 1. Architectural Mandate
**ONLY THE BOTTOM NAVIGATION BAR REMAINS FIXED.**

To deliver an unconstrained, readable viewport for senior residents, every page component—including top bars, building headers, summary stat cards, category filter strips, and primary action CTAs—must scroll naturally with screen content.

---

## 2. Layout Structure Audit Matrix

| Screen Destination | Current Layout Structure | Unified Target Composition | Scroll Container Model |
|---|---|---|---|
| **Resident Home** | `Scaffold` with fixed `HomeHeaderCard` topBar + internal `Column.verticalScroll` | Single scrollable hierarchy containing header, bill feature card, action tiles, repair preview, notices | Single `Column.verticalScroll` handling top status bar & bottom nav insets |
| **My Repairs (`ResidentRepairsScreen`)** | `Scaffold` with fixed `SubScreenTopBar` + fixed Stat Cards + `LazyColumn` for tickets | Unified `LazyColumn`: Item 1: Header, Item 2: Stat cards, Item 3: Filter strip, Item 4: Report CTA, Items: Tickets | Single `LazyColumn` containing all page elements as items |
| **Bills & Ledger (`BillsLedgerScreen`)** | `Scaffold` with fixed `SubScreenTopBar` + fixed Cashflow Card + `LazyColumn` for records | Unified `LazyColumn`: Item 1: Header, Item 2: Cashflow card, Item 3: Filter strip, Items: Ledger items | Single `LazyColumn` containing all financial elements as items |
| **Building Notices (`NoticesScreen`)** | `Scaffold` with fixed `SubScreenTopBar` + `LazyColumn` for notices | Single `LazyColumn`: Item 1: Header, Items: Notice items | Single `LazyColumn` |
| **Messages / Feedback (`FeedbackListScreen`)** | `Scaffold` with fixed `SubScreenTopBar` + `LazyColumn` for chat threads | Single `LazyColumn`: Item 1: Header, Items: Chat threads | Single `LazyColumn` |
| **Settings / Account (`AccountTabScreen`)** | `Scaffold` with fixed `SubScreenTopBar` + internal `Column.verticalScroll` | Single `Column.verticalScroll` handling top status bar & bottom nav insets | Single `Column.verticalScroll` |
