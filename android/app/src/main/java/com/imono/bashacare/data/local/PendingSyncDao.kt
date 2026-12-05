package com.imono.bashacare.data.local

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface PendingSyncDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(entity: PendingSyncEntity): Long

    @Query("SELECT * FROM pending_sync ORDER BY createdAt ASC")
    suspend fun getAllPending(): List<PendingSyncEntity>

    @Query("SELECT COUNT(*) FROM pending_sync")
    fun getPendingCountFlow(): Flow<Int>

    @Query("SELECT COUNT(*) FROM pending_sync")
    suspend fun getPendingCount(): Int

    @Delete
    suspend fun delete(entity: PendingSyncEntity): Int

    @Query("DELETE FROM pending_sync WHERE id = :id")
    suspend fun deleteById(id: Long): Int

    @Query("DELETE FROM pending_sync")
    suspend fun clearAll(): Int
}
