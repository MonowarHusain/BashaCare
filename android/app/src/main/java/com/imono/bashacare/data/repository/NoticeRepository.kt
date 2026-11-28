package com.imono.bashacare.data.repository

import com.google.firebase.firestore.FirebaseFirestore
import com.imono.bashacare.data.model.Notice
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

class NoticeRepository(
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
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

        noticeRef.set(notice).await()
        return notice
    }

    fun getNoticesForBuildingFlow(buildingId: String): Flow<List<Notice>> = callbackFlow {
        if (buildingId.isEmpty()) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }
        val listener = db.collection("notices")
            .whereEqualTo("buildingId", buildingId)
            .addSnapshotListener { snapshot, error ->
                if (error != null || snapshot == null) {
                    trySend(emptyList())
                    return@addSnapshotListener
                }
                val list = snapshot.documents.mapNotNull { it.toObject(Notice::class.java) }
                    .sortedByDescending { it.createdAt }
                trySend(list)
            }
        awaitClose { listener.remove() }
    }
}
