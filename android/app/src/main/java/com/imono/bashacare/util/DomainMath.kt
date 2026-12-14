package com.imono.bashacare.util

import kotlin.math.roundToLong

data class DieselBurnInput(
    val id: String,
    val date: Long,
    val dieselLiters: Double,
    val generatorHours: Double,
    val amount: Double = 0.0
)

data class DieselBurnSegment(
    val deltaHours: Double,
    val litersPerHour: Double
)

data class DieselBurnSummary(
    val avgBurnRateLph: Double,
    val totalLiters: Double,
    val totalSpend: Double,
    val avgCostPerLiter: Double,
    val segmentById: Map<String, DieselBurnSegment>
)

data class CashflowBillInput(
    val totalDue: Double,
    val status: String
)

data class CashflowTicketInput(
    val totalCost: Double,
    val isLocked: Boolean,
    val status: String
)

data class CashflowExpenseInput(
    val type: String,
    val amount: Double
)

data class CommitteeCashflowSummary(
    val monthKey: String,
    val totalServiceBilled: Double,
    val totalServiceCollected: Double,
    val unpaidFlatsCount: Int,
    val totalLockedRepairs: Double,
    val totalDieselCost: Double,
    val totalStaffAndOverheads: Double,
    val totalExpenses: Double,
    val netBalance: Double
)

/**
 * Pure JVM domain calculations matching BashaCare Web & Firestore Security Rules.
 */
object DomainMath {

    /**
     * Resolves unique uppercase flat identifiers from [flatIds] with legacy fallback to [flatId].
     */
    fun resolveAssignedFlats(flatId: String?, flatIds: List<String>?): List<String> {
        val fromList = flatIds.orEmpty()
            .map { it.trim().uppercase() }
            .filter { it.isNotEmpty() }
            .distinct()
        if (fromList.isNotEmpty()) return fromList
        val single = flatId?.trim()?.uppercase().orEmpty()
        return if (single.isNotEmpty()) listOf(single) else emptyList()
    }

    /**
     * Calculates monthly service bill total with optional vacant discount applied solely to [baseCharge].
     */
    fun calculateServiceBillTotal(
        baseCharge: Double,
        wasaShare: Double = 0.0,
        generatorShare: Double = 0.0,
        otherCharge: Double = 0.0,
        isVacant: Boolean = false,
        vacantDiscountPercent: Double = BashaCareConstants.DEFAULT_VACANT_DISCOUNT_PCT.toDouble()
    ): Double {
        val base = maxOf(0.0, baseCharge)
        val wasa = maxOf(0.0, wasaShare)
        val gen = maxOf(0.0, generatorShare)
        val other = maxOf(0.0, otherCharge)
        val clampedDiscount = if (isVacant) {
            vacantDiscountPercent.coerceIn(0.0, 100.0)
        } else {
            0.0
        }
        val effectiveBase = (base * (1.0 - clampedDiscount / 100.0)).roundToLong().toDouble()
        return (effectiveBase + wasa + gen + other).roundToLong().toDouble()
    }

    /**
     * Returns true if repair total exceeds the approval threshold (৳2,000) without emergency override.
     */
    fun requiresOwnerApproval(totalCost: Double, isEmergencyOverride: Boolean): Boolean {
        if (isEmergencyOverride) return false
        return totalCost > BashaCareConstants.APPROVAL_THRESHOLD_BDT
    }

    /**
     * Returns true if user role has financial ledger access (Admin, Manager, Owner). Tenants are strictly denied.
     */
    fun canAccessFinancialLedger(role: String, isApproved: Boolean = true): Boolean {
        if (!isApproved) return false
        val r = role.lowercase().trim()
        return r == BashaCareConstants.ROLE_ADMIN ||
               r == BashaCareConstants.ROLE_MANAGER ||
               r == BashaCareConstants.ROLE_OWNER
    }

    /**
     * Returns true if petty cash spend falls within the strict ৳500 ceiling.
     */
    fun isPettyCashWithinCap(pettyCashCost: Double): Boolean {
        return pettyCashCost >= 0.0 && pettyCashCost <= BashaCareConstants.PETTY_CASH_CAP_BDT
    }

    /**
     * Computes chronological generator fuel burn rate (L/hr) across hour-meter refills,
     * safely guarding against unsorted input, missing hours, or non-positive hour deltas.
     */
    fun calculateDieselBurnRateLph(entries: List<DieselBurnInput>): DieselBurnSummary {
        val sorted = entries.sortedWith(
            compareBy<DieselBurnInput> { it.date }.thenBy { it.generatorHours }
        )

        val segmentById = mutableMapOf<String, DieselBurnSegment>()
        var prevWithHours: DieselBurnInput? = null
        var burnLiters = 0.0
        var burnHours = 0.0

        for (entry in sorted) {
            val hasHours = entry.generatorHours > 0.0
            val prev = prevWithHours
            if (hasHours && prev != null) {
                val delta = entry.generatorHours - prev.generatorHours
                if (delta > 0.0 && entry.dieselLiters > 0.0) {
                    segmentById[entry.id] = DieselBurnSegment(
                        deltaHours = delta,
                        litersPerHour = entry.dieselLiters / delta
                    )
                    burnLiters += entry.dieselLiters
                    burnHours += delta
                }
            }
            if (hasHours) {
                prevWithHours = entry
            }
        }

        val totalSpend = entries.sumOf { maxOf(0.0, it.amount) }
        val totalLiters = entries.sumOf { maxOf(0.0, it.dieselLiters) }
        val avgCostPerLiter = if (totalLiters > 0.0) totalSpend / totalLiters else 0.0
        val avgBurnRate = if (burnHours > 0.0) burnLiters / burnHours else 0.0

        return DieselBurnSummary(
            avgBurnRateLph = avgBurnRate,
            totalLiters = totalLiters,
            totalSpend = totalSpend,
            avgCostPerLiter = avgCostPerLiter,
            segmentById = segmentById
        )
    }

    /**
     * Computes unified monthly Committee Income vs. Expense cashflow balance sheet.
     */
    fun calculateCommitteeCashflow(
        bills: List<CashflowBillInput>,
        tickets: List<CashflowTicketInput>,
        expenses: List<CashflowExpenseInput>,
        monthKey: String = "ALL"
    ): CommitteeCashflowSummary {
        val billed = bills.sumOf { maxOf(0.0, it.totalDue) }
        val collected = bills
            .filter { it.status.equals(BashaCareConstants.BILL_STATUS_PAID, ignoreCase = true) }
            .sumOf { maxOf(0.0, it.totalDue) }
        val unpaidCount = bills.count {
            !it.status.equals(BashaCareConstants.BILL_STATUS_PAID, ignoreCase = true)
        }

        val lockedRepairs = tickets
            .filter {
                it.isLocked ||
                    it.status.equals(BashaCareConstants.STATUS_COMPLETED, ignoreCase = true)
            }
            .sumOf { maxOf(0.0, it.totalCost) }

        val dieselCost = expenses
            .filter { it.type.equals(BashaCareConstants.EXPENSE_DIESEL, ignoreCase = true) }
            .sumOf { maxOf(0.0, it.amount) }
        val staffAndOverheads = expenses
            .filter { !it.type.equals(BashaCareConstants.EXPENSE_DIESEL, ignoreCase = true) }
            .sumOf { maxOf(0.0, it.amount) }

        val totalExpenses = lockedRepairs + dieselCost + staffAndOverheads
        return CommitteeCashflowSummary(
            monthKey = monthKey,
            totalServiceBilled = billed,
            totalServiceCollected = collected,
            unpaidFlatsCount = unpaidCount,
            totalLockedRepairs = lockedRepairs,
            totalDieselCost = dieselCost,
            totalStaffAndOverheads = staffAndOverheads,
            totalExpenses = totalExpenses,
            netBalance = collected - totalExpenses
        )
    }
}
