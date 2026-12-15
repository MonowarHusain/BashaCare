package com.imono.bashacare

import android.content.ContentValues
import android.database.Cursor
import android.os.CancellationSignal
import android.util.Pair
import androidx.sqlite.db.SupportSQLiteDatabase
import androidx.sqlite.db.SupportSQLiteQuery
import com.imono.bashacare.data.local.AppDatabase
import org.junit.Assert.assertEquals
import org.junit.Test
import java.util.Locale

class RoomMigrationTest {

    @Test
    fun testRealMigration3To4_executesExactSqlStatements() {
        val executedSqlList = mutableListOf<String>()

        val fakeDb = object : SupportSQLiteDatabase {
            override fun execSQL(sql: String) {
                executedSqlList.add(sql)
            }

            override fun execSQL(sql: String, bindArgs: Array<out Any?>) {
                executedSqlList.add(sql)
            }

            override fun close() {}
            override fun beginTransaction() {}
            override fun beginTransactionNonExclusive() {}
            override fun beginTransactionWithListener(transactionListener: android.database.sqlite.SQLiteTransactionListener) {}
            override fun beginTransactionWithListenerNonExclusive(transactionListener: android.database.sqlite.SQLiteTransactionListener) {}
            override fun endTransaction() {}
            override fun setTransactionSuccessful() {}
            override fun inTransaction(): Boolean = false
            override val isDbLockedByCurrentThread: Boolean = false
            override fun yieldIfContendedSafely(): Boolean = false
            override fun yieldIfContendedSafely(sleepAfterYieldDelayMillis: Long): Boolean = false
            override var version: Int = 3
            override var maximumSize: Long = 0
            override var pageSize: Long = 0
            override fun setMaximumSize(numBytes: Long): Long = numBytes
            override fun needUpgrade(newVersion: Int): Boolean = false
            override fun query(query: String): Cursor = throw UnsupportedOperationException()
            override fun query(query: String, bindArgs: Array<out Any?>): Cursor = throw UnsupportedOperationException()
            override fun query(query: SupportSQLiteQuery): Cursor = throw UnsupportedOperationException()
            override fun query(query: SupportSQLiteQuery, cancellationSignal: CancellationSignal?): Cursor = throw UnsupportedOperationException()
            override fun insert(table: String, conflictAlgorithm: Int, values: ContentValues): Long = 0
            override fun delete(table: String, whereClause: String?, whereArgs: Array<out Any?>?): Int = 0
            override fun update(table: String, conflictAlgorithm: Int, values: ContentValues, whereClause: String?, whereArgs: Array<out Any?>?): Int = 0
            override fun compileStatement(sql: String): androidx.sqlite.db.SupportSQLiteStatement = throw UnsupportedOperationException()
            override val isReadOnly: Boolean = false
            override val isOpen: Boolean = true
            override val path: String = ":memory:"
            override fun setLocale(locale: Locale) {}
            override fun setMaxSqlCacheSize(cacheSize: Int) {}
            override fun setForeignKeyConstraintsEnabled(enabled: Boolean) {}
            override fun enableWriteAheadLogging(): Boolean = false
            override fun disableWriteAheadLogging() {}
            override val isWriteAheadLoggingEnabled: Boolean = false
            override val attachedDbs: List<Pair<String, String>>? = null
            override val isDatabaseIntegrityOk: Boolean = true
        }

        AppDatabase.MIGRATION_3_4.migrate(fakeDb)

        assertEquals(5, executedSqlList.size)
        assertEquals("ALTER TABLE pending_sync ADD COLUMN originatingUid TEXT DEFAULT NULL", executedSqlList[0])
        assertEquals("ALTER TABLE pending_sync ADD COLUMN originatingBuildingId TEXT DEFAULT NULL", executedSqlList[1])
        assertEquals("ALTER TABLE pending_sync ADD COLUMN isQuarantined INTEGER NOT NULL DEFAULT 0", executedSqlList[2])
        assertEquals("ALTER TABLE pending_sync ADD COLUMN quarantineReason TEXT DEFAULT NULL", executedSqlList[3])
        assertEquals("UPDATE pending_sync SET isQuarantined = 1, quarantineReason = 'Legacy unattributed operation' WHERE originatingUid IS NULL OR originatingUid = ''", executedSqlList[4])
    }
}
