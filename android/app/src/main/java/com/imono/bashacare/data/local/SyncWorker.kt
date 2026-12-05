package com.imono.bashacare.data.local

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.tasks.await
import org.json.JSONObject

class SyncWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val dbRoom = AppDatabase.getDatabase(applicationContext)
        val dao = dbRoom.pendingSyncDao()
        val cacheDao = dbRoom.cacheDao()
        val pendingList = dao.getAllPending()

        if (pendingList.isEmpty()) {
            return Result.success()
        }

        val db = FirebaseFirestore.getInstance()
        var hadFailure = false

        for (item in pendingList) {
            try {
                val json = JSONObject(item.payloadJson)
                when (item.type) {
                    "CREATE_TICKET" -> {
                        val ticketId = json.getString("id")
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

        return if (hadFailure) Result.retry() else Result.success()
    }

    companion object {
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
