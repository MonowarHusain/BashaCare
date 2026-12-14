package com.imono.bashacare.data.repository

import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import com.imono.bashacare.data.model.FeedbackMessage
import com.imono.bashacare.data.model.FeedbackThread
import com.imono.bashacare.data.model.toFeedbackMessage
import com.imono.bashacare.data.model.toFeedbackThread
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

class FeedbackRepository(
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    fun observeThreads(buildingId: String, uid: String, isManagement: Boolean): Flow<List<FeedbackThread>> = callbackFlow {
        if (buildingId.isBlank()) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }
        var query: Query = db.collection("feedback_threads").whereEqualTo("buildingId", buildingId)
        if (!isManagement && uid.isNotBlank()) {
            query = query.whereEqualTo("createdByUid", uid)
        }
        val listener = query.addSnapshotListener { snapshot, error ->
            if (error != null) {
                trySend(emptyList())
                return@addSnapshotListener
            }
            val threads = snapshot?.documents?.mapNotNull { it.toFeedbackThread() }
                ?.sortedByDescending { it.lastMessageAt } ?: emptyList()
            trySend(threads)
        }
        awaitClose { listener.remove() }
    }

    fun observeMessages(threadId: String): Flow<List<FeedbackMessage>> = callbackFlow {
        if (threadId.isBlank()) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }
        val listener = db.collection("feedback_threads")
            .document(threadId)
            .collection("messages")
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    trySend(emptyList())
                    return@addSnapshotListener
                }
                val messages = snapshot?.documents?.mapNotNull { it.toFeedbackMessage() }
                    ?.sortedBy { it.createdAt } ?: emptyList()
                trySend(messages)
            }
        awaitClose { listener.remove() }
    }

    suspend fun createThread(
        buildingId: String,
        flatNumber: String,
        uid: String,
        name: String,
        role: String,
        category: String,
        subject: String,
        initialMessage: String
    ): Result<String> {
        return try {
            val now = System.currentTimeMillis()
            val threadRef = db.collection("feedback_threads").document()
            val threadId = threadRef.id

            val threadData = hashMapOf(
                "id" to threadId,
                "buildingId" to buildingId,
                "flatNumber" to flatNumber,
                "createdByUid" to uid,
                "createdByName" to name,
                "createdByRole" to role,
                "category" to category,
                "subject" to subject,
                "status" to "open",
                "lastMessage" to initialMessage,
                "lastMessageAt" to now,
                "lastSenderRole" to role,
                "unreadByAdmin" to true,
                "unreadByResident" to false,
                "createdAt" to now,
                "updatedAt" to now
            )

            val messageRef = threadRef.collection("messages").document()
            val messageData = hashMapOf(
                "id" to messageRef.id,
                "senderUid" to uid,
                "senderName" to name,
                "senderRole" to role,
                "text" to initialMessage,
                "createdAt" to now
            )

            db.runBatch { batch ->
                batch.set(threadRef, threadData)
                batch.set(messageRef, messageData)
            }.await()

            Result.success(threadId)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun sendMessage(
        threadId: String,
        senderUid: String,
        senderName: String,
        senderRole: String,
        isManagement: Boolean,
        text: String
    ): Result<Unit> {
        return try {
            val now = System.currentTimeMillis()
            val threadRef = db.collection("feedback_threads").document(threadId)
            val messageRef = threadRef.collection("messages").document()

            val messageData = hashMapOf(
                "id" to messageRef.id,
                "senderUid" to senderUid,
                "senderName" to senderName,
                "senderRole" to senderRole,
                "text" to text,
                "createdAt" to now
            )

            val threadUpdates = mutableMapOf<String, Any>(
                "lastMessage" to text,
                "lastMessageAt" to now,
                "lastSenderRole" to senderRole,
                "updatedAt" to now
            )

            if (isManagement) {
                threadUpdates["unreadByResident"] = true
                threadUpdates["unreadByAdmin"] = false
            } else {
                threadUpdates["unreadByAdmin"] = true
                threadUpdates["unreadByResident"] = false
                threadUpdates["status"] = "open"
            }

            db.runBatch { batch ->
                batch.set(messageRef, messageData)
                batch.update(threadRef, threadUpdates)
            }.await()

            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun markThreadRead(threadId: String, isManagement: Boolean) {
        if (threadId.isBlank()) return
        try {
            val field = if (isManagement) "unreadByAdmin" else "unreadByResident"
            db.collection("feedback_threads")
                .document(threadId)
                .update(field, false)
                .await()
        } catch (_: Exception) {
        }
    }

    suspend fun updateThreadStatus(threadId: String, status: String): Result<Unit> {
        return try {
            val now = System.currentTimeMillis()
            db.collection("feedback_threads")
                .document(threadId)
                .update(
                    mapOf(
                        "status" to status,
                        "updatedAt" to now
                    )
                ).await()
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun getOrCreateTicketThread(
        buildingId: String,
        ticketId: String,
        flatNumber: String,
        uid: String,
        name: String,
        role: String,
        ticketTitle: String
    ): Result<String> {
        return try {
            val existingQuery = db.collection("feedback_threads")
                .whereEqualTo("buildingId", buildingId)
                .whereEqualTo("ticketId", ticketId)
                .limit(1)
                .get()
                .await()

            if (!existingQuery.isEmpty) {
                val existingDoc = existingQuery.documents.first()
                return Result.success(existingDoc.id)
            }

            val now = System.currentTimeMillis()
            val threadRef = db.collection("feedback_threads").document()
            val threadId = threadRef.id
            val initialMsg = "Conversation started for repair ticket: $ticketTitle"

            val threadData = hashMapOf(
                "id" to threadId,
                "buildingId" to buildingId,
                "flatNumber" to flatNumber,
                "ticketId" to ticketId,
                "createdByUid" to uid,
                "createdByName" to name,
                "createdByRole" to role,
                "category" to "repair",
                "subject" to "Repair: $ticketTitle",
                "status" to "open",
                "lastMessage" to initialMsg,
                "lastMessageAt" to now,
                "lastSenderRole" to role,
                "unreadByAdmin" to true,
                "unreadByResident" to false,
                "createdAt" to now,
                "updatedAt" to now
            )

            val messageRef = threadRef.collection("messages").document()
            val messageData = hashMapOf(
                "id" to messageRef.id,
                "senderUid" to uid,
                "senderName" to name,
                "senderRole" to role,
                "text" to initialMsg,
                "createdAt" to now
            )

            db.runBatch { batch ->
                batch.set(threadRef, threadData)
                batch.set(messageRef, messageData)
            }.await()

            Result.success(threadId)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
