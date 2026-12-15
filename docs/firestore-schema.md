# BashaCare Cloud Firestore Schema Specification

**Firebase Project:** `bashacare-2f65e`  
**Extraction Method:** Hybrid — bounded read-only Firebase Admin SDK inspection (`<= 15` documents per top-level collection, `<= 5` subcollection probes, zero scalar values or PII exported) cross-checked against [firestore.rules](file:///Users/monowarhusain/Development/BashaCare/firebase/firestore.rules), [firestore.indexes.json](file:///Users/monowarhusain/Development/BashaCare/firebase/firestore.indexes.json), TypeScript models ([accounting.ts](file:///Users/monowarhusain/Development/BashaCare/web/src/types/accounting.ts), [documents.ts](file:///Users/monowarhusain/Development/BashaCare/web/src/types/documents.ts), [feedback.ts](file:///Users/monowarhusain/Development/BashaCare/web/src/types/feedback.ts), [exportUtils.ts](file:///Users/monowarhusain/Development/BashaCare/web/src/lib/exportUtils.ts)), Next.js server APIs, and Android Kotlin models.  
**Companion Machine Schema:** [docs/firestore-schema.json](file:///Users/monowarhusain/Development/BashaCare/docs/firestore-schema.json)

---

## 1. Collection Inventory & Status Overview

- **Live Observed Top-Level Collections (11):** `users`, `usernames`, `buildings`, `join_requests`, `flats`, `tickets`, `ticket_secrets`, `service_bills`, `bkash_payment_sessions`, `notices`, `sms_otp_rate_limits`
- **Code / Rules / Index-Defined Collections & Subcollections (Unpopulated in Live Sample, 13+1 legacy):**
  - **Subcollections:** `tickets/{ticketId}/audit_logs`, `feedback_threads/{threadId}/messages`
  - **Server-Only Collections (Admin SDK):** `issued_documents`, `sms_otp_challenges`, `sms_otps` (legacy), `digest_logs`, `invitations`
  - **RBAC Client/Server Feature Collections:** `feedback_threads`, `building_expenses`, `maintenance_schedules`, `memberships`, `adjustment_notes`, `routine_logs`
  - **Index-Only Legacy Collection:** `bills` (superseded by `service_bills`; blocked by default catch-all deny)

---

## 2. Live-Sampled Collections

### 2.1 `users/{uid}` *(Sampled: 15 docs)*
- **Access Rules:** Self read or same-building approved member read (`pending` readable by building `admin`/`manager`). Safe self-profile/onboarding updates and bounded committee membership updates; `delete: false`.
- **Logical References:** `uid` -> Firebase Auth UID; `activeBuildingId` -> `buildings/{buildingId}`; `invitedBy` -> `users/{uid}`; `memberships.<buildingId>.buildingId` -> `buildings/{buildingId}`.
- **Fields:**
  - Core: `uid` (`string`), `fullName` (`string`), `username` (`string`), `email` (`string`), `phone` (`string`), `emailVerified` (`boolean`), `activeBuildingId` (`string`), `role` (`string`), `flatId` (`string`)
  - Lifecycle/Optional: `authMethod` (`string`), `authProvider` (`string`), `invitedBy` (`string`), `isFoundingOwner` (`boolean`, code-defined), `mustChangePassword` (`boolean`), `profileCompleted` (`boolean`), `createdAt` (`number | timestamp`), `updatedAt` (`number | timestamp`)
  - Nested Map `memberships.<buildingId>` (`map`): `buildingId` (`string`), `apartmentCode` (`string`), `buildingName` (`string`), `role` (`admin|manager|owner|tenant`), `flatId` (`string`), `flatIds` (`array<string>`, optional), `status` (`pending|approved|rejected`), `isFoundingOwner` (`boolean`), `tenantMoveInDate` (`number`, code-defined optional), `joinedAt` (`number`), `approvedAt` (`number | null`)

### 2.2 `usernames/{username}` *(Sampled: 15 docs)*
- **Access Rules:** `get: true`, `list: false`, immutable after `create` matching `request.auth.uid`.
- **Fields:** `username` (`string`, optional), `email` (`string`), `uid` (`string` -> `users/{uid}`), `createdAt` (`number`, optional).

### 2.3 `buildings/{buildingId}` *(Sampled: 1 doc)*
- **Access Rules:** Authenticated `read` (for apartment code lookup); `createdBy` or building `admin` `update`; `delete: false`.
- **Composite Index:** `(apartmentCode ASC, createdAt DESC)`.
- **Fields:**
  - Live Observed: `id` (`string`), `name` (`string`), `address` (`string`), `apartmentCode` (`string`), `createdBy` (`string` -> `users/{uid}`), `createdByName` (`string`), `majorRepairThreshold` (`number`), `pettyCashCap` (`number`), `createdAt` (`number`), `updatedAt` (`number`)
  - Code-Defined Optional Fields (absent in single sampled doc): `buildingId` (`string`), `managerPhone` (`string`), `monthlyServiceCharge` (`number`), `paymentDueDay` (`number`), `bkashNumber` (`string`), `paymentInstructions` (`string`), `activeNotice` (`string`), `commonFundBalance` (`number`), `pettyCashBalance` (`number`), `documentBranding` (`map`: `buildingNameOverride`, `buildingAddress`, `committeeName`, `contactPhone`, `contactEmail`, `logoUrl`, `signatoryName`, `signatoryTitle`, `documentPrefix`, `updatedAt`, `updatedByUid`, `updatedByName`)

### 2.4 `join_requests/{requestId}` *(Sampled: 6 docs)*
- **Access Rules:** Self `uid` or building `admin`/`manager` read; resident/admin/manager create (`owner`/`tenant` gated); admin/manager/self-pending update; self/admin delete.
- **Composite Index:** `(buildingId ASC, status ASC, createdAt DESC)`.
- **Fields:** `id` (`string`), `buildingId` (`string` -> `buildings/{buildingId}`), `buildingName` (`string`), `apartmentCode` (`string`), `uid` (`string` -> `users/{uid}`), `fullName` (`string`), `username` (`string`), `email` (`string`), `phone` (`string`), `flatId` (`string`), `role` (`string`), `status` (`string`), `tenantMoveInDate` (`number`), `reviewedBy` (`string` -> `users/{uid}`, optional), `reviewedAt` (`number`, optional), `createdAt` (`number`).

### 2.5 `flats/{buildingId}_{flatId}` *(Sampled: 14 docs)*
- **Access Rules:** Approved building member read; `manager`/`admin` create & update; `admin`-only delete.
- **Composite Index:** `(buildingId ASC, flatId ASC)`.
- **Fields:** `id` (`string`), `docId` (`string`), `buildingId` (`string` -> `buildings/{buildingId}`), `flatId` (`string`), `flatNumber` (`string`), `ownerId` (`string` -> `users/{uid}`), `ownerUid` (`string`, code alias), `ownerName` (`string`), `ownerPhone` (`string`), `activeTenantId` (`string` -> `users/{uid}`), `tenantUid` (`string`, code alias), `tenantName` (`string | null`), `tenantPhone` (`string | null`), `tenantMoveInDate` (`number`), `createdAt` (`number`, optional), `updatedAt` (`number`).

### 2.6 `tickets/{ticketId}` *(Sampled: 15 docs)*
- **Access Rules:** Role/flat/move-in-scoped read (`canReadTicket`). Create enforces `pettyCashCost <= 500`, photo array limits (`issue <= 3`), `isLocked != true`, `otpVerified != true`. Locked (`isLocked == true`) or finalized (`closed`/`completed`) tickets cannot be modified by clients; `receiptVerification*` audit fields are protected from client tampering.
- **Composite Indexes (4):** `(buildingId, createdAt DESC)`, `(buildingId, status, createdAt DESC)`, `(buildingId, paidFrom, completedAt DESC)`, `(buildingId, flatId, createdAt DESC)`.
- **Fields:**
  - Identity & Routing: `id` (`string`, optional), `buildingId` (`string` -> `buildings/{buildingId}`), `flatId` (`string`), `scope` (`flat|common`), `isInterFlat` (`boolean`), `title` (`string`), `description` (`string`), `category` (`string`), `preferredSlot` (`string`), `status` (`string`)
  - Costs & Vendor: `vendorName` (`string`), `vendorPhone` (`string`), `estimatedCost` (`number`, optional), `partsCost` (`number`), `laborCost` (`number`), `mozuriCost` (`number`, legacy/web alias), `pettyCashCost` (`number`), `totalCost` (`number`), `paidFrom` (`string`), `chargedTo` (`string`)
  - Overrides & Lock: `isEmergencyOverride` (`boolean`), `emergencyReason` (`string`), `emergencyAudited` (`boolean`, code-defined), `reviewedBy` (`string`), `auditedBy` (`string`, code-defined), `isLocked` (`boolean`), `closureMethod` (`string`), `overrideReason` (`string`, code-defined), `waiveReceipt` (`boolean`, code-defined), `workDoneAt` (`number`), `workDoneBy` (`string`), `closedAt` (`number`), `closedBy` (`string`), `completedAt` (`number | null`)
  - Media & Receipts: `issuePhotoUrls` (`array<string>`), `photoUrls` (`array<string>`, legacy alias), `proofPhotoUrls` (`array<string>`), `receiptPhotoUrls` (`array<string>`), `receiptPhotoUrl` (`string`), `allReceiptPhotoUrls` (`array`, Android Kotlin POJO getter), `receiptUploadedAt` (`number | null`), `receiptVerificationStatus` (`string`), `receiptVerificationNote` (`string`), `receiptVerifiedByUid` (`string`), `receiptVerifiedByName` (`string`), `receiptVerifiedAt` (`number | null`)
  - OTP State: `completionOtp` (`string`, observed on legacy docs; new/sealed tickets omit and use `ticket_secrets`), `otpSealed` (`boolean`, code-defined), `otpVerified` (`boolean`), `otpVerifiedAt` (`number | null`)
  - Metadata: `createdBy` (`string` -> `users/{uid}`), `createdAt` (`number`), `updatedAt` (`number`)
- **Subcollection `tickets/{ticketId}/audit_logs/{logId}`** *(code-defined, unpopulated in sample)*: Append-only (`read`, `create` for approved building members; `update`, `delete: false`); fields `id`, `action`, `actorUid`, `actorName`, `actorRole`, `note`, `createdAt`.

### 2.7 `ticket_secrets/{ticketId}` *(Sampled: 1 doc)*
- **Access Rules:** Strictly Admin SDK only (`allow read, write: if false`). Never readable by Managers or clients directly.
- **Fields:** `ticketId` (`string` -> `tickets/{ticketId}`), `buildingId` (`string`), `flatId` (`string`), `completionOtp` (`string`, sensitive server-only), `otpHash` (`string`, SHA-256), `attempts` (`number`), `maxAttempts` (`number`), `createdBy` (`string` -> `users/{uid}`), `createdAt` (`number`), `updatedAt` (`number`).

### 2.8 `service_bills/{buildingId}_{monthKey}_{flatNumber}` *(Sampled: 8 docs)*
- **Access Rules:** Own-flat resident or manager/admin read; manager/admin create; residents may only submit TrxID (`status == 'submitted'`) without altering `totalDue` or `baseCharge`; admin delete while unpaid.
- **Composite Index:** `(buildingId ASC, monthKey ASC)`.
- **Fields:** `id` (`string`), `buildingId` (`string` -> `buildings/{buildingId}`), `monthKey` (`string`), `flatNumber` (`string`), `baseCharge` (`number`), `wasaShare` (`number`), `generatorShare` (`number`), `otherCharge` (`number`), `isVacant` (`boolean`), `vacantDiscountPercent` (`number`), `totalDue` (`number`), `status` (`string`), `paymentMethod` (`string`), `trxId` (`string`), `paidByUid` (`string` -> `users/{uid}`), `paidByName` (`string`), `submittedAt` (`number`), `verifiedByUid` (`string` -> `users/{uid}`), `verifiedByName` (`string`), `verifiedAt` (`number`), `receiptNumber` (`string`), `createdAt` (`number`); optional code fields: `isSandbox` (`boolean`), `bkashEnvironment` (`string`), `paymentEnvironment` (`string`).

### 2.9 `bkash_payment_sessions/{paymentID}` *(Sampled: 7 docs)*
- **Access Rules:** Admin SDK only (blocked by default catch-all deny rule `allow read, write: if false`).
- **Fields:** `paymentID` (`string`), `billId` (`string` -> `service_bills/{billId}`), `buildingId` (`string`), `buildingName` (`string`), `flatNumber` (`string`), `monthKey` (`string`), `amount` (`number`), `uid` (`string` -> `users/{uid}`), `payerName` (`string`), `source` (`web|android`), `merchantInvoiceNumber` (`string`), `mode` (`string`), `status` (`string`), `callbackURL` (`string`), `callbackStatus` (`string`), `callbackErrorCode` (`string`), `callbackErrorMessage` (`string`), `errorMessage` (`string`), `failedStep` (`string`), `createdAt` (`number`), `updatedAt` (`number`); optional code settlement fields: `trxID`, `paymentExecuteTime`, `transactionStatus`, `isSandbox` (`boolean`), `executedAt` (`number`).

### 2.10 `notices/{noticeId}` *(Sampled: 7 docs)*
- **Access Rules:** Approved building member read; manager/admin create/update; admin-only delete.
- **Fields:** `id` (`string`), `buildingId` (`string` -> `buildings/{buildingId}`), `title` (`string`), `body` (`string`), `category` (`string`, optional), `priority` (`string`, optional), `createdBy` (`string` -> `users/{uid}`), `createdByName` (`string`, code-defined optional), `createdAt` (`number`).

### 2.11 `sms_otp_rate_limits/{phone}` *(Sampled: 1 doc)*
- **Access Rules:** Strictly Admin SDK only (`allow read, write: if false`).
- **Fields:** `phone` (`string`), `lastSentAt` (`number`), `dailyCount` (`number`), `windowStartAt` (`number`), `updatedAt` (`number`).

---

## 3. Code-, Rules- & Index-Defined Collections (Unpopulated in Live Sample)

| Collection Path | Source & Enforcement | Key Fields & Logical References |
|---|---|---|
| `feedback_threads/{threadId}` | `firestore.rules` (L762–822), `types/feedback.ts`, `ticketConversationServer.ts`, `FeedbackRepository.kt` | `id`, `buildingId`, `conversationType` (`general\|ticket`), `ticketId` (`tickets/{id}`), `ticketTitle`, `ticketStatus`, `ticketScope`, `ticketCreatedAt`, `flatNumber`, `residentUid`, `residentName`, `participantUids` (`array<string>`), `createdByUid`, `createdByName`, `createdByRole`, `category`, `subject`, `status` (`open\|resolved`), `lastMessage`, `lastMessageAt`, `lastSenderUid`, `lastSenderRole`, `unreadByAdmin`, `unreadByResident`, `readAtByUid` (`map<uid, number>` — self-only key updates enforced by rules), `createdAt`, `updatedAt`. |
| `feedback_threads/{threadId}/messages/{messageId}` | `firestore.rules` (L824–831), `types/feedback.ts` | Append-only subcollection (`update`, `delete: false`). Fields: `id`, `clientMessageId` (idempotent dedup key), `threadId`, `senderUid` (`== auth.uid`), `senderName`, `senderRole`, `text`, `createdAt`. |
| `building_expenses/{expenseId}` | `firestore.rules` (L560), `firestore.indexes.json` (`(buildingId, monthKey)`), `types/accounting.ts` | Read restricted to `admin`/`manager`/`owner` (**tenants blocked**). Fields: `id`, `buildingId`, `monthKey`, `type`, `title`, `amount`, `date`, `dieselLiters`, `generatorHours`, `pumpOrVendor`, `staffRole`, `notes`, `loggedByUid`, `loggedByName`, `createdAt`. |
| `maintenance_schedules/{scheduleId}` | `firestore.rules` (L568), `types/accounting.ts` | Fields: `id`, `buildingId`, `title`, `category`, `intervalMonths`, `lastCompletedAt`, `nextDueAt`, `vendorName`, `vendorPhone`, `notes`, `updatedAt`. |
| `digest_logs/{logId}` | `firestore.rules` (L574), `/api/send-monthly-digest` | Admin read only; server write only. Fields: `id`, `buildingId`, `monthKey`, `recipientCount`, `sentByUid`, `sentByName`, `sentAt`, `summary` (`map`). |
| `memberships/{membershipId}` | `firestore.rules` (L580), `firestore.indexes.json` (2 indexes) | Self or approved member read; admin-only write. Indexed on `(buildingId, phone)` and `(buildingId, userId)`. Fields: `buildingId`, `userId`, `uid`, `phone`, `role`, `status`. |
| `invitations/{inviteId}` | `firestore.rules` (L592), `firestore.indexes.json` (`(phone, status)`), `/api/invite-member` | Manager/admin read; Admin SDK write only. Fields: `id`, `buildingId`, `apartmentCode`, `buildingName`, `email`, `phone`, `fullName`, `role`, `flatId`, `flatIds`, `authMethod`, `status`, `invitedBy`, `createdAt`, `acceptedAt`. |
| `issued_documents/{docKey}` | `documentServer.ts` (F2-W shared PDFs & `/api/documents/verify`) | Server-only (catch-all deny). Fields: `id`, `verifyToken`, `docNumber`, `documentType`, `buildingId`, `buildingName`, `committeeName`, `unitLabel`, `periodLabel`, `verificationState`, `isSandbox`, `verifiedAmount`, `issuedAt`, `updatedAt`, `issuedByUid`, optional `immutableSnapshot` (`map` preserving verified receipt snapshots across branding changes). |
| `sms_otp_challenges/{phone}` | `firestore.rules` (L602), `/api/auth/sms-otp/send` & `verify` | Server-only (`allow read, write: if false`). Fields: `phone`, `purpose`, `otpHash`, `messageId`, `expiresAt`, `attempts`, `createdAt`. |
| `sms_otps/{phone}` | `firestore.rules` (L598) | Legacy server-only rule (`allow read, write: if false`), superseded by `sms_otp_challenges`. |
| `adjustment_notes/{noteId}` | `firestore.rules` (L505), `firestore.indexes.json` (`(buildingId, createdAt DESC)`) | Member read; admin-only write/delete. Fields: `buildingId`, `createdAt`, note metadata. |
| `routine_logs/{logId}` | `firestore.rules` (L512) | Member read/create/update; `delete: false`. |
| `bills/{billId}` | `firestore.indexes.json` (L104) | Legacy index `(buildingId, monthKey)` superseded by `service_bills`; client access denied by catch-all rule. |

---

## 4. Schema Cross-Check Notes

1. **OTP Privacy Migration (`tickets` vs `ticket_secrets`):** All `15` live-sampled legacy `tickets` documents still hold a legacy `completionOtp` field; current Web & Android S1 workflows write new tickets with `otpSealed: true` and store OTP hashes exclusively inside server-only `ticket_secrets/{ticketId}` (`allow read, write: if false`).
2. **Legacy & Cross-Platform Field Aliases:** Android Kotlin POJOs and early Web writers produced dual keys in live docs (`mozuriCost` alongside `laborCost`, `photoUrls` alongside `issuePhotoUrls`, `allReceiptPhotoUrls` alongside `receiptPhotoUrls`, `ownerId`/`activeTenantId` alongside `ownerUid`/`tenantUid`). Current mappers tolerate both cleanly.
3. **Server-Only Catch-All Protection:** `issued_documents` and `bkash_payment_sessions` are omitted from explicit client rules and protected by the terminal `match /{document=**} { allow read, write: if false; }` rule while accessed solely via Firebase Admin SDK routes.
