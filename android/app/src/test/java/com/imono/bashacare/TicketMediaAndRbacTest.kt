package com.imono.bashacare

import com.imono.bashacare.data.model.Membership
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.model.getAssignedFlats
import com.imono.bashacare.util.CompressionProfile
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
}
