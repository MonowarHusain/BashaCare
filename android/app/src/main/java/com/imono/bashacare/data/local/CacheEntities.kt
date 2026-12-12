package com.imono.bashacare.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey
import com.imono.bashacare.data.model.Notice
import com.imono.bashacare.data.model.Ticket

internal object CacheJsonListCodec {
    fun encode(items: List<String>): String {
        if (items.isEmpty()) return "[]"
        return items.joinToString(prefix = "[", postfix = "]", separator = ",") { item ->
            "\"" + item
                .replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "\\r") + "\""
        }
    }

    fun decode(raw: String?): List<String> {
        val text = raw?.trim().orEmpty()
        if (text.length < 2 || !text.startsWith("[") || !text.endsWith("]")) return emptyList()
        val result = mutableListOf<String>()
        var i = 1
        val end = text.length - 1
        while (i < end) {
            while (i < end && (text[i] == ',' || text[i].isWhitespace())) i++
            if (i >= end) break
            if (text[i] != '"') {
                while (i < end && text[i] != ',') i++
                continue
            }
            i++ // skip opening quote
            val sb = StringBuilder()
            var escaped = false
            while (i < end) {
                val c = text[i++]
                if (escaped) {
                    when (c) {
                        'n' -> sb.append('\n')
                        'r' -> sb.append('\r')
                        't' -> sb.append('\t')
                        else -> sb.append(c)
                    }
                    escaped = false
                } else if (c == '\\') {
                    escaped = true
                } else if (c == '"') {
                    break
                } else {
                    sb.append(c)
                }
            }
            val value = sb.toString().trim()
            if (value.isNotEmpty() && value !in result) {
                result.add(value)
            }
        }
        return result
    }
}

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
    val issuePhotoUrlsJson: String = "[]",
    val proofPhotoUrlsJson: String = "[]",
    val receiptPhotoUrlsJson: String = "[]",
    val receiptPhotoUrl: String = "",
    val receiptUploadedAt: Long? = null,
    val otpVerified: Boolean = false,
    val otpVerifiedAt: Long? = null,
    val receiptVerificationStatus: String = "none",
    val receiptVerifiedByUid: String = "",
    val receiptVerifiedByName: String = "",
    val receiptVerifiedAt: Long? = null,
    val receiptVerificationNote: String = "",
    val isSynced: Boolean = true
) {
    fun toDomain(): Ticket {
        val receiptUrls = CacheJsonListCodec.decode(receiptPhotoUrlsJson)
        val mergedReceipts = (receiptUrls + listOfNotNull(receiptPhotoUrl.trim().takeIf { it.isNotEmpty() }))
            .distinct()
            .take(2)
        return Ticket(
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
            issuePhotoUrls = CacheJsonListCodec.decode(issuePhotoUrlsJson),
            proofPhotoUrls = CacheJsonListCodec.decode(proofPhotoUrlsJson),
            receiptPhotoUrls = mergedReceipts,
            receiptPhotoUrl = mergedReceipts.firstOrNull() ?: receiptPhotoUrl,
            receiptUploadedAt = receiptUploadedAt,
            otpVerified = otpVerified,
            otpVerifiedAt = otpVerifiedAt,
            receiptVerificationStatus = receiptVerificationStatus,
            receiptVerifiedByUid = receiptVerifiedByUid,
            receiptVerifiedByName = receiptVerifiedByName,
            receiptVerifiedAt = receiptVerifiedAt,
            receiptVerificationNote = receiptVerificationNote
        )
    }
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
    issuePhotoUrlsJson = CacheJsonListCodec.encode(issuePhotoUrls),
    proofPhotoUrlsJson = CacheJsonListCodec.encode(proofPhotoUrls),
    receiptPhotoUrlsJson = CacheJsonListCodec.encode(getAllReceiptPhotoUrls()),
    receiptPhotoUrl = getAllReceiptPhotoUrls().firstOrNull() ?: receiptPhotoUrl,
    receiptUploadedAt = receiptUploadedAt,
    otpVerified = otpVerified,
    otpVerifiedAt = otpVerifiedAt,
    receiptVerificationStatus = receiptVerificationStatus,
    receiptVerifiedByUid = receiptVerifiedByUid,
    receiptVerifiedByName = receiptVerifiedByName,
    receiptVerifiedAt = receiptVerifiedAt,
    receiptVerificationNote = receiptVerificationNote,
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
