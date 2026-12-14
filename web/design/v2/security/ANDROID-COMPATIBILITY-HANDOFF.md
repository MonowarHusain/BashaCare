# BashaCare — Android Security Compatibility Handoff (`S1.07`)

**Status:** Required before deploying tightened `firebase/firestore.rules` (`S1.03`–`S1.05`) to live Firebase.  
**Scope Note:** Zero Android files were modified during Phase `S1`. Every backend change deployed on Web (`POST/GET /api/tickets/otp`, `POST /api/tickets/close-gate` legacy fallback, Web client scoped queries) preserves 100% compatibility with current Android APK builds until the Android team completes the updates below.

---

## 1. Critical Breaking Risks Before Rules Deployment

If the tightened `firebase/firestore.rules` (from `S1.03`, `S1.04`, `S1.05`) are deployed to Firebase **before** Android updates ship, existing Android clients will hit `PERMISSION_DENIED` on two listeners:

1. **`service_bills` Listener (`AccountingRepository.kt:50-63`):**
   - **Current Android Behavior:** Runs `.collection("service_bills").whereEqualTo("buildingId", buildingId)` unconditionally for all roles, then filters flats in memory.
   - **Under Hardened Rules (`S1.03`):** Firestore rejects unscoped `buildingId`-only `service_bills` queries from `owner` and `tenant` accounts.
   - **Required Android Update:**
     - Pass `role` and normalized `assignedFlats: List<String>` into `observeServiceBills(...)`.
     - If `role in setOf("admin", "manager")`, keep `.whereEqualTo("buildingId", buildingId)`.
     - Otherwise (`owner` / `tenant`), if `assignedFlats.isEmpty()` return empty flow; else query chunked `.whereEqualTo("buildingId", buildingId).whereIn("flatNumber", flatChunk)` (batches of `<= 10`) and merge snapshots.

2. **`tickets` Listener (`TicketRepository.kt:170-189`):**
   - **Current Android Behavior:** Runs `.collection("tickets").whereEqualTo("buildingId", buildingId)` for all roles.
   - **Under Hardened Rules (`S1.04`):** Firestore denies unscoped `tickets` queries for `owner` and `tenant`.
   - **Required Android Update:**
     - Split non-management subscriptions cleanly:
       - Always listen to common tickets: `.whereEqualTo("buildingId", buildingId).whereEqualTo("scope", "common")` (plus legacy `.whereEqualTo("flatId", "COMMON")` if needed).
       - For `owner`: listen to `.whereEqualTo("buildingId", buildingId).whereEqualTo("flatId", flat)` per assigned flat.
       - For `tenant`: resolve `moveInMs = max(membership.tenantMoveInDate, flat.tenantMoveInDate)` first, then listen to `.whereEqualTo("buildingId", buildingId).whereEqualTo("flatId", flat).whereGreaterThanOrEqualTo("createdAt", moveInMs)` (already supported by composite index `(buildingId ASC, flatId ASC, createdAt DESC)` in `firebase/firestore.indexes.json`).

---

## 2. Confirmation Code (`completionOtp`) Migration & Home Privacy

### Backend Contract Available Now
- `POST /api/tickets/otp` (Bearer ID Token + `{ ticketId, buildingId }`): seals a 4-digit OTP into server-only `ticket_secrets/{ticketId}`. Does **not** echo the code in response.
- `GET /api/tickets/otp?ticketId=...` (Bearer ID Token): returns `{ ticketId, completionOtp, source }` (`Cache-Control: no-store`) strictly for `admin`, assigned `owner`, or post-move-in `tenant`. Explicitly returns `403 MANAGER_FORBIDDEN` for `manager`.
- `POST /api/tickets/close-gate`: verifies OTP against `ticket_secrets/{ticketId}` (with a 5-attempt lockout cap, HTTP `429`), falling back automatically to legacy `tickets/{id}.completionOtp` during Android transition.

### Required Android Changes (`TicketRepository.kt`, `SyncWorker.kt`, Screens)
1. **Ticket Creation (`TicketRepository.kt:65-152` & `SyncWorker.kt:29-95`):**
   - When creating tickets while online (or during `SyncWorker.flushPendingTicketCreates` / `CREATE_TICKET` replay), omit `completionOtp` from the Firestore `tickets/{id}` payload (`"otpSealed": true`), and immediately invoke `POST ${BuildConfig.API_BASE_URL}/api/tickets/otp` using the user's Firebase ID token (`Tasks.await(auth.currentUser.getIdToken(false))`).
   - Do **not** alter Room `@Entity` schema versions unnecessarily during migration: simply ignore local entity `completionOtp` on new tickets (`""`) and store `"otpSealed": true` until Room entity cleanup is scheduled.
2. **Completion Verification (`ResidentScreens.kt`, `ManagerScreens.kt`, `SyncWorker.kt:95-109`):**
   - Route manager `COMPLETE_JOB` / OTP verification exclusively through `POST /api/tickets/close-gate` rather than direct client `tickets/{id}` `.update()` + local `ticket.completionOtp` string matching.
   - Surface HTTP `429 OTP_ATTEMPTS_EXCEEDED` cleanly with prompt to request Admin Override.
3. **Home & Notification Privacy (`ResidentScreens.kt`, `AdminFusedHomeScreen.kt`, `MainViewModel.kt`):**
   - Inspect confirmed surfaces (`ResidentScreens.kt:249-251, 390-462`, `AdminFusedHomeScreen.kt:506-532`, `MainViewModel.kt:658-664`).
   - Remove raw `completionOtp` digits, TTS OTP narration, and notification copy from Home/TileHub summary surfaces and system notifications.
   - Replace with `"Repair Ready for Confirmation"` -> deep link into Ticket Detail screen, where `GET /api/tickets/otp?ticketId=...` loads the code on demand for authorized non-manager users.

---

## 3. Payment & Environment Parity (`bKash`)
- Android's `CreateBkashRequest` calls `POST /api/bkash/create`. All server-side `S1.08` environment validations, `amount` integrity checks, and simulator guards apply transparently to Android with zero breaking API payload changes.
- Verify Android `membership.tenantMoveInDate` synchronization mirrors Web (`members` approval + `/flats` save) so Firestore rule `getMembershipEntry(bId).get('tenantMoveInDate', 0)` remains authoritative across both platforms.
