package com.imono.bashacare.data.model

import com.google.firebase.firestore.DocumentSnapshot

data class FeedbackThread(
    val id: String = "",
    val buildingId: String = "",
    val flatNumber: String = "",
    val ticketId: String? = null,
    val createdByUid: String = "",
    val createdByName: String = "",
    val createdByRole: String = "",
    val category: String = "general", // "future_issue", "feedback", "billing", "general", "repair"
    val subject: String = "",
    val status: String = "open", // "open", "resolved"
    val lastMessage: String = "",
    val lastMessageAt: Long = System.currentTimeMillis(),
    val lastSenderRole: String = "",
    val unreadByAdmin: Boolean = true,
    val unreadByResident: Boolean = false,
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis()
)

data class FeedbackMessage(
    val id: String = "",
    val senderUid: String = "",
    val senderName: String = "",
    val senderRole: String = "",
    val text: String = "",
    val createdAt: Long = System.currentTimeMillis()
)

fun DocumentSnapshot.toFeedbackThread(): FeedbackThread? {
    if (!exists()) return null
    return FeedbackThread(
        id = id,
        buildingId = getString("buildingId") ?: "",
        flatNumber = getString("flatNumber") ?: "",
        ticketId = getString("ticketId"),
        createdByUid = getString("createdByUid") ?: "",
        createdByName = getString("createdByName") ?: "",
        createdByRole = getString("createdByRole") ?: "",
        category = getString("category") ?: "general",
        subject = getString("subject") ?: "",
        status = getString("status") ?: "open",
        lastMessage = getString("lastMessage") ?: "",
        lastMessageAt = getLong("lastMessageAt") ?: (getTimestamp("lastMessageAt")?.toDate()?.time ?: System.currentTimeMillis()),
        lastSenderRole = getString("lastSenderRole") ?: "",
        unreadByAdmin = getBoolean("unreadByAdmin") ?: false,
        unreadByResident = getBoolean("unreadByResident") ?: false,
        createdAt = getLong("createdAt") ?: (getTimestamp("createdAt")?.toDate()?.time ?: System.currentTimeMillis()),
        updatedAt = getLong("updatedAt") ?: (getTimestamp("updatedAt")?.toDate()?.time ?: System.currentTimeMillis())
    )
}

fun DocumentSnapshot.toFeedbackMessage(): FeedbackMessage? {
    if (!exists()) return null
    return FeedbackMessage(
        id = id,
        senderUid = getString("senderUid") ?: "",
        senderName = getString("senderName") ?: "",
        senderRole = getString("senderRole") ?: "",
        text = getString("text") ?: "",
        createdAt = getLong("createdAt") ?: (getTimestamp("createdAt")?.toDate()?.time ?: System.currentTimeMillis())
    )
}
