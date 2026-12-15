package com.imono.bashacare.data.local

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.tasks.await
import org.json.JSONObject

class SyncWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val hadFailure = syncPendingInternal(applicationContext)
        return if (hadFailure) Result.retry() else Result.success()
    }

    companion object {
        private val syncMutex = Mutex()

        /**
         * Executes an idempotent CREATE_TICKET sync:
         * 1. Strips any `completionOtp` field before writing Firestore.
         * 2. Only writes the Firestore ticket if it does not already exist (never overwrites server state on retry).
         * 3. Retains the pending operation whenever OTP provisioning fails so WorkManager/flush retries safely.
         * Returns `true` if fully synced & deleted, `false` if OTP provisioning failed or was incomplete.
         */
        internal suspend fun processCreateTicketOperation(
            ticketId: String,
            buildingId: String,
            initialOtp: String?,
            payloadMap: Map<String, Any?>,
            checkTicketExists: suspend (String) -> Boolean,
            createTicketDoc: suspend (String, Map<String, Any?>) -> Unit,
            provisionOtp: suspend (String, String, String?) -> Boolean,
            deletePending: suspend () -> Unit,
            markSynced: suspend (String) -> Unit
        ): Boolean {
            if (!checkTicketExists(ticketId)) {
                val sanitizedMap = payloadMap.filterKeys { it != "completionOtp" }
                createTicketDoc(ticketId, sanitizedMap)
            }
            val otpProvisioned = provisionOtp(buildingId, ticketId, initialOtp?.takeIf { it.isNotBlank() })
            if (!otpProvisioned) {
                return false
            }
            deletePending()
            markSynced(ticketId)
            return true
        }

        private fun jsonToTicketCreateMap(json: JSONObject): Map<String, Any?> {
            val map = mutableMapOf<String, Any?>()
            val keys = json.keys()
            while (keys.hasNext()) {
                val key = keys.next()
                if (key != "completionOtp") {
                    val v = json.get(key)
                    map[key] = if (v == JSONObject.NULL) null else v
                }
            }
            return map
        }

        suspend fun flushPendingTicketCreates(
            context: Context,
            targetTicketId: String? = null
        ): Boolean = syncMutex.withLock {
            val currentUid = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid
                ?: return@withLock false

            val dbRoom = AppDatabase.getDatabase(context)
            val dao = dbRoom.pendingSyncDao()
            val cacheDao = dbRoom.cacheDao()
            val pendingCreates = dao.getAllPending().filter { it.type == "CREATE_TICKET" }
            if (pendingCreates.isEmpty()) return@withLock true

            val db = FirebaseFirestore.getInstance()
            val ticketRepo = com.imono.bashacare.data.repository.TicketRepository(context)
            var allTargetSynced = true
            for (item in pendingCreates) {
                if (item.isQuarantined) continue
                if (item.originatingUid.isNullOrBlank()) {
                    dao.updateQuarantine(item.id, true, "Quarantined: missing originatingUid")
                    continue
                }
                if (item.originatingUid != currentUid) {
                    continue
                }
                try {
                    val json = JSONObject(item.payloadJson)
                    val ticketId = json.getString("id")
                    if (targetTicketId != null && ticketId != targetTicketId) continue
                    val buildingId = json.optString("buildingId", item.originatingBuildingId.orEmpty())
                    val initialOtp = json.optString("completionOtp", "")
                    val map = jsonToTicketCreateMap(json)

                    val synced = processCreateTicketOperation(
                        ticketId = ticketId,
                        buildingId = buildingId,
                        initialOtp = initialOtp,
                        payloadMap = map,
                        checkTicketExists = { id -> db.collection("tickets").document(id).get().await().exists() },
                        createTicketDoc = { id, data -> db.collection("tickets").document(id).set(data).await() },
                        provisionOtp = { bId, tId, otp -> ticketRepo.provisionTicketOtpApi(bId, tId, otp) },
                        deletePending = { dao.delete(item) },
                        markSynced = { id -> cacheDao.markTicketSynced(id) }
                    )
                    if (!synced) {
                        android.util.Log.w("SyncWorker", "Retaining pending CREATE_TICKET #$ticketId: OTP provisioning incomplete")
                        allTargetSynced = false
                    } else {
                        android.util.Log.d("PhotoUploadDebug", "Flushed pending CREATE_TICKET for $ticketId")
                    }
                } catch (e: Exception) {
                    android.util.Log.e("PhotoUploadDebug", "Failed flushing CREATE_TICKET #${item.id}: ${e.message}", e)
                    allTargetSynced = false
                }
            }
            allTargetSynced
        }

        private suspend fun syncPendingInternal(context: Context): Boolean = syncMutex.withLock {
            val currentUser = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser
            if (currentUser == null) {
                android.util.Log.w("SyncWorker", "Skipping sync: No authenticated user")
                return@withLock false
            }
            val currentUid = currentUser.uid

            val dbRoom = AppDatabase.getDatabase(context)
            val dao = dbRoom.pendingSyncDao()
            val cacheDao = dbRoom.cacheDao()
            val pendingList = dao.getAllPending()

            if (pendingList.isEmpty()) {
                return@withLock false
            }

            val db = FirebaseFirestore.getInstance()
            val ticketRepo = com.imono.bashacare.data.repository.TicketRepository(context)
            var hadFailure = false

            for (item in pendingList) {
                if (item.isQuarantined) continue

                // Reject sync if originatingUid is missing (quarantine legacy item)
                if (item.originatingUid.isNullOrBlank()) {
                    android.util.Log.w("SyncWorker", "Quarantining unattributed legacy sync item #${item.id}")
                    dao.updateQuarantine(item.id, true, "Quarantined: missing originatingUid")
                    continue
                }

                // Skip sync if current authenticated account differs from originating account
                if (item.originatingUid != currentUid) {
                    android.util.Log.d("SyncWorker", "Skipping item #${item.id} belonging to user ${item.originatingUid} (active: $currentUid)")
                    continue
                }

                try {
                    val json = JSONObject(item.payloadJson)
                    when (item.type) {
                        "CREATE_TICKET" -> {
                            val ticketId = json.getString("id")
                            val buildingId = json.optString("buildingId", item.originatingBuildingId.orEmpty())
                            val initialOtp = json.optString("completionOtp", "")
                            val map = jsonToTicketCreateMap(json)

                            val synced = processCreateTicketOperation(
                                ticketId = ticketId,
                                buildingId = buildingId,
                                initialOtp = initialOtp,
                                payloadMap = map,
                                checkTicketExists = { id -> db.collection("tickets").document(id).get().await().exists() },
                                createTicketDoc = { id, data -> db.collection("tickets").document(id).set(data).await() },
                                provisionOtp = { bId, tId, otp -> ticketRepo.provisionTicketOtpApi(bId, tId, otp) },
                                deletePending = { dao.delete(item) },
                                markSynced = { id -> cacheDao.markTicketSynced(id) }
                            )
                            if (!synced) {
                                android.util.Log.w("SyncWorker", "Retaining pending CREATE_TICKET #${item.id} ($ticketId): OTP provisioning failed")
                                hadFailure = true
                            }
                        }
                        "COMPLETE_JOB", "UPDATE_TICKET" -> {
                            val ticketId = json.getString("ticketId")
                            val updatesMap = mutableMapOf<String, Any?>()
                            val keys = json.keys()
                            while (keys.hasNext()) {
                                val key = keys.next()
                                if (key != "ticketId") {
                                    val v = json.get(key)
                                    updatesMap[key] = if (v == JSONObject.NULL) null else v
                                }
                            }
                            db.collection("tickets").document(ticketId).update(updatesMap).await()
                            dao.delete(item)
                            cacheDao.markTicketSynced(ticketId)
                        }
                        "CREATE_NOTICE" -> {
                            val noticeId = json.getString("id")
                            val map = mutableMapOf<String, Any?>()
                            val keys = json.keys()
                            while (keys.hasNext()) {
                                val key = keys.next()
                                val v = json.get(key)
                                map[key] = if (v == JSONObject.NULL) null else v
                            }
                            db.collection("notices").document(noticeId).set(map).await()
                            dao.delete(item)
                            cacheDao.markNoticeSynced(noticeId)
                        }
                    }
                } catch (e: Exception) {
                    android.util.Log.e("SyncWorker", "Failed syncing item ${item.type}#${item.id}: ${e.message}", e)
                    hadFailure = true
                }
            }

            hadFailure
        }

        fun enqueueSync(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val request = OneTimeWorkRequestBuilder<SyncWorker>()
                .setConstraints(constraints)
                .build()

            WorkManager.getInstance(context).enqueue(request)
        }
    }
}
