package com.imono.bashacare

import com.imono.bashacare.util.BashaCareConstants
import com.imono.bashacare.util.CashflowBillInput
import com.imono.bashacare.util.CashflowExpenseInput
import com.imono.bashacare.util.CashflowTicketInput
import com.imono.bashacare.util.DieselBurnInput
import com.imono.bashacare.util.DomainMath
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DomainMathTest {

    @Test
    fun resolveAssignedFlats_prefersUniqueUppercaseFlatIdsAndFallsBackToFlatId() {
        assertEquals(
            listOf("4B", "5A"),
            DomainMath.resolveAssignedFlats("1A", listOf(" 4b ", "5a", "4B", ""))
        )
        assertEquals(
            listOf("3C"),
            DomainMath.resolveAssignedFlats(" 3c ", emptyList())
        )
        assertTrue(DomainMath.resolveAssignedFlats("   ", null).isEmpty())
    }

    @Test
    fun calculateServiceBillTotal_appliesVacantDiscountOnlyToBaseCharge() {
        val regular = DomainMath.calculateServiceBillTotal(
            baseCharge = 4500.0,
            wasaShare = 500.0,
            generatorShare = 300.0,
            otherCharge = 200.0,
            isVacant = false,
            vacantDiscountPercent = 40.0
        )
        assertEquals(5500.0, regular, 0.001)

        // Vacant discount of 40% applies strictly to 4500 base (4500 * 0.6 = 2700) + 1000 shares = 3700
        val vacant = DomainMath.calculateServiceBillTotal(
            baseCharge = 4500.0,
            wasaShare = 500.0,
            generatorShare = 300.0,
            otherCharge = 200.0,
            isVacant = true,
            vacantDiscountPercent = 40.0
        )
        assertEquals(3700.0, vacant, 0.001)

        // Clamps negative charges and out-of-range discounts safely
        val clamped = DomainMath.calculateServiceBillTotal(
            baseCharge = 1000.0,
            wasaShare = -200.0,
            isVacant = true,
            vacantDiscountPercent = 150.0
        )
        assertEquals(0.0, clamped, 0.001)
    }

    @Test
    fun requiresOwnerApproval_enforcesThresholdAndEmergencyOverride() {
        assertFalse(DomainMath.requiresOwnerApproval(2000.0, isEmergencyOverride = false))
        assertTrue(DomainMath.requiresOwnerApproval(2000.01, isEmergencyOverride = false))
        assertFalse(DomainMath.requiresOwnerApproval(5000.0, isEmergencyOverride = true))
    }

    @Test
    fun isPettyCashWithinCap_enforcesStrict500BdtCeiling() {
        assertTrue(DomainMath.isPettyCashWithinCap(0.0))
        assertTrue(DomainMath.isPettyCashWithinCap(500.0))
        assertFalse(DomainMath.isPettyCashWithinCap(500.01))
        assertFalse(DomainMath.isPettyCashWithinCap(-1.0))
    }

    @Test
    fun calculateDieselBurnRateLph_sortsChronologicallyAndHandlesMissingHours() {
        val entries = listOf(
            // Deliberately unsorted input
            DieselBurnInput(id = "e3", date = 3000L, dieselLiters = 60.0, generatorHours = 130.0, amount = 6600.0),
            DieselBurnInput(id = "e1", date = 1000L, dieselLiters = 40.0, generatorHours = 100.0, amount = 4400.0),
            DieselBurnInput(id = "e2", date = 2000L, dieselLiters = 45.0, generatorHours = 115.0, amount = 4950.0),
            // Entry without valid hour meter should not break continuity or cause division by zero
            DieselBurnInput(id = "e_no_hr", date = 2500L, dieselLiters = 10.0, generatorHours = 0.0, amount = 1100.0)
        )

        val summary = DomainMath.calculateDieselBurnRateLph(entries)

        assertEquals(155.0, summary.totalLiters, 0.001)
        assertEquals(17050.0, summary.totalSpend, 0.001)
        assertEquals(110.0, summary.avgCostPerLiter, 0.001)
        // Burn segments: (115 - 100 = 15h, 45L -> 3.0 L/h) + (130 - 115 = 15h, 60L -> 4.0 L/h)
        // Total burn = 105L / 30h = 3.5 L/h
        assertEquals(3.5, summary.avgBurnRateLph, 0.001)
        assertEquals(3.0, summary.segmentById["e2"]!!.litersPerHour, 0.001)
        assertEquals(4.0, summary.segmentById["e3"]!!.litersPerHour, 0.001)
        assertFalse(summary.segmentById.containsKey("e_no_hr"))
    }

    @Test
    fun calculateDieselBurnRateLph_returnsZeroSafelyForSingleEntryOrZeroHours() {
        val singleEntry = DomainMath.calculateDieselBurnRateLph(
            listOf(DieselBurnInput(id = "only", date = 1000L, dieselLiters = 50.0, generatorHours = 100.0, amount = 5500.0))
        )
        assertEquals(50.0, singleEntry.totalLiters, 0.001)
        assertEquals(0.0, singleEntry.avgBurnRateLph, 0.001)
        assertTrue(singleEntry.segmentById.isEmpty())

        val zeroHourEntries = DomainMath.calculateDieselBurnRateLph(
            listOf(
                DieselBurnInput(id = "z1", date = 1000L, dieselLiters = 20.0, generatorHours = 0.0, amount = 2200.0),
                DieselBurnInput(id = "z2", date = 2000L, dieselLiters = 25.0, generatorHours = 0.0, amount = 2750.0)
            )
        )
        assertEquals(45.0, zeroHourEntries.totalLiters, 0.001)
        assertEquals(0.0, zeroHourEntries.avgBurnRateLph, 0.001)
        assertTrue(zeroHourEntries.segmentById.isEmpty())

        val empty = DomainMath.calculateDieselBurnRateLph(emptyList())
        assertEquals(0.0, empty.totalSpend, 0.001)
        assertEquals(0.0, empty.avgCostPerLiter, 0.001)
    }

    @Test
    fun calculateCommitteeCashflow_aggregatesIncomeRepairsDieselAndOverheads() {
        val bills = listOf(
            CashflowBillInput(totalDue = 5500.0, status = BashaCareConstants.BILL_STATUS_PAID),
            CashflowBillInput(totalDue = 3700.0, status = BashaCareConstants.BILL_STATUS_SUBMITTED),
            CashflowBillInput(totalDue = 5500.0, status = BashaCareConstants.BILL_STATUS_UNPAID)
        )
        val tickets = listOf(
            CashflowTicketInput(totalCost = 1200.0, isLocked = true, status = BashaCareConstants.STATUS_COMPLETED),
            CashflowTicketInput(totalCost = 3000.0, isLocked = false, status = BashaCareConstants.STATUS_IN_PROGRESS)
        )
        val expenses = listOf(
            CashflowExpenseInput(type = BashaCareConstants.EXPENSE_DIESEL, amount = 2000.0),
            CashflowExpenseInput(type = BashaCareConstants.EXPENSE_PAYROLL, amount = 1500.0)
        )

        val summary = DomainMath.calculateCommitteeCashflow(bills, tickets, expenses, monthKey = "2026-12")

        assertEquals("2026-12", summary.monthKey)
        assertEquals(14700.0, summary.totalServiceBilled, 0.001)
        assertEquals(5500.0, summary.totalServiceCollected, 0.001)
        assertEquals(2, summary.unpaidFlatsCount)
        assertEquals(1200.0, summary.totalLockedRepairs, 0.001)
        assertEquals(2000.0, summary.totalDieselCost, 0.001)
        assertEquals(1500.0, summary.totalStaffAndOverheads, 0.001)
        assertEquals(4700.0, summary.totalExpenses, 0.001)
        assertEquals(800.0, summary.netBalance, 0.001)
    }
}
