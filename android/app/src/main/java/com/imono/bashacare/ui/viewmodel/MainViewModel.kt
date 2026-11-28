package com.imono.bashacare.ui.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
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
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

enum class RoleViewMode {
    RESIDENT,
    MANAGER
}

class MainViewModel(application: Application) : AndroidViewModel(application) {
    private val authRepo = AuthRepository()
    private val buildingRepo = BuildingRepository()
    private val ticketRepo = TicketRepository(application)
    private val noticeRepo = NoticeRepository()

    val firebaseUser = authRepo.authStateFlow.stateIn(
        viewModelScope,
        SharingStarted.WhileSubscribed(5000),
        FirebaseAuth.getInstance().currentUser
    )

    @OptIn(ExperimentalCoroutinesApi::class)
    val userDoc: StateFlow<User?> = firebaseUser.flatMapLatest { fUser ->
        if (fUser == null) flowOf(null)
        else authRepo.getUserFlow(fUser.uid)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    @OptIn(ExperimentalCoroutinesApi::class)
    val activeBuilding: StateFlow<Building?> = userDoc.flatMapLatest { u ->
        val bId = u?.activeBuildingId ?: ""
        if (bId.isEmpty()) flowOf(null)
        else buildingRepo.getBuildingFlow(bId)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    @OptIn(ExperimentalCoroutinesApi::class)
    val activeFlat: StateFlow<Flat?> = userDoc.flatMapLatest { u ->
        val bId = u?.activeBuildingId ?: ""
        val m = u?.memberships?.get(bId)
        val flatId = m?.flatId ?: ""
        if (bId.isEmpty() || flatId.isEmpty()) flowOf(null)
        else buildingRepo.getFlatFlow(bId, flatId)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    @OptIn(ExperimentalCoroutinesApi::class)
    val buildingTickets: StateFlow<List<Ticket>> = userDoc.flatMapLatest { u ->
        val bId = u?.activeBuildingId ?: ""
        if (bId.isEmpty()) flowOf(emptyList())
        else ticketRepo.getTicketsForBuildingFlow(bId)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    @OptIn(ExperimentalCoroutinesApi::class)
    val buildingNotices: StateFlow<List<Notice>> = userDoc.flatMapLatest { u ->
        val bId = u?.activeBuildingId ?: ""
        if (bId.isEmpty()) flowOf(emptyList())
        else noticeRepo.getNoticesForBuildingFlow(bId)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    @OptIn(ExperimentalCoroutinesApi::class)
    val pendingMembers: StateFlow<List<Pair<User, Membership>>> = userDoc.flatMapLatest { u ->
        val bId = u?.activeBuildingId ?: ""
        if (bId.isEmpty()) flowOf(emptyList())
        else buildingRepo.getPendingMembersFlow(bId)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val pendingSyncCount: StateFlow<Int> = ticketRepo.pendingSyncCountFlow.stateIn(
        viewModelScope, SharingStarted.WhileSubscribed(5000), 0
    )

    private val _roleViewMode = MutableStateFlow(RoleViewMode.RESIDENT)
    val roleViewMode: StateFlow<RoleViewMode> = _roleViewMode.asStateFlow()

    private val _actionState = MutableStateFlow<String?>(null)
    val actionState: StateFlow<String?> = _actionState.asStateFlow()

    private val _errorState = MutableStateFlow<String?>(null)
    val errorState: StateFlow<String?> = _errorState.asStateFlow()

    fun clearError() {
        _errorState.value = null
    }

    fun toggleRoleViewMode() {
        _roleViewMode.value = if (_roleViewMode.value == RoleViewMode.RESIDENT) RoleViewMode.MANAGER else RoleViewMode.RESIDENT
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
                authRepo.register(fullName, username, email, phone, pass)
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
        authRepo.signOut()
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
                buildingRepo.setActiveBuilding(uid, buildingId)
            } catch (e: Exception) {
                _errorState.value = e.message
            }
        }
    }

    fun approveMember(targetUid: String) {
        viewModelScope.launch {
            val bId = userDoc.value?.activeBuildingId ?: return@launch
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
            val bId = userDoc.value?.activeBuildingId ?: return@launch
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
            val bId = userDoc.value?.activeBuildingId ?: return@launch
            val m = userDoc.value?.memberships?.get(bId)
            val flatId = targetFlatId ?: m?.flatId ?: ""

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
            val bId = userDoc.value?.activeBuildingId ?: return@launch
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
}
