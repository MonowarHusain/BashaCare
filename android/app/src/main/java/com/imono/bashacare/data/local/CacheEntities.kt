package com.imono.bashacare.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey
import com.imono.bashacare.data.model.Notice
import com.imono.bashacare.data.model.Ticket

@Entity(tableName = "tickets_cache")
data class TicketEntity(
    @PrimaryKey
    val id: String,
    val buildingId: String,
    val flatId: String,
    val title: String,
    val description: String,
    val category: String,
    val scope: String,
    val isInterFlat: Boolean,
    val preferredSlot: String,
    val status: String,
    val vendorName: String,
    val vendorPhone: String,
    val partsCost: Double,
    val laborCost: Double,
    val pettyCashCost: Double,
    val totalCost: Double,
    val paidFrom: String,
    val chargedTo: String,
    val isEmergencyOverride: Boolean,
    val emergencyReason: String,
    val isLocked: Boolean,
    val completionOtp: String,
    val createdBy: String,
    val createdAt: Long,
    val completedAt: Long?,
    val isSynced: Boolean = true
) {
    fun toDomain(): Ticket = Ticket(
        id = id,
        buildingId = buildingId,
        flatId = flatId,
        title = title,
        description = description,
        category = category,
        scope = scope,
        isInterFlat = isInterFlat,
        preferredSlot = preferredSlot,
        status = status,
        vendorName = vendorName,
        vendorPhone = vendorPhone,
        partsCost = partsCost,
        laborCost = laborCost,
        pettyCashCost = pettyCashCost,
        totalCost = totalCost,
        paidFrom = paidFrom,
        chargedTo = chargedTo,
        isEmergencyOverride = isEmergencyOverride,
        emergencyReason = emergencyReason,
        isLocked = isLocked,
        completionOtp = completionOtp,
        createdBy = createdBy,
        createdAt = createdAt,
        completedAt = completedAt
    )
}

fun Ticket.toEntity(isSynced: Boolean = true): TicketEntity = TicketEntity(
    id = id,
    buildingId = buildingId,
    flatId = flatId,
    title = title,
    description = description,
    category = category,
    scope = scope,
    isInterFlat = isInterFlat,
    preferredSlot = preferredSlot,
    status = status,
    vendorName = vendorName,
    vendorPhone = vendorPhone,
    partsCost = partsCost,
    laborCost = laborCost,
    pettyCashCost = pettyCashCost,
    totalCost = totalCost,
    paidFrom = paidFrom,
    chargedTo = chargedTo,
    isEmergencyOverride = isEmergencyOverride,
    emergencyReason = emergencyReason,
    isLocked = isLocked,
    completionOtp = completionOtp,
    createdBy = createdBy,
    createdAt = createdAt,
    completedAt = completedAt,
    isSynced = isSynced
)

@Entity(tableName = "notices_cache")
data class NoticeEntity(
    @PrimaryKey
    val id: String,
    val buildingId: String,
    val title: String,
    val body: String,
    val createdBy: String,
    val createdAt: Long,
    val isSynced: Boolean = true
) {
    fun toDomain(): Notice = Notice(
        id = id,
        buildingId = buildingId,
        title = title,
        body = body,
        createdBy = createdBy,
        createdAt = createdAt
    )
}

fun Notice.toEntity(isSynced: Boolean = true): NoticeEntity = NoticeEntity(
    id = id,
    buildingId = buildingId,
    title = title,
    body = body,
    createdBy = createdBy,
    createdAt = createdAt,
    isSynced = isSynced
)
