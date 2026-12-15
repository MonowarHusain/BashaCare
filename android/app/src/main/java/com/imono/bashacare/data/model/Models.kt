package com.imono.bashacare.data.model

import androidx.compose.runtime.Immutable
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.Exclude
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.PropertyName
import com.imono.bashacare.util.BashaCareConstants
import com.imono.bashacare.util.DomainMath
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

@Immutable
data class UsernameDoc(
    val email: String = "",
    val uid: String = ""
)

@Immutable
data class Membership(
    val buildingId: String = "",
    val apartmentCode: String = "",
    val buildingName: String = "",
    val role: String = "tenant", // "admin", "manager", "owner", "tenant"
    val flatId: String = "",
    val flatIds: List<String> = emptyList(),
    val tenantMoveInDate: Long = 0L,
    val status: String = "pending", // "pending", "approved", "rejected"
    @get:PropertyName("isFoundingOwner")
    @set:PropertyName("isFoundingOwner")
    var isFoundingOwner: Boolean = false,
    val joinedAt: Long = 0L,
    val approvedAt: Long? = null
) {
    fun isAdminRole(): Boolean =
        role.trim().equals("admin", ignoreCase = true) || isFoundingOwner

    fun isPureManagerRole(): Boolean =
        !isAdminRole() && role.trim().equals("manager", ignoreCase = true)

    fun isOwnerRole(): Boolean =
        !isAdminRole() && !isPureManagerRole() && role.trim().equals("owner", ignoreCase = true)

    fun isTenantRole(): Boolean =
        !isAdminRole() && !isPureManagerRole() && !isOwnerRole()

    fun hasResidentialFlat(): Boolean {
        return getAssignedFlats(this).any { f ->
            !f.equals("Office", ignoreCase = true) &&
                !f.equals("Common", ignoreCase = true)
        }
    }
}

fun getAssignedFlats(membership: Membership?): List<String> {
    if (membership == null) return emptyList()
    return DomainMath.resolveAssignedFlats(membership.flatId, membership.flatIds)
}

@Immutable
data class User(
    @DocumentId
    val uid: String = "",
    val fullName: String = "",
    val username: String = "",
    val email: String = "",
    val phone: String = "",
    val activeBuildingId: String = "",
    val memberships: Map<String, Membership> = emptyMap(),
    @get:PropertyName("isFoundingOwner")
    @set:PropertyName("isFoundingOwner")
    var isFoundingOwner: Boolean = false,
    val mustChangePassword: Boolean = false,
    val profileCompleted: Boolean = true,
    val invitedBy: String = ""
)

@Immutable
data class Building(
    @DocumentId
    val buildingId: String = "",
    val apartmentCode: String = "",
    val name: String = "",
    val address: String = "",
    val createdBy: String = "",
    val majorRepairThreshold: Double = BashaCareConstants.APPROVAL_THRESHOLD_BDT,
    val pettyCashCap: Double = BashaCareConstants.PETTY_CASH_CAP_BDT,
    val managerPhone: String = "",
    val monthlyServiceCharge: Double = 1500.0,
    val paymentDueDay: Int = 10,
    val bkashNumber: String = "",
    val paymentInstructions: String = "",
    val activeNotice: String = ""
)

@Immutable
data class Flat(
    @DocumentId
    val docId: String = "", // buildingId_flatId
    val buildingId: String = "",
    val flatNumber: String = "",
    val ownerId: String = "",
    val activeTenantId: String = "",
    val tenantMoveInDate: Long = 0L
)

@Immutable
@IgnoreExtraProperties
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
    val completedAt: Long? = null,
    val issuePhotoUrls: List<String> = emptyList(),
    val proofPhotoUrls: List<String> = emptyList(),
    val receiptPhotoUrls: List<String> = emptyList(),
    val receiptPhotoUrl: String = "",
    val receiptUploadedAt: Long? = null,
    val otpVerified: Boolean = false,
    val otpVerifiedAt: Long? = null,
    val receiptVerificationStatus: String = "none",
    val receiptVerifiedByUid: String = "",
    val receiptVerifiedByName: String = "",
    val receiptVerifiedAt: Long? = null,
    val receiptVerificationNote: String = ""
) {
    @Exclude
    fun getAllReceiptPhotoUrls(): List<String> {
        return (receiptPhotoUrls + listOf(receiptPhotoUrl))
            .map { it.trim() }
            .filter { it.isNotBlank() }
            .distinct()
            .take(2)
    }
}

@Immutable
data class Notice(
    @DocumentId
    val id: String = "",
    val buildingId: String = "",
    val title: String = "",
    val body: String = "",
    val createdBy: String = "",
    val createdAt: Long = System.currentTimeMillis()
)

@Immutable
data class JoinRequest(
    @DocumentId
    val id: String = "",
    val buildingId: String = "",
    val apartmentCode: String = "",
    val buildingName: String = "",
    val uid: String = "",
    val fullName: String = "",
    val username: String = "",
    val email: String = "",
    val phone: String = "",
    val flatId: String = "",
    val role: String = "tenant", // "owner" or "tenant"
    val tenantMoveInDate: Long = 0L,
    val status: String = "pending", // "pending", "approved", "rejected"
    val createdAt: Long = System.currentTimeMillis()
)

// Safe Epoch Parsing Helpers
fun parseEpochMillisAny(value: Any?): Long? {
    val nonNull = value ?: return null
    return when (nonNull) {
        is Timestamp -> nonNull.toDate().time
        is Date -> nonNull.time
        is Number -> nonNull.toLong()
        is String -> {
            val str = nonNull.trim()
            if (str.isEmpty()) return null
            val longVal = str.toLongOrNull()
            if (longVal != null) return longVal
            try {
                val formats = listOf(
                    "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
                    "yyyy-MM-dd'T'HH:mm:ss'Z'",
                    "yyyy-MM-dd'T'HH:mm:ss.SSSX",
                    "yyyy-MM-dd'T'HH:mm:ssX",
                    "yyyy-MM-dd"
                )
                for (fmt in formats) {
                    try {
                        val sdf = SimpleDateFormat(fmt, Locale.US)
                        sdf.timeZone = TimeZone.getTimeZone("UTC")
                        val d = sdf.parse(str)
                        if (d != null) return d.time
                    } catch (_: Exception) {}
                }
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                    try { return java.time.Instant.parse(str).toEpochMilli() } catch (_: Exception) {}
                    try { return java.time.OffsetDateTime.parse(str).toInstant().toEpochMilli() } catch (_: Exception) {}
                    try { return java.time.LocalDate.parse(str).atStartOfDay(java.time.ZoneOffset.UTC).toInstant().toEpochMilli() } catch (_: Exception) {}
                }
                null
            } catch (_: Exception) {
                null
            }
        }
        else -> null
    }
}

fun DocumentSnapshot.getEpochMillisOrNull(field: String): Long? = parseEpochMillisAny(get(field))

fun DocumentSnapshot.getEpochMillis(field: String): Long = getEpochMillisOrNull(field) ?: 0L

// Safe Parsing Extensions
fun DocumentSnapshot.toUserSafe(): User? {
    if (!exists()) return null
    return try {
        val membershipsRaw = get("memberships") as? Map<*, *>
        val membershipsMap = mutableMapOf<String, Membership>()
        membershipsRaw?.forEach { (k, v) ->
            if (k is String && v is Map<*, *>) {
                val rawFlatIds = (v["flatIds"] as? List<*>)
                    ?.mapNotNull { (it as? String)?.trim()?.takeIf { s -> s.isNotEmpty() } }
                    ?: emptyList()
                membershipsMap[k] = Membership(
                    buildingId = v["buildingId"] as? String ?: k,
                    apartmentCode = v["apartmentCode"] as? String ?: "",
                    buildingName = v["buildingName"] as? String ?: "",
                    role = v["role"] as? String ?: "tenant",
                    flatId = v["flatId"] as? String ?: "",
                    flatIds = rawFlatIds,
                    tenantMoveInDate = parseEpochMillisAny(v["tenantMoveInDate"]) ?: 0L,
                    status = v["status"] as? String ?: "pending",
                    isFoundingOwner = v["isFoundingOwner"] as? Boolean ?: (v["foundingOwner"] as? Boolean ?: false),
                    joinedAt = parseEpochMillisAny(v["joinedAt"]) ?: 0L,
                    approvedAt = parseEpochMillisAny(v["approvedAt"])
                )
            }
        }
        User(
            uid = id,
            fullName = getString("fullName") ?: "",
            username = (getString("username") ?: "").trim().lowercase(),
            email = getString("email") ?: "",
            phone = getString("phone") ?: "",
            activeBuildingId = getString("activeBuildingId") ?: "",
            memberships = membershipsMap,
            isFoundingOwner = getBoolean("isFoundingOwner") ?: (getBoolean("foundingOwner") ?: false),
            mustChangePassword = getBoolean("mustChangePassword") ?: false,
            profileCompleted = getBoolean("profileCompleted") ?: true,
            invitedBy = getString("invitedBy") ?: ""
        )
    } catch (e: Exception) {
        toObject(User::class.java)
    }
}

fun DocumentSnapshot.toBuildingSafe(): Building? {
    if (!exists()) return null
    return try {
        Building(
            buildingId = id,
            apartmentCode = getString("apartmentCode") ?: "",
            name = getString("name") ?: "",
            address = getString("address") ?: "",
            createdBy = getString("createdBy") ?: "",
            majorRepairThreshold = (get("majorRepairThreshold") as? Number)?.toDouble() ?: 2000.0,
            pettyCashCap = (get("pettyCashCap") as? Number)?.toDouble() ?: 500.0,
            managerPhone = getString("managerPhone") ?: ""
        )
    } catch (e: Exception) {
        toObject(Building::class.java)
    }
}

fun DocumentSnapshot.toFlatSafe(): Flat? {
    if (!exists()) return null
    return try {
        Flat(
            docId = id,
            buildingId = getString("buildingId") ?: "",
            flatNumber = getString("flatNumber") ?: getString("flatId") ?: "",
            ownerId = getString("ownerId") ?: "",
            activeTenantId = getString("activeTenantId") ?: "",
            tenantMoveInDate = getEpochMillis("tenantMoveInDate")
        )
    } catch (e: Exception) {
        toObject(Flat::class.java)
    }
}

fun DocumentSnapshot.toTicketSafe(): Ticket? {
    if (!exists()) return null
    return try {
        val rawStatus = getString("status") ?: "open"
        val normalizedStatus = if (rawStatus == "pending_approval") "awaiting_approval" else rawStatus
        val rawPaidFrom = getString("paidFrom") ?: "petty_cash"
        val normalizedPaidFrom = when (rawPaidFrom) {
            "MANAGER_PETTY_CASH", "petty_cash" -> "petty_cash"
            "COMMITTEE_FUND", "committee_fund" -> "committee_fund"
            else -> "petty_cash"
        }
        val rawChargedTo = getString("chargedTo") ?: "flat"
        val normalizedChargedTo = when (rawChargedTo) {
            "COMMON_FUND", "common_fund" -> "common_fund"
            "FLAT", "flat" -> "flat"
            else -> "flat"
        }
        val issueListPrimary = (get("issuePhotoUrls") as? List<*>)
            ?.mapNotNull { (it as? String)?.trim()?.takeIf { s -> s.isNotBlank() } }
            ?: emptyList()
        val issueListLegacy = (get("photoUrls") as? List<*>)
            ?.mapNotNull { (it as? String)?.trim()?.takeIf { s -> s.isNotBlank() } }
            ?: emptyList()
        val rawIssuePhotos = (issueListPrimary + issueListLegacy).distinct().take(3)
        val rawProofPhotos = (get("proofPhotoUrls") as? List<*>)
            ?.mapNotNull { (it as? String)?.trim()?.takeIf { s -> s.isNotBlank() } }
            ?.distinct()
            ?.take(2)
            ?: emptyList()
        val rawReceiptPhotos = (get("receiptPhotoUrls") as? List<*>)
            ?.mapNotNull { (it as? String)?.trim()?.takeIf { s -> s.isNotBlank() } }
            ?.distinct()
            ?.take(2)
            ?: emptyList()
        val legacyReceipt = (getString("receiptPhotoUrl") ?: "").trim()
        val mergedReceipts = (rawReceiptPhotos + listOfNotNull(legacyReceipt.takeIf { it.isNotBlank() }))
            .distinct()
            .take(2)

        Ticket(
            id = id,
            buildingId = getString("buildingId") ?: "",
            flatId = getString("flatId") ?: "",
            title = getString("title") ?: "",
            description = getString("description") ?: "",
            category = getString("category") ?: "Plumbing",
            scope = getString("scope") ?: "flat",
            isInterFlat = getBoolean("isInterFlat") ?: (getBoolean("interFlat") ?: false),
            preferredSlot = getString("preferredSlot") ?: "9AM-12PM",
            status = normalizedStatus,
            vendorName = getString("vendorName") ?: "",
            vendorPhone = getString("vendorPhone") ?: "",
            partsCost = (get("partsCost") as? Number)?.toDouble() ?: 0.0,
            laborCost = (get("laborCost") as? Number)?.toDouble()
                ?: (get("mozuriCost") as? Number)?.toDouble()
                ?: 0.0,
            pettyCashCost = (get("pettyCashCost") as? Number)?.toDouble() ?: 0.0,
            totalCost = (get("totalCost") as? Number)?.toDouble() ?: 0.0,
            paidFrom = normalizedPaidFrom,
            chargedTo = normalizedChargedTo,
            isEmergencyOverride = getBoolean("isEmergencyOverride") ?: (getBoolean("emergencyOverride") ?: false),
            emergencyReason = getString("emergencyReason") ?: "",
            isLocked = getBoolean("isLocked") ?: (getBoolean("locked") ?: false),
            completionOtp = getString("completionOtp") ?: "",
            createdBy = getString("createdBy") ?: "",
            createdAt = getEpochMillis("createdAt"),
            completedAt = getEpochMillisOrNull("completedAt"),
            issuePhotoUrls = rawIssuePhotos,
            proofPhotoUrls = rawProofPhotos,
            receiptPhotoUrls = mergedReceipts,
            receiptPhotoUrl = mergedReceipts.firstOrNull() ?: legacyReceipt,
            receiptUploadedAt = getEpochMillisOrNull("receiptUploadedAt"),
            otpVerified = getBoolean("otpVerified") ?: false,
            otpVerifiedAt = getEpochMillisOrNull("otpVerifiedAt"),
            receiptVerificationStatus = getString("receiptVerificationStatus") ?: if (mergedReceipts.isNotEmpty()) "unverified" else "none",
            receiptVerifiedByUid = getString("receiptVerifiedByUid") ?: "",
            receiptVerifiedByName = getString("receiptVerifiedByName") ?: "",
            receiptVerifiedAt = getEpochMillisOrNull("receiptVerifiedAt"),
            receiptVerificationNote = getString("receiptVerificationNote") ?: ""
        )
    } catch (e: Exception) {
        toObject(Ticket::class.java)
    }
}

fun DocumentSnapshot.toNoticeSafe(): Notice? {
    if (!exists()) return null
    return try {
        Notice(
            id = id,
            buildingId = getString("buildingId") ?: "",
            title = getString("title") ?: "",
            body = getString("body") ?: getString("message") ?: getString("content") ?: "",
            createdBy = getString("createdBy") ?: "",
            createdAt = getEpochMillis("createdAt")
        )
    } catch (e: Exception) {
        toObject(Notice::class.java)
    }
}

fun DocumentSnapshot.toJoinRequestSafe(): JoinRequest? {
    if (!exists()) return null
    return try {
        JoinRequest(
            id = id,
            buildingId = getString("buildingId") ?: "",
            apartmentCode = getString("apartmentCode") ?: "",
            buildingName = getString("buildingName") ?: "",
            uid = getString("uid") ?: "",
            fullName = getString("fullName") ?: "",
            username = getString("username") ?: "",
            email = getString("email") ?: "",
            phone = getString("phone") ?: "",
            flatId = getString("flatId") ?: "",
            role = getString("role") ?: getString("requestedRole") ?: "tenant",
            tenantMoveInDate = getEpochMillis("tenantMoveInDate"),
            status = getString("status") ?: "pending",
            createdAt = getEpochMillis("createdAt")
        )
    } catch (e: Exception) {
        toObject(JoinRequest::class.java)
    }
}

fun DocumentSnapshot.toUsernameDocSafe(): UsernameDoc? {
    if (!exists()) return null
    return try {
        UsernameDoc(
            email = getString("email") ?: "",
            uid = getString("uid") ?: ""
        )
    } catch (e: Exception) {
        toObject(UsernameDoc::class.java)
    }
}
