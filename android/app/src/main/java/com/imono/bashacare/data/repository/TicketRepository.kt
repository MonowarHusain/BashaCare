package com.imono.bashacare.data.repository

import android.content.Context
import com.google.firebase.firestore.FirebaseFirestore
import com.imono.bashacare.data.local.AppDatabase
import com.imono.bashacare.data.local.PendingSyncEntity
import com.imono.bashacare.data.local.SyncWorker
import com.imono.bashacare.data.model.Ticket
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await
import org.json.JSONObject

class TicketRepository(
    private val context: Context,
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    private val pendingDao = AppDatabase.getDatabase(context).pendingSyncDao()

    val pendingSyncCountFlow: Flow<Int> = pendingDao.getPendingCountFlow()

    private fun generateOtp(): String {
        return "%04d".format((1000..9999).random())
    }

    suspend fun createTicket(
        buildingId: String,
        flatId: String,
        titleInput: String,
        descriptionInput: String,
        category: String,
        scope: String,
        isInterFlat: Boolean,
        preferredSlot: String,
        createdByUid: String
    ): Ticket {
        val title = titleInput.trim()
        val description = descriptionInput.trim()

        if (title.isEmpty() || description.isEmpty()) {
            throw IllegalArgumentException("Title and Description cannot be empty.")
        }

        val ticketRef = db.collection("tickets").document()
        val ticketId = ticketRef.id
        val otp = generateOtp()

        val ticket = Ticket(
            id = ticketId,
            buildingId = buildingId,
            flatId = flatId,
            title = title,
            description = description,
            category = category,
            scope = scope,
            isInterFlat = isInterFlat,
            preferredSlot = preferredSlot,
            status = "open",
            completionOtp = otp,
            createdBy = createdByUid,
            createdAt = System.currentTimeMillis()
        )

        try {
            ticketRef.set(ticket).await()
        } catch (e: Exception) {
            e.printStackTrace()
            // Save to offline Room DB
            val json = JSONObject().apply {
                put("id", ticket.id)
                put("buildingId", ticket.buildingId)
                put("flatId", ticket.flatId)
                put("title", ticket.title)
                put("description", ticket.description)
                put("category", ticket.category)
                put("scope", ticket.scope)
                put("isInterFlat", ticket.isInterFlat)
                put("preferredSlot", ticket.preferredSlot)
                put("status", ticket.status)
                put("completionOtp", ticket.completionOtp)
                put("createdBy", ticket.createdBy)
                put("createdAt", ticket.createdAt)
            }
            pendingDao.insert(
                PendingSyncEntity(
                    type = "CREATE_TICKET",
                    payloadJson = json.toString()
                )
            )
            SyncWorker.enqueueSync(context)
        }

        return ticket
    }

    fun getTicketsForBuildingFlow(buildingId: String): Flow<List<Ticket>> = callbackFlow {
        if (buildingId.isEmpty()) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }
        val listener = db.collection("tickets")
            .whereEqualTo("buildingId", buildingId)
            .addSnapshotListener { snapshot, error ->
                if (error != null || snapshot == null) {
                    trySend(emptyList())
                    return@addSnapshotListener
                }
                val list = snapshot.documents.mapNotNull { it.toObject(Ticket::class.java) }
                    .sortedByDescending { it.createdAt }
                trySend(list)
            }
        awaitClose { listener.remove() }
    }

    fun getTicketFlow(ticketId: String): Flow<Ticket?> = callbackFlow {
        if (ticketId.isEmpty()) {
            trySend(null)
            close()
            return@callbackFlow
        }
        val listener = db.collection("tickets").document(ticketId)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    trySend(null)
                    return@addSnapshotListener
                }
                trySend(snapshot?.toObject(Ticket::class.java))
            }
        awaitClose { listener.remove() }
    }

    suspend fun approveEstimate(ticketId: String) {
        db.collection("tickets").document(ticketId).update(
            "status", "in_progress"
        ).await()
    }

    suspend fun rejectTicket(ticketId: String) {
        db.collection("tickets").document(ticketId).update(
            "status", "rejected"
        ).await()
    }

    suspend fun submitEstimateOrEmergency(
        ticketId: String,
        estimatedTotal: Double,
        isEmergency: Boolean,
        emergencyReason: String
    ) {
        val updates = mutableMapOf<String, Any>()
        if (isEmergency) {
            if (emergencyReason.trim().isEmpty()) {
                throw IllegalArgumentException("Emergency reason must be provided.")
            }
            updates["isEmergencyOverride"] = true
            updates["emergencyReason"] = emergencyReason.trim()
            updates["status"] = "in_progress"
        } else {
            updates["totalCost"] = estimatedTotal
            if (estimatedTotal > 2000.0) {
                updates["status"] = "awaiting_approval"
            } else {
                updates["status"] = "in_progress"
            }
        }
        db.collection("tickets").document(ticketId).update(updates).await()
    }

    suspend fun completeJob(
        ticket: Ticket,
        vendorName: String,
        vendorPhone: String,
        partsCost: Double,
        laborCost: Double,
        pettyCashCost: Double,
        paidFrom: String,
        chargedTo: String,
        enteredOtp: String
    ) {
        if (pettyCashCost > 500.0) {
            throw IllegalArgumentException("Petty cash cost cannot exceed 500 BDT.")
        }
        val total = partsCost + laborCost + pettyCashCost

        val isOtpMatch = enteredOtp.trim() == ticket.completionOtp && enteredOtp.trim().isNotEmpty()
        val newStatus = if (isOtpMatch) "completed" else "awaiting_verification"
        val isLockedNow = isOtpMatch
        val completedTime = if (isOtpMatch) System.currentTimeMillis() else null

        val updates = mutableMapOf<String, Any?>(
            "vendorName" to vendorName.trim(),
            "vendorPhone" to vendorPhone.trim(),
            "partsCost" to partsCost,
            "laborCost" to laborCost,
            "pettyCashCost" to pettyCashCost,
            "totalCost" to total,
            "paidFrom" to paidFrom,
            "chargedTo" to chargedTo,
            "status" to newStatus,
            "isLocked" to isLockedNow,
            "completedAt" to completedTime
        )

        try {
            db.collection("tickets").document(ticket.id).update(updates).await()
        } catch (e: Exception) {
            e.printStackTrace()
            // Queue offline
            val json = JSONObject().apply {
                put("ticketId", ticket.id)
                updates.forEach { (k, v) -> put(k, v ?: JSONObject.NULL) }
            }
            pendingDao.insert(
                PendingSyncEntity(
                    type = "COMPLETE_JOB",
                    payloadJson = json.toString()
                )
            )
            SyncWorker.enqueueSync(context)
        }
    }

    suspend fun confirmAndLockBill(ticketId: String) {
        db.collection("tickets").document(ticketId).update(mapOf(
            "status" to "completed",
            "isLocked" to true,
            "completedAt" to System.currentTimeMillis()
        )).await()
    }

    suspend fun triggerManualSync() {
        SyncWorker.enqueueSync(context)
    }
}
