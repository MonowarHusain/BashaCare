package com.imono.bashacare.data.repository

import android.util.Log
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import com.imono.bashacare.BuildConfig
import com.imono.bashacare.data.model.FeedbackMessage
import com.imono.bashacare.data.model.FeedbackThread
import com.imono.bashacare.data.model.toFeedbackMessage
import com.imono.bashacare.data.model.toFeedbackThread
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

class FeedbackRepository(
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance(),
    private val auth: FirebaseAuth = FirebaseAuth.getInstance()
) {
    private suspend fun getIdToken(forceRefresh: Boolean = false): String? {
        val currentUser = auth.currentUser ?: return null
        return try {
            currentUser.getIdToken(forceRefresh).await().token
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            null
        }
    }

    fun observeThreads(
        buildingId: String,
        uid: String,
        isManagement: Boolean,
        role: String = "",
        moveInDate: Long = 0L,
        assignedFlatId: String = "",
        assignedFlatIds: List<String> = emptyList()
    ): Flow<List<FeedbackThread>> = callbackFlow {
        if (buildingId.isBlank()) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }

        if (isManagement) {
            val query = db.collection("feedback_threads").whereEqualTo("buildingId", buildingId)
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
        } else {
            // Resident mode: combine createdByUid & participantUids snapshot listeners
            var list1 = emptyList<FeedbackThread>()
            var list2 = emptyList<FeedbackThread>()

            fun updateCombined() {
                val mergedMap = mutableMapOf<String, FeedbackThread>()
                (list1 + list2).forEach { thread ->
                    mergedMap[thread.id] = thread
                }

                val allFlats = (assignedFlatIds + listOf(assignedFlatId))
                    .map { it.trim().uppercase() }
                    .filter { it.isNotEmpty() }

                val filtered = mergedMap.values.filter { thread ->
                    if (thread.conversationType == "ticket" && role == "tenant") {
                        // Pre-move-in restriction defense
                        val tCreated = thread.ticketCreatedAt ?: 0L
                        if (tCreated > 0L && moveInDate > 0L && tCreated < moveInDate) {
                            return@filter false
                        }
                        // Flat matching defense for non-common tickets
                        val tFlat = thread.flatNumber.trim().uppercase()
                        if (tFlat != "COMMON" && tFlat.isNotEmpty() && allFlats.isNotEmpty()) {
                            if (!allFlats.contains(tFlat)) {
                                return@filter false
                            }
                        }
                    }
                    true
                }.sortedByDescending { it.lastMessageAt }

                trySend(filtered)
            }

            var l1: ListenerRegistration? = null
            var l2: ListenerRegistration? = null

            if (uid.isNotBlank()) {
                val q1 = db.collection("feedback_threads")
                    .whereEqualTo("buildingId", buildingId)
                    .whereEqualTo("createdByUid", uid)

                l1 = q1.addSnapshotListener { snapshot, error ->
                    if (error == null && snapshot != null) {
                        list1 = snapshot.documents.mapNotNull { it.toFeedbackThread() }
                        updateCombined()
                    }
                }

                val q2 = db.collection("feedback_threads")
                    .whereEqualTo("buildingId", buildingId)
                    .whereArrayContains("participantUids", uid)

                l2 = q2.addSnapshotListener { snapshot, error ->
                    if (error == null && snapshot != null) {
                        list2 = snapshot.documents.mapNotNull { it.toFeedbackThread() }
                        updateCombined()
                    }
                }
            } else {
                trySend(emptyList())
            }

            awaitClose {
                l1?.remove()
                l2?.remove()
            }
        }
    }

    fun observeMessages(threadId: String): Flow<List<FeedbackMessage>> = callbackFlow {
        if (threadId.isBlank()) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }

        var messageListener: ListenerRegistration? = null

        // Parent-before-child listener rule: verify parent doc exists first
        val parentListener = db.collection("feedback_threads")
            .document(threadId)
            .addSnapshotListener { parentSnap, parentErr ->
                if (parentErr != null || parentSnap == null || !parentSnap.exists()) {
                    trySend(emptyList())
                    messageListener?.remove()
                    messageListener = null
                    return@addSnapshotListener
                }

                if (messageListener == null) {
                    messageListener = db.collection("feedback_threads")
                        .document(threadId)
                        .collection("messages")
                        .orderBy("createdAt")
                        .addSnapshotListener { msgSnap, msgErr ->
                            if (msgErr != null) {
                                trySend(emptyList())
                                return@addSnapshotListener
                            }
                            val messages = msgSnap?.documents?.mapNotNull { it.toFeedbackMessage() } ?: emptyList()
                            trySend(messages)
                        }
                }
            }

        awaitClose {
            parentListener.remove()
            messageListener?.remove()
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
    ): Result<String> = withContext(Dispatchers.IO) {
        val deterministicThreadId = "ticket_${ticketId}"
        try {
            val token = getIdToken()
            if (!token.isNullOrBlank()) {
                val baseUrl = BuildConfig.API_BASE_URL.trimEnd('/')
                val url = URL("$baseUrl/api/tickets/conversation")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 15_000
                    readTimeout = 20_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Authorization", "Bearer $token")
                }
                val payload = JSONObject().apply { put("ticketId", ticketId) }.toString().toByteArray(Charsets.UTF_8)
                conn.outputStream.use { it.write(payload) }

                val code = conn.responseCode
                if (code in 200..299) {
                    val stream = conn.inputStream
                    val text = stream?.use { BufferedReader(InputStreamReader(it)).readText() } ?: ""
                    val json = JSONObject(text)
                    val tObj = json.optJSONObject("thread")
                    val returnedId = tObj?.optString("id", deterministicThreadId) ?: deterministicThreadId
                    return@withContext Result.success(returnedId)
                }
            }
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.w("FeedbackRepo", "HTTP conversation creation fallback to Firestore: ${e.message}")
        }

        // Firestore direct fallback with deterministic document ID
        try {
            val threadRef = db.collection("feedback_threads").document(deterministicThreadId)
            val docSnap = threadRef.get().await()
            if (docSnap.exists()) {
                return@withContext Result.success(deterministicThreadId)
            }

            val now = System.currentTimeMillis()
            val initialMsg = "Conversation started for repair ticket: $ticketTitle"
            val isCommon = flatNumber.equals("COMMON", ignoreCase = true)
            val resUid = if (isCommon) null else uid

            val threadData = hashMapOf(
                "id" to deterministicThreadId,
                "conversationType" to "ticket",
                "buildingId" to buildingId,
                "ticketId" to ticketId,
                "ticketTitle" to ticketTitle,
                "ticketStatus" to "open",
                "ticketScope" to if (isCommon) "common" else "flat",
                "ticketCreatedAt" to now,
                "flatNumber" to flatNumber.uppercase(),
                "residentUid" to resUid,
                "residentName" to name,
                "participantUids" to if (resUid != null) listOf(resUid) else emptyList<String>(),
                "createdByUid" to uid,
                "createdByName" to name,
                "createdByRole" to role,
                "category" to "repair_ticket",
                "subject" to "Repair: $ticketTitle",
                "status" to "open",
                "lastMessage" to initialMsg,
                "lastMessageAt" to now,
                "lastSenderUid" to uid,
                "lastSenderRole" to role,
                "unreadByAdmin" to true,
                "unreadByResident" to false,
                "createdAt" to now,
                "updatedAt" to now
            )

            val msgRef = threadRef.collection("messages").document("msg_${now}_${UUID.randomUUID().toString().take(8)}")
            val messageData = hashMapOf(
                "id" to msgRef.id,
                "clientMessageId" to msgRef.id,
                "senderUid" to uid,
                "senderName" to name,
                "senderRole" to role,
                "text" to initialMsg,
                "createdAt" to now
            )

            db.runBatch { batch ->
                batch.set(threadRef, threadData)
                batch.set(msgRef, messageData)
            }.await()

            Result.success(deterministicThreadId)
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Result.failure(e)
        }
    }

    suspend fun sendMessage(
        threadId: String,
        senderUid: String,
        senderName: String,
        senderRole: String,
        isManagement: Boolean,
        text: String,
        clientMessageId: String = "msg_${System.currentTimeMillis()}_${UUID.randomUUID().toString().take(8)}"
    ): Result<Unit> = withContext(Dispatchers.IO) {
        val ticketIdClean = if (threadId.startsWith("ticket_")) threadId.removePrefix("ticket_") else null

        if (ticketIdClean != null) {
            try {
                val token = getIdToken()
                if (!token.isNullOrBlank()) {
                    val baseUrl = BuildConfig.API_BASE_URL.trimEnd('/')
                    val url = URL("$baseUrl/api/tickets/conversation/message")
                    val conn = (url.openConnection() as HttpURLConnection).apply {
                        requestMethod = "POST"
                        connectTimeout = 15_000
                        readTimeout = 20_000
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json")
                        setRequestProperty("Authorization", "Bearer $token")
                    }
                    val payload = JSONObject().apply {
                        put("ticketId", ticketIdClean)
                        put("text", text.trim())
                        put("clientMessageId", clientMessageId)
                    }.toString().toByteArray(Charsets.UTF_8)
                    conn.outputStream.use { it.write(payload) }

                    val code = conn.responseCode
                    if (code in 200..299) {
                        return@withContext Result.success(Unit)
                    }
                }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                Log.w("FeedbackRepo", "HTTP send message fallback to Firestore: ${e.message}")
            }
        }

        // Firestore direct write fallback
        try {
            val now = System.currentTimeMillis()
            val threadRef = db.collection("feedback_threads").document(threadId)
            val messageRef = threadRef.collection("messages").document(clientMessageId)

            val messageData = hashMapOf(
                "id" to clientMessageId,
                "clientMessageId" to clientMessageId,
                "senderUid" to senderUid,
                "senderName" to senderName,
                "senderRole" to senderRole,
                "text" to text.trim(),
                "createdAt" to now
            )

            val threadUpdates = mutableMapOf<String, Any>(
                "lastMessage" to text.trim().take(180),
                "lastMessageAt" to now,
                "lastSenderUid" to senderUid,
                "lastSenderRole" to senderRole,
                "updatedAt" to now,
                "readAtByUid.$senderUid" to now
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
            if (e is CancellationException) throw e
            Result.failure(e)
        }
    }

    suspend fun markThreadRead(threadId: String, isManagement: Boolean, uid: String = ""): Result<Unit> = withContext(Dispatchers.IO) {
        if (threadId.isBlank()) return@withContext Result.success(Unit)
        val ticketIdClean = if (threadId.startsWith("ticket_")) threadId.removePrefix("ticket_") else null

        if (ticketIdClean != null) {
            try {
                val token = getIdToken()
                if (!token.isNullOrBlank()) {
                    val baseUrl = BuildConfig.API_BASE_URL.trimEnd('/')
                    val url = URL("$baseUrl/api/tickets/conversation/read")
                    val conn = (url.openConnection() as HttpURLConnection).apply {
                        requestMethod = "POST"
                        connectTimeout = 10_000
                        readTimeout = 15_000
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json")
                        setRequestProperty("Authorization", "Bearer $token")
                    }
                    val payload = JSONObject().apply { put("ticketId", ticketIdClean) }.toString().toByteArray(Charsets.UTF_8)
                    conn.outputStream.use { it.write(payload) }
                    if (conn.responseCode in 200..299) {
                        return@withContext Result.success(Unit)
                    }
                }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
            }
        }

        try {
            val now = System.currentTimeMillis()
            val field = if (isManagement) "unreadByAdmin" else "unreadByResident"
            val updates = mutableMapOf<String, Any>(field to false)
            if (uid.isNotBlank()) {
                updates["readAtByUid.$uid"] = now
            }
            db.collection("feedback_threads")
                .document(threadId)
                .update(updates)
                .await()
            Result.success(Unit)
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Result.failure(e)
        }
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
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val now = System.currentTimeMillis()
            val threadRef = db.collection("feedback_threads").document()
            val threadId = threadRef.id

            val threadData = hashMapOf(
                "id" to threadId,
                "conversationType" to "general",
                "buildingId" to buildingId,
                "flatNumber" to flatNumber.uppercase(),
                "createdByUid" to uid,
                "createdByName" to name,
                "createdByRole" to role,
                "category" to category,
                "subject" to subject,
                "status" to "open",
                "lastMessage" to initialMessage.take(180),
                "lastMessageAt" to now,
                "lastSenderUid" to uid,
                "lastSenderRole" to role,
                "unreadByAdmin" to true,
                "unreadByResident" to false,
                "readAtByUid" to mapOf(uid to now),
                "createdAt" to now,
                "updatedAt" to now
            )

            val clientMsgId = "msg_${now}_${UUID.randomUUID().toString().take(8)}"
            val messageRef = threadRef.collection("messages").document(clientMsgId)
            val messageData = hashMapOf(
                "id" to clientMsgId,
                "clientMessageId" to clientMsgId,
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
            if (e is CancellationException) throw e
            Result.failure(e)
        }
    }

    suspend fun updateThreadStatus(threadId: String, status: String): Result<Unit> = withContext(Dispatchers.IO) {
        try {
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
            if (e is CancellationException) throw e
            Result.failure(e)
        }
    }

    companion object {
        fun isThreadUnreadForUser(thread: FeedbackThread, uid: String, isManagement: Boolean): Boolean {
            if (thread.lastMessageAt <= 0L) return false
            if (!thread.lastSenderUid.isNullOrBlank() && thread.lastSenderUid == uid) return false
            val myReadAt = thread.readAtByUid[uid]
            return if (myReadAt != null && myReadAt > 0L) {
                thread.lastMessageAt > myReadAt
            } else {
                if (isManagement) thread.unreadByAdmin else thread.unreadByResident
            }
        }
    }
}

