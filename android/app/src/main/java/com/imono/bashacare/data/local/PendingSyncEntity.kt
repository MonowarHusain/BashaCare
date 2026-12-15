package com.imono.bashacare.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "pending_sync")
data class PendingSyncEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val type: String, // "CREATE_TICKET" or "COMPLETE_JOB" or "UPDATE_TICKET"
    val payloadJson: String,
    val originatingUid: String? = null,
    val originatingBuildingId: String? = null,
    val isQuarantined: Boolean = false,
    val quarantineReason: String? = null,
    val createdAt: Long = System.currentTimeMillis()
)
