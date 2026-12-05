package com.imono.bashacare.ui.viewmodel

import android.app.Application
import android.content.Context
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.work.WorkManager
import com.google.firebase.auth.AuthCredential
import com.google.firebase.auth.FirebaseAuth
import com.imono.bashacare.data.model.Building
import com.imono.bashacare.data.model.Flat
import com.imono.bashacare.data.model.Membership
import com.imono.bashacare.data.model.Notice
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.model.User
import com.imono.bashacare.data.repository.AuthRepository
import com.imono.bashacare.data.repository.BuildingRepository
import com.imono.bashacare.data.repository.NoticeRepository
import com.imono.bashacare.data.repository.TicketRepository
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

enum class RoleViewMode {
    RESIDENT,
    MANAGER
}

class MainViewModel(application: Application) : AndroidViewModel(application) {
    private val prefs = application.getSharedPreferences("bashacare_prefs", Context.MODE_PRIVATE)
    private val authRepo = AuthRepository()
    private val buildingRepo = BuildingRepository()
    private val ticketRepo = TicketRepository(application)
    private val noticeRepo = NoticeRepository(application)

    private val _syncError = MutableStateFlow<String?>(null)
    val syncError: StateFlow<String?> = _syncError.asStateFlow()

    fun clearSyncError() {
        _syncError.value = null
    }

    fun resolveActiveBuildingId(u: User?): String {
        if (u == null) return ""
        val explicit = u.activeBuildingId.trim()
        if (explicit.isNotEmpty() && u.memberships.containsKey(explicit)) {
            return explicit
        }
        return u.memberships.entries.firstOrNull { it.value.status == "approved" }?.key
            ?: u.memberships.keys.firstOrNull()
            ?: ""
    }

    private val _adminPreviewResidentMode = MutableStateFlow(false)

    val firebaseUser = authRepo.authStateFlow.stateIn(
        viewModelScope,
        SharingStarted.WhileSubscribed(5000),
        FirebaseAuth.getInstance().currentUser
    )

    @OptIn(ExperimentalCoroutinesApi::class)
    val userDoc: StateFlow<User?> = firebaseUser.flatMapLatest { fUser ->
        _adminPreviewResidentMode.value = false
        if (fUser == null) {
            flowOf(null)
        } else {
            val prevUid = prefs.getString("last_uid", null)
            if (prevUid != null && prevUid != fUser.uid) {
                viewModelScope.launch(Dispatchers.IO) {
                    WorkManager.getInstance(getApplication()).cancelAllWork()
                    ticketRepo.clearLocalCache()
                }
            }
            prefs.edit().putString("last_uid", fUser.uid).apply()
            _syncError.value = null
            authRepo.getUserFlow(fUser.uid) { err -> _syncError.value = err }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    @OptIn(ExperimentalCoroutinesApi::class)
    val activeBuilding: StateFlow<Building?> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val m = u?.memberships?.get(bId)
        if (bId.isEmpty() || m?.status != "approved") flowOf(null)
        else buildingRepo.getBuildingFlow(bId) { err -> _syncError.value = err }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    @OptIn(ExperimentalCoroutinesApi::class)
    val activeFlat: StateFlow<Flat?> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val m = u?.memberships?.get(bId)
        val flatId = m?.flatId ?: ""
        if (bId.isEmpty() || flatId.isEmpty() || m?.status != "approved") flowOf(null)
        else buildingRepo.getFlatFlow(bId, flatId) { err -> _syncError.value = err }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    @OptIn(ExperimentalCoroutinesApi::class)
    val buildingTickets: StateFlow<List<Ticket>> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val m = u?.memberships?.get(bId)
        if (bId.isEmpty() || m?.status != "approved") flowOf(emptyList())
        else ticketRepo.getTicketsForBuildingFlow(bId) { err -> _syncError.value = err }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    @OptIn(ExperimentalCoroutinesApi::class)
    val buildingNotices: StateFlow<List<Notice>> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val m = u?.memberships?.get(bId)
        if (bId.isEmpty() || m?.status != "approved") flowOf(emptyList())
        else noticeRepo.getNoticesForBuildingFlow(bId) { err -> _syncError.value = err }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    @OptIn(ExperimentalCoroutinesApi::class)
    val pendingMembers: StateFlow<List<Pair<User, Membership>>> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val m = u?.memberships?.get(bId)
        val isManagerOrAdmin = m?.isAdminRole() == true || m?.isPureManagerRole() == true
        if (bId.isEmpty() || m?.status != "approved" || !isManagerOrAdmin) flowOf(emptyList())
        else buildingRepo.getPendingMembersFlow(bId) { err -> _syncError.value = err }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val pendingSyncCount: StateFlow<Int> = ticketRepo.pendingSyncCountFlow.stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5000), 0
    )

    @OptIn(ExperimentalCoroutinesApi::class)
    val roleViewMode: StateFlow<RoleViewMode> = combine(
        userDoc,
        _adminPreviewResidentMode
    ) { u, previewResident ->
        if (u == null) return@combine RoleViewMode.RESIDENT
        val bId = resolveActiveBuildingId(u)
        val m = u.memberships[bId]
        val isPureManager = m?.isPureManagerRole() == true
        val isAdmin = m?.isAdminRole() == true
        val hasResidentialFlat = m?.hasResidentialFlat() == true

        when {
            isPureManager -> RoleViewMode.MANAGER
            isAdmin -> if (previewResident && hasResidentialFlat) RoleViewMode.RESIDENT else RoleViewMode.MANAGER
            else -> RoleViewMode.RESIDENT
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), RoleViewMode.MANAGER)

    private val _actionState = MutableStateFlow<String?>(null)
    val actionState: StateFlow<String?> = _actionState.asStateFlow()

    private val _errorState = MutableStateFlow<String?>(null)
    val errorState: StateFlow<String?> = _errorState.asStateFlow()

    fun clearError() {
        _errorState.value = null
    }

    fun toggleRoleViewMode() {
        val u = userDoc.value ?: return
        val bId = resolveActiveBuildingId(u)
        val m = u.memberships[bId]
        val isAdmin = m?.isAdminRole() == true
        val hasResidentialFlat = m?.hasResidentialFlat() == true

        if (isAdmin && hasResidentialFlat) {
            _adminPreviewResidentMode.value = !_adminPreviewResidentMode.value
        } else {
            _adminPreviewResidentMode.value = false
        }
    }

    fun login(emailOrUser: String, pass: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            try {
                _actionState.value = "Logging in..."
                authRepo.login(emailOrUser, pass)
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message ?: "Login failed."
            }
        }
    }

    fun register(
        fullName: String,
        username: String,
        email: String,
        phone: String,
        pass: String,
        onSuccess: () -> Unit
    ) {
        viewModelScope.launch {
            try {
                _actionState.value = "Registering..."
                authRepo.register(fullName, username.trim().lowercase(), email, phone, pass)
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message ?: "Registration failed."
            }
        }
    }

    fun signInWithCredential(credential: AuthCredential, onSuccess: () -> Unit) {
        viewModelScope.launch {
            try {
                _actionState.value = "Signing in with Google..."
                authRepo.signInWithCredential(credential)
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message ?: "Google Sign-In failed."
            }
        }
    }

    fun sendPasswordReset(input: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            try {
                _actionState.value = "Sending password reset..."
                authRepo.sendPasswordReset(input)
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message ?: "Failed to send reset email."
            }
        }
    }

    fun checkEmailVerification(onResult: (Boolean) -> Unit) {
        viewModelScope.launch {
            try {
                _actionState.value = "Verifying email..."
                val isVerified = authRepo.reloadUserAndCheckVerified()
                _actionState.value = null
                onResult(isVerified)
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun resendVerificationEmail(onSuccess: () -> Unit) {
        viewModelScope.launch {
            try {
                _actionState.value = "Resending verification..."
                authRepo.resendVerificationEmail()
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun signOut() {
        viewModelScope.launch {
            withContext(Dispatchers.IO) {
                WorkManager.getInstance(getApplication()).cancelAllWork()
                ticketRepo.clearLocalCache()
            }
            prefs.edit().remove("last_uid").apply()
            _adminPreviewResidentMode.value = false
            _syncError.value = null
            _errorState.value = null
            authRepo.signOut()
        }
    }

    fun createBuilding(name: String, address: String, flatNo: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            val uid = firebaseUser.value?.uid ?: return@launch
            try {
                _actionState.value = "Creating Apartment..."
                buildingRepo.createBuilding(uid, name, address, flatNo)
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun joinBuilding(code: String, role: String, flatNo: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            val uid = firebaseUser.value?.uid ?: return@launch
            try {
                _actionState.value = "Sending Join Request..."
                buildingRepo.joinBuilding(uid, code, role, flatNo)
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun setActiveBuilding(buildingId: String) {
        viewModelScope.launch {
            val uid = firebaseUser.value?.uid ?: return@launch
            try {
                _adminPreviewResidentMode.value = false
                buildingRepo.setActiveBuilding(uid, buildingId)
            } catch (e: Exception) {
                _errorState.value = e.message
            }
        }
    }

    fun approveMember(targetUid: String) {
        viewModelScope.launch {
            val bId = resolveActiveBuildingId(userDoc.value)
            if (bId.isEmpty()) return@launch
            val m = userDoc.value?.memberships?.get(bId)
            if (m?.status?.lowercase() != "approved") {
                _errorState.value = "Data access blocked: Membership status is not approved."
                return@launch
            }
            if (!m.isAdminRole() && !m.isPureManagerRole()) {
                _errorState.value = "Permission denied: Only Admin or Manager can approve members."
                return@launch
            }
            val targetMembership = pendingMembers.value.find { it.first.uid == targetUid }?.second
            if (m.isPureManagerRole() && targetMembership != null &&
                (targetMembership.isAdminRole() || targetMembership.isPureManagerRole())
            ) {
                _errorState.value = "Permission denied: Only Building Admin can approve Admin/Manager requests."
                return@launch
            }
            try {
                _actionState.value = "Approving member..."
                buildingRepo.approveMembership(targetUid, bId)
                _actionState.value = null
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun rejectMember(targetUid: String) {
        viewModelScope.launch {
            val bId = resolveActiveBuildingId(userDoc.value)
            if (bId.isEmpty()) return@launch
            val m = userDoc.value?.memberships?.get(bId)
            if (m?.status?.lowercase() != "approved") {
                _errorState.value = "Data access blocked: Membership status is not approved."
                return@launch
            }
            if (!m.isAdminRole() && !m.isPureManagerRole()) {
                _errorState.value = "Permission denied: Only Admin or Manager can reject members."
                return@launch
            }
            val targetMembership = pendingMembers.value.find { it.first.uid == targetUid }?.second
            if (m.isPureManagerRole() && targetMembership != null &&
                (targetMembership.isAdminRole() || targetMembership.isPureManagerRole())
            ) {
                _errorState.value = "Permission denied: Only Building Admin can reject Admin/Manager requests."
                return@launch
            }
            try {
                _actionState.value = "Rejecting request..."
                buildingRepo.rejectMembership(targetUid, bId)
                _actionState.value = null
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun createTicket(
        targetFlatId: String?,
        title: String,
        description: String,
        category: String,
        scope: String,
        isInterFlat: Boolean,
        preferredSlot: String,
        onSuccess: () -> Unit
    ) {
        viewModelScope.launch {
            val uid = firebaseUser.value?.uid ?: return@launch
            val bId = resolveActiveBuildingId(userDoc.value)
            if (bId.isEmpty()) return@launch
            val m = userDoc.value?.memberships?.get(bId) ?: return@launch
            if (m.status != "approved") {
                _errorState.value = "Data access blocked: Membership status is not approved."
                return@launch
            }
            val flatId = targetFlatId ?: m.flatId

            try {
                _actionState.value = "Creating Ticket..."
                ticketRepo.createTicket(
                    buildingId = bId,
                    flatId = flatId,
                    titleInput = title,
                    descriptionInput = description,
                    category = category,
                    scope = scope,
                    isInterFlat = isInterFlat,
                    preferredSlot = preferredSlot,
                    createdByUid = uid
                )
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun submitEstimateOrEmergency(
        ticketId: String,
        estimatedTotal: Double,
        isEmergency: Boolean,
        emergencyReason: String,
        onSuccess: () -> Unit
    ) {
        viewModelScope.launch {
            val bId = userDoc.value?.activeBuildingId ?: return@launch
            val m = userDoc.value?.memberships?.get(bId)
            if (m?.status != "approved") {
                _errorState.value = "Data access blocked: Membership status is not approved."
                return@launch
            }
            try {
                _actionState.value = "Updating Ticket..."
                ticketRepo.submitEstimateOrEmergency(ticketId, estimatedTotal, isEmergency, emergencyReason)
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun completeJob(
        ticket: Ticket,
        vendorName: String,
        vendorPhone: String,
        partsCost: Double,
        laborCost: Double,
        pettyCashCost: Double,
        paidFrom: String,
        chargedTo: String,
        enteredOtp: String,
        onSuccess: () -> Unit
    ) {
        viewModelScope.launch {
            val bId = userDoc.value?.activeBuildingId ?: return@launch
            val m = userDoc.value?.memberships?.get(bId)
            if (m?.status != "approved") {
                _errorState.value = "Data access blocked: Membership status is not approved."
                return@launch
            }
            try {
                _actionState.value = "Saving Job Completion..."
                ticketRepo.completeJob(
                    ticket, vendorName, vendorPhone, partsCost, laborCost, pettyCashCost, paidFrom, chargedTo, enteredOtp
                )
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun approveEstimate(ticketId: String) {
        viewModelScope.launch {
            val bId = resolveActiveBuildingId(userDoc.value)
            val m = userDoc.value?.memberships?.get(bId)
            if (m?.status != "approved") {
                _errorState.value = "Data access blocked: Membership status is not approved."
                return@launch
            }
            if (!m.isAdminRole() && !m.isOwnerRole()) {
                _errorState.value = "Only flat owners or committee admins can approve estimates."
                return@launch
            }
            try {
                _actionState.value = "Approving estimate..."
                ticketRepo.approveEstimate(ticketId)
                _actionState.value = null
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun rejectTicket(ticketId: String) {
        viewModelScope.launch {
            val bId = resolveActiveBuildingId(userDoc.value)
            val m = userDoc.value?.memberships?.get(bId)
            if (m?.status != "approved") {
                _errorState.value = "Data access blocked: Membership status is not approved."
                return@launch
            }
            if (!m.isAdminRole() && !m.isOwnerRole()) {
                _errorState.value = "Only flat owners or committee admins can reject estimates."
                return@launch
            }
            try {
                _actionState.value = "Rejecting ticket..."
                ticketRepo.rejectTicket(ticketId)
                _actionState.value = null
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun confirmAndLockBill(ticketId: String) {
        viewModelScope.launch {
            val bId = resolveActiveBuildingId(userDoc.value)
            val m = userDoc.value?.memberships?.get(bId)
            if (m?.status != "approved") {
                _errorState.value = "Data access blocked: Membership status is not approved."
                return@launch
            }
            try {
                _actionState.value = "Confirming & Locking bill..."
                ticketRepo.confirmAndLockBill(ticketId)
                _actionState.value = null
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun createNotice(title: String, body: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            val uid = firebaseUser.value?.uid ?: return@launch
            val bId = resolveActiveBuildingId(userDoc.value)
            if (bId.isEmpty()) return@launch
            val m = userDoc.value?.memberships?.get(bId)
            if (m?.status != "approved" || (!m.isAdminRole() && !m.isPureManagerRole())) {
                _errorState.value = "Only building admins or managers can post notices."
                return@launch
            }
            try {
                _actionState.value = "Posting Notice..."
                noticeRepo.createNotice(bId, title, body, uid)
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun triggerManualSync() {
        viewModelScope.launch {
            ticketRepo.triggerManualSync()
        }
    }

    fun loadDemoData(onResult: (Boolean, String?) -> Unit) {
        viewModelScope.launch {
            val uid = firebaseUser.value?.uid
            val bId = activeBuilding.value?.buildingId ?: resolveActiveBuildingId(userDoc.value)
            val m = userDoc.value?.memberships?.get(bId)
            if (uid.isNullOrEmpty() || bId.isEmpty()) {
                onResult(false, "No active building or user")
                return@launch
            }
            if (m?.isAdminRole() != true) {
                onResult(false, "Only building admins can seed demo data.")
                return@launch
            }
            try {
                buildingRepo.loadDemoData(bId, uid)
                onResult(true, null)
            } catch (e: Exception) {
                onResult(false, e.localizedMessage ?: "Failed to load demo data")
            }
        }
    }
}
