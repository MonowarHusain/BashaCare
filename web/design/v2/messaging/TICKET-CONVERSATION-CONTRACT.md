# BashaCare — Shared Ticket Conversation Architecture & Contract (`F1-W.01`)

**Phase:** `F1-W` — Shared Ticket Conversation System  
**Audience:** Web (`web/`) & Android (`android/` Phase `F1-A`)  
**Status:** Authoritative Shared Contract (`firebase/firestore.rules` + `/api/tickets/conversation/**`)

---

## 1. Existing Architecture Audit Findings

| Inspected File | Observed Pattern | Architectural Implication |
|---|---|---|
| `firebase/firestore.rules` (lines 611–683) | `feedback_threads/{threadId}` + `messages/{messageId}` subcollection; random doc IDs; `createdByUid == request.auth.uid`; general categories `["future_issue", "feedback", "billing", "general"]` | Safe to extend `feedback_threads` + `messages` rather than duplicating a second chat backend, provided `conversationType` distinguishes `"ticket"` vs. `"general"` and ticket participant rules are enforced server-side & in Firestore rules |
| `web/src/types/feedback.ts` & `android/.../FeedbackModels.kt` | `FeedbackThread` & `FeedbackMessage` expect numeric epoch ms `Long`/`number` (`getLong("lastMessageAt")`, `getLong("createdAt")`) | Existing Android builds call `getLong("...")` directly before falling back cleanly; therefore canonical timestamps MUST store integer epoch ms alongside an optional `serverTimestamp` audit field (`serverCreatedAt`) |
| `web/src/app/feedback/page.tsx` & `AppShell.tsx` + Android `FeedbackRepository.kt` | Non-management queries use `where("buildingId", "==", bId), where("createdByUid", "==", uid)` (`unreadByAdmin` / `unreadByResident` single booleans) | 1) Keeping `createdByUid` aligned with the resolved resident participant allows existing queries to discover ticket threads cleanly with zero index breakage; 2) Single `unreadByAdmin` boolean leaks read clears across Manager & Admin, requiring per-user `readAtByUid` tracking |
| `CreateTicketModal.tsx` & Android `TicketRepository.kt` | Tickets record `createdBy` (and optional proxy flat resident on `flats/{bId}_{flatId}` / `users.memberships`) | Proxy tickets raised by Manager/Admin for a flat require server/rule resolution of the flat's authorized resident (`owner` or post-move-in `tenant`), while `scope == "common"` tickets MUST remain private to creator + management |

---

## 2. Canonical Shared Data Model (`feedback_threads/{threadId}`)

### 2.1 Thread Uniqueness & Document ID
- **Ticket-linked conversation:** Deterministic document ID **`ticket_${ticketId}`** inside `feedback_threads`. Guarantee: zero duplicate threads per repair ticket under concurrent Web/Android creation.
- **General feedback thread:** Existing auto-generated IDs preserved unchanged (`conversationType: "general"` when written by new clients, or omitted on legacy threads).

### 2.2 Thread Document Schema
| Field | Type | Ticket Thread Value | General Thread Value |
|---|---|---|---|
| `id` | `string` | `"ticket_${ticketId}"` | Firestore auto-ID |
| `conversationType` | `"ticket" \| "general"` | `"ticket"` | `"general"` (optional legacy) |
| `buildingId` | `string` | `ticket.buildingId` | Active `buildingId` |
| `ticketId` | `string \| null` | `ticket.id` | `null` |
| `ticketTitle` | `string \| null` | `ticket.title` | `null` |
| `ticketStatus` | `string \| null` | Snapshot of `ticket.status` (`"open"`..`"closed"`) | `null` |
| `ticketScope` | `"flat" \| "common" \| null` | `"common"` or `"flat"` | `null` |
| `ticketCreatedAt` | `number \| null` | `ticket.createdAt` (epoch ms) | `null` |
| `flatNumber` | `string` | `ticket.flatId` (`"4B"` or `"COMMON"`) | Resident flat or `"General"` |
| `residentUid` | `string \| null` | Authoritative resident UID (`owner`/`tenant`), or `null` if manager-created common ticket | `createdByUid` |
| `residentName` | `string \| null` | Resolved resident display name | `createdByName` |
| `participantUids` | `string[]` | Authorized resident UID(s) (non-management participants; excludes arbitrary building residents on common tickets) | `[createdByUid]` |
| `createdByUid` | `string` | `residentUid \|\| ticket.createdBy` (indexed for resident query compatibility) | Creator UID |
| `createdByName` | `string` | Authoritative display name | Creator display name |
| `createdByRole` | `"owner" \| "tenant" \| "admin" \| "manager"` | Authoritative building role | Authoritative building role |
| `category` | `FeedbackCategory` | `"repair_ticket"` | `"future_issue" \| "feedback" \| "billing" \| "general"` |
| `subject` | `string` | `ticket.title` | User subject |
| `status` | `"open" \| "resolved"` | Conversation resolution state (NEVER changes `tickets/{ticketId}.status` or `isLocked`) | `"open" \| "resolved"` |
| `lastMessage` | `string` | Preview of latest message (truncated cleanly; never reveals OTPs) | Preview text |
| `lastMessageAt` | `number` | Epoch ms of latest message / thread open | Epoch ms |
| `lastSenderUid` | `string` | UID of last message sender | UID of last message sender |
| `lastSenderRole` | `string` | Normalized role of last message sender | Role string |
| `unreadByAdmin` | `boolean` | Management-level fallback flag (`true` on resident send) | Same |
| `unreadByResident` | `boolean` | Resident-level fallback flag (`true` on management send) | Same |
| `readAtByUid` | `Record<string, number>` | Per-UID last read epoch ms (`{ [uid]: epochMs }`) so one manager reading never clears Admin's unread state | Same |
| `createdAt` | `number` | Server epoch ms | Epoch ms |
| `updatedAt` | `number` | Server epoch ms | Epoch ms |

### 2.3 Message Subcollection (`feedback_threads/{threadId}/messages/{messageId}`)
- `messageId`: Client-generated idempotent UUID (`clientMessageId`, e.g., `crypto.randomUUID()`), preventing duplicate insertion when retrying failed network writes.
- Fields: `id`, `clientMessageId`, `senderUid`, `senderName`, `senderRole` (`admin | manager | owner | tenant`, server-verified on API routes & UID-checked in Firestore rules), `text` (1–2000 chars), `createdAt` (`number` epoch ms), `serverCreatedAt` (`Timestamp` serverTimestamp).
- Messages are strictly append-only (`allow update, delete: if false`).

---

## 3. Shared Backend Endpoints (`web/src/app/api/tickets/conversation/**`)

1. **`POST /api/tickets/conversation`** — Retrieves or atomically initializes `feedback_threads/ticket_${ticketId}` inside an Admin SDK transaction, resolving proxy flat ownership (`flats/{bId}_{flatId}` + `users.memberships.${bId}`) and rejecting unauthorized common-area or pre-move-in tenant callers (`403`).
2. **`POST /api/tickets/conversation/message`** — Validates caller membership & ticket conversation participation, idempotently writes `messages/{clientMessageId}`, updates parent thread metadata + per-user `readAtByUid[senderUid]`, and stamps server timestamps.
3. **`POST /api/tickets/conversation/read`** — Updates ONLY `readAtByUid.${callerUid} = now` (and `unreadByResident = false` when called by resident; management reads do not clobber other managers/admins' `readAtByUid`).

---

## 4. Ordering, Pagination, Unread & Release Gating

- **Ordering & Pagination:** Client listeners subscribe to `feedback_threads/ticket_${ticketId}/messages` with `.orderBy("createdAt", "desc").limit(pageSize)` (default `50`, incrementing or cursor-loading older history), reversing cleanly in memory for chronological top-to-bottom chat display.
- **Unread Computation:** Unread for `uid` when `lastMessageAt > 0 && lastSenderUid !== uid` AND `(readAtByUid[uid] ? lastMessageAt > readAtByUid[uid] : fallbackRoleFlag)`.
- **Push & Notifications:** BashaCare currently operates in-app live Firestore listeners without an active FCM server push dispatcher (`F1-W` delivers real-time in-app unread badges and thread state without paid services; optional FCM push notification payload MUST contain only generic alert text with zero message text or OTP codes).
- **Production Safety Gate (`isTicketConversationsEnabled`):** Enabled in development/staging (`NODE_ENV !== "production"` or `NEXT_PUBLIC_ENABLE_TICKET_CHAT === "true"`), keeping production `main` auto-deploys gated until coordinated `firestore.rules` deployment.

## Notifications & Privacy Boundaries
- Web Phase `F1-W` does NOT subscribe to web push notifications; unread counts are delivered strictly in-app via scoped Firestore listeners (`AppShell` sidebar badge, `TicketsView` per-ticket unread indicator, `TicketDrawer` conversation card, and `/feedback` inbox).
- Per-user read timestamps (`readAtByUid[callerUid]`) ensure that an Admin or Manager opening a thread clears only their own unread badge without clearing peer management badges.
- Future cross-platform push notifications (e.g., Android `F1-A` FCM) MUST NEVER expose repair `completionOtp` codes, cost overrides, or sensitive private text in lock-screen payloads (send only redacted generic ticket alerts).
