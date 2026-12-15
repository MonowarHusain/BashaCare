package com.imono.bashacare.data.model

import com.google.firebase.firestore.DocumentSnapshot

data class FeedbackThread(
    val id: String = "",
    val conversationType: String = "general", // "ticket" or "general"
    val buildingId: String = "",
    val flatNumber: String = "",
    val ticketId: String? = null,
    val ticketTitle: String? = null,
    val ticketStatus: String? = null,
    val ticketScope: String? = null,
    val ticketCreatedAt: Long? = null,
    val residentUid: String? = null,
    val residentName: String? = null,
    val participantUids: List<String> = emptyList(),
    val createdByUid: String = "",
    val createdByName: String = "",
    val createdByRole: String = "",
    val category: String = "general", // "future_issue", "feedback", "billing", "general", "repair"
    val subject: String = "",
    val status: String = "open", // "open", "resolved"
    val lastMessage: String = "",
    val lastMessageAt: Long = System.currentTimeMillis(),
    val lastSenderUid: String = "",
    val lastSenderRole: String = "",
    val unreadByAdmin: Boolean = true,
    val unreadByResident: Boolean = false,
    val readAtByUid: Map<String, Long> = emptyMap(),
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis()
)

data class FeedbackMessage(
    val id: String = "",
    val clientMessageId: String = id,
    val senderUid: String = "",
    val senderName: String = "",
    val senderRole: String = "",
    val text: String = "",
    val createdAt: Long = System.currentTimeMillis(),
    val localStatus: String = "sent" // "pending", "sent", "failed"
)

fun DocumentSnapshot.toFeedbackThread(): FeedbackThread? {
    if (!exists()) return null
    val rawReadAtMap = get("readAtByUid") as? Map<*, *>
    val parsedReadAtMap = rawReadAtMap?.entries?.mapNotNull { (k, v) ->
        val key = k as? String ?: return@mapNotNull null
        val valLong = (v as? Number)?.toLong() ?: return@mapNotNull null
        key to valLong
    }?.toMap() ?: emptyMap()

    val rawParticipants = get("participantUids") as? List<*>
    val parsedParticipants = rawParticipants?.mapNotNull { it?.toString() } ?: emptyList()

    val tId = getString("ticketId")
    val cType = getString("conversationType") ?: if (!tId.isNullOrBlank()) "ticket" else "general"

    return FeedbackThread(
        id = id,
        conversationType = cType,
        buildingId = getString("buildingId") ?: "",
        flatNumber = getString("flatNumber") ?: "",
        ticketId = tId,
        ticketTitle = getString("ticketTitle"),
        ticketStatus = getString("ticketStatus"),
        ticketScope = getString("ticketScope"),
        ticketCreatedAt = getLong("ticketCreatedAt"),
        residentUid = getString("residentUid"),
        residentName = getString("residentName"),
        participantUids = parsedParticipants,
        createdByUid = getString("createdByUid") ?: "",
        createdByName = getString("createdByName") ?: "",
        createdByRole = getString("createdByRole") ?: "",
        category = getString("category") ?: "general",
        subject = getString("subject") ?: "",
        status = getString("status") ?: "open",
        lastMessage = getString("lastMessage") ?: "",
        lastMessageAt = getLong("lastMessageAt") ?: (getTimestamp("lastMessageAt")?.toDate()?.time ?: System.currentTimeMillis()),
        lastSenderUid = getString("lastSenderUid") ?: "",
        lastSenderRole = getString("lastSenderRole") ?: "",
        unreadByAdmin = getBoolean("unreadByAdmin") ?: false,
        unreadByResident = getBoolean("unreadByResident") ?: false,
        readAtByUid = parsedReadAtMap,
        createdAt = getLong("createdAt") ?: (getTimestamp("createdAt")?.toDate()?.time ?: System.currentTimeMillis()),
        updatedAt = getLong("updatedAt") ?: (getTimestamp("updatedAt")?.toDate()?.time ?: System.currentTimeMillis())
    )
}

fun DocumentSnapshot.toFeedbackMessage(): FeedbackMessage? {
    if (!exists()) return null
    val msgId = id
    return FeedbackMessage(
        id = msgId,
        clientMessageId = getString("clientMessageId") ?: msgId,
        senderUid = getString("senderUid") ?: "",
        senderName = getString("senderName") ?: "",
        senderRole = getString("senderRole") ?: "",
        text = getString("text") ?: "",
        createdAt = getLong("createdAt") ?: (getTimestamp("createdAt")?.toDate()?.time ?: System.currentTimeMillis()),
        localStatus = "sent"
    )
}

