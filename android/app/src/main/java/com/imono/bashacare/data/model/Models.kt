package com.imono.bashacare.data.model

import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.PropertyName

data class UsernameDoc(
    val email: String = "",
    val uid: String = ""
)

data class Membership(
    val role: String = "tenant", // "admin", "manager", "owner", "tenant"
    val flatId: String = "",
    val status: String = "pending", // "pending", "approved", "rejected"
    @get:PropertyName("isFoundingOwner")
    @set:PropertyName("isFoundingOwner")
    var isFoundingOwner: Boolean = false
)

data class User(
    @DocumentId
    val uid: String = "",
    val fullName: String = "",
    val username: String = "",
    val email: String = "",
    val phone: String = "",
    val activeBuildingId: String = "",
    val memberships: Map<String, Membership> = emptyMap()
)

data class Building(
    @DocumentId
    val buildingId: String = "",
    val apartmentCode: String = "",
    val name: String = "",
    val address: String = "",
    val createdBy: String = "",
    val majorRepairThreshold: Double = 2000.0,
    val pettyCashCap: Double = 500.0
)

data class Flat(
    @DocumentId
    val docId: String = "", // buildingId_flatId
    val buildingId: String = "",
    val flatNumber: String = "",
    val ownerId: String = "",
    val activeTenantId: String = "",
    val tenantMoveInDate: Long = 0L
)

data class Ticket(
    @DocumentId
    val id: String = "",
    val buildingId: String = "",
    val flatId: String = "",
    val title: String = "",
    val description: String = "",
    val category: String = "Plumbing", // "Plumbing", "Electrical", "Lift/Generator", "Civil"
    val scope: String = "flat", // "flat", "common"
    @get:PropertyName("isInterFlat")
    @set:PropertyName("isInterFlat")
    var isInterFlat: Boolean = false,
    val preferredSlot: String = "9AM-12PM", // "9AM-12PM", "12PM-5PM", "5PM-9PM"
    val status: String = "open", // "open", "awaiting_approval", "in_progress", "awaiting_verification", "completed", "rejected"
    val vendorName: String = "",
    val vendorPhone: String = "",
    val partsCost: Double = 0.0,
    val laborCost: Double = 0.0,
    val pettyCashCost: Double = 0.0,
    val totalCost: Double = 0.0,
    val paidFrom: String = "petty_cash", // "petty_cash", "committee_fund"
    val chargedTo: String = "flat", // "flat", "common_fund"
    @get:PropertyName("isEmergencyOverride")
    @set:PropertyName("isEmergencyOverride")
    var isEmergencyOverride: Boolean = false,
    val emergencyReason: String = "",
    @get:PropertyName("isLocked")
    @set:PropertyName("isLocked")
    var isLocked: Boolean = false,
    val completionOtp: String = "",
    val createdBy: String = "",
    val createdAt: Long = System.currentTimeMillis(),
    val completedAt: Long? = null
)

data class Notice(
    @DocumentId
    val id: String = "",
    val buildingId: String = "",
    val title: String = "",
    val body: String = "",
    val createdBy: String = "",
    val createdAt: Long = System.currentTimeMillis()
)
