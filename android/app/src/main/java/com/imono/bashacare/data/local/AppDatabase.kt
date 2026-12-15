package com.imono.bashacare.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase

@Database(
    entities = [PendingSyncEntity::class, TicketEntity::class, NoticeEntity::class],
    version = 4,
    exportSchema = false
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun pendingSyncDao(): PendingSyncDao
    abstract fun cacheDao(): CacheDao

    companion object {
        @Volatile
        private var INSTANCE: AppDatabase? = null

        val MIGRATION_3_4 = object : Migration(3, 4) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("ALTER TABLE pending_sync ADD COLUMN originatingUid TEXT DEFAULT NULL")
                db.execSQL("ALTER TABLE pending_sync ADD COLUMN originatingBuildingId TEXT DEFAULT NULL")
                db.execSQL("ALTER TABLE pending_sync ADD COLUMN isQuarantined INTEGER NOT NULL DEFAULT 0")
                db.execSQL("ALTER TABLE pending_sync ADD COLUMN quarantineReason TEXT DEFAULT NULL")
                db.execSQL("UPDATE pending_sync SET isQuarantined = 1, quarantineReason = 'Legacy unattributed operation' WHERE originatingUid IS NULL OR originatingUid = ''")
            }
        }

        fun getDatabase(context: Context): AppDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    AppDatabase::class.java,
                    "bashacare_database"
                ).addMigrations(MIGRATION_3_4).build()
                INSTANCE = instance
                instance
            }
        }
    }
}
