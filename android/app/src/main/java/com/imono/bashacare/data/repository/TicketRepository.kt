package com.imono.bashacare.data.repository

import android.content.Context
import android.util.Log
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.imono.bashacare.BuildConfig
import com.imono.bashacare.data.local.AppDatabase
import com.imono.bashacare.data.local.PendingSyncEntity
import com.imono.bashacare.data.local.SyncWorker
import com.imono.bashacare.data.local.toEntity
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.model.toTicketSafe
import com.imono.bashacare.util.BashaCareConstants
import com.imono.bashacare.util.DomainMath
import com.imono.bashacare.util.isNetworkAvailable
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

class TicketRepository(
    private val context: Context,
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    private val appDb = AppDatabase.getDatabase(context)
    private val pendingDao = appDb.pendingSyncDao()
    private val cacheDao = appDb.cacheDao()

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
        val resolvedFlatId = if (scope == "common") "COMMON" else flatId.trim().uppercase()

        if (buildingId.isBlank()) {
            throw IllegalArgumentException("Active building is missing.")
        }
        if (title.isEmpty() || description.isEmpty()) {
            throw IllegalArgumentException("Title and Description cannot be empty.")
        }
        if (scope != "common" && resolvedFlatId.isEmpty()) {
            throw IllegalArgumentException("Flat Unit ID is required for flat tickets.")
        }

        val ticketRef = db.collection("tickets").document()
        val ticketId = ticketRef.id
        val otp = generateOtp()

        val ticket = Ticket(
            id = ticketId,
            buildingId = buildingId,
            flatId = resolvedFlatId,
            title = title,
            description = description,
            category = category,
            scope = scope,
            isInterFlat = if (scope == "common") false else isInterFlat,
            preferredSlot = preferredSlot,
            status = "open",
            chargedTo = if (scope == "common") "common_fund" else "flat",
            completionOtp = "", // Sealed server-side via S1 contract in ticket_secrets
            createdBy = createdByUid,
            createdAt = System.currentTimeMillis()
        )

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
            put("vendorName", ticket.vendorName)
            put("vendorPhone", ticket.vendorPhone)
            put("partsCost", ticket.partsCost)
            put("laborCost", ticket.laborCost)
            put("pettyCashCost", ticket.pettyCashCost)
            put("totalCost", ticket.totalCost)
            put("paidFrom", ticket.paidFrom)
            put("chargedTo", ticket.chargedTo)
            put("isEmergencyOverride", ticket.isEmergencyOverride)
            put("emergencyReason", ticket.emergencyReason)
            put("isLocked", ticket.isLocked)
            put("createdBy", ticket.createdBy)
            put("createdAt", ticket.createdAt)
        }

        if (!isNetworkAvailable(context)) {
            cacheDao.upsertTicket(ticket.toEntity(isSynced = false))
            pendingDao.insert(
                PendingSyncEntity(
                    type = "CREATE_TICKET",
                    payloadJson = json.toString(),
                    originatingUid = createdByUid,
                    originatingBuildingId = buildingId
                )
            )
            SyncWorker.enqueueSync(context)
            return ticket
        }

        try {
            ticketRef.set(ticket).await()
            val otpProvisioned = provisionTicketOtpApi(buildingId, ticket.id, otp)
            if (!otpProvisioned) {
                throw IllegalStateException("Ticket OTP provisioning failed for ${ticket.id}")
            }
            cacheDao.upsertTicket(ticket.toEntity(isSynced = true))
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            val isNonTransientRuleOrValidation =
                e is FirebaseFirestoreException && (
                    e.code == FirebaseFirestoreException.Code.PERMISSION_DENIED ||
                    e.code == FirebaseFirestoreException.Code.INVALID_ARGUMENT ||
                    e.code == FirebaseFirestoreException.Code.FAILED_PRECONDITION ||
                    e.code == FirebaseFirestoreException.Code.UNAUTHENTICATED
                )
            if (isNonTransientRuleOrValidation) {
                throw e
            }
            Log.e("TicketRepository", "Offline fallback queuing ticket ${ticket.id}: ${e.message}", e)
            cacheDao.upsertTicket(ticket.toEntity(isSynced = false))
            pendingDao.insert(
                PendingSyncEntity(
                    type = "CREATE_TICKET",
                    payloadJson = json.toString(),
                    originatingUid = createdByUid,
                    originatingBuildingId = buildingId
                )
            )
            SyncWorker.enqueueSync(context)
        }

        return ticket
    }

    fun getTicketsForBuildingFlow(
        buildingId: String,
        assignedFlats: List<String> = emptyList(),
        isTenant: Boolean = false,
        isOwner: Boolean = false,
        isAdmin: Boolean = false,
        isPureManager: Boolean = false,
        tenantMoveInDate: Long = 0L,
        onError: ((String) -> Unit)? = null
    ): Flow<List<Ticket>> = callbackFlow {
        if (buildingId.isBlank()) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }

        val isManagerOrAdmin = isAdmin || isPureManager
        val formattedFlats = assignedFlats.map { it.trim().uppercase() }.filter { it.isNotEmpty() }

        if (!isManagerOrAdmin && formattedFlats.isEmpty()) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }

        val cacheJob = launch(Dispatchers.IO) {
            cacheDao.getTicketsForBuildingFlow(buildingId).collect { entities ->
                val domains = entities.map { it.toDomain() }
                val filtered = if (!isManagerOrAdmin) {
                    domains.filter { ticket ->
                        val tkFlat = ticket.flatId.trim().uppercase()
                        val isCommon = ticket.scope == "common" || tkFlat == "COMMON"
                        val isMyFlat = formattedFlats.any { f -> f.equals(tkFlat, ignoreCase = true) }
                        val isMoveInValid = if (isTenant && !isCommon && tenantMoveInDate > 0L) ticket.createdAt >= tenantMoveInDate else true
                        (isCommon || isMyFlat) && isMoveInValid
                    }
                } else {
                    domains
                }
                trySend(filtered.sortedByDescending { it.createdAt })
            }
        }

        var listenerRegistrationFlat: com.google.firebase.firestore.ListenerRegistration? = null
        var listenerRegistrationCommon: com.google.firebase.firestore.ListenerRegistration? = null
        var listenerRegistrationAdmin: com.google.firebase.firestore.ListenerRegistration? = null

        if (isManagerOrAdmin) {
            listenerRegistrationAdmin = db.collection("tickets")
                .whereEqualTo("buildingId", buildingId)
                .addSnapshotListener { snapshot, error ->
                    if (error != null) {
                        Log.e("TicketRepository", "Tickets snapshot error: ${error.message}", error)
                        onError?.invoke("(tickets) ${error.localizedMessage ?: "Failed to sync tickets."}")
                        return@addSnapshotListener
                    }
                    if (snapshot == null) return@addSnapshotListener
                    val list = snapshot.documents.mapNotNull { it.toTicketSafe() }
                    this@callbackFlow.launch(Dispatchers.IO) {
                        cacheDao.reconcileRemoteTickets(buildingId, list.map { it.toEntity(isSynced = true) })
                    }
                }
        } else {
            var flatList = emptyList<Ticket>()
            var commonList = emptyList<Ticket>()

            fun reconcileMerged() {
                val validFlatList = if (isTenant && tenantMoveInDate > 0L) {
                    flatList.filter { it.createdAt >= tenantMoveInDate }
                } else flatList
                val merged = (validFlatList + commonList).distinctBy { it.id }
                this@callbackFlow.launch(Dispatchers.IO) {
                    cacheDao.reconcileRemoteTickets(buildingId, merged.map { it.toEntity(isSynced = true) })
                }
            }

            var flatQuery = db.collection("tickets")
                .whereEqualTo("buildingId", buildingId)
                .whereIn("flatId", formattedFlats)

            if (isTenant && tenantMoveInDate > 0L) {
                flatQuery = flatQuery.whereGreaterThanOrEqualTo("createdAt", tenantMoveInDate)
            }

            listenerRegistrationFlat = flatQuery.addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e("TicketRepository", "Flat tickets snapshot error: ${error.message}", error)
                    onError?.invoke("(tickets_flat) ${error.localizedMessage ?: "Failed to sync flat tickets."}")
                    return@addSnapshotListener
                }
                if (snapshot != null) {
                    flatList = snapshot.documents.mapNotNull { it.toTicketSafe() }
                    reconcileMerged()
                }
            }

            val commonQuery = db.collection("tickets")
                .whereEqualTo("buildingId", buildingId)
                .whereEqualTo("scope", "common")

            listenerRegistrationCommon = commonQuery.addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e("TicketRepository", "Common tickets snapshot error: ${error.message}", error)
                    onError?.invoke("(tickets_common) ${error.localizedMessage ?: "Failed to sync common tickets."}")
                    return@addSnapshotListener
                }
                if (snapshot != null) {
                    commonList = snapshot.documents.mapNotNull { it.toTicketSafe() }
                    reconcileMerged()
                }
            }
        }

        awaitClose {
            listenerRegistrationAdmin?.remove()
            listenerRegistrationFlat?.remove()
            listenerRegistrationCommon?.remove()
            cacheJob.cancel()
        }
    }

    fun getTicketFlow(ticketId: String): Flow<Ticket?> = callbackFlow {
        if (ticketId.isEmpty()) {
            trySend(null)
            close()
            return@callbackFlow
        }
        val listener = db.collection("tickets").document(ticketId)
            .addSnapshotListener { snapshot, error ->
                if (error != null || snapshot == null) {
                    trySend(null)
                    return@addSnapshotListener
                }
                trySend(snapshot.toTicketSafe())
            }
        awaitClose { listener.remove() }
    }

    suspend fun provisionTicketOtpApi(
        buildingId: String,
        ticketId: String,
        initialOtp: String? = null
    ): Boolean = withContext(Dispatchers.IO) {
        try {
            val currentUser = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser ?: return@withContext false
            val token = currentUser.getIdToken(false).await().token ?: return@withContext false
            val baseUrl = BuildConfig.API_BASE_URL.trimEnd('/')
            val url = URL("$baseUrl/api/tickets/otp")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 12_000
                readTimeout = 15_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Authorization", "Bearer $token")
            }
            val payload = JSONObject().apply {
                put("ticketId", ticketId)
                put("buildingId", buildingId)
                if (!initialOtp.isNullOrBlank()) put("initialOtp", initialOtp)
            }.toString().toByteArray(Charsets.UTF_8)
            conn.outputStream.use { it.write(payload) }
            val code = conn.responseCode
            code in 200..299
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            false
        }
    }

    suspend fun fetchTicketOtpApi(
        buildingId: String,
        ticketId: String,
        idToken: String,
        baseUrl: String = BuildConfig.API_BASE_URL
    ): String? = withContext(Dispatchers.IO) {
        try {
            val url = URL("$baseUrl/api/tickets/otp?ticketId=$ticketId&buildingId=$buildingId")
            val connection = url.openConnection() as HttpURLConnection
            connection.requestMethod = "GET"
            connection.setRequestProperty("Authorization", "Bearer $idToken")
            connection.connectTimeout = 10000
            connection.readTimeout = 10000

            if (connection.responseCode == 200) {
                val response = connection.inputStream.bufferedReader().use { it.readText() }
                val json = JSONObject(response)
                val otp = json.optString("completionOtp", "")
                if (otp.isNotBlank()) otp else null
            } else {
                Log.w("TicketRepository", "OTP API returned status ${connection.responseCode}")
                null
            }
        } catch (e: Exception) {
            Log.e("TicketRepository", "Failed to fetch OTP from API: ${e.message}", e)
            null
        }
    }

    suspend fun approveEstimate(ticketId: String) {
        val updates = mapOf<String, Any?>("status" to "in_progress")
        updateTicketFields(ticketId, updates)
    }

    suspend fun rejectTicket(ticketId: String) {
        val updates = mapOf<String, Any?>("status" to "open")
        updateTicketFields(ticketId, updates)
    }

    suspend fun submitEstimateOrEmergency(
        ticketId: String,
        estimatedTotal: Double,
        isEmergency: Boolean,
        emergencyReason: String
    ) {
        val updates = mutableMapOf<String, Any?>()
        if (isEmergency) {
            val reason = emergencyReason.trim()
            if (reason.isEmpty()) {
                throw IllegalArgumentException("Emergency justification reason must be provided.")
            }
            updates["isEmergencyOverride"] = true
            updates["emergencyReason"] = reason
            updates["status"] = "in_progress"
        } else {
            updates["totalCost"] = estimatedTotal
            if (DomainMath.requiresOwnerApproval(estimatedTotal, isEmergencyOverride = false)) {
                updates["status"] = BashaCareConstants.STATUS_AWAITING_APPROVAL
            } else {
                updates["status"] = BashaCareConstants.STATUS_IN_PROGRESS
            }
        }
        updateTicketFields(ticketId, updates)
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
        if (ticket.isLocked) {
            throw IllegalStateException("Ticket is locked and cannot be modified.")
        }
        if (!DomainMath.isPettyCashWithinCap(pettyCashCost)) {
            throw IllegalArgumentException("Petty cash cost cannot exceed ${BashaCareConstants.PETTY_CASH_CAP_BDT.toInt()} BDT.")
        }

        val total = partsCost + laborCost + pettyCashCost

        // Server-authoritative repair closure: OTP and verification are validated via submitCloseGate API
        var newStatus = BashaCareConstants.STATUS_AWAITING_VERIFICATION

        // Require Owner approval if cost > threshold unless isEmergencyOverride == true
        if (DomainMath.requiresOwnerApproval(total, ticket.isEmergencyOverride) && ticket.status == BashaCareConstants.STATUS_OPEN) {
            newStatus = BashaCareConstants.STATUS_AWAITING_APPROVAL
        }

        val isLockedNow = (newStatus == "completed")
        val completedTime = if (isLockedNow) System.currentTimeMillis() else null

        val updates = mapOf<String, Any?>(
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

        updateTicketFields(ticket.id, updates)
    }

    suspend fun confirmAndLockBill(ticketId: String) {
        val updates = mapOf<String, Any?>(
            "status" to "completed",
            "isLocked" to true,
            "completedAt" to System.currentTimeMillis()
        )
        updateTicketFields(ticketId, updates)
    }

    suspend fun updateTicketFields(
        ticketId: String,
        updates: Map<String, Any?>
    ) {
        val existingEntity = cacheDao.getTicketById(ticketId)
        existingEntity?.let { existing ->
            val updated = existing.copy(
                status = (updates["status"] as? String) ?: existing.status,
                vendorName = (updates["vendorName"] as? String) ?: existing.vendorName,
                vendorPhone = (updates["vendorPhone"] as? String) ?: existing.vendorPhone,
                partsCost = (updates["partsCost"] as? Number)?.toDouble() ?: existing.partsCost,
                laborCost = (updates["laborCost"] as? Number)?.toDouble() ?: existing.laborCost,
                pettyCashCost = (updates["pettyCashCost"] as? Number)?.toDouble() ?: existing.pettyCashCost,
                totalCost = (updates["totalCost"] as? Number)?.toDouble() ?: existing.totalCost,
                paidFrom = (updates["paidFrom"] as? String) ?: existing.paidFrom,
                chargedTo = (updates["chargedTo"] as? String) ?: existing.chargedTo,
                isEmergencyOverride = (updates["isEmergencyOverride"] as? Boolean) ?: existing.isEmergencyOverride,
                emergencyReason = (updates["emergencyReason"] as? String) ?: existing.emergencyReason,
                isLocked = (updates["isLocked"] as? Boolean) ?: existing.isLocked,
                completedAt = if (updates.containsKey("completedAt")) (updates["completedAt"] as? Number)?.toLong() else existing.completedAt,
                isSynced = false
            )
            cacheDao.upsertTicket(updated)
        }

        val json = JSONObject().apply {
            put("ticketId", ticketId)
            updates.forEach { (k, v) -> put(k, v ?: JSONObject.NULL) }
        }

        val curUid = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid
        val buildingId = existingEntity?.buildingId

        if (!isNetworkAvailable(context)) {
            pendingDao.insert(
                PendingSyncEntity(
                    type = "UPDATE_TICKET",
                    payloadJson = json.toString(),
                    originatingUid = curUid,
                    originatingBuildingId = buildingId
                )
            )
            SyncWorker.enqueueSync(context)
            return
        }

        try {
            db.collection("tickets").document(ticketId).update(updates).await()
            cacheDao.markTicketSynced(ticketId)
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("TicketRepository", "Offline fallback queuing update $ticketId: ${e.message}", e)
            pendingDao.insert(
                PendingSyncEntity(
                    type = "UPDATE_TICKET",
                    payloadJson = json.toString(),
                    originatingUid = curUid,
                    originatingBuildingId = buildingId
                )
            )
            SyncWorker.enqueueSync(context)
        }
    }

    suspend fun appendPhotoUrlToLocalCache(
        ticketId: String,
        kind: String,
        url: String
    ) {
        val cleanUrl = url.trim()
        if (cleanUrl.isBlank()) return
        val existing = cacheDao.getTicketById(ticketId) ?: return
        val domain = existing.toDomain()
        val updatedDomain = when (kind) {
            "PROOF_PHOTO" -> domain.copy(
                proofPhotoUrls = (domain.proofPhotoUrls + cleanUrl).distinct().take(2)
            )
            "RECEIPT_PHOTO" -> {
                val merged = (domain.getAllReceiptPhotoUrls() + cleanUrl).distinct().take(2)
                domain.copy(
                    receiptPhotoUrls = merged,
                    receiptPhotoUrl = merged.firstOrNull() ?: cleanUrl,
                    receiptUploadedAt = domain.receiptUploadedAt ?: System.currentTimeMillis(),
                    receiptVerificationStatus = if (domain.receiptVerificationStatus == "verified") "verified" else "unverified"
                )
            }
            else -> domain.copy(
                issuePhotoUrls = (domain.issuePhotoUrls + cleanUrl).distinct().take(3)
            )
        }
        cacheDao.upsertTicket(updatedDomain.toEntity(isSynced = existing.isSynced))
    }

    suspend fun triggerManualSync() {
        SyncWorker.enqueueSync(context)
    }

    suspend fun clearLocalCache() {
        cacheDao.clearAllTickets()
        cacheDao.clearAllNotices()
    }

    suspend fun clearAllPendingMutations() {
        pendingDao.clearAll()
    }
}
