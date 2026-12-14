package com.imono.bashacare

import com.imono.bashacare.data.local.toEntity
import com.imono.bashacare.data.model.Membership
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.model.getAssignedFlats
import com.imono.bashacare.data.repository.TicketMediaRepository
import com.imono.bashacare.util.CompressionProfile
import com.imono.bashacare.worker.MediaClosureSyncWorker
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TicketMediaAndRbacTest {

    @Test
    fun getAllReceiptPhotoUrls_mergesLegacyAndArrayUrlsWithoutDuplicatesAndCapsAtTwo() {
        val legacyOnly = Ticket(receiptPhotoUrl = "https://ik.imagekit.io/demo/r1.webp")
        assertEquals(listOf("https://ik.imagekit.io/demo/r1.webp"), legacyOnly.getAllReceiptPhotoUrls())

        val arrayAndLegacyDuplicate = Ticket(
            receiptPhotoUrls = listOf("https://ik.imagekit.io/demo/r1.webp", "https://ik.imagekit.io/demo/r2.webp"),
            receiptPhotoUrl = "https://ik.imagekit.io/demo/r1.webp"
        )
        assertEquals(
            listOf("https://ik.imagekit.io/demo/r1.webp", "https://ik.imagekit.io/demo/r2.webp"),
            arrayAndLegacyDuplicate.getAllReceiptPhotoUrls()
        )

        val oversizedArray = Ticket(
            receiptPhotoUrls = listOf(
                "https://ik.imagekit.io/demo/r1.webp",
                "https://ik.imagekit.io/demo/r2.webp",
                "https://ik.imagekit.io/demo/r3.webp"
            )
        )
        assertEquals(2, oversizedArray.getAllReceiptPhotoUrls().size)
    }

    @Test
    fun membershipRbacPredicates_strictlySeparateRolesAndResidentialFlats() {
        val adminWithFlats = Membership(
            buildingId = "b1",
            flatId = "5A",
            flatIds = listOf("5A", "5B"),
            role = "admin",
            status = "approved"
        )
        assertTrue(adminWithFlats.isAdminRole())
        assertFalse(adminWithFlats.isPureManagerRole())
        assertTrue(adminWithFlats.hasResidentialFlat())
        assertEquals(listOf("5A", "5B"), getAssignedFlats(adminWithFlats))

        val pureManagerOffice = Membership(
            buildingId = "b1",
            flatId = "Office",
            role = "manager",
            status = "approved"
        )
        assertFalse(pureManagerOffice.isAdminRole())
        assertTrue(pureManagerOffice.isPureManagerRole())
        assertFalse(pureManagerOffice.hasResidentialFlat())

        val owner = Membership(
            buildingId = "b1",
            flatId = "3A",
            role = "owner",
            status = "approved"
        )
        assertFalse(owner.isAdminRole())
        assertFalse(owner.isPureManagerRole())
        assertTrue(owner.isOwnerRole())
        assertFalse(owner.isTenantRole())

        val tenant = Membership(
            buildingId = "b1",
            flatId = "2B",
            role = "tenant",
            status = "approved"
        )
        assertFalse(tenant.isAdminRole())
        assertFalse(tenant.isPureManagerRole())
        assertFalse(tenant.isOwnerRole())
        assertTrue(tenant.isTenantRole())
    }

    @Test
    fun compressionProfiles_enforceStrictTwoTierByteCaps() {
        assertEquals(960, CompressionProfile.ISSUE_PHOTO.maxDimensionPx)
        assertEquals(65 * 1024, CompressionProfile.ISSUE_PHOTO.targetMaxBytes)
        assertEquals(85 * 1024, CompressionProfile.ISSUE_PHOTO.hardCapBytes)

        assertEquals(1150, CompressionProfile.RECEIPT_PHOTO.maxDimensionPx)
        assertEquals(115 * 1024, CompressionProfile.RECEIPT_PHOTO.targetMaxBytes)
        assertEquals(145 * 1024, CompressionProfile.RECEIPT_PHOTO.hardCapBytes)
    }

    @Test
    fun parseImageKitUploadResponse_extractsHttpsUrlAndSurfacesErrors() {
        val okJson = """{"fileId":"abc123","name":"issue_1.webp","url":"https:\/\/ik.imagekit.io\/demo\/bashacare\/b1\/tickets\/t1\/issue_1.webp"}"""
        val okRes = TicketMediaRepository.parseImageKitUploadResponse(200, okJson)
        assertTrue(okRes.isSuccess)
        assertEquals("https://ik.imagekit.io/demo/bashacare/b1/tickets/t1/issue_1.webp", okRes.getOrNull())

        val missingUrl = TicketMediaRepository.parseImageKitUploadResponse(200, """{"fileId":"abc123"}""")
        assertTrue(missingUrl.isFailure)

        val errRes = TicketMediaRepository.parseImageKitUploadResponse(400, """{"message":"Token already used","help":"Generate a fresh token"}""")
        assertTrue(errRes.isFailure)
        assertTrue(errRes.exceptionOrNull()?.message?.contains("Token already used") == true)
    }

    @Test
    fun ticketEntityRoundTrip_preservesAllPhotoArraysAndReceiptAuditMetadata() {
        val original = Ticket(
            id = "t100",
            buildingId = "b100",
            flatId = "5A",
            title = "Pipe leak",
            issuePhotoUrls = listOf("https://ik.imagekit.io/demo/issue1.webp", "https://ik.imagekit.io/demo/issue2.webp"),
            proofPhotoUrls = listOf("https://ik.imagekit.io/demo/proof1.webp"),
            receiptPhotoUrls = listOf("https://ik.imagekit.io/demo/rec1.webp"),
            receiptPhotoUrl = "https://ik.imagekit.io/demo/rec1.webp",
            receiptUploadedAt = 1734000000L,
            otpVerified = true,
            otpVerifiedAt = 1734000500L,
            receiptVerificationStatus = "verified",
            receiptVerifiedByUid = "owner_1",
            receiptVerifiedByName = "Karim Owner",
            receiptVerifiedAt = 1734000900L,
            receiptVerificationNote = "Verified match"
        )
        val roundTripped = original.toEntity(isSynced = true).toDomain()
        assertEquals(original.issuePhotoUrls, roundTripped.issuePhotoUrls)
        assertEquals(original.proofPhotoUrls, roundTripped.proofPhotoUrls)
        assertEquals(original.receiptPhotoUrls, roundTripped.receiptPhotoUrls)
        assertEquals(original.receiptPhotoUrl, roundTripped.receiptPhotoUrl)
        assertEquals(original.receiptVerificationStatus, roundTripped.receiptVerificationStatus)
        assertEquals(original.receiptVerifiedByName, roundTripped.receiptVerifiedByName)
        assertTrue(roundTripped.otpVerified)
    }

    @Test
    fun mediaClosureSyncWorker_detectsPermanentVsTransientErrors() {
        assertTrue(MediaClosureSyncWorker.isPermanentUploadError("Sign 401: INVALID_AUTH_TOKEN"))
        assertTrue(MediaClosureSyncWorker.isPermanentUploadError("ImageKit 400: Bad token"))
        assertTrue(MediaClosureSyncWorker.isPermanentUploadError("PERMISSION_DENIED: Missing permissions"))
        assertFalse(MediaClosureSyncWorker.isPermanentUploadError("Unable to resolve host"))
        assertFalse(MediaClosureSyncWorker.isPermanentUploadError("Sign HTTP 503: Service Unavailable"))
    }

    @Test
    fun feedbackThread_supportsTicketLinkingAndAccountAttribution() {
        val thread = com.imono.bashacare.data.model.FeedbackThread(
            id = "ft_1",
            buildingId = "b1",
            flatNumber = "4B",
            ticketId = "ticket_99",
            createdByUid = "user_123",
            category = "repair",
            subject = "Repair: Water Leakage"
        )
        assertEquals("ticket_99", thread.ticketId)
        assertEquals("repair", thread.category)

        val job = com.imono.bashacare.data.local.PendingMediaJob(
            buildingId = "b1",
            ticketId = "ticket_99",
            kind = "ISSUE_PHOTO",
            createdByUid = "user_123"
        )
        val json = job.toJson()
        val parsed = com.imono.bashacare.data.local.PendingMediaJob.fromJson(json)
        assertEquals("user_123", parsed?.createdByUid)
        assertEquals("ticket_99", parsed?.ticketId)
    }
}
