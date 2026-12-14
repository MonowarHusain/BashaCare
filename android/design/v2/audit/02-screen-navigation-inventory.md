# 02 — Screen and Navigation Inventory

## 1. Application Navigation Architecture
- **Navigation Engine:** Jetpack Navigation Compose (`NavHost` in `MainActivity.kt`).
- **NavController State:** `rememberNavController()`.
- **Top-level Tab Navigation:** Managed via `navigateToTab(tabIndex)` helper which handles start destination popping (`popUpTo(findStartDestination().id)`), `launchSingleTop = true`, and state saving/restoring (`saveState = true`, `restoreState = true`).
  - **Tab 0 (Home):** `resident_home` or `manager_home` (determined by `RoleViewMode` & user membership role).
  - **Tab 1 (Repairs):** `resident_repairs` or `manager_repairs`.
  - **Tab 2 (Billing):** `bills_ledger`.
  - **Tab 3 (Settings):** `settings`.

## 2. Inventory of Screens & Navigation Routes

| Route | Composable Function | File Path | Role Access & Navigation Guards | Arguments |
|---|---|---|---|---|
| `login` | `LoginScreen` | `ui/screens/AuthScreens.kt` | Unauthenticated users | None |
| `register` | `RegisterScreen` | `ui/screens/AuthScreens.kt` | Unauthenticated users | None |
| `verify_email` | `VerifyEmailScreen` | `ui/screens/AuthScreens.kt` | Unverified email users | None |
| `onboarding` | `OnboardingScreen` | `ui/screens/OnboardingScreens.kt` | Verified users without active building membership | None |
| `complete_profile` | `CompleteProfileScreen` | `ui/screens/CompleteProfileScreen.kt` | Users requiring initial password change | None |
| `pending_approval` | `PendingApprovalScreen` | `ui/screens/OnboardingScreens.kt` | Users with pending building membership approval | None |
| `resident_home` | `ResidentTileHubScreen` / `AdminFusedHomeScreen` | `ui/screens/ResidentScreens.kt` / `AdminFusedHomeScreen.kt` | Resident / Tenant / Owner / Admin in Resident mode | None |
| `manager_home` | `ManagerTileHubScreen` / `AdminFusedHomeScreen` | `ui/screens/ManagerScreens.kt` / `AdminFusedHomeScreen.kt` | Manager / Admin in Manager mode | None |
| `resident_repairs` | `ResidentRepairsScreen` | `ui/screens/ResidentScreens.kt` | Resident role | None |
| `manager_repairs` | `ManagerRepairsScreen` | `ui/screens/ManagerScreens.kt` | Manager / Admin role | None |
| `member_requests` | `MemberRequestsScreen` | `ui/screens/ManagerScreens.kt` | Manager / Admin role | None |
| `notices` | `NoticesScreen` | `ui/screens/ResidentScreens.kt` | All authenticated building members | None |
| `bills_ledger` | `BillsLedgerScreen` | `ui/screens/BillsLedgerScreen.kt` | All authenticated building members | None |
| `service_billing` | `ServiceBillingScreen` | `ui/screens/ServiceBillingScreen.kt` | Manager / Admin role | None |
| `operations` | `OperationsScreen` | `ui/screens/OperationsScreen.kt` | Manager / Admin role | None |
| `settings` | `SettingsScreen` | `ui/screens/AccountTabScreen.kt` | All authenticated users | None |
| `create_ticket` | `CreateTicketScreen` | `ui/screens/ResidentScreens.kt` | Resident role | None |
| `log_proxy_ticket` | `LogProxyTicketScreen` | `ui/screens/ManagerScreens.kt` | Manager / Admin logging on behalf of resident | None |
| `ticket_detail/{ticketId}` | `TicketDetailResidentScreen` | `ui/screens/ResidentScreens.kt` | Ticket owner / Manager / Admin | `ticketId`: String |
| `complete_job/{ticketId}` | `CompleteJobScreen` | `ui/screens/ManagerScreens.kt` | Manager / Admin / Assigned Mistri | `ticketId`: String |
| `receipt/{ticketId}` | `ReceiptScreen` | `ui/screens/ReceiptScreen.kt` | Ticket owner / Manager / Admin | `ticketId`: String |
| `feedback_list` | `FeedbackListScreen` | `ui/screens/FeedbackScreens.kt` | All authenticated building members | None |
| `feedback_chat/{threadId}` | `FeedbackChatScreen` | `ui/screens/FeedbackScreens.kt` | Resident & Manager in thread | `threadId`: String |

## 3. Sub-Screen Navigation Overlays (Admin & Dialogs)
- **Admin Sub-Screens:** Managed via StateFlow `activeAdminSubScreen` in `MainViewModel`:
  - `AdminSubScreen.ResidentsDirectory` -> `ResidentsDirectoryScreen` (`ui/screens/AdminManagementScreens.kt`)
  - `AdminSubScreen.BuildingSettings` -> `BuildingSettingsScreen` (`ui/screens/AdminManagementScreens.kt`)
- **Modal Sheets & Dialogs:**
  - `BillPaymentInfoSheet` (bKash & manual payment options)
  - `ContactsBottomSheet` (Emergency contacts)
  - `OperationsSheets` (Petty cash log & operation details)
  - `ServiceBillingSheets` (Bill creation wizard)

## 4. Navigation Guards & Role Mode Switching
- **Authentication Guard:** If `firebaseUser == null`, `NavHost` starts at `"login"`.
- **Email Verification Guard:** If `!isVerified`, `NavHost` forces `"verify_email"`.
- **Must Change Password Guard:** If `userDoc.mustChangePassword == true`, `LaunchedEffect` forces navigation to `"complete_profile"`.
- **Building & Approval Guard:** If user has no memberships, routes to `"onboarding"`. If membership status is not `"approved"`, routes to `"pending_approval"`.
- **Role Mode Guard (`RoleViewMode`):** Admins can toggle between `RoleViewMode.RESIDENT` and `RoleViewMode.MANAGER`. Route updates dynamically between `resident_home` and `manager_home`.
