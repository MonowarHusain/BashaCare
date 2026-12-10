package com.imono.bashacare.data.repository

import android.util.Log
import com.google.firebase.firestore.FirebaseFirestore
import com.imono.bashacare.data.model.Building
import com.imono.bashacare.data.model.Flat
import com.imono.bashacare.data.model.JoinRequest
import com.imono.bashacare.data.model.Membership
import com.imono.bashacare.data.model.Notice
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.model.User
import com.imono.bashacare.data.model.toBuildingSafe
import com.imono.bashacare.data.model.toFlatSafe
import com.imono.bashacare.data.model.toJoinRequestSafe
import com.imono.bashacare.data.model.toUserSafe
import com.imono.bashacare.util.PhoneValidation
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

class BuildingRepository(
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {

    private fun generateApartmentCode(): String {
        val rand = (1000..9999).random()
        return "BSH-$rand"
    }

    suspend fun createBuilding(
        uid: String,
        nameInput: String,
        addressInput: String,
        flatNumberInput: String
    ): String {
        val name = nameInput.trim()
        val address = addressInput.trim()
        val flatNo = flatNumberInput.trim().uppercase()

        if (name.isEmpty() || address.isEmpty() || flatNo.isEmpty()) {
            throw IllegalArgumentException("Apartment Name, Address, and Flat Number cannot be empty.")
        }

        val userRef = db.collection("users").document(uid)
        val userSnap = userRef.get().await()
        val user = userSnap.toUserSafe() ?: User(uid = uid)

        val now = System.currentTimeMillis()
        val code = generateApartmentCode()
        val buildingRef = db.collection("buildings").document()
        val buildingId = buildingRef.id

        val building = Building(
            buildingId = buildingId,
            apartmentCode = code,
            name = name,
            address = address,
            createdBy = uid,
            majorRepairThreshold = 2000.0,
            pettyCashCap = 500.0,
            managerPhone = user.phone
        )

        val flatDocId = "${buildingId}_$flatNo"
        val flatRef = db.collection("flats").document(flatDocId)
        val flat = Flat(
            docId = flatDocId,
            buildingId = buildingId,
            flatNumber = flatNo,
            ownerId = uid,
            activeTenantId = "",
            tenantMoveInDate = 0L
        )

        val updatedMemberships = user.memberships.toMutableMap()
        updatedMemberships[buildingId] = Membership(
            buildingId = buildingId,
            apartmentCode = code,
            buildingName = name,
            role = "admin",
            flatId = flatNo,
            flatIds = listOf(flatNo),
            status = "approved",
            isFoundingOwner = true,
            joinedAt = now,
            approvedAt = now
        )

        val batch = db.batch()
        batch.set(buildingRef, building)
        batch.set(flatRef, flat)
        batch.update(userRef, mapOf(
            "activeBuildingId" to buildingId,
            "memberships" to updatedMemberships
        ))
        batch.commit().await()

        return buildingId
    }

    suspend fun joinBuilding(
        uid: String,
        apartmentCodeInput: String,
        role: String,
        flatNumberInput: String
    ) {
        val code = apartmentCodeInput.trim().uppercase()
        val flatNo = flatNumberInput.trim().uppercase()

        if (code.isEmpty() || flatNo.isEmpty()) {
            throw IllegalArgumentException("Apartment Code and Flat Number cannot be empty.")
        }

        val querySnap = db.collection("buildings")
            .whereEqualTo("apartmentCode", code)
            .limit(1)
            .get()
            .await()

        if (querySnap.isEmpty) {
            throw IllegalStateException("No apartment found with code '$code'.")
        }

        val buildingDoc = querySnap.documents[0]
        val building = buildingDoc.toBuildingSafe()
        val buildingId = buildingDoc.id
        val buildingName = building?.name ?: "Residential Apartment"
        val now = System.currentTimeMillis()

        val userRef = db.collection("users").document(uid)
        val userSnap = userRef.get().await()
        val user = userSnap.toUserSafe() ?: User(uid = uid)

        val updatedMemberships = user.memberships.toMutableMap()
        updatedMemberships[buildingId] = Membership(
            buildingId = buildingId,
            apartmentCode = code,
            buildingName = buildingName,
            role = role,
            flatId = flatNo,
            flatIds = listOf(flatNo),
            status = "pending",
            isFoundingOwner = false,
            joinedAt = now,
            approvedAt = null
        )

        val batch = db.batch()
        batch.update(userRef, mapOf(
            "activeBuildingId" to buildingId,
            "memberships" to updatedMemberships
        ))

        val joinReqDocId = "${buildingId}_${uid}"
        val joinReqRef = db.collection("join_requests").document(joinReqDocId)
        val joinRequest = JoinRequest(
            id = joinReqDocId,
            buildingId = buildingId,
            apartmentCode = code,
            buildingName = buildingName,
            uid = uid,
            fullName = user.fullName.ifBlank { user.username.ifBlank { "Resident" } },
            username = user.username,
            email = user.email,
            phone = user.phone,
            flatId = flatNo,
            role = role,
            tenantMoveInDate = if (role == "tenant") now else 0L,
            status = "pending",
            createdAt = now
        )
        batch.set(joinReqRef, joinRequest)

        batch.commit().await()
    }

    suspend fun setActiveBuilding(uid: String, buildingId: String) {
        db.collection("users").document(uid).update("activeBuildingId", buildingId).await()
    }

    suspend fun assignRole(
        callerUid: String,
        targetUid: String,
        buildingId: String,
        newRole: String
    ) {
        val callerRef = db.collection("users").document(callerUid)
        val callerSnap = callerRef.get().await()
        val caller = callerSnap.toUserSafe() ?: throw IllegalStateException("Caller not found.")
        val callerMembership = caller.memberships[buildingId] ?: throw IllegalStateException("Caller membership not found.")
        if (!callerMembership.isFoundingOwner) {
            throw IllegalStateException("Only founding owner can assign or revoke manager role.")
        }

        val targetRef = db.collection("users").document(targetUid)
        val targetSnap = targetRef.get().await()
        val target = targetSnap.toUserSafe() ?: throw IllegalStateException("Target user not found.")
        val targetMembership = target.memberships[buildingId] ?: throw IllegalStateException("Target membership not found.")

        val updatedTargetMembership = targetMembership.copy(role = newRole)
        val updatedMemberships = target.memberships.toMutableMap()
        updatedMemberships[buildingId] = updatedTargetMembership

        targetRef.update("memberships", updatedMemberships).await()
    }

    fun getBuildingFlow(
        buildingId: String,
        onError: ((String) -> Unit)? = null
    ): Flow<Building?> = callbackFlow {
        if (buildingId.isBlank()) {
            trySend(null)
            close()
            return@callbackFlow
        }
        val listener = db.collection("buildings").document(buildingId)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e("BuildingRepository", "Building snapshot error: ${error.message}", error)
                    onError?.invoke("(buildings) ${error.localizedMessage ?: "Failed to sync building details."}")
                    return@addSnapshotListener
                }
                if (snapshot == null) return@addSnapshotListener
                trySend(snapshot.toBuildingSafe())
            }
        awaitClose { listener.remove() }
    }

    fun getPendingMembersFlow(
        buildingId: String,
        activeRole: String = "",
        isApproved: Boolean = false,
        onError: ((String) -> Unit)? = null
    ): Flow<List<Pair<User, Membership>>> = callbackFlow {
        if (buildingId.isBlank() || !isApproved || activeRole !in setOf("admin", "manager")) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }
        val listener = db.collection("join_requests")
            .whereEqualTo("buildingId", buildingId)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e("BuildingRepository", "Join requests snapshot error: ${error.message}", error)
                    onError?.invoke("(join_requests) ${error.localizedMessage ?: "Failed to sync member requests."}")
                    return@addSnapshotListener
                }
                if (snapshot == null) return@addSnapshotListener
                val pendingList = snapshot.documents
                    .mapNotNull { it.toJoinRequestSafe() }
                    .filter { it.status == "pending" }
                    .sortedByDescending { it.createdAt }
                    .map { req ->
                        val membership = Membership(
                            buildingId = req.buildingId.ifBlank { buildingId },
                            apartmentCode = req.apartmentCode,
                            buildingName = req.buildingName,
                            role = req.role,
                            flatId = req.flatId,
                            status = req.status,
                            isFoundingOwner = false,
                            joinedAt = req.createdAt
                        )
                        val user = User(
                            uid = req.uid,
                            fullName = req.fullName.ifBlank { req.username.ifBlank { "Resident" } },
                            username = req.username,
                            email = req.email,
                            phone = req.phone,
                            activeBuildingId = buildingId,
                            memberships = mapOf(buildingId to membership)
                        )
                        Pair(user, membership)
                    }
                trySend(pendingList)
            }
        awaitClose { listener.remove() }
    }

    suspend fun approveMembership(targetUid: String, buildingId: String) {
        val now = System.currentTimeMillis()
        val userRef = db.collection("users").document(targetUid)
        val userSnap = userRef.get().await()
        val user = userSnap.toUserSafe() ?: throw IllegalStateException("User not found.")

        val querySnap = db.collection("join_requests")
            .whereEqualTo("buildingId", buildingId)
            .get().await()
        val matchingReqs = querySnap.documents
            .mapNotNull { it.toJoinRequestSafe() }
            .filter { it.uid == targetUid && it.status == "pending" }
        val latestReq = matchingReqs.maxByOrNull { it.createdAt }

        val m = user.memberships[buildingId] ?: latestReq?.let {
            Membership(
                buildingId = buildingId,
                apartmentCode = it.apartmentCode,
                buildingName = it.buildingName,
                role = it.role,
                flatId = it.flatId,
                status = "pending",
                isFoundingOwner = false,
                joinedAt = it.createdAt
            )
        } ?: throw IllegalStateException("Membership not found.")

        val flatNo = m.flatId.trim().uppercase()
        val updatedFlatIds = if (m.flatIds.isNotEmpty()) m.flatIds else if (flatNo.isNotEmpty()) listOf(flatNo) else emptyList()
        val updatedMembership = m.copy(
            buildingId = buildingId,
            flatIds = updatedFlatIds,
            status = "approved",
            approvedAt = now
        )

        val updatedMemberships = user.memberships.toMutableMap()
        updatedMemberships[buildingId] = updatedMembership

        val batch = db.batch()
        batch.update(userRef, mapOf(
            "activeBuildingId" to buildingId,
            "memberships" to updatedMemberships
        ))

        val deterministicReqId = "${buildingId}_${targetUid}"
        val deterministicReqRef = db.collection("join_requests").document(deterministicReqId)
        val deterministicSnap = deterministicReqRef.get().await()
        if (deterministicSnap.exists()) {
            batch.update(deterministicReqRef, mapOf("status" to "approved", "reviewedAt" to now))
        }
        for (req in matchingReqs) {
            if (req.id != deterministicReqId) {
                batch.update(
                    db.collection("join_requests").document(req.id),
                    mapOf("status" to "approved", "reviewedAt" to now)
                )
            }
        }

        // Update or create Flat document
        val flatDocId = "${buildingId}_$flatNo"
        val flatRef = db.collection("flats").document(flatDocId)
        val flatSnap = flatRef.get().await()
        var flat = flatSnap.toFlatSafe() ?: Flat(
            docId = flatDocId,
            buildingId = buildingId,
            flatNumber = flatNo
        )

        if (m.role == "owner" || m.role == "admin") {
            flat = flat.copy(ownerId = targetUid)
        } else if (m.role == "tenant") {
            val moveInMs = latestReq?.tenantMoveInDate?.takeIf { it > 0L } ?: now
            flat = flat.copy(
                activeTenantId = targetUid,
                tenantMoveInDate = moveInMs
            )
        }
        batch.set(flatRef, flat)

        batch.commit().await()
    }

    suspend fun rejectMembership(targetUid: String, buildingId: String) {
        val now = System.currentTimeMillis()
        val userRef = db.collection("users").document(targetUid)
        val userSnap = userRef.get().await()
        val user = userSnap.toUserSafe() ?: throw IllegalStateException("User not found.")

        val querySnap = db.collection("join_requests")
            .whereEqualTo("buildingId", buildingId)
            .get().await()
        val matchingReqs = querySnap.documents
            .mapNotNull { it.toJoinRequestSafe() }
            .filter { it.uid == targetUid && it.status == "pending" }

        val batch = db.batch()
        user.memberships[buildingId]?.let { m ->
            val updatedMembership = m.copy(status = "rejected")
            val updatedMemberships = user.memberships.toMutableMap()
            updatedMemberships[buildingId] = updatedMembership
            batch.update(userRef, "memberships", updatedMemberships)
        }

        val deterministicReqId = "${buildingId}_${targetUid}"
        val deterministicReqRef = db.collection("join_requests").document(deterministicReqId)
        val deterministicSnap = deterministicReqRef.get().await()
        if (deterministicSnap.exists()) {
            batch.update(deterministicReqRef, mapOf("status" to "rejected", "reviewedAt" to now))
        }
        for (req in matchingReqs) {
            if (req.id != deterministicReqId) {
                batch.update(
                    db.collection("join_requests").document(req.id),
                    mapOf("status" to "rejected", "reviewedAt" to now)
                )
            }
        }

        batch.commit().await()
    }

    fun getFlatFlow(
        buildingId: String,
        flatId: String,
        onError: ((String) -> Unit)? = null
    ): Flow<Flat?> = callbackFlow {
        val cleanFlat = flatId.trim()
        if (
            buildingId.isBlank() ||
            cleanFlat.isBlank() ||
            cleanFlat.equals("Office", ignoreCase = true) ||
            cleanFlat.equals("Common", ignoreCase = true)
        ) {
            trySend(null)
            close()
            return@callbackFlow
        }
        val docId = "${buildingId}_$cleanFlat"
        val listener = db.collection("flats").document(docId)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e("BuildingRepository", "Flat snapshot error: ${error.message}", error)
                    onError?.invoke("(flats) ${error.localizedMessage ?: "Failed to sync flat details."}")
                    return@addSnapshotListener
                }
                if (snapshot == null) return@addSnapshotListener
                trySend(snapshot.toFlatSafe())
            }
        awaitClose { listener.remove() }
    }

    suspend fun loadDemoData(buildingId: String, currentUid: String) {
        if (buildingId.isEmpty() || currentUid.isEmpty()) return

        val batch = db.batch()

        // 1. 3 Flats (flats/{buildingId}_{flatNumber})
        val flats = listOf(
            Flat(
                docId = "${buildingId}_4A",
                buildingId = buildingId,
                flatNumber = "4A",
                ownerId = "",
                activeTenantId = "",
                tenantMoveInDate = 0L
            ),
            Flat(
                docId = "${buildingId}_5B",
                buildingId = buildingId,
                flatNumber = "5B",
                ownerId = "",
                activeTenantId = "",
                tenantMoveInDate = 1761955200000L
            ),
            Flat(
                docId = "${buildingId}_6A",
                buildingId = buildingId,
                flatNumber = "6A",
                ownerId = "",
                activeTenantId = "",
                tenantMoveInDate = 0L
            )
        )
        flats.forEach { flat ->
            val ref = db.collection("flats").document(flat.docId)
            batch.set(ref, flat)
        }

        // 2. 6 Tickets (tickets/demo_t1_${buildingId} .. demo_t6_${buildingId})
        val now = System.currentTimeMillis()
        val tickets = listOf(
            Ticket(
                id = "demo_t1_$buildingId",
                buildingId = buildingId,
                flatId = "5B",
                title = "Kitchen sink pipe leak",
                description = "Kitchen sink pipe leak",
                category = "Plumbing",
                scope = "flat",
                isInterFlat = false,
                preferredSlot = "9AM-12PM",
                status = "open",
                vendorName = "",
                vendorPhone = "",
                partsCost = 0.0,
                laborCost = 0.0,
                pettyCashCost = 0.0,
                totalCost = 0.0,
                paidFrom = "petty_cash",
                chargedTo = "flat",
                isEmergencyOverride = false,
                emergencyReason = "",
                isLocked = false,
                completionOtp = "4829",
                createdBy = currentUid,
                createdAt = now,
                completedAt = null
            ),
            Ticket(
                id = "demo_t2_$buildingId",
                buildingId = buildingId,
                flatId = "5B",
                title = "Bathroom ceiling dampness from 6B",
                description = "Bathroom ceiling dampness from 6B",
                category = "Civil",
                scope = "flat",
                isInterFlat = true,
                preferredSlot = "9AM-12PM",
                status = "awaiting_approval",
                vendorName = "Kamal Mistry",
                vendorPhone = "01711-234567",
                partsCost = 2400.0,
                laborCost = 1000.0,
                pettyCashCost = 150.0,
                totalCost = 3550.0,
                paidFrom = "committee_fund",
                chargedTo = "flat",
                isEmergencyOverride = false,
                emergencyReason = "",
                isLocked = false,
                completionOtp = "5192",
                createdBy = currentUid,
                createdAt = now,
                completedAt = null
            ),
            Ticket(
                id = "demo_t3_$buildingId",
                buildingId = buildingId,
                flatId = "COMMON",
                title = "Main generator ATS switch burnout",
                description = "Main generator ATS switch burnout",
                category = "Lift/Generator",
                scope = "common",
                isInterFlat = false,
                preferredSlot = "9AM-12PM",
                status = "in_progress",
                vendorName = "PowerTech BD",
                vendorPhone = "01912-456789",
                partsCost = 3200.0,
                laborCost = 1000.0,
                pettyCashCost = 0.0,
                totalCost = 4200.0,
                paidFrom = "committee_fund",
                chargedTo = "common_fund",
                isEmergencyOverride = true,
                emergencyReason = "Full building power outage during load-shedding",
                isLocked = false,
                completionOtp = "6041",
                createdBy = currentUid,
                createdAt = now,
                completedAt = null
            ),
            Ticket(
                id = "demo_t4_$buildingId",
                buildingId = buildingId,
                flatId = "4A",
                title = "Main breaker tripping repeatedly",
                description = "Main breaker tripping repeatedly",
                category = "Electrical",
                scope = "flat",
                isInterFlat = false,
                preferredSlot = "9AM-12PM",
                status = "awaiting_verification",
                vendorName = "Sohel Electric",
                vendorPhone = "01819-876543",
                partsCost = 950.0,
                laborCost = 500.0,
                pettyCashCost = 300.0,
                totalCost = 1750.0,
                paidFrom = "petty_cash",
                chargedTo = "flat",
                isEmergencyOverride = false,
                emergencyReason = "",
                isLocked = false,
                completionOtp = "7314",
                createdBy = currentUid,
                createdAt = now,
                completedAt = null
            ),
            Ticket(
                id = "demo_t5_$buildingId",
                buildingId = buildingId,
                flatId = "4A",
                title = "Balcony rainwater drain unclogging",
                description = "Balcony rainwater drain unclogging",
                category = "Plumbing",
                scope = "flat",
                isInterFlat = false,
                preferredSlot = "9AM-12PM",
                status = "completed",
                vendorName = "Kamal Mistry",
                vendorPhone = "01711-234567",
                partsCost = 200.0,
                laborCost = 400.0,
                pettyCashCost = 100.0,
                totalCost = 700.0,
                paidFrom = "petty_cash",
                chargedTo = "flat",
                isEmergencyOverride = false,
                emergencyReason = "",
                isLocked = true,
                completionOtp = "2910",
                createdBy = currentUid,
                createdAt = now - 86400000L,
                completedAt = now - 86400000L
            ),
            Ticket(
                id = "demo_t6_$buildingId",
                buildingId = buildingId,
                flatId = "5B",
                title = "Pre-handover main door lock replacement",
                description = "Pre-handover main door lock replacement",
                category = "Civil",
                scope = "flat",
                isInterFlat = false,
                preferredSlot = "9AM-12PM",
                status = "completed",
                vendorName = "",
                vendorPhone = "",
                partsCost = 1200.0,
                laborCost = 300.0,
                pettyCashCost = 0.0,
                totalCost = 1500.0,
                paidFrom = "petty_cash",
                chargedTo = "flat",
                isEmergencyOverride = false,
                emergencyReason = "",
                isLocked = true,
                completionOtp = "1184",
                createdBy = currentUid,
                createdAt = 1760486400000L,
                completedAt = 1760572800000L
            )
        )
        tickets.forEach { ticket ->
            val ref = db.collection("tickets").document(ticket.id)
            batch.set(ref, ticket)
        }

        // 3. 3 Notices (notices/demo_n1_${buildingId} .. demo_n3_${buildingId})
        val notices = listOf(
            Notice(
                id = "demo_n1_$buildingId",
                buildingId = buildingId,
                title = "Water Tank Cleaning Schedule",
                body = "Friday 10 AM–2 PM water storage notice",
                createdBy = currentUid,
                createdAt = now
            ),
            Notice(
                id = "demo_n2_$buildingId",
                buildingId = buildingId,
                title = "লিফট সার্ভিসিং নোটিশ",
                body = "আগামীকাল সকাল ১১টা থেকে দুপুর ১টা পর্যন্ত মেইন লিফট রুটিন সার্ভিসিংয়ের জন্য বন্ধ থাকবে।",
                createdBy = currentUid,
                createdAt = now
            ),
            Notice(
                id = "demo_n3_$buildingId",
                buildingId = buildingId,
                title = "December Service Charge Reminder",
                body = "Please settle November repair dues and December service charges (৳4,500) by Dec 10.",
                createdBy = currentUid,
                createdAt = now
            )
        )
        notices.forEach { notice ->
            val ref = db.collection("notices").document(notice.id)
            batch.set(ref, notice)
        }

        batch.commit().await()
    }

    suspend fun updateBuildingSettings(
        buildingId: String,
        monthlyServiceCharge: Double,
        paymentDueDay: Int,
        bkashNumber: String,
        paymentInstructions: String
    ) {
        if (buildingId.isBlank()) return
        val updates = mapOf<String, Any>(
            "monthlyServiceCharge" to monthlyServiceCharge,
            "paymentDueDay" to paymentDueDay,
            "bkashNumber" to bkashNumber.trim(),
            "paymentInstructions" to paymentInstructions.trim()
        )
        db.collection("buildings").document(buildingId).update(updates).await()
    }

    suspend fun updateBuildingNotice(buildingId: String, activeNotice: String) {
        if (buildingId.isBlank()) return
        db.collection("buildings").document(buildingId).update("activeNotice", activeNotice.trim()).await()
    }

    suspend fun fetchBuildingMemberships(buildingId: String): List<Membership> {
        if (buildingId.isBlank()) return emptyList()
        val snap = db.collection("memberships")
            .whereEqualTo("buildingId", buildingId)
            .get()
            .await()
        return snap.documents.mapNotNull { doc ->
            try {
                doc.toObject(Membership::class.java)
            } catch (_: Exception) {
                null
            }
        }
    }

    suspend fun inviteOrAddMemberByAdmin(
        buildingId: String,
        adminUid: String,
        fullName: String,
        phone11: String,
        email: String,
        flatNumber: String,
        role: String
    ) {
        val cleanPhone = PhoneValidation.normalizeInput(phone11)
        val cleanEmail = email.trim().lowercase()
        val cleanFlat = flatNumber.trim().uppercase()
        val cleanName = fullName.trim()

        if (cleanName.isBlank()) throw IllegalArgumentException("Full Name is required.")
        if (!PhoneValidation.isValidBdMobile(cleanPhone) && cleanEmail.isBlank()) {
            throw IllegalArgumentException("A valid 11-digit BD Phone Number or Email is required.")
        }

        val now = System.currentTimeMillis()
        val targetUid = "user_${cleanPhone.ifBlank { cleanEmail.replace("@", "_").replace(".", "_") }}"

        val userRef = db.collection("users").document(targetUid)
        val userSnap = userRef.get().await()
        val existingUser = if (userSnap.exists()) userSnap.toUserSafe() else null

        val updatedMemberships = (existingUser?.memberships ?: emptyMap()).toMutableMap()
        updatedMemberships[buildingId] = Membership(
            buildingId = buildingId,
            buildingName = "",
            role = role.lowercase(),
            flatId = cleanFlat,
            flatIds = if (cleanFlat.isNotBlank()) listOf(cleanFlat) else emptyList(),
            status = "approved",
            joinedAt = now
        )

        val updatedUser = User(
            uid = targetUid,
            fullName = cleanName.ifBlank { existingUser?.fullName ?: "" },
            phone = cleanPhone.ifBlank { existingUser?.phone ?: "" },
            email = cleanEmail.ifBlank { existingUser?.email ?: "" },
            activeBuildingId = buildingId,
            memberships = updatedMemberships
        )

        val batch = db.batch()
        batch.set(userRef, updatedUser)

        val memRef = db.collection("memberships").document("${buildingId}_${targetUid}")
        val memDoc = mapOf(
            "docId" to "${buildingId}_${targetUid}",
            "buildingId" to buildingId,
            "uid" to targetUid,
            "fullName" to cleanName,
            "phone" to cleanPhone,
            "email" to cleanEmail,
            "flatId" to cleanFlat,
            "role" to role.lowercase(),
            "status" to "approved",
            "joinedAt" to now,
            "invitedBy" to adminUid
        )
        batch.set(memRef, memDoc)

        batch.commit().await()
    }

    suspend fun updateMemberRole(buildingId: String, uid: String, newRole: String) {
        val memRef = db.collection("memberships").document("${buildingId}_${uid}")
        memRef.update("role", newRole.lowercase()).await()

        val userRef = db.collection("users").document(uid)
        val userSnap = userRef.get().await()
        if (userSnap.exists()) {
            val user = userSnap.toUserSafe()
            if (user != null) {
                val updatedMemberships = user.memberships.toMutableMap()
                val existingMem = updatedMemberships[buildingId]
                if (existingMem != null) {
                    updatedMemberships[buildingId] = existingMem.copy(role = newRole.lowercase())
                    userRef.update("memberships", updatedMemberships).await()
                }
            }
        }
    }

    suspend fun removeMember(buildingId: String, uid: String) {
        val memRef = db.collection("memberships").document("${buildingId}_${uid}")
        memRef.delete().await()

        val userRef = db.collection("users").document(uid)
        val userSnap = userRef.get().await()
        if (userSnap.exists()) {
            val user = userSnap.toUserSafe()
            if (user != null) {
                val updatedMemberships = user.memberships.toMutableMap()
                updatedMemberships.remove(buildingId)
                userRef.update("memberships", updatedMemberships).await()
            }
        }
    }
}
