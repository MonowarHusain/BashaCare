# 14 — Resident Home Implementation Contracts & Data Dependencies

## 1. Architectural Overview
The Resident Home dashboard is implemented in `ResidentTileHubScreen` within `app/src/main/java/com/imono/bashacare/ui/screens/ResidentScreens.kt`. It consumes reactive StateFlows from `MainViewModel` and dispatches user actions back to `MainViewModel` or `NavController`.

---

## 2. State & Data Dependencies Matrix

| State Parameter | Data Model | Source StateFlow | Functional Purpose |
|---|---|---|---|
| `user` | `User?` | `viewModel.userDoc` | Resident profile, name, flat memberships, role permissions |
| `activeBuilding` | `Building?` | `viewModel.activeBuilding` | Building title, address, apartment code, selected building ID |
| `activeFlat` | `Flat?` | `viewModel.activeFlat` | Tenant move-in date, flat number |
| `serviceBills` | `List<ServiceBill>` | `viewModel.serviceBills` | Active monthly service bill, due amounts, breakdown, payment status |
| `tickets` | `List<Ticket>` | `viewModel.buildingTickets` | Active repair requests, 5-stage status lifecycle, OTP ready ticket |
| `notices` | `List<Notice>` | `viewModel.buildingNotices` | Building broadcast notices, unread notice count |
| `roleViewMode` | `RoleViewMode` | `viewModel.roleViewMode` | Admin view mode toggle (`RESIDENT` vs `MANAGER`) |
| `pendingSyncCount` | `Int` | `viewModel.pendingSyncCount` | Number of un-flushed offline mutations |
| `currentLanguage` | `Language` | `AppLanguageState.currentLanguage` | English (`EN`) vs Bengali (`BN`) string state |
| `easyModeEnabled` | `Boolean` | `LocalEasyMode.current` | Senior Easy View touch target & typography scaling |

---

## 3. Navigation & Action Callback Contracts

| Callback Name | Signature | Invocation Trigger & Target Route |
|---|---|---|
| `onNavigateToCreateTicket` | `() -> Unit` | "Report Problem" CTA -> `"create_ticket"` |
| `onNavigateToRepairs` | `() -> Unit` | "View All Repairs" CTA -> `"resident_repairs"` (Tab 1) |
| `onNavigateToNotices` | `() -> Unit` | Notice item / "View All Notices" -> `"notices"` |
| `onNavigateToBillsLedger` | `() -> Unit` | "Pay Bill" / "My Bills" -> `"bills_ledger"` (Tab 2) |
| `onNavigateToBilling` | `() -> Unit` | "View Service Charge" -> `"service_billing"` |
| `onNavigateToOperations` | `() -> Unit` | "Operations & Petty Cash" -> `"operations"` |
| `onNavigateToSettings` | `() -> Unit` | Drawer settings item -> `"settings"` (Tab 3) |
| `onNavigateToFeedback` | `() -> Unit` | "Feedback & Chat" tile -> `"feedback_list"` |
| `onNavigateToTab` | `((Int) -> Unit)?` | Scaffold bottom navigation tab switching (0: Home, 1: Repairs, 2: Bills, 3: Account) |
