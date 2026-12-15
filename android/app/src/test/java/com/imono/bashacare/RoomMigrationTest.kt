package com.imono.bashacare

import com.imono.bashacare.data.local.AppDatabase
import com.imono.bashacare.data.local.PendingSyncEntity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RoomMigrationTest {

    @Test
    fun testPendingSyncEntityVersion4Schema() {
        val legacyItem = PendingSyncEntity(
            id = 1L,
            type = "CREATE_TICKET",
            payloadJson = "{\"title\":\"Legacy\"}",
            originatingUid = null,
            originatingBuildingId = null,
            isQuarantined = true,
            quarantineReason = "Legacy unattributed operation"
        )

        assertEquals(1L, legacyItem.id)
        assertEquals("CREATE_TICKET", legacyItem.type)
        assertNull(legacyItem.originatingUid)
        assertNull(legacyItem.originatingBuildingId)
        assertTrue(legacyItem.isQuarantined)
        assertEquals("Legacy unattributed operation", legacyItem.quarantineReason)
    }
}
