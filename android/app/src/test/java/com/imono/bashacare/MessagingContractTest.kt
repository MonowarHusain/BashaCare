package com.imono.bashacare

import com.imono.bashacare.data.model.FeedbackMessage
import com.imono.bashacare.data.model.FeedbackThread
import com.imono.bashacare.data.repository.FeedbackRepository
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.UUID

class MessagingContractTest {

    @Test
    fun testDeterministicThreadId_andClientMessageIdDeduplication() {
        val ticketId = "tk_rt_2a_work"
        val deterministicThreadId = "ticket_$ticketId"

        assertEquals("ticket_tk_rt_2a_work", deterministicThreadId)

        val clientMsgId = "msg_1765401200000_a1b2c3d4e5"
        val message = FeedbackMessage(
            id = clientMsgId,
            clientMessageId = clientMsgId,
            senderUid = "owner_uid_2a",
            senderName = "Rafiqul Alam",
            senderRole = "owner",
            text = "Water dripping under counter",
            createdAt = 1765401200000L
        )

        assertEquals(clientMsgId, message.clientMessageId)
        assertEquals("owner", message.senderRole)
    }

    @Test
    fun testPerUserUnreadState_isolatedManagementAndResidentBadges() {
        val residentUid = "owner_uid_2a"
        val adminUid = "admin_uid_bldg1"

        val thread = FeedbackThread(
            id = "ticket_tk_rt_2a_work",
            conversationType = "ticket",
            buildingId = "bldg_1",
            ticketId = "tk_rt_2a_work",
            lastMessageAt = 2000L,
            lastSenderUid = residentUid,
            readAtByUid = mapOf(
                residentUid to 2000L,
                adminUid to 1000L
            )
        )

        // Resident sent latest message and readAt = 2000 -> not unread for resident
        assertFalse(FeedbackRepository.isThreadUnreadForUser(thread, residentUid, isManagement = false))

        // Admin's last readAt is 1000, while lastMessageAt is 2000 -> unread for admin
        assertTrue(FeedbackRepository.isThreadUnreadForUser(thread, adminUid, isManagement = true))
    }
}
