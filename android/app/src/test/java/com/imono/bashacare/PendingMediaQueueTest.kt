package com.imono.bashacare

import com.imono.bashacare.data.local.PendingMediaQueue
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

class PendingMediaQueueTest {

    private lateinit var queueDir: File
    private lateinit var queue: PendingMediaQueue

    @Before
    fun setup() {
        queueDir = File(System.getProperty("java.io.tmpdir"), "pending_uploads_${UUID.randomUUID()}")
        queueDir.mkdirs()
        queue = PendingMediaQueue.createForTesting(queueDir)
    }

    @After
    fun tearDown() {
        queueDir.deleteRecursively()
    }

    @Test
    fun testEnqueueIssuePhoto_andMaxLimit() {
        runBlocking {
            val dummyFile1 = File(queueDir, "photo1.webp").apply { createNewFile() }
            val dummyFile2 = File(queueDir, "photo2.webp").apply { createNewFile() }
            val dummyFile3 = File(queueDir, "photo3.webp").apply { createNewFile() }
            val dummyFile4 = File(queueDir, "photo4.webp").apply { createNewFile() }

            val job1 = queue.enqueueIssuePhoto("b1", "t1", dummyFile1, existingRemoteCount = 0)
            assertNotNull(job1)
            assertEquals("ISSUE_PHOTO", job1?.kind)

            val job2 = queue.enqueueIssuePhoto("b1", "t1", dummyFile2, existingRemoteCount = 0)
            assertNotNull(job2)

            val job3 = queue.enqueueIssuePhoto("b1", "t1", dummyFile3, existingRemoteCount = 0)
            assertNotNull(job3)

            val job4 = queue.enqueueIssuePhoto("b1", "t1", dummyFile4, existingRemoteCount = 0)
            assertNull(job4)

            val testDir2 = File(System.getProperty("java.io.tmpdir"), "pending_uploads2_${UUID.randomUUID()}")
            testDir2.mkdirs()
            val queue2 = PendingMediaQueue.createForTesting(testDir2)
            val j1 = queue2.enqueueIssuePhoto("b1", "t2", dummyFile1, existingRemoteCount = 2)
            assertNotNull(j1)
            val j2 = queue2.enqueueIssuePhoto("b1", "t2", dummyFile2, existingRemoteCount = 2)
            assertNull(j2)
            testDir2.deleteRecursively()
        }
    }

    @Test
    fun testEnqueueProofPhoto_andMaxLimit() {
        runBlocking {
            val dummyFile1 = File(queueDir, "proof1.webp").apply { createNewFile() }
            val dummyFile2 = File(queueDir, "proof2.webp").apply { createNewFile() }
            val dummyFile3 = File(queueDir, "proof3.webp").apply { createNewFile() }

            val p1 = queue.enqueueProofPhoto("b1", "t1", dummyFile1, existingRemoteCount = 0)
            assertNotNull(p1)
            assertEquals("PROOF_PHOTO", p1?.kind)

            val p2 = queue.enqueueProofPhoto("b1", "t1", dummyFile2, existingRemoteCount = 0)
            assertNotNull(p2)

            val p3 = queue.enqueueProofPhoto("b1", "t1", dummyFile3, existingRemoteCount = 0)
            assertNull(p3)
        }
    }

    @Test
    fun testEnqueueReceiptPhoto_andMaxLimit() {
        runBlocking {
            val dummyFile1 = File(queueDir, "receipt1.webp").apply { createNewFile() }
            val dummyFile2 = File(queueDir, "receipt2.webp").apply { createNewFile() }
            val dummyFile3 = File(queueDir, "receipt3.webp").apply { createNewFile() }

            val r1 = queue.enqueueReceiptPhoto("b1", "t1", dummyFile1, existingRemoteCount = 0)
            assertNotNull(r1)
            assertEquals("RECEIPT_PHOTO", r1?.kind)

            val r2 = queue.enqueueReceiptPhoto("b1", "t1", dummyFile2, existingRemoteCount = 0)
            assertNotNull(r2)

            val r3 = queue.enqueueReceiptPhoto("b1", "t1", dummyFile3, existingRemoteCount = 0)
            assertNull(r3)

            val r4 = queue.enqueueReceiptPhoto("b1", "t2", dummyFile1, existingRemoteCount = 2)
            assertNull(r4)
        }
    }

    @Test
    fun testDeduplicateOfflineOtp() {
        runBlocking {
            queue.enqueueOfflineOtp("b1", "t1", "1234")
            var ticketJobs = queue.getJobsForTicket("t1")
            assertEquals(1, ticketJobs.size)
            assertEquals("1234", ticketJobs[0].otp)

            queue.enqueueOfflineOtp("b1", "t1", "5678")
            ticketJobs = queue.getJobsForTicket("t1")
            assertEquals(1, ticketJobs.size)
            assertEquals("5678", ticketJobs[0].otp)
        }
    }

    @Test
    fun testAtomicPersistenceReload() {
        runBlocking {
            val dummyFile = File(queueDir, "receipt.webp").apply { createNewFile() }
            val job = queue.enqueueReceiptPhoto("b1", "t1", dummyFile)
            assertNotNull(job)
            queue.enqueueOfflineOtp("b1", "t1", "9999")

            val reloadedQueue = PendingMediaQueue.createForTesting(queueDir)
            val reloadedJobs = reloadedQueue.jobs.value
            assertEquals(2, reloadedJobs.size)
            assertTrue(reloadedJobs.any { it.id == job?.id && it.kind == "RECEIPT_PHOTO" })
            assertTrue(reloadedJobs.any { it.kind == "OFFLINE_OTP" && it.otp == "9999" })
        }
    }

    @Test
    fun testRemoveJobAndCleanup() {
        runBlocking {
            val dummyFile = File(queueDir, "to_delete.webp").apply { createNewFile() }
            assertTrue(dummyFile.exists())

            val job = queue.enqueueReceiptPhoto("b1", "t1", dummyFile)
            assertNotNull(job)
            assertEquals(1, queue.jobs.value.size)

            queue.removeJob(job!!.id, deleteLocalFile = true)
            assertEquals(0, queue.jobs.value.size)
            assertFalse(dummyFile.exists())
        }
    }

    @Test
    fun testLastErrorWithJsonBracesAndEscapedQuotes_survivesReloadAndRetryResetsCount() {
        runBlocking {
            val file1 = File(queueDir, "img1.webp").apply { writeText("webp1") }
            val file2 = File(queueDir, "img2.webp").apply { writeText("webp2") }

            val j1 = queue.enqueueIssuePhoto("b1", "newTicket", file1, existingRemoteCount = 0)
            val j2 = queue.enqueueIssuePhoto("b1", "newTicket", file2, existingRemoteCount = 0)
            assertNotNull(j1)
            assertNotNull(j2)

            val jsonError = "ImageKit 400: {\"message\":\"Your request is invalid {code:400}\",\"help\":\"check token\"}"
            queue.markFailed(j1!!.id, jsonError)

            val reloaded = PendingMediaQueue.createForTesting(queueDir)
            assertEquals(2, reloaded.jobs.value.size)
            val reloadedJ1 = reloaded.jobs.value.firstOrNull { it.id == j1.id }
            assertNotNull(reloadedJ1)
            assertEquals(1, reloadedJ1!!.retryCount)
            assertEquals(jsonError, reloadedJ1.lastError)
            assertTrue(reloaded.jobs.value.any { it.id == j2!!.id })

            reloaded.retryJob(j1.id)
            val afterRetry = reloaded.jobs.value.first { it.id == j1.id }
            assertEquals(0, afterRetry.retryCount)
            assertNull(afterRetry.lastError)
        }
    }
}
