package com.imono.bashacare

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.imono.bashacare.data.local.AppDatabase
import com.imono.bashacare.data.local.PendingSyncEntity
import com.imono.bashacare.util.PaymentSession
import com.imono.bashacare.util.PaymentSessionManager
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Instrumented runtime verification against real Android SQLite + Room + SharedPreferences:
 * 1. Creates a genuine SQLite v3 schema database populated with legacy pending_sync rows,
 *    runs AppDatabase.MIGRATION_3_4 via Room's real SQLite OpenHelper, and verifies v4
 *    schema validation, non-destructive row preservation, and automatic legacy quarantine.
 * 2. Verifies PaymentSessionManager persistence across fresh context reads, account switching,
 *    building switching, and expiration.
 */
@RunWith(AndroidJUnit4::class)
class RealRoomMigrationAndSessionTest {

    private lateinit var context: Context
    private val testDbName = "test_room_migration_v3_v4.db"

    @Before
    fun setup() {
        context = InstrumentationRegistry.getInstrumentation().targetContext
        context.deleteDatabase(testDbName)
    }

    @After
    fun teardown() {
        context.deleteDatabase(testDbName)
        PaymentSessionManager.clearActiveSession(context, "uid_alpha", "bldg_1")
        PaymentSessionManager.clearActiveSession(context, "uid_beta", "bldg_1")
        PaymentSessionManager.clearActiveSession(context, "uid_alpha", "bldg_2")
    }

    @Test
    fun migrateRealSqliteV3ToV4_preservesRowsAndQuarantinesUnattributed() {
        // 1. Seed a genuine SQLite version 3 database with pre-v4 schema (without originatingUid / quarantine cols)
        val helperV3 = object : SQLiteOpenHelper(context, testDbName, null, 3) {
            override fun onCreate(db: SQLiteDatabase) {
                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS pending_sync (
                        id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
                        type TEXT NOT NULL,
                        payloadJson TEXT NOT NULL,
                        createdAt INTEGER NOT NULL
                    )
                    """.trimIndent()
                )
                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS tickets_cache (
                        id TEXT NOT NULL PRIMARY KEY,
                        buildingId TEXT NOT NULL,
                        flatId TEXT NOT NULL,
                        title TEXT NOT NULL,
                        description TEXT NOT NULL,
                        category TEXT NOT NULL,
                        scope TEXT NOT NULL,
                        isInterFlat INTEGER NOT NULL,
                        preferredSlot TEXT NOT NULL,
                        status TEXT NOT NULL,
                        vendorName TEXT NOT NULL,
                        vendorPhone TEXT NOT NULL,
                        partsCost REAL NOT NULL,
                        laborCost REAL NOT NULL,
                        pettyCashCost REAL NOT NULL,
                        totalCost REAL NOT NULL,
                        paidFrom TEXT NOT NULL,
                        chargedTo TEXT NOT NULL,
                        isEmergencyOverride INTEGER NOT NULL,
                        emergencyReason TEXT NOT NULL,
                        isLocked INTEGER NOT NULL,
                        completionOtp TEXT NOT NULL,
                        createdBy TEXT NOT NULL,
                        createdAt INTEGER NOT NULL,
                        completedAt INTEGER,
                        issuePhotoUrlsJson TEXT NOT NULL,
                        proofPhotoUrlsJson TEXT NOT NULL,
                        receiptPhotoUrlsJson TEXT NOT NULL,
                        receiptPhotoUrl TEXT NOT NULL,
                        receiptUploadedAt INTEGER,
                        otpVerified INTEGER NOT NULL,
                        otpVerifiedAt INTEGER,
                        receiptVerificationStatus TEXT NOT NULL,
                        receiptVerifiedByUid TEXT NOT NULL,
                        receiptVerifiedByName TEXT NOT NULL,
                        receiptVerifiedAt INTEGER,
                        receiptVerificationNote TEXT NOT NULL,
                        isSynced INTEGER NOT NULL
                    )
                    """.trimIndent()
                )
                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS notices_cache (
                        id TEXT NOT NULL PRIMARY KEY,
                        buildingId TEXT NOT NULL,
                        title TEXT NOT NULL,
                        body TEXT NOT NULL,
                        createdBy TEXT NOT NULL,
                        createdAt INTEGER NOT NULL,
                        isSynced INTEGER NOT NULL
                    )
                    """.trimIndent()
                )
            }

            override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) = Unit
        }

        helperV3.writableDatabase.use { db ->
            db.execSQL(
                "INSERT INTO pending_sync (type, payloadJson, createdAt) VALUES ('CREATE_TICKET', '{\"id\":\"tk_legacy_1\"}', 1700000001000)"
            )
            db.execSQL(
                "INSERT INTO pending_sync (type, payloadJson, createdAt) VALUES ('UPDATE_TICKET', '{\"ticketId\":\"tk_legacy_2\"}', 1700000002000)"
            )
        }
        helperV3.close()

        // 2. Open with Room at v4 using AppDatabase.MIGRATION_3_4 -> Room executes MIGRATION_3_4 on real SQLite and validates full schema
        val roomDb = Room.databaseBuilder(context, AppDatabase::class.java, testDbName)
            .addMigrations(AppDatabase.MIGRATION_3_4)
            .build()

        try {
            runBlocking {
                val dao = roomDb.pendingSyncDao()
                val migratedRows = dao.getAllPending()
                assertEquals("Both legacy v3 rows must survive migration", 2, migratedRows.size)

                // Both legacy unattributed rows must now be quarantined automatically
                for (row in migratedRows) {
                    assertNull(row.originatingUid)
                    assertNull(row.originatingBuildingId)
                    assertTrue("Legacy row #${row.id} must be quarantined", row.isQuarantined)
                    assertEquals("Legacy unattributed operation", row.quarantineReason)
                }

                // Active unquarantined queue count must be 0
                assertEquals(0, dao.getPendingCount())

                // Inserting a new attributed v4 operation succeeds cleanly
                val newId = dao.insert(
                    PendingSyncEntity(
                        type = "CREATE_TICKET",
                        payloadJson = "{\"id\":\"tk_v4_1\"}",
                        originatingUid = "uid_alpha",
                        originatingBuildingId = "bldg_1",
                        isQuarantined = false
                    )
                )
                assertTrue(newId > 0)
                assertEquals(1, dao.getPendingCount())

                val allAfterInsert = dao.getAllPending()
                assertEquals(3, allAfterInsert.size)
                val v4Row = allAfterInsert.first { it.originatingUid == "uid_alpha" }
                assertFalse(v4Row.isQuarantined)
                assertEquals("bldg_1", v4Row.originatingBuildingId)
            }
        } finally {
            roomDb.close()
        }
    }

    @Test
    fun paymentSessionManager_persistsAndIsolatesAcrossAccountsAndBuildings() {
        val sessionAlpha = PaymentSession(
            paymentID = "bkash_tx_1001",
            billId = "bill_2026_12_4A",
            buildingId = "bldg_1",
            uid = "uid_alpha",
            amount = 3500.0,
            status = "initiated",
            isSandbox = true
        )
        PaymentSessionManager.saveSession(context, sessionAlpha)

        // Fresh read simulates recovery after process restart
        val recovered = PaymentSessionManager.getActiveSession(context, "uid_alpha", "bldg_1")
        assertNotNull(recovered)
        assertEquals("bkash_tx_1001", recovered?.paymentID)
        assertEquals("bill_2026_12_4A", recovered?.billId)

        // Account switch (uid_beta on same building) must NOT see uid_alpha's session
        assertNull(PaymentSessionManager.getActiveSession(context, "uid_beta", "bldg_1"))

        // Building switch (uid_alpha on bldg_2) must NOT see bldg_1's session
        assertNull(PaymentSessionManager.getActiveSession(context, "uid_alpha", "bldg_2"))

        // Expired session (> 30 min) is automatically purged
        val expiredSession = sessionAlpha.copy(
            paymentID = "bkash_expired",
            createdAt = System.currentTimeMillis() - (31 * 60 * 1000L)
        )
        PaymentSessionManager.saveSession(context, expiredSession)
        assertNull(PaymentSessionManager.getActiveSession(context, "uid_alpha", "bldg_1"))
    }
}
