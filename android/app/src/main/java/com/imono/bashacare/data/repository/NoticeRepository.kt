package com.imono.bashacare.data.repository

import android.content.Context
import android.util.Log
import com.google.firebase.firestore.FirebaseFirestore
import com.imono.bashacare.data.local.AppDatabase
import com.imono.bashacare.data.local.PendingSyncEntity
import com.imono.bashacare.data.local.SyncWorker
import com.imono.bashacare.data.local.toEntity
import com.imono.bashacare.data.model.Notice
import com.imono.bashacare.data.model.toNoticeSafe
import com.imono.bashacare.util.isNetworkAvailable
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import org.json.JSONObject

class NoticeRepository(
    private val context: Context,
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    private val appDb = AppDatabase.getDatabase(context)
    private val pendingDao = appDb.pendingSyncDao()
    private val cacheDao = appDb.cacheDao()

    suspend fun createNotice(
        buildingId: String,
        titleInput: String,
        bodyInput: String,
        createdByUid: String
    ): Notice {
        val title = titleInput.trim()
        val body = bodyInput.trim()

        if (title.isEmpty() || body.isEmpty()) {
            throw IllegalArgumentException("Title and Body cannot be empty.")
        }

        val noticeRef = db.collection("notices").document()
        val notice = Notice(
            id = noticeRef.id,
            buildingId = buildingId,
            title = title,
            body = body,
            createdBy = createdByUid,
            createdAt = System.currentTimeMillis()
        )

        cacheDao.upsertNotice(notice.toEntity(isSynced = false))

        val json = JSONObject().apply {
            put("id", notice.id)
            put("buildingId", notice.buildingId)
            put("title", notice.title)
            put("body", notice.body)
            put("createdBy", notice.createdBy)
            put("createdAt", notice.createdAt)
        }

        if (!isNetworkAvailable(context)) {
            pendingDao.insert(
                PendingSyncEntity(
                    type = "CREATE_NOTICE",
                    payloadJson = json.toString()
                )
            )
            SyncWorker.enqueueSync(context)
            return notice
        }

        try {
            noticeRef.set(notice).await()
            cacheDao.markNoticeSynced(notice.id)
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("NoticeRepository", "Offline fallback queuing notice ${notice.id}: ${e.message}", e)
            pendingDao.insert(
                PendingSyncEntity(
                    type = "CREATE_NOTICE",
                    payloadJson = json.toString()
                )
            )
            SyncWorker.enqueueSync(context)
        }
        return notice
    }

    fun getNoticesForBuildingFlow(
        buildingId: String,
        onError: ((String) -> Unit)? = null
    ): Flow<List<Notice>> = callbackFlow {
        if (buildingId.isBlank()) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }

        val cacheJob = launch(Dispatchers.IO) {
            cacheDao.getNoticesForBuildingFlow(buildingId).collect { entities ->
                trySend(entities.map { it.toDomain() }.sortedByDescending { it.createdAt })
            }
        }

        val listener = db.collection("notices")
            .whereEqualTo("buildingId", buildingId)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e("NoticeRepository", "Notices snapshot error: ${error.message}", error)
                    onError?.invoke("(notices) ${error.localizedMessage ?: "Failed to sync notices."}")
                    return@addSnapshotListener
                }
                if (snapshot == null) return@addSnapshotListener
                val list = snapshot.documents.mapNotNull { it.toNoticeSafe() }
                CoroutineScope(Dispatchers.IO).launch {
                    cacheDao.reconcileRemoteNotices(buildingId, list.map { it.toEntity(isSynced = true) })
                }
            }

        awaitClose {
            listener.remove()
            cacheJob.cancel()
        }
    }
}
