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

        suspend fun flushPendingTicketCreates(
            context: Context,
            targetTicketId: String? = null
        ): Boolean = syncMutex.withLock {
            val dbRoom = AppDatabase.getDatabase(context)
            val dao = dbRoom.pendingSyncDao()
            val cacheDao = dbRoom.cacheDao()
            val pendingCreates = dao.getAllPending().filter { it.type == "CREATE_TICKET" }
            if (pendingCreates.isEmpty()) return@withLock true

            val db = FirebaseFirestore.getInstance()
            var allTargetSynced = true
            for (item in pendingCreates) {
                try {
                    val json = JSONObject(item.payloadJson)
                    val ticketId = json.getString("id")
                    if (targetTicketId != null && ticketId != targetTicketId) continue
                    val map = mutableMapOf<String, Any?>()
                    val keys = json.keys()
                    while (keys.hasNext()) {
                        val key = keys.next()
                        val v = json.get(key)
                        map[key] = if (v == JSONObject.NULL) null else v
                    }
                    db.collection("tickets").document(ticketId).set(map).await()
                    dao.delete(item)
                    cacheDao.markTicketSynced(ticketId)
                    android.util.Log.d("PhotoUploadDebug", "Flushed pending CREATE_TICKET for $ticketId")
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

                            val map = mutableMapOf<String, Any?>()
                            val keys = json.keys()
                            while (keys.hasNext()) {
                                val key = keys.next()
                                if (key != "completionOtp") {
                                    val v = json.get(key)
                                    map[key] = if (v == JSONObject.NULL) null else v
                                }
                            }
                            db.collection("tickets").document(ticketId).set(map).await()

                            try {
                                com.imono.bashacare.data.repository.TicketRepository(context)
                                    .provisionTicketOtpApi(buildingId, ticketId, initialOtp.ifBlank { null })
                            } catch (e: Exception) {
                                android.util.Log.w("SyncWorker", "OTP provisioning retry warning for $ticketId: ${e.message}")
                            }

                            dao.delete(item)
                            cacheDao.markTicketSynced(ticketId)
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
