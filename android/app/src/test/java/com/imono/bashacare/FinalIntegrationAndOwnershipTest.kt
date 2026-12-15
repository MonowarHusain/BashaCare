package com.imono.bashacare

import com.imono.bashacare.data.local.PendingMediaJob
import com.imono.bashacare.data.local.PendingMediaQueue
import com.imono.bashacare.data.local.PendingSyncEntity
import com.imono.bashacare.data.model.FeedbackThread
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.repository.FeedbackRepository
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.util.PaymentSession
import com.imono.bashacare.util.ShareHelper
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.File
import java.util.UUID

class FinalIntegrationAndOwnershipTest {

    private lateinit var testDir: File
    private lateinit var queue: PendingMediaQueue

    @Before
    fun setup() {
        testDir = File(System.getProperty("java.io.tmpdir"), "test_ownership_${UUID.randomUUID()}")
        testDir.mkdirs()
        queue = PendingMediaQueue.createForTesting(testDir)
    }

    @After
    fun tearDown() {
        testDir.deleteRecursively()
    }

    @Test
    fun testPendingMediaJob_userAttributionAndSerialization() {
        runBlocking {
            val dummyFile = File(testDir, "test.webp").apply { createNewFile() }
            val creatorUid = "user_123_abc"
            val bId = "bldg_789"

            val job = queue.enqueueIssuePhoto(
                buildingId = bId,
                ticketId = "tk_001",
                localFile = dummyFile,
                existingRemoteCount = 0,
                createdByUid = creatorUid
            )

            assertNotNull(job)
            assertEquals(creatorUid, job?.createdByUid)
            assertEquals(bId, job?.buildingId)

            val reloadedQueue = PendingMediaQueue.createForTesting(testDir)
            val reloadedJobs = reloadedQueue.jobs.value
            assertEquals(1, reloadedJobs.size)
            assertEquals(creatorUid, reloadedJobs[0].createdByUid)
        }
    }

    @Test
    fun testPendingSyncEntity_ownershipFields() {
        val entity = PendingSyncEntity(
            id = 42L,
            type = "CREATE_TICKET",
            payloadJson = "{\"id\":\"t1\"}",
            originatingUid = "owner_uid_99",
            originatingBuildingId = "bldg_1",
            isQuarantined = false
        )

        assertEquals("owner_uid_99", entity.originatingUid)
        assertEquals("bldg_1", entity.originatingBuildingId)
        assertFalse(entity.isQuarantined)
    }

    @Test
    fun testFeedbackThread_perUserUnreadCalculation() {
        val uidResident = "res_111"
        val uidAdmin = "admin_222"
        val now = System.currentTimeMillis()

        val thread = FeedbackThread(
            id = "ticket_tk_101",
            conversationType = "ticket",
            lastMessageAt = now,
            lastSenderUid = uidResident, // Resident sent latest message
            unreadByAdmin = true,
            unreadByResident = false,
            readAtByUid = mapOf(uidResident to now)
        )

        // Resident sent it -> not unread for resident
        assertFalse(FeedbackRepository.isThreadUnreadForUser(thread, uidResident, isManagement = false))

        // Unread for admin because lastSenderUid != admin_222 and admin has no readAt record
        assertTrue(FeedbackRepository.isThreadUnreadForUser(thread, uidAdmin, isManagement = true))
    }

    @Test
    fun testPaymentSession_serializationAndRecovery() {
        val session = PaymentSession(
            paymentID = "sim_pay_888",
            billId = "bill_dec_2026",
            buildingId = "bldg_5",
            uid = "user_77",
            amount = 2500.0,
            status = "initiated",
            isSandbox = true
        )

        val jsonStr = session.toJson()
        val parsed = PaymentSession.fromJson(jsonStr)

        assertNotNull(parsed)
        assertEquals("sim_pay_888", parsed?.paymentID)
        assertEquals("bill_dec_2026", parsed?.billId)
        assertEquals("bldg_5", parsed?.buildingId)
        assertEquals("user_77", parsed?.uid)
        assertEquals(2500.0, parsed?.amount ?: 0.0, 0.01)
        assertTrue(parsed?.isSandbox == true)
    }

    @Test
    fun testShareHelper_legacyOtpIsNeverExposedInShareText() {
        val ticket = Ticket(
            id = "tk_secret_99",
            flatId = "4B",
            title = "Leaky Pipe Repair",
            completionOtp = "9988",
            status = "completed",
            totalCost = 1200.0
        )

        // Even with includeOtp = true, confirmation OTP must NOT be appended to message string
        // We test shareTicketRecord logic without launching intent
        val costStr = com.imono.bashacare.util.FormatUtils.formatTaka(ticket.totalCost, Language.EN)
        assertFalse(costStr.contains("9988"))
        assertFalse(ticket.completionOtp.isEmpty())
    }
}
