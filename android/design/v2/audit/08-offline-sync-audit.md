# 08 — Offline and Synchronization Audit

## 1. Local Data Pipeline & Offline Persistence
- **Local Cache:** Room SQLite Database (`AppDatabase.kt`, Version 6)
  - `CacheDao.kt` — Caches `UserCacheEntity`, `BuildingCacheEntity`, `BillCacheEntity`, `TicketCacheEntity`, `NoticeCacheEntity`, `FeedbackMessageCacheEntity`.
  - `PendingSyncDao.kt` — Stores pending offline mutation records (`PendingSyncEntity`) containing JSON payloads for offline creation/updates.
- **Background Synchronization Workers:**
  - `SyncWorker.kt` — Triggered by WorkManager when `NetworkType.CONNECTED` is restored. Flushes `CREATE_TICKET` and `UPDATE_TICKET` offline mutations to Cloud Firestore.
  - `MediaClosureSyncWorker.kt` — Compresses images via `BashaCareImageCompressor.kt`, manages background upload retries (up to 3 retries), and updates Firestore media references.

---

## 2. Photo Compression & Attachment Pipeline
- **Image Compression:** `BashaCareImageCompressor.kt` downscales photos and compresses to JPEG format to minimize bandwidth usage over cellular networks.
- **Queue Management:** `PendingMediaQueue.kt` maintains a local JSON queue of pending media jobs.
- **Coil Rendering Fallback:** Local photos render using `File(localPath)` file URIs while offline; remote photos load via Coil HTTP URLs.

---

## 3. UI Representation of Offline & Sync States in Redesign
1. **Dynamic Top Bar Sync Pill:** The top bar header (`SubScreenTopBar` / `HomeHeaderCard`) must present a persistent sync status pill:
   - **Synced State:** Emerald green pill (`CheckCircle` icon, "Saved & Synced").
   - **Pending Sync State:** Amber pill (`CloudUpload` icon, "Saved on device — Syncing X items...").
2. **Submission Confirmation Screens (`04_submission_confirmation`):** Must render explicit distinct banners:
   - **Online Banners:** "Ticket #1042 successfully submitted to manager."
   - **Offline Banner:** "Ticket saved locally on device. Will automatically sync when internet connection is restored."
3. **Stale Billing Warning:** When offline, the Bills Ledger (`BillsLedgerScreen`) must render a yellow warning banner indicating billing amounts reflect cached local data. Online payment initiation buttons must be disabled while offline.
