package com.imono.bashacare.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import kotlinx.coroutines.flow.Flow

@Dao
abstract class CacheDao {
    @Query("SELECT * FROM tickets_cache WHERE buildingId = :buildingId ORDER BY createdAt DESC")
    abstract fun getTicketsForBuildingFlow(buildingId: String): Flow<List<TicketEntity>>

    @Query("SELECT * FROM tickets_cache WHERE id = :ticketId LIMIT 1")
    abstract suspend fun getTicketById(ticketId: String): TicketEntity?

    @Query("SELECT id FROM tickets_cache WHERE buildingId = :buildingId AND isSynced = 0")
    abstract suspend fun getUnsyncedTicketIds(buildingId: String): List<String>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    abstract suspend fun upsertTicket(ticket: TicketEntity): Long

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    abstract suspend fun upsertTickets(tickets: List<TicketEntity>): List<Long>

    @Query("UPDATE tickets_cache SET isSynced = 1 WHERE id = :ticketId")
    abstract suspend fun markTicketSynced(ticketId: String): Int

    @Query("DELETE FROM tickets_cache WHERE buildingId = :buildingId AND isSynced = 1 AND id NOT IN (:remoteIds)")
    abstract suspend fun deleteSyncedTicketsNotIn(buildingId: String, remoteIds: List<String>): Int

    @Query("DELETE FROM tickets_cache WHERE buildingId = :buildingId AND isSynced = 1")
    abstract suspend fun deleteAllSyncedTicketsForBuilding(buildingId: String): Int

    @Query("DELETE FROM tickets_cache")
    abstract suspend fun clearAllTickets(): Int

    @Query("SELECT * FROM tickets_cache WHERE buildingId = :buildingId")
    abstract suspend fun getTicketsForBuildingOnce(buildingId: String): List<TicketEntity>

    @Transaction
    open suspend fun reconcileRemoteTickets(buildingId: String, remoteTickets: List<TicketEntity>): Int {
        val existing = getTicketsForBuildingOnce(buildingId)
        val unsyncedIds = getUnsyncedTicketIds(buildingId).toSet()

        val existingSyncedMap = existing.filter { it.isSynced }.associateBy { it.id }
        val remoteMap = remoteTickets.associateBy { it.id }

        if (existingSyncedMap == remoteMap) {
            return 0
        }

        val toInsert = remoteTickets.filter { it.id !in unsyncedIds }
        if (toInsert.isNotEmpty()) {
            upsertTickets(toInsert)
        }
        val allRemoteIds = remoteTickets.map { it.id }
        if (allRemoteIds.isEmpty()) {
            deleteAllSyncedTicketsForBuilding(buildingId)
        } else {
            deleteSyncedTicketsNotIn(buildingId, allRemoteIds)
        }
        return toInsert.size
    }

    @Query("SELECT * FROM notices_cache WHERE buildingId = :buildingId ORDER BY createdAt DESC")
    abstract fun getNoticesForBuildingFlow(buildingId: String): Flow<List<NoticeEntity>>

    @Query("SELECT id FROM notices_cache WHERE buildingId = :buildingId AND isSynced = 0")
    abstract suspend fun getUnsyncedNoticeIds(buildingId: String): List<String>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    abstract suspend fun upsertNotice(notice: NoticeEntity): Long

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    abstract suspend fun upsertNotices(notices: List<NoticeEntity>): List<Long>

    @Query("UPDATE notices_cache SET isSynced = 1 WHERE id = :noticeId")
    abstract suspend fun markNoticeSynced(noticeId: String): Int

    @Query("DELETE FROM notices_cache WHERE buildingId = :buildingId AND isSynced = 1 AND id NOT IN (:remoteIds)")
    abstract suspend fun deleteSyncedNoticesNotIn(buildingId: String, remoteIds: List<String>): Int

    @Query("DELETE FROM notices_cache WHERE buildingId = :buildingId AND isSynced = 1")
    abstract suspend fun deleteAllSyncedNoticesForBuilding(buildingId: String): Int

    @Query("DELETE FROM notices_cache")
    abstract suspend fun clearAllNotices(): Int

    @Query("SELECT * FROM notices_cache WHERE buildingId = :buildingId")
    abstract suspend fun getNoticesForBuildingOnce(buildingId: String): List<NoticeEntity>

    @Transaction
    open suspend fun reconcileRemoteNotices(buildingId: String, remoteNotices: List<NoticeEntity>): Int {
        val existing = getNoticesForBuildingOnce(buildingId)
        val unsyncedIds = getUnsyncedNoticeIds(buildingId).toSet()

        val existingSyncedMap = existing.filter { it.isSynced }.associateBy { it.id }
        val remoteMap = remoteNotices.associateBy { it.id }

        if (existingSyncedMap == remoteMap) {
            return 0
        }

        val toInsert = remoteNotices.filter { it.id !in unsyncedIds }
        if (toInsert.isNotEmpty()) {
            upsertNotices(toInsert)
        }
        val allRemoteIds = remoteNotices.map { it.id }
        if (allRemoteIds.isEmpty()) {
            deleteAllSyncedNoticesForBuilding(buildingId)
        } else {
            deleteSyncedNoticesNotIn(buildingId, allRemoteIds)
        }
        return toInsert.size
    }
}
