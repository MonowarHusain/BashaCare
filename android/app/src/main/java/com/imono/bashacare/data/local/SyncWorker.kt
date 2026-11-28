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
        val dao = AppDatabase.getDatabase(applicationContext).pendingSyncDao()
        val pendingList = dao.getAllPending()

        if (pendingList.isEmpty()) {
            return Result.success()
        }

        val db = FirebaseFirestore.getInstance()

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
                            map[key] = json.get(key)
                        }
                        db.collection("tickets").document(ticketId).set(map).await()
                        dao.delete(item)
                    }
                    "COMPLETE_JOB" -> {
                        val ticketId = json.getString("ticketId")
                        val updatesMap = mutableMapOf<String, Any?>()
                        val keys = json.keys()
                        while (keys.hasNext()) {
                            val key = keys.next()
                            if (key != "ticketId") {
                                updatesMap[key] = json.get(key)
                            }
                        }
                        db.collection("tickets").document(ticketId).update(updatesMap).await()
                        dao.delete(item)
                    }
                }
            } catch (e: Exception) {
                e.printStackTrace()
                // Retry later if network error
            }
        }

        return Result.success()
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
