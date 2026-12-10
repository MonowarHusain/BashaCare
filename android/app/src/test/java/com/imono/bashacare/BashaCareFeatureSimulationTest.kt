package com.imono.bashacare

import com.imono.bashacare.data.model.Building
import com.imono.bashacare.data.model.Flat
import com.imono.bashacare.data.model.Membership
import com.imono.bashacare.data.model.Notice
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.model.User
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class BashaCareFeatureSimulationTest {

    // -------------------------------------------------------------------------
    // Workflow 1: Auth & Username Resolution
    // -------------------------------------------------------------------------
    @Test
    fun test01_AuthAndUsernameResolution() {
        val usernamesDb = mutableMapOf<String, String>() // username -> uid

        fun registerUser(rawUsername: String, uid: String) {
            val normalized = rawUsername.trim().lowercase()
            val regex = Regex("^[a-z0-9_]+$")
            if (!regex.matches(normalized)) {
                throw IllegalArgumentException("Invalid username format")
            }
            if (usernamesDb.containsKey(normalized)) {
                throw IllegalStateException("Username '$normalized' is already taken.")
            }
            usernamesDb[normalized] = uid
        }

        fun isEmailVerificationRequired(isEmailVerified: Boolean, providerId: String): Boolean {
            val isGoogleUser = providerId == "google.com"
            return !isEmailVerified && !isGoogleUser
        }

        // 1. Normalization check
        val inputUsername = "  Mono_Owner  "
        val expectedNormalized = "mono_owner"
        registerUser(inputUsername, "uid_101")
        assertTrue(usernamesDb.containsKey(expectedNormalized))

        // 2. Reject duplicate username
        try {
            registerUser("mono_owner", "uid_102")
            fail("Expected duplicate username exception")
        } catch (e: IllegalStateException) {
            assertEquals("Username 'mono_owner' is already taken.", e.message)
        }

        // 3. Verify Google Sign-In bypasses email verification
        val isPasswordUserGated = isEmailVerificationRequired(isEmailVerified = false, providerId = "password")
        assertTrue(isPasswordUserGated)

        val isGoogleUserGated = isEmailVerificationRequired(isEmailVerified = false, providerId = "google.com")
        assertFalse(isGoogleUserGated)
    }

    // -------------------------------------------------------------------------
    // Workflow 2: Multi-Building Onboarding & Approval Gate
    // -------------------------------------------------------------------------
    @Test
    fun test02_MultiBuildingOnboardingAndApprovalGate() {
        val usersDb = mutableMapOf<String, User>()
        val buildingsDb = mutableMapOf<String, Building>()
        val flatsDb = mutableMapOf<String, Flat>()

        // 1. Founding Owner creates apartment
        val ownerUid = "user_owner"
        val buildingId = "bld_999"
        val aptCode = "BSH-4821"

        buildingsDb[buildingId] = Building(
            buildingId = buildingId,
            apartmentCode = aptCode,
            name = "Green Valley Haven",
            address = "Dhaka, Bangladesh",
            createdBy = ownerUid
        )
        flatsDb["${buildingId}_101"] = Flat(
            docId = "${buildingId}_101",
            buildingId = buildingId,
            flatNumber = "101",
            ownerId = ownerUid
        )
        usersDb[ownerUid] = User(
            uid = ownerUid,
            fullName = "Founding Owner",
            username = "founding_owner",
            activeBuildingId = buildingId,
            memberships = mapOf(
                buildingId to Membership(role = "admin", flatId = "101", status = "approved", isFoundingOwner = true)
            )
        )

        val building = buildingsDb[buildingId]
        assertNotNull(building)
        assertEquals(aptCode, building?.apartmentCode)

        // 2. Second user joins via apartmentCode
        val joinerUid = "user_joiner"
        usersDb[joinerUid] = User(
            uid = joinerUid,
            fullName = "Tenant Joiner",
            username = "tenant_joiner",
            activeBuildingId = buildingId,
            memberships = mapOf(
                buildingId to Membership(role = "tenant", flatId = "102", status = "pending", isFoundingOwner = false)
            )
        )

        // 3. Confirm ticket/ledger access is blocked while status == "pending"
        fun canAccessBuildingData(user: User, bId: String): Boolean {
            val m = user.memberships[bId] ?: return false
            return m.status == "approved"
        }

        assertFalse(canAccessBuildingData(usersDb[joinerUid]!!, buildingId))

        // 4. Approve joiner and link to flat
        val pendingUser = usersDb[joinerUid]!!
        val pendingMem = pendingUser.memberships[buildingId]!!
        val approvedMem = pendingMem.copy(status = "approved")
        val updatedMemberships = pendingUser.memberships.toMutableMap().apply { put(buildingId, approvedMem) }
        usersDb[joinerUid] = pendingUser.copy(memberships = updatedMemberships)

        val flatDocId = "${buildingId}_${pendingMem.flatId}"
        flatsDb[flatDocId] = Flat(
            docId = flatDocId,
            buildingId = buildingId,
            flatNumber = pendingMem.flatId,
            activeTenantId = joinerUid,
            tenantMoveInDate = 1700000000000L
        )

        // Unlocked immediately
        assertTrue(canAccessBuildingData(usersDb[joinerUid]!!, buildingId))
        assertEquals(joinerUid, flatsDb[flatDocId]?.activeTenantId)
        assertTrue(flatsDb[flatDocId]!!.tenantMoveInDate > 0L)
    }

    // -------------------------------------------------------------------------
    // Workflow 3: Role Guardrails & Multi-Building Switcher
    // -------------------------------------------------------------------------
    @Test
    fun test03_RoleGuardrailsAndMultiBuildingSwitcher() {
        val bldA = "building_A"
        val bldB = "building_B"

        val foundingOwner = User(
            uid = "uid_founding",
            activeBuildingId = bldA,
            memberships = mapOf(
                bldA to Membership(role = "admin", flatId = "1A", status = "approved", isFoundingOwner = true),
                bldB to Membership(role = "owner", flatId = "2B", status = "approved", isFoundingOwner = false)
            )
        )

        val regularUser = User(
            uid = "uid_regular",
            activeBuildingId = bldA,
            memberships = mapOf(
                bldA to Membership(role = "tenant", flatId = "1B", status = "approved", isFoundingOwner = false)
            )
        )

        // 1. Role Guardrails: Only isFoundingOwner == true can assign/revoke manager
        fun assignManagerRole(caller: User, bId: String, target: User): User {
            val callerMem = caller.memberships[bId] ?: throw IllegalStateException("Caller membership not found")
            if (!callerMem.isFoundingOwner) {
                throw IllegalStateException("Only founding owner can assign or revoke manager role.")
            }
            val targetMem = target.memberships[bId] ?: throw IllegalStateException("Target membership not found")
            val updatedTargetMem = targetMem.copy(role = "manager")
            return target.copy(memberships = target.memberships.toMutableMap().apply { put(bId, updatedTargetMem) })
        }

        // Regular user attempt fails
        try {
            assignManagerRole(regularUser, bldA, foundingOwner)
            fail("Expected non-founding owner assignment to fail")
        } catch (e: IllegalStateException) {
            assertEquals("Only founding owner can assign or revoke manager role.", e.message)
        }

        // Founding owner attempt succeeds
        val updatedRegularUser = assignManagerRole(foundingOwner, bldA, regularUser)
        assertEquals("manager", updatedRegularUser.memberships[bldA]?.role)

        // 2. Multi-Building Switcher Isolation
        val ticketsDb = listOf(
            Ticket(id = "t1", buildingId = bldA, title = "A Leak"),
            Ticket(id = "t2", buildingId = bldB, title = "B Lift issue")
        )
        val noticesDb = listOf(
            Notice(id = "n1", buildingId = bldA, title = "A Notice"),
            Notice(id = "n2", buildingId = bldB, title = "B Notice")
        )

        fun getBuildingTickets(u: User): List<Ticket> {
            val activeB = u.activeBuildingId
            val m = u.memberships[activeB]
            if (activeB.isEmpty() || m?.status != "approved") return emptyList()
            return ticketsDb.filter { it.buildingId == activeB }
        }

        fun getBuildingNotices(u: User): List<Notice> {
            val activeB = u.activeBuildingId
            val m = u.memberships[activeB]
            if (activeB.isEmpty() || m?.status != "approved") return emptyList()
            return noticesDb.filter { it.buildingId == activeB }
        }

        // Active = bldA
        val userInBldA = foundingOwner.copy(activeBuildingId = bldA)
        assertEquals(1, getBuildingTickets(userInBldA).size)
        assertEquals("t1", getBuildingTickets(userInBldA)[0].id)
        assertEquals("n1", getBuildingNotices(userInBldA)[0].id)

        // Switch Active = bldB
        val userInBldB = foundingOwner.copy(activeBuildingId = bldB)
        assertEquals(1, getBuildingTickets(userInBldB).size)
        assertEquals("t2", getBuildingTickets(userInBldB)[0].id)
        assertEquals("n2", getBuildingNotices(userInBldB)[0].id)
    }

    // -------------------------------------------------------------------------
    // Workflow 4: Tenant Move-In Privacy Isolation
    // -------------------------------------------------------------------------
    @Test
    fun test04_TenantMoveInPrivacyIsolation() {
        val moveInTimestamp = 1700000000000L

        val flat = Flat(
            docId = "bld1_3A",
            buildingId = "bld1",
            flatNumber = "3A",
            ownerId = "owner_uid",
            activeTenantId = "tenant_uid",
            tenantMoveInDate = moveInTimestamp
        )

        val tickets = listOf(
            Ticket(id = "t_old", buildingId = "bld1", flatId = "3A", createdAt = 1600000000000L, title = "Historical Owner Repair"),
            Ticket(id = "t_new", buildingId = "bld1", flatId = "3A", createdAt = 1800000000000L, title = "Current Tenant Repair")
        )

        fun filterTicketsForUser(allTickets: List<Ticket>, role: String, userFlatId: String, flatInfo: Flat): List<Ticket> {
            val isTenant = role == "tenant"
            val moveInDate = flatInfo.tenantMoveInDate
            return allTickets.filter { ticket ->
                val isMyFlat = ticket.flatId == userFlatId
                val passesTenantCheck = if (isTenant && moveInDate > 0L) {
                    ticket.createdAt >= moveInDate
                } else {
                    true
                }
                isMyFlat && passesTenantCheck
            }
        }

        // Tenant view
        val tenantTickets = filterTicketsForUser(tickets, role = "tenant", userFlatId = "3A", flatInfo = flat)
        assertEquals(1, tenantTickets.size)
        assertEquals("t_new", tenantTickets[0].id)

        // Owner view
        val ownerTickets = filterTicketsForUser(tickets, role = "owner", userFlatId = "3A", flatInfo = flat)
        assertEquals(2, ownerTickets.size)
    }

    // -------------------------------------------------------------------------
    // Workflow 5: >2,000 BDT Approval Gate vs. Emergency Override
    // -------------------------------------------------------------------------
    @Test
    fun test05_Estimate2000ApprovalGateVsEmergencyOverride() {
        fun submitEstimateOrEmergency(
            ticket: Ticket,
            estimatedTotal: Double,
            isEmergency: Boolean,
            emergencyReason: String
        ): Ticket {
            if (isEmergency) {
                val reason = emergencyReason.trim()
                if (reason.isEmpty()) {
                    throw IllegalArgumentException("Emergency justification reason must be provided.")
                }
                return ticket.copy(
                    isEmergencyOverride = true,
                    emergencyReason = reason,
                    status = "in_progress"
                )
            } else {
                val newStatus = if (estimatedTotal > 2000.0) "awaiting_approval" else "in_progress"
                return ticket.copy(
                    totalCost = estimatedTotal,
                    status = newStatus
                )
            }
        }

        val baseTicket = Ticket(id = "t_gate", buildingId = "bld1", flatId = "4B", status = "open")

        // 1. Estimate 3,500 BDT -> awaiting_approval
        val estimatedTicket = submitEstimateOrEmergency(baseTicket, 3500.0, isEmergency = false, emergencyReason = "")
        assertEquals("awaiting_approval", estimatedTicket.status)
        assertEquals(3500.0, estimatedTicket.totalCost, 0.001)

        // 2. Emergency override fails if reason is blank
        try {
            submitEstimateOrEmergency(baseTicket, 3500.0, isEmergency = true, emergencyReason = "  ")
            fail("Expected blank emergency reason to fail")
        } catch (e: IllegalArgumentException) {
            assertEquals("Emergency justification reason must be provided.", e.message)
        }

        // 3. Emergency override succeeds with valid reason
        val emergencyTicket = submitEstimateOrEmergency(baseTicket, 3500.0, isEmergency = true, emergencyReason = "Severe Pipe Explosion")
        assertTrue(emergencyTicket.isEmergencyOverride)
        assertEquals("Severe Pipe Explosion", emergencyTicket.emergencyReason)
        assertEquals("in_progress", emergencyTicket.status)
    }

    // -------------------------------------------------------------------------
    // Workflow 6: Petty Cash Cap (<= 500 BDT) & 4-Digit OTP Bill Lock
    // -------------------------------------------------------------------------
    @Test
    fun test06_PettyCashCapAnd4DigitOtpBillLock() {
        fun completeJob(
            ticket: Ticket,
            partsCost: Double,
            laborCost: Double,
            pettyCashCost: Double,
            enteredOtp: String
        ): Ticket {
            if (ticket.isLocked) {
                throw IllegalStateException("Ticket is locked and cannot be modified.")
            }
            if (pettyCashCost > 500.0) {
                throw IllegalArgumentException("Petty cash cost cannot exceed 500 BDT.")
            }

            val total = partsCost + laborCost + pettyCashCost
            val isOtpMatch = enteredOtp.trim() == ticket.completionOtp && enteredOtp.trim().isNotEmpty()
            val newStatus = if (isOtpMatch) "completed" else "awaiting_verification"
            val isLockedNow = isOtpMatch

            return ticket.copy(
                partsCost = partsCost,
                laborCost = laborCost,
                pettyCashCost = pettyCashCost,
                totalCost = total,
                status = newStatus,
                isLocked = isLockedNow,
                completedAt = if (isLockedNow) System.currentTimeMillis() else null
            )
        }

        val baseTicket = Ticket(id = "t_otp", completionOtp = "4821", isLocked = false)

        // 1. Petty cash > 500 rejected
        try {
            completeJob(baseTicket, partsCost = 1000.0, laborCost = 500.0, pettyCashCost = 650.0, enteredOtp = "4821")
            fail("Expected petty cash > 500 to fail")
        } catch (e: IllegalArgumentException) {
            assertEquals("Petty cash cost cannot exceed 500 BDT.", e.message)
        }

        // 2. Petty cash <= 500 passes
        val validPettyTicket = completeJob(baseTicket, partsCost = 1000.0, laborCost = 500.0, pettyCashCost = 450.0, enteredOtp = "0000")
        assertEquals(1950.0, validPettyTicket.totalCost, 0.001)

        // 3. Wrong OTP -> awaiting_verification (not locked)
        assertEquals("awaiting_verification", validPettyTicket.status)
        assertFalse(validPettyTicket.isLocked)

        // 4. Matching OTP -> completed & locked
        val lockedTicket = completeJob(baseTicket, partsCost = 1000.0, laborCost = 500.0, pettyCashCost = 450.0, enteredOtp = "4821")
        assertEquals("completed", lockedTicket.status)
        assertTrue(lockedTicket.isLocked)
        assertNotNull(lockedTicket.completedAt)

        // 5. Subsequent edit attempt on locked ticket throws
        try {
            completeJob(lockedTicket, partsCost = 2000.0, laborCost = 500.0, pettyCashCost = 100.0, enteredOtp = "4821")
            fail("Expected edit on locked ticket to fail")
        } catch (e: IllegalStateException) {
            assertEquals("Ticket is locked and cannot be modified.", e.message)
        }
    }

    // -------------------------------------------------------------------------
    // Workflow 7: Offline Basement Queue & Reconnect Flush
    // -------------------------------------------------------------------------
    @Test
    fun test07_OfflineBasementQueueAndReconnectFlush() {
        val offlineQueue = mutableListOf<Pair<String, Map<String, Any>>>()
        val onlineDb = mutableMapOf<String, Map<String, Any>>()

        fun createProxyTicketOffline(ticketMap: Map<String, Any>, isOnline: Boolean) {
            if (!isOnline) {
                offlineQueue.add(Pair("CREATE_TICKET", ticketMap))
            } else {
                onlineDb[ticketMap["id"].toString()] = ticketMap
            }
        }

        fun completeJobOffline(ticketId: String, updatesMap: Map<String, Any>, isOnline: Boolean) {
            if (!isOnline) {
                val fullMap = updatesMap.toMutableMap().apply { put("ticketId", ticketId) }
                offlineQueue.add(Pair("COMPLETE_JOB", fullMap))
            } else {
                val existing = onlineDb[ticketId]?.toMutableMap() ?: mutableMapOf()
                existing.putAll(updatesMap)
                onlineDb[ticketId] = existing
            }
        }

        fun reconnectAndFlush() {
            val queueCopy = ArrayList(offlineQueue)
            offlineQueue.clear()
            for ((type, payload) in queueCopy) {
                when (type) {
                    "CREATE_TICKET" -> {
                        val id = payload["id"].toString()
                        onlineDb[id] = payload
                    }
                    "COMPLETE_JOB" -> {
                        val id = payload["ticketId"].toString()
                        val existing = onlineDb[id]?.toMutableMap() ?: mutableMapOf()
                        existing.putAll(payload)
                        onlineDb[id] = existing
                    }
                }
            }
        }

        // 1. Simulate offline state (isOnline = false)
        val ticketData = mapOf("id" to "t_off_1", "title" to "Basement Pump Fail", "status" to "open")
        createProxyTicketOffline(ticketData, isOnline = false)

        val completionData = mapOf("status" to "completed", "totalCost" to 1200.0, "isLocked" to true)
        completeJobOffline("t_off_1", completionData, isOnline = false)

        // Queue has 2 items, online DB has 0 items
        assertEquals(2, offlineQueue.size)
        assertEquals(0, onlineDb.size)

        // 2. Simulate reconnect (isOnline = true) and flush
        reconnectAndFlush()

        // Queue is empty, online DB has flushed ticket
        assertEquals(0, offlineQueue.size)
        assertEquals(1, onlineDb.size)
        assertEquals("Basement Pump Fail", onlineDb["t_off_1"]?.get("title"))
        assertEquals("completed", onlineDb["t_off_1"]?.get("status"))
        assertEquals(1200.0, onlineDb["t_off_1"]?.get("totalCost"))
    }

    // -------------------------------------------------------------------------
    // Workflow 8: Bilingual (EN / Bangla) & Receipt Output
    // -------------------------------------------------------------------------
    @Test
    fun test08_BilingualENBNAndReceiptOutput() {
        // 1. Iterate all string methods in Strings.kt for EN and BN
        val stringMethods = listOf(
            Strings::appTitle,
            Strings::appSubtitle,
            Strings::emailOrUsername,
            Strings::password,
            Strings::login,
            Strings::register,
            Strings::forgotPassword,
            Strings::continueWithGoogle,
            Strings::fullName,
            Strings::username,
            Strings::email,
            Strings::phone,
            Strings::alreadyHaveAccount,
            Strings::dontHaveAccount,
            Strings::verifyEmailTitle,
            Strings::iHaveVerified,
            Strings::resendEmail,
            Strings::signOut,
            Strings::onboardingTitle,
            Strings::createBuildingTab,
            Strings::joinBuildingTab,
            Strings::buildingName,
            Strings::buildingAddress,
            Strings::flatNumber,
            Strings::apartmentCode,
            Strings::roleLabel,
            Strings::roleOwner,
            Strings::roleTenant,
            Strings::roleManager,
            Strings::createApartmentButton,
            Strings::submitJoinRequestButton,
            Strings::pendingApprovalTitle,
            Strings::pendingApprovalBody,
            Strings::refreshStatus,
            Strings::switchBuilding,
            Strings::residentHomeTitle,
            Strings::createTicketButton,
            Strings::tenantIsolationNotice,
            Strings::scopeLabel,
            Strings::scopeInsideFlat,
            Strings::scopeCommonArea,
            Strings::categoryLabel,
            Strings::isInterFlatLeak,
            Strings::preferredSlot,
            Strings::ticketTitle,
            Strings::ticketDescription,
            Strings::submitTicket,
            Strings::ticketDetailsTitle,
            Strings::completionOtpLabel,
            Strings::completionOtpDescription,
            Strings::ownerPreApprovalNotice,
            Strings::approveEstimate,
            Strings::rejectEstimate,
            Strings::confirmAndLockBill,
            Strings::managerHomeTitle,
            Strings::tabTickets,
            Strings::tabMembers,
            Strings::tabNotices,
            Strings::logProxyTicket,
            Strings::postNotice,
            Strings::approveMember,
            Strings::rejectMember,
            Strings::completeJobTitle,
            Strings::vendorName,
            Strings::vendorPhone,
            Strings::partsCost,
            Strings::laborCost,
            Strings::pettyCashCost,
            Strings::totalCost,
            Strings::paidFrom,
            Strings::paidFromPettyCash,
            Strings::paidFromCommitteeFund,
            Strings::chargedTo,
            Strings::chargedToFlat,
            Strings::chargedToCommonFund,
            Strings::enterResidentOtp,
            Strings::residentNotHomeNote,
            Strings::emergencyOverride,
            Strings::emergencyReason,
            Strings::saveJobCompletion,
            Strings::receiptTitle,
            Strings::shareReceipt
        )

        for (method in stringMethods) {
            val enText = method.invoke(Language.EN)
            val bnText = method.invoke(Language.BN)

            assertTrue("EN string should not be blank", enText.isNotBlank())
            assertTrue("BN string should not be blank", bnText.isNotBlank())
        }

        // 2. Receipt Generation Test
        val ticket = Ticket(
            id = "t_receipt_101",
            buildingId = "bld_1",
            flatId = "4A",
            title = "Water Pump Motor Replacement",
            category = "Plumbing",
            vendorName = "Karim Hardware",
            vendorPhone = "01700000000",
            partsCost = 1500.0,
            laborCost = 500.0,
            pettyCashCost = 200.0,
            totalCost = 2200.0,
            paidFrom = "petty_cash",
            chargedTo = "flat",
            isLocked = true,
            status = "completed"
        )

        fun generateReceipt(t: Ticket, bldName: String, lang: Language): String {
            return if (lang == Language.BN) {
                """
                ===== ${Strings.receiptTitle(Language.BN)} =====
                অ্যাপার্টমেন্ট: $bldName
                ফ্ল্যাট: ${t.flatId}
                টিকেট আইডি: ${t.id}
                সমস্যার নাম: ${t.title}
                ক্যাটাগরি: ${t.category}
                ভেন্ডার/মিস্ত্রি: ${t.vendorName} (${t.vendorPhone})
                -------------------------------------
                যন্ত্রাংশ খরচ: ৳ ${t.partsCost}
                মজুরি (Labor): ৳ ${t.laborCost}
                পেটি ক্যাশ খরচ: ৳ ${t.pettyCashCost}
                -------------------------------------
                মোট পরিশোধিত বিল: ৳ ${t.totalCost}
                অর্থের উৎস: ${t.paidFrom}
                যার খরচে: ${t.chargedTo}
                স্ট্যাটাস: সম্পন্ন ও সার্টিফাইড (Locked)
                =====================================
                """.trimIndent()
            } else {
                """
                ===== ${Strings.receiptTitle(Language.EN)} =====
                Apartment: $bldName
                Flat: ${t.flatId}
                Ticket ID: ${t.id}
                Issue: ${t.title}
                Category: ${t.category}
                Vendor/Technician: ${t.vendorName} (${t.vendorPhone})
                -------------------------------------
                Parts Cost: ৳ ${t.partsCost}
                Labor Cost (Mozuri): ৳ ${t.laborCost}
                Petty Cash Cost: ৳ ${t.pettyCashCost}
                -------------------------------------
                TOTAL AMOUNT PAID: ৳ ${t.totalCost}
                Paid From: ${t.paidFrom}
                Charged To: ${t.chargedTo}
                Status: Completed & Locked
                =====================================
                """.trimIndent()
            }
        }

        val enReceipt = generateReceipt(ticket, "Green Valley", Language.EN)
        assertTrue(enReceipt.contains("Flat: 4A"))
        assertTrue(enReceipt.contains("Parts Cost: ৳ 1500.0"))
        assertTrue(enReceipt.contains("Labor Cost (Mozuri): ৳ 500.0"))
        assertTrue(enReceipt.contains("Petty Cash Cost: ৳ 200.0"))
        assertTrue(enReceipt.contains("TOTAL AMOUNT PAID: ৳ 2200.0"))
        assertTrue(enReceipt.contains("Completed & Locked"))

        val bnReceipt = generateReceipt(ticket, "গ্রীন ভ্যালি", Language.BN)
        assertTrue(bnReceipt.contains("ফ্ল্যাট: 4A"))
        assertTrue(bnReceipt.contains("যন্ত্রাংশ খরচ: ৳ 1500.0"))
        assertTrue(bnReceipt.contains("মজুরি (Labor): ৳ 500.0"))
        assertTrue(bnReceipt.contains("পেটি ক্যাশ খরচ: ৳ 200.0"))
        assertTrue(bnReceipt.contains("মোট পরিশোধিত বিল: ৳ 2200.0"))
        assertTrue(bnReceipt.contains("সম্পন্ন ও সার্টিফাইড (Locked)"))
    }

    // -------------------------------------------------------------------------
    // Workflow 9: RBAC Guards & Ticket Lifecycle Transitions (open -> approved -> working -> work_done -> closed)
    // -------------------------------------------------------------------------
    @Test
    fun test09_RbacHelperLogicAndTicketLifecycleTransitions() {
        // 1. RBAC Permissions Matrix
        val managerRole = Membership(role = "manager", status = "approved")
        val adminRole = Membership(role = "admin", status = "approved")
        val ownerRole = Membership(role = "owner", status = "approved")
        val tenantRole = Membership(role = "tenant", status = "approved")

        val isManagerPure = managerRole.isPureManagerRole()
        val isAdmin = adminRole.isAdminRole()
        val isOwner = ownerRole.isOwnerRole()
        val isTenant = tenantRole.isTenantRole()

        assertTrue(isManagerPure)
        assertTrue(isAdmin)
        assertTrue(isOwner)
        assertTrue(isTenant)

        // Manager is denied OTP visibility, admin override, verify receipt, and admin sections
        fun canViewOtp(role: Membership): Boolean = !role.isPureManagerRole()
        fun showCommonOtpForAdmin(role: Membership): Boolean = role.isAdminRole()
        fun canAccessAdminSections(role: Membership): Boolean = role.isAdminRole()
        fun canVerifyReceiptButton(role: Membership): Boolean = !role.isPureManagerRole() && !role.isTenantRole()

        assertFalse(canViewOtp(managerRole))
        assertFalse(showCommonOtpForAdmin(managerRole))
        assertFalse(canAccessAdminSections(managerRole))
        assertFalse(canVerifyReceiptButton(managerRole))

        assertTrue(canViewOtp(adminRole))
        assertTrue(showCommonOtpForAdmin(adminRole))
        assertTrue(canAccessAdminSections(adminRole))
        assertTrue(canVerifyReceiptButton(adminRole))

        assertTrue(canViewOtp(ownerRole))
        assertTrue(canViewOtp(tenantRole))

        // 2. Ticket Lifecycle Transitions (open -> approved -> working -> work_done -> closed)
        var ticket = Ticket(
            id = "t_lifecycle_001",
            buildingId = "bld_1",
            flatId = "5B",
            title = "Water Leak in Bathroom",
            status = "open",
            completionOtp = "9482"
        )
        assertEquals("open", ticket.status)

        // open -> approved (Estimate > 2,000 BDT pre-approved by owner/admin)
        ticket = ticket.copy(status = "approved", totalCost = 3200.0)
        assertEquals("approved", ticket.status)

        // approved -> working (Vendor assigned, work in progress)
        ticket = ticket.copy(status = "working", vendorName = "Alim Plumbing")
        assertEquals("working", ticket.status)

        // working -> work_done / awaiting_verification (Manager submits costs & receipt photo)
        ticket = ticket.copy(status = "awaiting_verification", receiptPhotoUrl = "https://imono.pro/receipt.jpg")
        assertEquals("awaiting_verification", ticket.status)

        // awaiting_verification -> closed / completed (Valid resident OTP submitted)
        val submittedOtp = "9482"
        val isOtpMatch = submittedOtp == ticket.completionOtp
        if (isOtpMatch) {
            ticket = ticket.copy(status = "closed", isLocked = true, completedAt = System.currentTimeMillis())
        }
        assertEquals("closed", ticket.status)
        assertTrue(ticket.isLocked)
        assertNotNull(ticket.completedAt)
    }
}
