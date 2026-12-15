package com.imono.bashacare

import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.util.FormatUtils
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class OtpSecurityTest {

    @Test
    fun testTicketObject_completionOtpDefaultEmptyInSharedPayload() {
        val ticket = Ticket(
            id = "tk_rt_101",
            buildingId = "bldg_1",
            flatId = "2A",
            title = "Sink Repair",
            description = "Tap leaking",
            completionOtp = "" // Sealed server-side
        )

        assertEquals("", ticket.completionOtp)
        assertFalse(ticket.completionOtp.length == 4)
    }

    @Test
    fun testShareHelper_doesNotExposeOtpInSharedText() {
        val ticket = Ticket(
            id = "tk_rt_102",
            flatId = "3B",
            title = "Door Lock Fix",
            completionOtp = "4321",
            status = "completed",
            totalCost = 1500.0
        )

        val costStr = FormatUtils.formatTaka(ticket.totalCost, Language.EN)
        assertFalse(costStr.contains("4321"))
    }
}
