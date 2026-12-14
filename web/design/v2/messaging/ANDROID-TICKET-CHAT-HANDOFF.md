# Android Integration Handoff — Shared Ticket Conversation System (`F1-W` → `F1-A`)

**Status:** Backend, Firestore Security Rules, and Web UI (`F1-W`) Complete & Validated  
**Target Platform:** Android (`android/`) Jetpack Compose + Kotlin + Room + Firebase Auth/Firestore  
**Shared Backend Base URL:** Existing `BuildConfig.API_BASE_URL` (Next.js App Router on Vercel)

---

## 1. Firestore Collections & Document Schemas

Ticket conversations extend the existing top-level `feedback_threads/{threadId}` collection and `messages/{messageId}` subcollection cleanly—**zero separate collections or new Firestore composite indexes are required**.

### 1.1 Deterministic Thread Document ID
- **Ticket-linked conversation:** `threadId = "ticket_${ticketId}"` (enforces strictly one thread per repair ticket).
- **Legacy / General feedback thread:** Random Firestore document ID (`conversationType: "general"` or absent).

### 1.2 Parent Thread Schema (`feedback_threads/{threadId}`)
All numeric timestamps are stored as **epoch milliseconds (`Long` in Kotlin / `number` in TypeScript)** so existing `getLong(...)` calls in Android `FeedbackRepository.kt` remain 100% compatible without deserialization crashes.

| Field | Kotlin Type | Description |
|---|---|---|
| `id` | `String` | `"ticket_${ticketId}"` |
| `conversationType` | `String` | `"ticket"` (or `"general"` for general threads) |
| `buildingId` | `String` | Authoritative `ticket.buildingId` |
| `ticketId` | `String?` | Linked `tickets/{ticketId}` document ID |
| `ticketTitle` | `String?` | Repair title snapshot (`ticket.title`) |
| `ticketStatus` | `String?` | Ticket lifecycle snapshot (`"open"` .. `"completed"`) |
| `ticketScope` | `String?` | `"flat"` or `"common"` |
| `ticketCreatedAt` | `Long?` | Repair ticket `createdAt` (epoch ms; used for tenant move-in cutoff) |
| `flatNumber` | `String` | Uppercase flat (`"2A"`) or `"COMMON"` |
| `residentUid` | `String?` | Authoritative flat owner/tenant UID, or `null` if manager-created common ticket |
| `residentName` | `String?` | Authoritative resident display name |
| `participantUids` | `List<String>` | Approved resident UIDs permitted on this ticket (`[residentUid]`, excludes other residents on `common` tickets) |
| `createdByUid` | `String` | `residentUid ?: ticket.createdBy` |
| `createdByName` | `String` | Display name |
| `createdByRole` | `String` | `"admin" \| "manager" \| "owner" \| "tenant"` |
| `category` | `String` | `"repair_ticket"` (or general categories `future_issue`, `feedback`, `billing`, `general`) |
| `subject` | `String` | Ticket title |
| `status` | `String` | Thread resolution (`"open"` \| `"resolved"`) — **NEVER** modifies `tickets/{ticketId}.status` or `isLocked` |
| `lastMessage` | `String` | Latest message preview (max 180 chars) |
| `lastMessageAt` | `Long` | Epoch ms of latest activity |
| `lastSenderUid` | `String` | Sender Firebase UID of latest message |
| `lastSenderRole` | `String` | Sender role of latest message |
| `unreadByAdmin` | `Boolean` | Legacy fallback boolean |
| `unreadByResident` | `Boolean` | Legacy fallback boolean |
| `readAtByUid` | `Map<String, Long>` | **Per-UID last read epoch ms** (`{ [uid]: epochMs }`) so Manager reading does not clear Admin's badge |
| `createdAt` | `Long` | Epoch ms |
| `updatedAt` | `Long` | Epoch ms |
| `serverCreatedAt` | `Timestamp?` | Optional Firestore server timestamp audit field |

### 1.3 Message Subcollection Schema (`feedback_threads/{threadId}/messages/{messageId}`)
- **Document ID (`messageId`):** Client-generated deterministic UUID / idempotency token matching `/^[A-Za-z0-9_-]{8,96}$/` (e.g. `msg_${System.currentTimeMillis()}_${uuid14}`).
- **Fields:**
  - `id`: `String` (same as doc ID)
  - `clientMessageId`: `String` (idempotency deduplication key)
  - `senderUid`: `String`
  - `senderName`: `String`
  - `senderRole`: `String` (`"admin" | "manager" | "owner" | "tenant"`)
  - `text`: `String` (`1..2000` trimmed characters)
  - `createdAt`: `Long` (epoch ms)
  - `serverCreatedAt`: `Timestamp?` (server audit field)

---

## 2. Backend HTTP Endpoints (Shared with Web)

All endpoints require:
`Authorization: Bearer <FirebaseIdToken>` (`FirebaseAuth.getInstance().currentUser?.getIdToken(false)`)

### 2.1 Initialize / Fetch Thread Metadata
`POST /api/tickets/conversation`
- **Request:**
  ```json
  { "ticketId": "tk_rt_2a_work" }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "created": false,
    "thread": {
      "id": "ticket_tk_rt_2a_work",
      "conversationType": "ticket",
      "buildingId": "bldg_1",
      "ticketId": "tk_rt_2a_work",
      "ticketTitle": "Kitchen sink tap leak",
      "ticketStatus": "work_done",
      "ticketScope": "flat",
      "ticketCreatedAt": 1765400000000,
      "flatNumber": "2A",
      "participantUids": ["owner_uid_2a"],
      "status": "open",
      "lastMessageAt": 1765401000000,
      "readAtByUid": { "owner_uid_2a": 1765401000000 }
    }
  }
  ```

### 2.2 Send Idempotent Ticket Message
`POST /api/tickets/conversation/message`
- **Behavior:** Atomically calls `ensureTicketConversationThread()`, checks authorization, deduplicates by `messages/{clientMessageId}`, writes append-only message, reopens `"resolved"` thread if sent by resident, updates `lastMessage`, `lastSenderUid`, and `readAtByUid[callerUid]`.
- **Request:**
  ```json
  {
    "ticketId": "tk_rt_2a_work",
    "text": "Water is still dripping under the counter.",
    "clientMessageId": "msg_1765401200000_a1b2c3d4e5"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "threadId": "ticket_tk_rt_2a_work",
    "messageId": "msg_1765401200000_a1b2c3d4e5",
    "deduplicated": false,
    "message": {
      "id": "msg_1765401200000_a1b2c3d4e5",
      "clientMessageId": "msg_1765401200000_a1b2c3d4e5",
      "threadId": "ticket_tk_rt_2a_work",
      "senderUid": "owner_uid_2a",
      "senderName": "Rafiqul Alam",
      "senderRole": "owner",
      "text": "Water is still dripping under the counter.",
      "createdAt": 1765401200321,
      "localStatus": "sent"
    }
  }
  ```

### 2.3 Mark Conversation Read (Per-User Isolated)
`POST /api/tickets/conversation/read`
- **Request:** `{ "ticketId": "tk_rt_2a_work" }`
- **Response (`200 OK`):** `{ "threadId": "ticket_tk_rt_2a_work", "readAt": 1765401250000 }`

### 2.4 Error Codes
- `400`: `INVALID_JSON`, `INVALID_TICKET_ID`, `EMPTY_MESSAGE`, `MESSAGE_TOO_LONG` (`> 2000` chars)
- `401`: `MISSING_AUTH_TOKEN`, `EMPTY_AUTH_TOKEN`, `INVALID_AUTH_TOKEN`
- `403`: `FORBIDDEN_NOT_APPROVED`, `FORBIDDEN_COMMON_CONVERSATION`, `FORBIDDEN_CROSS_FLAT_CONVERSATION`, `FORBIDDEN_PRE_MOVE_IN`
- `404`: `TICKET_NOT_FOUND`

---

## 3. Firestore Rules & Scoped Subscriptions on Android

1. **Thread List Subscriptions (`FeedbackRepository.kt`):**
   - **Manager / Admin:** `where("buildingId", "==", bId)`
   - **Owner / Tenant:** Merge two scoped snapshot listeners cleanly (using existing single/two-field Firestore indexes):
     1. `where("buildingId", "==", bId).where("createdByUid", "==", uid)`
     2. `where("buildingId", "==", bId).where("participantUids", "array-contains", uid)` (covers proxy-created flat tickets raised by Management for Flat 2A!)
   - **Local Defense-in-Depth Filter:** For `conversationType == "ticket"`: if `role == "tenant"`, ignore threads where `ticketCreatedAt > 0 && moveInDate > 0 && ticketCreatedAt < moveInDate`; for non-common tickets verify assigned `flatId`/`flatIds` match `flatNumber`.

2. **Parent-Before-Child Listener Rule (Critical):**
   - Because Firestore `messages` rules check `exists(/feedback_threads/ticket_${ticketId})`, **DO NOT** attach a snapshot listener to `feedback_threads/ticket_${ticketId}/messages` until the parent thread document `ticket_${ticketId}` exists (either observed via `doc("feedback_threads/ticket_${ticketId}").addSnapshotListener` or after `POST /api/tickets/conversation/message` succeeds).
   - `firebase/firestore.rules` permits `allow get` when `hasUserDoc() && resource == null` so clients can safely observe a not-yet-created thread document with zero `PERMISSION_DENIED` race errors.

3. **Message Pagination Query:**
   - Query `feedback_threads/{threadId}/messages` using `.orderBy("createdAt", Query.Direction.DESCENDING).limit(pageSize + 1)` (default `50`), reversing in Kotlin for chronological UI display and offering `"Load earlier messages"` when `docs.size > pageSize`.

4. **Per-User Unread Calculation (`isThreadUnreadForUser`):**
   ```kotlin
   fun isThreadUnreadForUser(thread: FeedbackThread, uid: String, isManagement: Boolean): Boolean {
     if (thread.lastMessageAt <= 0L) return false
     if (!thread.lastSenderUid.isNullOrBlank() && thread.lastSenderUid == uid) return false
     val myReadAt = thread.readAtByUid?.get(uid)
     return if (myReadAt != null && myReadAt > 0L) {
       thread.lastMessageAt > myReadAt
     } else {
       if (isManagement) thread.unreadByAdmin else thread.unreadByResident
     }
   }
   ```

5. **Offline Queue, Failed-Send Recovery & Work-Done Entry Point:**
   - Persist outgoing optimistic messages locally in Room / ViewModel with a stable `clientMessageId` before calling `POST /api/tickets/conversation/message`.
   - On network failure, mark local item `FAILED` and show `"Message failed — Try again"`. Retrying MUST reuse the exact same `clientMessageId` so server/Firestore deduplicates cleanly.
   - In Android Ticket Detail `"Work Done"` card, add `"Problem resolved — View confirmation code"` vs `"Problem is not fixed"` opening `FeedbackChatScreen(ticketId)` directly with prefilled composer text, **strictly without altering `tickets/{id}.status`, `isLocked`, OTP, or financial ledger docs**.
   - **Privacy Rule:** Any future FCM push notification payload MUST contain only redacted generic alert copy (e.g. `"New update on repair #BC-1042"`) and NEVER expose `completionOtp` codes or confidential message text on lock screens.
