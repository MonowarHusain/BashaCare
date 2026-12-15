package com.imono.bashacare

import android.content.ContentValues
import android.database.Cursor
import android.database.sqlite.SQLiteTransactionListener
import android.os.CancellationSignal
import androidx.sqlite.db.SupportSQLiteDatabase
import androidx.sqlite.db.SupportSQLiteQuery
import androidx.sqlite.db.SupportSQLiteStatement
import com.imono.bashacare.data.local.AppDatabase
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.sql.Connection
import java.sql.DriverManager
import java.util.Locale

/**
 * JVM unit verification of AppDatabase.MIGRATION_3_4 executed against a real SQLite engine
 * (org.xerial:sqlite-jdbc), verifying real schema evolution and legacy quarantine SQL
 * without mocked SQLite recorders.
 */
class RoomMigrationTest {

    @get:Rule
    val tempFolder = TemporaryFolder()

    @Test
    fun migrate3To4_executesAgainstRealSqliteDatabaseAndQuarantinesLegacyRows() {
        val dbFile = tempFolder.newFile("legacy_v3.db")
        val conn = DriverManager.getConnection("jdbc:sqlite:${dbFile.absolutePath}")
        try {
            conn.createStatement().use { stmt ->
                stmt.execute(
                    """
                    CREATE TABLE pending_sync (
                        id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
                        type TEXT NOT NULL,
                        payloadJson TEXT NOT NULL,
                        createdAt INTEGER NOT NULL
                    )
                    """.trimIndent()
                )
                stmt.execute(
                    "INSERT INTO pending_sync (type, payloadJson, createdAt) VALUES ('CREATE_TICKET', '{\"id\":\"tk_1\"}', 1700000001000)"
                )
            }

            // Execute actual Room migration SQL against real SQLite engine
            AppDatabase.MIGRATION_3_4.migrate(JdbcSupportSqliteDatabase(conn))

            // Verify columns created by PRAGMA table_info
            val cols = mutableSetOf<String>()
            conn.createStatement().executeQuery("PRAGMA table_info(pending_sync)").use { rs ->
                while (rs.next()) {
                    cols.add(rs.getString("name"))
                }
            }
            assertTrue(cols.contains("originatingUid"))
            assertTrue(cols.contains("originatingBuildingId"))
            assertTrue(cols.contains("isQuarantined"))
            assertTrue(cols.contains("quarantineReason"))

            // Verify existing legacy row was preserved non-destructively and quarantined
            conn.createStatement().executeQuery(
                "SELECT type, originatingUid, isQuarantined, quarantineReason FROM pending_sync"
            ).use { rs ->
                assertTrue(rs.next())
                assertEquals("CREATE_TICKET", rs.getString("type"))
                assertEquals(null, rs.getString("originatingUid"))
                assertEquals(1, rs.getInt("isQuarantined"))
                assertEquals("Legacy unattributed operation", rs.getString("quarantineReason"))
            }
        } finally {
            conn.close()
        }
    }

    private class JdbcSupportSqliteDatabase(
        private val conn: Connection
    ) : SupportSQLiteDatabase {
        override fun execSQL(sql: String) {
            conn.createStatement().use { it.execute(sql) }
        }
        override fun execSQL(sql: String, bindArgs: Array<out Any?>) {
            throw UnsupportedOperationException("Bind args not used in MIGRATION_3_4")
        }
        override fun query(query: String): Cursor = throw UnsupportedOperationException()
        override fun query(query: String, bindArgs: Array<out Any?>): Cursor = throw UnsupportedOperationException()
        override fun query(query: SupportSQLiteQuery): Cursor = throw UnsupportedOperationException()
        override fun query(query: SupportSQLiteQuery, cancellationSignal: CancellationSignal?): Cursor = throw UnsupportedOperationException()
        override fun compileStatement(sql: String): SupportSQLiteStatement = throw UnsupportedOperationException()
        override fun beginTransaction() = Unit
        override fun beginTransactionNonExclusive() = Unit
        override fun beginTransactionWithListener(transactionListener: SQLiteTransactionListener) = Unit
        override fun beginTransactionWithListenerNonExclusive(transactionListener: SQLiteTransactionListener) = Unit
        override fun endTransaction() = Unit
        override fun setTransactionSuccessful() = Unit
        override fun inTransaction(): Boolean = false
        override val isDbLockedByCurrentThread: Boolean = false
        override fun yieldIfContendedSafely(): Boolean = false
        override fun yieldIfContendedSafely(sleepAfterYieldDelayMillis: Long): Boolean = false
        override var version: Int = 3
        override val maximumSize: Long = Long.MAX_VALUE
        override fun setMaximumSize(numBytes: Long): Long = Long.MAX_VALUE
        override var pageSize: Long = 4096
        override fun insert(table: String, conflictAlgorithm: Int, values: ContentValues): Long = 0L
        override fun delete(table: String, whereClause: String?, whereArgs: Array<out Any?>?): Int = 0
        override fun update(table: String, conflictAlgorithm: Int, values: ContentValues, whereClause: String?, whereArgs: Array<out Any?>?): Int = 0
        override val isReadOnly: Boolean = false
        override val isOpen: Boolean = true
        override fun needUpgrade(newVersion: Int): Boolean = false
        override val path: String? = null
        override fun setLocale(locale: Locale) = Unit
        override fun setMaxSqlCacheSize(cacheSize: Int) = Unit
        override fun setForeignKeyConstraintsEnabled(enable: Boolean) = Unit
        override fun enableWriteAheadLogging(): Boolean = false
        override fun disableWriteAheadLogging() = Unit
        override val isWriteAheadLoggingEnabled: Boolean = false
        override val attachedDbs: List<android.util.Pair<String, String>>? = null
        override val isDatabaseIntegrityOk: Boolean = true
        override fun close() = conn.close()
    }
}
