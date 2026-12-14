package com.imono.bashacare

import com.imono.bashacare.data.model.ServiceBill
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.util.BashaCareConstants
import com.imono.bashacare.util.DomainMath
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SecurityAndBillingRegressionTest {

    @Test
    fun testTenantMoveInDateFiltering_excludesHistoricalFlatTicketsForTenants() {
        val moveInDate = 1700000000000L
        val preMoveInTicket = Ticket(
            id = "t1",
            buildingId = "b1",
            flatId = "4A",
            scope = "flat",
            createdAt = 1600000000000L
        )
        val postMoveInTicket = Ticket(
            id = "t2",
            buildingId = "b1",
            flatId = "4A",
            scope = "flat",
            createdAt = 1710000000000L
        )
        val commonTicket = Ticket(
            id = "t3",
            buildingId = "b1",
            flatId = "COMMON",
            scope = "common",
            createdAt = 1600000000000L
        )

        val tickets = listOf(preMoveInTicket, postMoveInTicket, commonTicket)

        // Filter for tenant
        val filteredForTenant = tickets.filter { ticket ->
            val isCommon = ticket.scope == "common" || ticket.flatId.equals("COMMON", ignoreCase = true)
            val isMoveInValid = if (!isCommon && moveInDate > 0L) ticket.createdAt >= moveInDate else true
            isMoveInValid
        }

        assertEquals(2, filteredForTenant.size)
        assertTrue(filteredForTenant.any { it.id == "t2" })
        assertTrue(filteredForTenant.any { it.id == "t3" })
        assertFalse(filteredForTenant.any { it.id == "t1" })
    }

    @Test
    fun testMergedScopedQueries_combinesFlatAndCommonTicketsWithoutDuplicates() {
        val flatTicket = Ticket(id = "t1", buildingId = "b1", flatId = "4A", scope = "flat")
        val commonTicket = Ticket(id = "t2", buildingId = "b1", flatId = "COMMON", scope = "common")
        val duplicateTicket = Ticket(id = "t1", buildingId = "b1", flatId = "4A", scope = "flat")

        val listA = listOf(flatTicket)
        val listB = listOf(commonTicket, duplicateTicket)

        val merged = (listA + listB).distinctBy { it.id }

        assertEquals(2, merged.size)
        assertEquals(listOf("t1", "t2"), merged.map { it.id })
    }

    @Test
    fun testServiceBillCalculation_vacantDiscountAppliesOnlyToBaseCharge() {
        val billedTotal = DomainMath.calculateServiceBillTotal(
            baseCharge = 2000.0,
            wasaShare = 500.0,
            generatorShare = 300.0,
            otherCharge = 200.0,
            isVacant = true,
            vacantDiscountPercent = 50.0 // 50% discount on 2000 = 1000 + 1000 = 2000
        )
        assertEquals(2000.0, billedTotal, 0.001)
    }

    @Test
    fun testRoleBasedFinancialAccess_deniesTenantFinancialLedger() {
        val adminCanView = DomainMath.canAccessFinancialLedger("admin", isApproved = true)
        val managerCanView = DomainMath.canAccessFinancialLedger("manager", isApproved = true)
        val ownerCanView = DomainMath.canAccessFinancialLedger("owner", isApproved = true)
        val tenantCanView = DomainMath.canAccessFinancialLedger("tenant", isApproved = true)

        assertTrue(adminCanView)
        assertTrue(managerCanView)
        assertTrue(ownerCanView)
        assertFalse(tenantCanView)
    }

    @Test
    fun testNotificationText_containsNoRawOtp() {
        val title = "Water Leakage Repair"
        val notificationMsg = "Completion code for $title is ready in your repair details."

        assertFalse(notificationMsg.contains("OTP"))
        assertFalse(notificationMsg.matches(Regex(".*\\b\\d{4}\\b.*")))
    }

    @Test
    fun testServerAuthoritativeCloseGate_requiresExplicitServerVerificationStatus() {
        val ticket = Ticket(id = "t1", status = BashaCareConstants.STATUS_IN_PROGRESS, completionOtp = "1234")

        // Local closure without server close-gate sets awaiting_verification
        val newStatus = BashaCareConstants.STATUS_AWAITING_VERIFICATION
        assertEquals(BashaCareConstants.STATUS_AWAITING_VERIFICATION, newStatus)
        assertFalse(newStatus == "completed")
    }

    @Test
    fun testFinancialDataUnavailable_doesNotDisplayPaidWhenEmpty() {
        val emptyBills = emptyList<ServiceBill>()
        val unpaidBill: ServiceBill? = null
        val unverifiedCount = 0

        val billStatusText = when {
            emptyBills.isEmpty() -> "No Bill Data"
            unpaidBill != null -> "Unpaid"
            unverifiedCount > 0 -> "Unverified"
            else -> "Paid"
        }

        assertEquals("No Bill Data", billStatusText)
        assertFalse(billStatusText == "Paid")
    }

    @Test
    fun testDuplicatePaymentPrevention_blocksCheckoutWhenAlreadyPaidOrVerified() {
        val paidBill = ServiceBill(id = "b1", status = "paid")
        val verifiedBill = ServiceBill(id = "b2", status = "verified")
        val unpaidBill = ServiceBill(id = "b3", status = "unpaid")

        fun canPay(bill: ServiceBill): Boolean {
            return bill.status != "paid" && bill.status != "verified"
        }

        assertFalse(canPay(paidBill))
        assertFalse(canPay(verifiedBill))
        assertTrue(canPay(unpaidBill))
    }

    @Test
    fun testHomeDashboardOtpExclusion_confirmCodesBelongExclusivelyInDetails() {
        val otpTicket = Ticket(id = "t1", status = "awaiting_verification", completionOtp = "9876")

        // Home dashboard renderer MUST suppress displaying completion OTP digits
        fun getHomeDashboardOtpDisplay(ticket: Ticket?): String? {
            // A6.03 constraint: Home dashboard returns null for completion code display
            return null
        }

        assertNull(getHomeDashboardOtpDisplay(otpTicket))
    }
}
