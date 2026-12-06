package com.imono.bashacare.data.model

import androidx.compose.runtime.Immutable
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.PropertyName

@Immutable
@IgnoreExtraProperties
data class ServiceBill(
    @DocumentId
    val id: String = "",
    val buildingId: String = "",
    val monthKey: String = "",
    val flatNumber: String = "",
    val baseCharge: Double = 0.0,
    val wasaShare: Double = 0.0,
    val generatorShare: Double = 0.0,
    val otherCharge: Double = 0.0,
    @get:PropertyName("isVacant")
    @set:PropertyName("isVacant")
    var isVacant: Boolean = false,
    val vacantDiscountPercent: Double = 0.0,
    val totalDue: Double = 0.0,
    val status: String = "unpaid", // "unpaid", "submitted", "paid"
    val paymentMethod: String = "", // "bKash", "Nagad", "Rocket", "Bank", "Cash"
    val trxId: String = "",
    val paidByUid: String = "",
    val paidByName: String = "",
    val submittedAt: Long = 0L,
    val verifiedByUid: String = "",
    val verifiedByName: String = "",
    val verifiedAt: Long = 0L,
    val receiptNumber: String = "",
    val createdAt: Long = System.currentTimeMillis()
)

@Immutable
@IgnoreExtraProperties
data class BuildingExpense(
    @DocumentId
    val id: String = "",
    val buildingId: String = "",
    val monthKey: String = "",
    val type: String = "other", // "diesel", "payroll", "lift_amc", "utility", "other"
    val title: String = "",
    val amount: Double = 0.0,
    val date: Long = System.currentTimeMillis(),
    val dieselLiters: Double = 0.0,
    val generatorHours: Double = 0.0,
    val pumpOrVendor: String = "",
    val staffRole: String = "",
    val notes: String = "",
    val loggedByUid: String = "",
    val loggedByName: String = "",
    val createdAt: Long = System.currentTimeMillis()
)

@Immutable
@IgnoreExtraProperties
data class MaintenanceSchedule(
    @DocumentId
    val id: String = "",
    val buildingId: String = "",
    val title: String = "",
    val category: String = "Water Tank", // "Water Tank", "Lift", "Generator", "Fire Extinguisher"
    val intervalMonths: Int = 1,
    val lastCompletedAt: Long = 0L,
    val nextDueAt: Long = 0L,
    val vendorName: String = "",
    val vendorPhone: String = "",
    val notes: String = "",
    val updatedAt: Long = System.currentTimeMillis()
)

@Immutable
@IgnoreExtraProperties
data class DigestLog(
    @DocumentId
    val id: String = "",
    val buildingId: String = "",
    val monthKey: String = "",
    val recipientCount: Int = 0,
    val sentByUid: String = "",
    val sentByName: String = "",
    val sentAt: Long = System.currentTimeMillis()
)

// Safe Deserialization Extensions for DocumentSnapshot
fun DocumentSnapshot.toServiceBillSafe(): ServiceBill? {
    if (!exists()) return null
    return try {
        ServiceBill(
            id = id,
            buildingId = getString("buildingId") ?: "",
            monthKey = getString("monthKey") ?: "",
            flatNumber = getString("flatNumber") ?: getString("flatId") ?: "",
            baseCharge = (get("baseCharge") as? Number)?.toDouble() ?: 0.0,
            wasaShare = (get("wasaShare") as? Number)?.toDouble() ?: 0.0,
            generatorShare = (get("generatorShare") as? Number)?.toDouble() ?: 0.0,
            otherCharge = (get("otherCharge") as? Number)?.toDouble() ?: 0.0,
            isVacant = getBoolean("isVacant") ?: (getBoolean("vacant") ?: false),
            vacantDiscountPercent = (get("vacantDiscountPercent") as? Number)?.toDouble() ?: 0.0,
            totalDue = (get("totalDue") as? Number)?.toDouble() ?: 0.0,
            status = getString("status") ?: "unpaid",
            paymentMethod = getString("paymentMethod") ?: "",
            trxId = getString("trxId") ?: "",
            paidByUid = getString("paidByUid") ?: "",
            paidByName = getString("paidByName") ?: "",
            submittedAt = getEpochMillis("submittedAt"),
            verifiedByUid = getString("verifiedByUid") ?: "",
            verifiedByName = getString("verifiedByName") ?: "",
            verifiedAt = getEpochMillis("verifiedAt"),
            receiptNumber = getString("receiptNumber") ?: "",
            createdAt = getEpochMillis("createdAt")
        )
    } catch (e: Exception) {
        toObject(ServiceBill::class.java)
    }
}

fun DocumentSnapshot.toBuildingExpenseSafe(): BuildingExpense? {
    if (!exists()) return null
    return try {
        BuildingExpense(
            id = id,
            buildingId = getString("buildingId") ?: "",
            monthKey = getString("monthKey") ?: "",
            type = getString("type") ?: "other",
            title = getString("title") ?: "",
            amount = (get("amount") as? Number)?.toDouble() ?: 0.0,
            date = getEpochMillis("date"),
            dieselLiters = (get("dieselLiters") as? Number)?.toDouble() ?: 0.0,
            generatorHours = (get("generatorHours") as? Number)?.toDouble() ?: 0.0,
            pumpOrVendor = getString("pumpOrVendor") ?: "",
            staffRole = getString("staffRole") ?: "",
            notes = getString("notes") ?: "",
            loggedByUid = getString("loggedByUid") ?: "",
            loggedByName = getString("loggedByName") ?: "",
            createdAt = getEpochMillis("createdAt")
        )
    } catch (e: Exception) {
        toObject(BuildingExpense::class.java)
    }
}

fun DocumentSnapshot.toMaintenanceScheduleSafe(): MaintenanceSchedule? {
    if (!exists()) return null
    return try {
        MaintenanceSchedule(
            id = id,
            buildingId = getString("buildingId") ?: "",
            title = getString("title") ?: "",
            category = getString("category") ?: "Water Tank",
            intervalMonths = (get("intervalMonths") as? Number)?.toInt() ?: 1,
            lastCompletedAt = getEpochMillis("lastCompletedAt"),
            nextDueAt = getEpochMillis("nextDueAt"),
            vendorName = getString("vendorName") ?: "",
            vendorPhone = getString("vendorPhone") ?: "",
            notes = getString("notes") ?: "",
            updatedAt = getEpochMillis("updatedAt")
        )
    } catch (e: Exception) {
        toObject(MaintenanceSchedule::class.java)
    }
}

fun DocumentSnapshot.toDigestLogSafe(): DigestLog? {
    if (!exists()) return null
    return try {
        DigestLog(
            id = id,
            buildingId = getString("buildingId") ?: "",
            monthKey = getString("monthKey") ?: "",
            recipientCount = (get("recipientCount") as? Number)?.toInt() ?: 0,
            sentByUid = getString("sentByUid") ?: "",
            sentByName = getString("sentByName") ?: "",
            sentAt = getEpochMillis("sentAt")
        )
    } catch (e: Exception) {
        toObject(DigestLog::class.java)
    }
}
