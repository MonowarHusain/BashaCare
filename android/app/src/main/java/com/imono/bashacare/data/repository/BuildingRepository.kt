package com.imono.bashacare.data.repository

import com.google.firebase.firestore.FirebaseFirestore
import com.imono.bashacare.data.model.Building
import com.imono.bashacare.data.model.Flat
import com.imono.bashacare.data.model.Membership
import com.imono.bashacare.data.model.User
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
        val flatNo = flatNumberInput.trim()

        if (name.isEmpty() || address.isEmpty() || flatNo.isEmpty()) {
            throw IllegalArgumentException("Apartment Name, Address, and Flat Number cannot be empty.")
        }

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
            pettyCashCap = 500.0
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

        val userRef = db.collection("users").document(uid)
        val userSnap = userRef.get().await()
        val user = userSnap.toObject(User::class.java) ?: User(uid = uid)

        val updatedMemberships = user.memberships.toMutableMap()
        updatedMemberships[buildingId] = Membership(
            role = "admin",
            flatId = flatNo,
            status = "approved",
            isFoundingOwner = true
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
        val flatNo = flatNumberInput.trim()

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
        val buildingId = buildingDoc.id

        val userRef = db.collection("users").document(uid)
        val userSnap = userRef.get().await()
        val user = userSnap.toObject(User::class.java) ?: User(uid = uid)

        val updatedMemberships = user.memberships.toMutableMap()
        updatedMemberships[buildingId] = Membership(
            role = role,
            flatId = flatNo,
            status = "pending",
            isFoundingOwner = false
        )

        val newActiveBuilding = if (user.activeBuildingId.isEmpty()) buildingId else user.activeBuildingId

        userRef.update(mapOf(
            "activeBuildingId" to newActiveBuilding,
            "memberships" to updatedMemberships
        )).await()
    }

    suspend fun setActiveBuilding(uid: String, buildingId: String) {
        db.collection("users").document(uid).update("activeBuildingId", buildingId).await()
    }

    fun getBuildingFlow(buildingId: String): Flow<Building?> = callbackFlow {
        if (buildingId.isEmpty()) {
            trySend(null)
            close()
            return@callbackFlow
        }
        val listener = db.collection("buildings").document(buildingId)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    trySend(null)
                    return@addSnapshotListener
                }
                trySend(snapshot?.toObject(Building::class.java))
            }
        awaitClose { listener.remove() }
    }

    fun getPendingMembersFlow(buildingId: String): Flow<List<Pair<User, Membership>>> = callbackFlow {
        if (buildingId.isEmpty()) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }
        val listener = db.collection("users")
            .addSnapshotListener { snapshot, error ->
                if (error != null || snapshot == null) {
                    trySend(emptyList())
                    return@addSnapshotListener
                }
                val pendingList = mutableListOf<Pair<User, Membership>>()
                for (doc in snapshot.documents) {
                    val user = doc.toObject(User::class.java) ?: continue
                    val m = user.memberships[buildingId]
                    if (m != null && m.status == "pending") {
                        pendingList.add(Pair(user, m))
                    }
                }
                trySend(pendingList)
            }
        awaitClose { listener.remove() }
    }

    suspend fun approveMembership(targetUid: String, buildingId: String) {
        val userRef = db.collection("users").document(targetUid)
        val userSnap = userRef.get().await()
        val user = userSnap.toObject(User::class.java) ?: throw IllegalStateException("User not found.")

        val m = user.memberships[buildingId] ?: throw IllegalStateException("Membership not found.")
        val updatedMembership = m.copy(status = "approved")

        val updatedMemberships = user.memberships.toMutableMap()
        updatedMemberships[buildingId] = updatedMembership

        val batch = db.batch()
        batch.update(userRef, "memberships", updatedMemberships)

        // Update or create Flat document
        val flatDocId = "${buildingId}_${m.flatId}"
        val flatRef = db.collection("flats").document(flatDocId)
        val flatSnap = flatRef.get().await()
        var flat = flatSnap.toObject(Flat::class.java) ?: Flat(
            docId = flatDocId,
            buildingId = buildingId,
            flatNumber = m.flatId
        )

        if (m.role == "owner" || m.role == "admin") {
            flat = flat.copy(ownerId = targetUid)
        } else if (m.role == "tenant") {
            flat = flat.copy(
                activeTenantId = targetUid,
                tenantMoveInDate = System.currentTimeMillis()
            )
        }
        batch.set(flatRef, flat)

        batch.commit().await()
    }

    suspend fun rejectMembership(targetUid: String, buildingId: String) {
        val userRef = db.collection("users").document(targetUid)
        val userSnap = userRef.get().await()
        val user = userSnap.toObject(User::class.java) ?: throw IllegalStateException("User not found.")

        val m = user.memberships[buildingId] ?: return
        val updatedMembership = m.copy(status = "rejected")

        val updatedMemberships = user.memberships.toMutableMap()
        updatedMemberships[buildingId] = updatedMembership

        userRef.update("memberships", updatedMemberships).await()
    }

    fun getFlatFlow(buildingId: String, flatId: String): Flow<Flat?> = callbackFlow {
        if (buildingId.isEmpty() || flatId.isEmpty()) {
            trySend(null)
            close()
            return@callbackFlow
        }
        val docId = "${buildingId}_$flatId"
        val listener = db.collection("flats").document(docId)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    trySend(null)
                    return@addSnapshotListener
                }
                trySend(snapshot?.toObject(Flat::class.java))
            }
        awaitClose { listener.remove() }
    }
}
