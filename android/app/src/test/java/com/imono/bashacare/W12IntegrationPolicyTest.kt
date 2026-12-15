package com.imono.bashacare

import com.imono.bashacare.data.local.SyncWorker
import com.imono.bashacare.util.PdfException
import com.imono.bashacare.util.PdfService
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.IOException

class W12IntegrationPolicyTest {

    @Test
    fun pdfService_failsClosedOnAuthorizationFinancialAndUnknownHttpErrors() {
        // Explicit auth & financial gates must block fallback
        assertTrue(PdfService.shouldBlockLocalFallback(PdfException("UNAUTHORIZED", "Sign in required", 401)))
        assertTrue(PdfService.shouldBlockLocalFallback(PdfException("FORBIDDEN_BUILDING_MEMBER", "Forbidden", 403)))
        assertTrue(PdfService.shouldBlockLocalFallback(PdfException("BILL_NOT_PAID_OR_VERIFIED", "Bill unpaid", 409)))
        assertTrue(PdfService.shouldBlockLocalFallback(PdfException("TENANT_MOVE_IN_RESTRICTED", "Restricted", 403)))

        // Unknown / generic HTTP 4xx/5xx server errors MUST ALSO fail closed
        assertTrue(PdfService.shouldBlockLocalFallback(PdfException("UNKNOWN_ERROR", "Unknown error", 500)))
        assertTrue(PdfService.shouldBlockLocalFallback(PdfException("HTTP_403", "HTTP 403", 403)))
        assertTrue(PdfService.shouldBlockLocalFallback(PdfException("HTTP_502", "HTTP 502 Bad Gateway", 502)))
        assertTrue(PdfService.shouldBlockLocalFallback(PdfException("PDF_RENDERER_UNAVAILABLE", "Unavailable", 503)))

        // Pure connectivity failure before server response may allow optional fallback
        assertFalse(PdfService.shouldBlockLocalFallback(IOException("Unable to resolve host")))
    }

    @Test
    fun syncWorker_retainsPendingTicketOnOtpFailureAndRetriesIdempotently() {
        runBlocking {
            val firestoreTickets = mutableMapOf<String, MutableMap<String, Any?>>()
            var deleted = false
            var markedSynced = false
            var createWrites = 0

            val initialPayload = mapOf<String, Any?>(
                "id" to "tk_offline_1",
                "buildingId" to "bldg_1",
                "title" to "Water leakage",
                "status" to "open",
                "completionOtp" to "1234"
            )

            // Attempt 1: Ticket created in Firestore, but OTP provisioning fails
            val syncedFirst = SyncWorker.processCreateTicketOperation(
                ticketId = "tk_offline_1",
                buildingId = "bldg_1",
                initialOtp = "1234",
                payloadMap = initialPayload,
                checkTicketExists = { id -> firestoreTickets.containsKey(id) },
                createTicketDoc = { id, data ->
                    createWrites++
                    firestoreTickets[id] = data.toMutableMap()
                },
                provisionOtp = { _, _, _ -> false },
                deletePending = { deleted = true },
                markSynced = { markedSynced = true }
            )

            assertFalse("Must return false when OTP provisioning fails", syncedFirst)
            assertFalse("Pending ticket operation must be retained until OTP provisioning succeeds", deleted)
            assertFalse("Ticket must not be marked synced before OTP provisioning succeeds", markedSynced)
            assertEquals(1, createWrites)
            assertFalse("completionOtp must be stripped from Firestore ticket payload", firestoreTickets["tk_offline_1"]!!.containsKey("completionOtp"))

            // Simulate manager updating the ticket on server before the client retries OTP provisioning
            firestoreTickets["tk_offline_1"]!!["status"] = "in_progress"
            firestoreTickets["tk_offline_1"]!!["vendorName"] = "Kamal Plumber"

            // Attempt 2: Retry succeeds on OTP provisioning WITHOUT overwriting server ticket edits
            var otpProvisionCalledWith: Triple<String, String, String?>? = null
            val syncedRetry = SyncWorker.processCreateTicketOperation(
                ticketId = "tk_offline_1",
                buildingId = "bldg_1",
                initialOtp = "1234",
                payloadMap = initialPayload,
                checkTicketExists = { id -> firestoreTickets.containsKey(id) },
                createTicketDoc = { id, data ->
                    createWrites++
                    firestoreTickets[id] = data.toMutableMap()
                },
                provisionOtp = { bId, tId, otp ->
                    otpProvisionCalledWith = Triple(bId, tId, otp)
                    true
                },
                deletePending = { deleted = true },
                markSynced = { markedSynced = true }
            )

            assertTrue(syncedRetry)
            assertTrue("Pending operation may be deleted after OTP provisioning succeeds", deleted)
            assertTrue(markedSynced)
            assertEquals("Existing Firestore ticket must NOT be overwritten on retry", 1, createWrites)
            assertEquals("in_progress", firestoreTickets["tk_offline_1"]!!["status"])
            assertEquals("Kamal Plumber", firestoreTickets["tk_offline_1"]!!["vendorName"])
            assertEquals(Triple("bldg_1", "tk_offline_1", "1234"), otpProvisionCalledWith)
        }
    }
}
