package com.imono.bashacare.ui.viewmodel

import android.app.Application
import android.content.Context
import android.util.Log
import androidx.lifecycle.AndroidViewModel
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.AppThemeState
import com.imono.bashacare.util.ShareHelper
import androidx.lifecycle.viewModelScope
import androidx.work.WorkManager
import com.google.firebase.auth.AuthCredential
import com.google.firebase.auth.FirebaseAuth
import com.imono.bashacare.data.model.Building
import com.imono.bashacare.data.model.BuildingExpense
import com.imono.bashacare.data.model.DigestLog
import com.imono.bashacare.data.model.Flat
import com.imono.bashacare.data.model.MaintenanceSchedule
import com.imono.bashacare.data.model.Membership
import com.imono.bashacare.data.model.FeedbackMessage
import com.imono.bashacare.data.model.FeedbackThread
import com.imono.bashacare.data.model.Notice
import com.imono.bashacare.data.model.ServiceBill
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.model.User
import com.imono.bashacare.data.model.getAssignedFlats
import com.imono.bashacare.data.repository.AccountingRepository
import com.imono.bashacare.data.repository.AuthRepository
import com.imono.bashacare.data.repository.BuildingRepository
import com.imono.bashacare.data.repository.FeedbackRepository
import com.imono.bashacare.data.repository.InviteRepository
import com.imono.bashacare.data.repository.InviteResult
import com.imono.bashacare.data.repository.NoticeRepository
import com.imono.bashacare.data.repository.TicketRepository
import com.imono.bashacare.data.repository.TicketMediaRepository
import com.imono.bashacare.data.local.PendingMediaJob
import com.imono.bashacare.data.local.PendingMediaQueue
import com.imono.bashacare.util.BashaCareImageCompressor
import com.imono.bashacare.util.CompressionProfile
import com.imono.bashacare.util.ImageCompressor
import com.imono.bashacare.worker.MediaClosureSyncWorker
import android.net.Uri
import com.imono.bashacare.util.BashaCareConstants
import com.imono.bashacare.util.isNetworkAvailable
import java.io.File
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.tasks.await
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

data class TicketUploadUiState(
    val ticketId: String,
    val kind: String,
    val stageLabel: String,
    val isUploading: Boolean = false,
    val errorMessage: String? = null
)

class MainViewModel(application: Application) : AndroidViewModel(application) {
    private val prefs = application.getSharedPreferences("bashacare_prefs", Context.MODE_PRIVATE)
    private val authRepo = AuthRepository()
    private val buildingRepo = BuildingRepository()
    private val inviteRepo = InviteRepository()
    private val ticketRepo = TicketRepository(application)
    private val noticeRepo = NoticeRepository(application)
    private val accountingRepo = AccountingRepository()
    private val ticketMediaRepo = TicketMediaRepository()
    private val feedbackRepo = FeedbackRepository()
    private val pendingMediaQueue = PendingMediaQueue.getInstance(application)

    val pendingMediaJobs: StateFlow<List<PendingMediaJob>> = pendingMediaQueue.jobs
    val otpErrors: StateFlow<Map<String, String>> = ticketMediaRepo.otpErrors

    private val _ticketUploadStates = MutableStateFlow<Map<String, TicketUploadUiState>>(emptyMap())
    val ticketUploadStates: StateFlow<Map<String, TicketUploadUiState>> = _ticketUploadStates.asStateFlow()

    private fun updateTicketUploadState(
        ticketId: String,
        kind: String,
        stageLabel: String,
        isUploading: Boolean,
        errorMessage: String? = null
    ) {
        val key = "${ticketId}_$kind"
        val map = _ticketUploadStates.value.toMutableMap()
        if (!isUploading && errorMessage == null && stageLabel.isBlank()) {
            map.remove(key)
        } else {
            map[key] = TicketUploadUiState(
                ticketId = ticketId,
                kind = kind,
                stageLabel = stageLabel,
                isUploading = isUploading,
                errorMessage = errorMessage
            )
        }
        _ticketUploadStates.value = map
    }

    fun clearTicketUploadError(ticketId: String, kind: String) {
        val key = "${ticketId}_$kind"
        if (_ticketUploadStates.value.containsKey(key)) {
            val map = _ticketUploadStates.value.toMutableMap()
            map.remove(key)
            _ticketUploadStates.value = map
        }
    }

    fun prepareDraftIssuePhoto(
        sourceUri: Uri,
        onReady: (File) -> Unit,
        onError: (String) -> Unit
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val context = getApplication<Application>()
                val compressed = BashaCareImageCompressor.compress(context, sourceUri, CompressionProfile.ISSUE_PHOTO)
                withContext(Dispatchers.Main) {
                    onReady(compressed.file)
                }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                Log.e("PhotoUploadDebug", "[1/4] Draft photo compression failed: ${e.message}", e)
                val msg = e.localizedMessage ?: e.message ?: "Failed to read or compress photo"
                withContext(Dispatchers.Main) {
                    onError(msg)
                }
            }
        }
    }

    private val _readNoticeIds = MutableStateFlow<Set<String>>(
        prefs.getStringSet("seen_notice_ids", emptySet()) ?: emptySet()
    )
    val readNoticeIds: StateFlow<Set<String>> = _readNoticeIds.asStateFlow()

    private val _textScaleLevel = MutableStateFlow(
        prefs.getFloat("senior_text_scale", 1.0f)
    )
    val textScaleLevel: StateFlow<Float> = _textScaleLevel.asStateFlow()

    private val _easyModeEnabled = MutableStateFlow(
        prefs.getBoolean("senior_easy_mode", false)
    )
    val easyModeEnabled: StateFlow<Boolean> = _easyModeEnabled.asStateFlow()

    private val _darkTheme = MutableStateFlow(
        prefs.getBoolean("dark_theme", AppThemeState.isDarkMode)
    )
    val darkTheme: StateFlow<Boolean> = _darkTheme.asStateFlow()

    fun setDarkTheme(dark: Boolean) {
        _darkTheme.value = dark
        AppThemeState.setDarkTheme(getApplication(), dark)
        prefs.edit().putBoolean("dark_theme", dark).apply()
    }

    fun setTextScaleLevel(scale: Float) {
        _textScaleLevel.value = scale
        prefs.edit().putFloat("senior_text_scale", scale).apply()
    }

    fun setEasyModeEnabled(enabled: Boolean) {
        _easyModeEnabled.value = enabled
        prefs.edit().putBoolean("senior_easy_mode", enabled).apply()
    }

    fun markNoticesAsRead(ids: Collection<String>) {
        if (ids.isEmpty()) return
        val current = _readNoticeIds.value
        val updated = current + ids
        if (updated != current) {
            _readNoticeIds.value = updated
            prefs.edit().putStringSet("seen_notice_ids", updated).apply()
        }
    }

    private var isInitialTicketsLoad = true
    private var previousTicketMap = mapOf<String, String>()

    private var isInitialNoticesLoad = true
    private var previousNoticeIds = setOf<String>()

    private var isInitialBillsLoad = true
    private var previousBillStatusMap = mapOf<String, String>()

    private var isInitialMembersLoad = true
    private var previousMemberCount = 0

    private val _syncError = MutableStateFlow<String?>(null)
    val syncError: StateFlow<String?> = _syncError.asStateFlow()

    fun clearSyncError() {
        _syncError.value = null
    }

    private fun reportSyncError(collection: String, rawMessage: String) {
        val clean = rawMessage.trim()
        _syncError.value = if (clean.startsWith("($collection)")) {
            clean
        } else {
            "($collection) $clean"
        }
    }

    private fun resolveApprovedRole(u: User?, bId: String): String {
        if (u == null || bId.isBlank()) return ""
        val m = u.memberships[bId] ?: return ""
        if (!m.status.equals("approved", ignoreCase = true)) return ""
        return when {
            m.isAdminRole() -> BashaCareConstants.ROLE_ADMIN
            m.isPureManagerRole() -> BashaCareConstants.ROLE_MANAGER
            m.isOwnerRole() -> BashaCareConstants.ROLE_OWNER
            else -> BashaCareConstants.ROLE_TENANT
        }
    }

    private fun isResidentialFlatId(flatId: String): Boolean {
        val clean = flatId.trim()
        return clean.isNotBlank() &&
            !clean.equals("Office", ignoreCase = true) &&
            !clean.equals("Common", ignoreCase = true)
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
            authRepo.getUserFlow(fUser.uid) { err -> reportSyncError("users", err) }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    @OptIn(ExperimentalCoroutinesApi::class)
    val activeBuilding: StateFlow<Building?> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val role = resolveApprovedRole(u, bId)
        if (bId.isBlank() || role.isBlank()) flowOf(null)
        else buildingRepo.getBuildingFlow(bId) { err -> reportSyncError("buildings", err) }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    @OptIn(ExperimentalCoroutinesApi::class)
    val activeFlat: StateFlow<Flat?> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val role = resolveApprovedRole(u, bId)
        val m = u?.memberships?.get(bId)
        val flatId = (getAssignedFlats(m).firstOrNull() ?: m?.flatId.orEmpty()).trim()
        if (bId.isBlank() || role.isBlank() || !isResidentialFlatId(flatId)) flowOf(null)
        else buildingRepo.getFlatFlow(bId, flatId) { err -> reportSyncError("flats", err) }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    @OptIn(ExperimentalCoroutinesApi::class)
    val flatMoveInDates: StateFlow<Map<String, Long>> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val role = resolveApprovedRole(u, bId)
        val m = u?.memberships?.get(bId)
        val flats = getAssignedFlats(m).filter { isResidentialFlatId(it) }
        if (bId.isBlank() || role.isBlank() || flats.isEmpty()) {
            flowOf(emptyMap())
        } else {
            val flows = flats.map { fId ->
                buildingRepo.getFlatFlow(bId, fId) { err -> reportSyncError("flats", err) }
            }
            combine(flows) { flatArr ->
                val map = mutableMapOf<String, Long>()
                flats.forEachIndexed { idx, fId ->
                    map[fId.uppercase()] = flatArr[idx]?.tenantMoveInDate ?: 0L
                }
                map
            }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyMap())

    @OptIn(ExperimentalCoroutinesApi::class)
    val buildingTickets: StateFlow<List<Ticket>> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val role = resolveApprovedRole(u, bId)
        val m = u?.memberships?.get(bId)
        val isAdmin = m?.isAdminRole() == true
        val isPureManager = m?.isPureManagerRole() == true
        val isOwner = m?.isOwnerRole() == true
        val isTenant = m?.isTenantRole() == true
        val assigned = if (m != null) getAssignedFlats(m) else emptyList()
        val primaryFlat = assigned.firstOrNull().orEmpty()
        val moveInDate = flatMoveInDates.value[primaryFlat] ?: 0L

        if (bId.isBlank() || role.isBlank() || m == null || !m.status.equals("approved", ignoreCase = true)) {
            flowOf(emptyList())
        } else {
            ticketRepo.getTicketsForBuildingFlow(
                buildingId = bId,
                assignedFlats = assigned,
                isTenant = isTenant,
                isOwner = isOwner,
                isAdmin = isAdmin,
                isPureManager = isPureManager,
                tenantMoveInDate = moveInDate
            ) { err -> reportSyncError("tickets", err) }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    @OptIn(ExperimentalCoroutinesApi::class)
    val buildingNotices: StateFlow<List<Notice>> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val role = resolveApprovedRole(u, bId)
        if (bId.isBlank() || role.isBlank()) flowOf(emptyList())
        else noticeRepo.getNoticesForBuildingFlow(bId) { err -> reportSyncError("notices", err) }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    @OptIn(ExperimentalCoroutinesApi::class)
    val pendingMembers: StateFlow<List<Pair<User, Membership>>> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val role = resolveApprovedRole(u, bId)
        val isApprovedStaff = role in setOf(
            BashaCareConstants.ROLE_ADMIN,
            BashaCareConstants.ROLE_MANAGER
        )
        if (bId.isBlank() || !isApprovedStaff) flowOf(emptyList())
        else buildingRepo.getPendingMembersFlow(
            buildingId = bId,
            activeRole = role,
            isApproved = true
        ) { err -> reportSyncError("join_requests", err) }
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

    @OptIn(ExperimentalCoroutinesApi::class)
    val activeRole: StateFlow<String> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val m = u?.memberships?.get(bId)
        val roleStr = when {
            m == null || m.status != "approved" -> "tenant"
            m.isAdminRole() -> "admin"
            m.isPureManagerRole() -> "manager"
            m.isOwnerRole() -> "owner"
            else -> "tenant"
        }
        flowOf(roleStr)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), "tenant")

    val effectiveRole: StateFlow<String> = combine(
        userDoc,
        activeBuilding,
        roleViewMode
    ) { user, _, roleMode ->
        val bId = resolveActiveBuildingId(user)
        val m = user?.memberships?.get(bId)
        when {
            m == null -> "resident"
            m.isAdminRole() -> if (m.hasResidentialFlat() && roleMode == RoleViewMode.RESIDENT) "resident" else "admin"
            m.isPureManagerRole() -> "manager"
            m.isOwnerRole() -> "owner"
            else -> "tenant"
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), "resident")

    @OptIn(ExperimentalCoroutinesApi::class)
    val serviceBills: StateFlow<List<ServiceBill>> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val role = resolveApprovedRole(u, bId)
        val m = u?.memberships?.get(bId)
        val isAdmin = m?.isAdminRole() == true
        val isPureManager = m?.isPureManagerRole() == true
        val isOwner = m?.isOwnerRole() == true
        val isTenant = m?.isTenantRole() == true
        val assigned = if (m != null) getAssignedFlats(m) else emptyList()

        if (bId.isBlank() || role.isBlank() || m == null || !m.status.equals("approved", ignoreCase = true)) {
            flowOf(emptyList())
        } else {
            accountingRepo.getServiceBillsFlow(
                buildingId = bId,
                activeRole = role,
                isApproved = true,
                assignedFlats = assigned,
                isTenant = isTenant,
                isOwner = isOwner,
                isAdmin = isAdmin,
                isPureManager = isPureManager
            ) { err -> reportSyncError("service_bills", err) }
        }
    }.combine(userDoc) { bills, u ->
        val bId = resolveActiveBuildingId(u)
        val m = u?.memberships?.get(bId)
        if (m == null || !m.status.equals("approved", ignoreCase = true)) return@combine emptyList()
        if (m.isAdminRole() || m.isPureManagerRole()) {
            bills
        } else {
            val assigned = getAssignedFlats(m).map { it.uppercase() }
            bills.filter { it.flatNumber.uppercase() in assigned }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    @OptIn(ExperimentalCoroutinesApi::class)
    val buildingExpenses: StateFlow<List<BuildingExpense>> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val role = resolveApprovedRole(u, bId)
        val canReadExpenses = role in setOf(
            BashaCareConstants.ROLE_ADMIN,
            BashaCareConstants.ROLE_MANAGER,
            BashaCareConstants.ROLE_OWNER
        )
        if (bId.isBlank() || !canReadExpenses) flowOf(emptyList())
        else accountingRepo.getBuildingExpensesFlow(
            buildingId = bId,
            activeRole = role,
            isApproved = true
        ) { err -> reportSyncError("building_expenses", err) }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    @OptIn(ExperimentalCoroutinesApi::class)
    val maintenanceSchedules: StateFlow<List<MaintenanceSchedule>> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val role = resolveApprovedRole(u, bId)
        if (bId.isBlank() || role.isBlank()) flowOf(emptyList())
        else accountingRepo.getMaintenanceSchedulesFlow(
            buildingId = bId,
            activeRole = role,
            isApproved = true
        ) { err -> reportSyncError("maintenance_schedules", err) }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    @OptIn(ExperimentalCoroutinesApi::class)
    val digestLogs: StateFlow<List<DigestLog>> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        val role = resolveApprovedRole(u, bId)
        if (bId.isBlank() || role != BashaCareConstants.ROLE_ADMIN) flowOf(emptyList())
        else accountingRepo.getDigestLogsFlow(
            buildingId = bId,
            activeRole = role,
            isApproved = true
        ) { err -> reportSyncError("digest_logs", err) }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    @OptIn(ExperimentalCoroutinesApi::class)
    val feedbackThreads: StateFlow<List<FeedbackThread>> = userDoc.flatMapLatest { u ->
        val bId = resolveActiveBuildingId(u)
        if (bId.isBlank() || u == null) flowOf(emptyList())
        else {
            val role = resolveApprovedRole(u, bId)
            val isMgmt = role == BashaCareConstants.ROLE_ADMIN || role == BashaCareConstants.ROLE_MANAGER
            val m = u.memberships[bId]
            val moveInDate = m?.tenantMoveInDate ?: 0L
            val assignedFlatId = m?.flatId.orEmpty()
            val assignedFlatIds = getAssignedFlats(m)
            feedbackRepo.observeThreads(
                buildingId = bId,
                uid = u.uid,
                isManagement = isMgmt,
                role = role,
                moveInDate = moveInDate,
                assignedFlatId = assignedFlatId,
                assignedFlatIds = assignedFlatIds
            )
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    private val _activeFeedbackThreadId = MutableStateFlow<String?>(null)
    val activeFeedbackThreadId: StateFlow<String?> = _activeFeedbackThreadId.asStateFlow()

    @OptIn(ExperimentalCoroutinesApi::class)
    val activeFeedbackMessages: StateFlow<List<FeedbackMessage>> = _activeFeedbackThreadId.flatMapLatest { threadId ->
        if (threadId.isNullOrBlank()) flowOf(emptyList())
        else feedbackRepo.observeMessages(threadId)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val unreadFeedbackCount: StateFlow<Int> = combine(feedbackThreads, userDoc) { threads, u ->
        if (u == null) 0
        else {
            val bId = resolveActiveBuildingId(u)
            val role = resolveApprovedRole(u, bId)
            val isMgmt = role == BashaCareConstants.ROLE_ADMIN || role == BashaCareConstants.ROLE_MANAGER
            threads.count { FeedbackRepository.isThreadUnreadForUser(it, u.uid, isMgmt) }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)

    fun openFeedbackThread(threadId: String) {
        _activeFeedbackThreadId.value = threadId
        viewModelScope.launch {
            val u = userDoc.value ?: return@launch
            val bId = resolveActiveBuildingId(u)
            val role = resolveApprovedRole(u, bId)
            val isMgmt = role == BashaCareConstants.ROLE_ADMIN || role == BashaCareConstants.ROLE_MANAGER
            feedbackRepo.markThreadRead(threadId, isMgmt, u.uid)
        }
    }

    fun closeFeedbackThread() {
        _activeFeedbackThreadId.value = null
    }

    fun createFeedbackThread(
        category: String,
        subject: String,
        initialMessage: String,
        onSuccess: (String) -> Unit,
        onError: (String) -> Unit
    ) {
        val u = userDoc.value ?: run {
            onError("User not authenticated")
            return
        }
        val bId = resolveActiveBuildingId(u)
        if (bId.isBlank()) {
            onError("No active building")
            return
        }
        val m = u.memberships[bId]
        val flatNo = (getAssignedFlats(m).firstOrNull() ?: m?.flatId.orEmpty()).trim()
        val name = u.fullName.ifBlank { u.email }
        val role = resolveApprovedRole(u, bId)

        viewModelScope.launch {
            val result = feedbackRepo.createThread(
                buildingId = bId,
                flatNumber = flatNo,
                uid = u.uid,
                name = name,
                role = role,
                category = category,
                subject = subject,
                initialMessage = initialMessage
            )
            result.onSuccess { threadId ->
                openFeedbackThread(threadId)
                onSuccess(threadId)
            }.onFailure { e ->
                onError(e.localizedMessage ?: "Failed to create feedback thread")
            }
        }
    }

    fun openOrCreateTicketConversation(
        ticketId: String,
        flatNumber: String,
        ticketTitle: String,
        onOpened: (String) -> Unit
    ) {
        val u = userDoc.value ?: return
        val bId = resolveActiveBuildingId(u)
        if (bId.isBlank()) return
        val m = u.memberships[bId]
        val resolvedFlatNo = flatNumber.ifBlank { getAssignedFlats(m).firstOrNull() ?: m?.flatId.orEmpty() }
        val name = u.fullName.ifBlank { u.email }
        val role = resolveApprovedRole(u, bId)

        viewModelScope.launch {
            val res = feedbackRepo.getOrCreateTicketThread(
                buildingId = bId,
                ticketId = ticketId,
                flatNumber = resolvedFlatNo,
                uid = u.uid,
                name = name,
                role = role,
                ticketTitle = ticketTitle
            )
            res.onSuccess { threadId ->
                openFeedbackThread(threadId)
                onOpened(threadId)
            }
        }
    }

    fun sendFeedbackMessage(
        threadId: String,
        text: String,
        onSuccess: () -> Unit,
        onError: (String) -> Unit
    ) {
        val u = userDoc.value ?: run {
            onError("User not authenticated")
            return
        }
        val bId = resolveActiveBuildingId(u)
        val name = u.fullName.ifBlank { u.email }
        val role = resolveApprovedRole(u, bId)
        val isMgmt = role == BashaCareConstants.ROLE_ADMIN || role == BashaCareConstants.ROLE_MANAGER

        viewModelScope.launch {
            val result = feedbackRepo.sendMessage(
                threadId = threadId,
                senderUid = u.uid,
                senderName = name,
                senderRole = role,
                isManagement = isMgmt,
                text = text
            )
            result.onSuccess {
                onSuccess()
            }.onFailure { e ->
                onError(e.localizedMessage ?: "Failed to send message")
            }
        }
    }

    fun toggleFeedbackStatus(
        threadId: String,
        currentStatus: String,
        onSuccess: () -> Unit = {},
        onError: (String) -> Unit = {}
    ) {
        val newStatus = if (currentStatus == "open") "resolved" else "open"
        viewModelScope.launch {
            val result = feedbackRepo.updateThreadStatus(threadId, newStatus)
            result.onSuccess {
                onSuccess()
            }.onFailure { e ->
                onError(e.localizedMessage ?: "Failed to update status")
            }
        }
    }

    private val _actionState = MutableStateFlow<String?>(null)
    val actionState: StateFlow<String?> = _actionState.asStateFlow()

    private val _errorState = MutableStateFlow<String?>(null)
    val errorState: StateFlow<String?> = _errorState.asStateFlow()

    private val _isNavigating = MutableStateFlow(false)
    val isNavigating: StateFlow<Boolean> = _isNavigating.asStateFlow()

    fun navigateWithFeedback(action: () -> Unit) {
        viewModelScope.launch {
            _isNavigating.value = true
            action()
            delay(260L)
            _isNavigating.value = false
        }
    }

    init {
        // Collect tickets for local alerts safely AFTER StateFlow properties are instantiated
        viewModelScope.launch {
            try {
                buildingTickets.collect { tickets ->
                    if (isInitialTicketsLoad) {
                        if (tickets.isNotEmpty()) {
                            isInitialTicketsLoad = false
                            previousTicketMap = tickets.associate { it.id to it.status }
                        }
                        return@collect
                    }

                    val u = userDoc.value ?: return@collect
                    val bId = resolveActiveBuildingId(u)
                    val m = u.memberships[bId] ?: return@collect
                    val isManager = m.isPureManagerRole()
                    val isAdmin = m.isAdminRole()
                    val isOwner = m.isOwnerRole()
                    val myFlats = getAssignedFlats(m)

                    tickets.forEach { ticket ->
                        val prevStatus = previousTicketMap[ticket.id]
                        if (prevStatus != null && prevStatus != ticket.status) {
                            val isMyFlat = myFlats.any { ticket.flatId.trim().equals(it, ignoreCase = true) }
                            val isCommon = ticket.scope == "common" || ticket.flatId.equals("Common", ignoreCase = true)

                            if (ticket.status == "awaiting_approval" && (isAdmin || (isOwner && isMyFlat))) {
                                com.imono.bashacare.util.LocalAlertManager.sendNotification(
                                    getApplication(),
                                    "Approval Needed (> ৳2,000)",
                                    "Estimate approval needed for ${ticket.title} (Flat ${ticket.flatId})"
                                )
                            }

                            if (ticket.status == "awaiting_verification" && !isManager && (isMyFlat || (isCommon && isAdmin))) {
                                com.imono.bashacare.util.LocalAlertManager.sendNotification(
                                    getApplication(),
                                    "4-Digit Code Ready",
                                    "Completion code for ${ticket.title} is ready in your repair details."
                                )
                            }
                        }
                    }
                    previousTicketMap = tickets.associate { it.id to it.status }
                }
            } catch (e: Throwable) {
                if (e is CancellationException) throw e
            }
        }

        // Collect notices for local alerts
        viewModelScope.launch {
            try {
                buildingNotices.collect { notices ->
                    if (isInitialNoticesLoad) {
                        if (notices.isNotEmpty()) {
                            isInitialNoticesLoad = false
                            previousNoticeIds = notices.map { it.id }.toSet()
                        }
                        return@collect
                    }

                    notices.forEach { notice ->
                        if (notice.id !in previousNoticeIds) {
                            com.imono.bashacare.util.LocalAlertManager.sendNotification(
                                getApplication(),
                                "New Building Notice: ${notice.title}",
                                notice.body
                            )
                        }
                    }
                    previousNoticeIds = notices.map { it.id }.toSet()
                }
            } catch (e: Throwable) {
                if (e is CancellationException) throw e
            }
        }

        // Collect pending member requests for local alerts
        viewModelScope.launch {
            try {
                pendingMembers.collect { members ->
                    if (isInitialMembersLoad) {
                        if (members.isNotEmpty()) {
                            isInitialMembersLoad = false
                            previousMemberCount = members.size
                        }
                        return@collect
                    }

                    if (members.size > previousMemberCount) {
                        val u = userDoc.value ?: return@collect
                        val bId = resolveActiveBuildingId(u)
                        val m = u.memberships[bId]
                        if (m?.isAdminRole() == true || m?.isPureManagerRole() == true) {
                            com.imono.bashacare.util.LocalAlertManager.sendNotification(
                                getApplication(),
                                "New Resident Join Request",
                                "${members.size} resident(s) pending approval."
                            )
                        }
                    }
                    previousMemberCount = members.size
                }
            } catch (e: Throwable) {
                if (e is CancellationException) throw e
            }
        }

        // Collect service_bills for local alerts
        viewModelScope.launch(Dispatchers.Default) {
            try {
                serviceBills.collect { bills ->
                    if (isInitialBillsLoad) {
                        if (bills.isNotEmpty()) {
                            isInitialBillsLoad = false
                            previousBillStatusMap = bills.associate { it.id to it.status }
                        }
                        return@collect
                    }

                    val u = userDoc.value ?: return@collect
                    val bId = resolveActiveBuildingId(u)
                    val m = u.memberships[bId] ?: return@collect
                    val isAdmin = m.isAdminRole()
                    val isManager = m.isPureManagerRole()
                    val myFlats = getAssignedFlats(m).map { it.uppercase() }

                    bills.forEach { bill ->
                        val prevStatus = previousBillStatusMap[bill.id]
                        if (prevStatus != null && prevStatus != bill.status) {
                            if (bill.status == BashaCareConstants.BILL_STATUS_SUBMITTED && (isAdmin || isManager)) {
                                com.imono.bashacare.util.LocalAlertManager.sendNotification(
                                    getApplication(),
                                    "New TrxID Submitted",
                                    "Flat ${bill.flatNumber} submitted TrxID (${bill.trxId}) for ${bill.monthKey} bill."
                                )
                            }
                            if (bill.status == BashaCareConstants.BILL_STATUS_PAID && bill.flatNumber.uppercase() in myFlats) {
                                com.imono.bashacare.util.LocalAlertManager.sendNotification(
                                    getApplication(),
                                    "Service Bill Verified",
                                    "Your ${bill.monthKey} bill for Flat ${bill.flatNumber} has been verified & paid."
                                )
                            }
                        }
                    }
                    previousBillStatusMap = bills.associate { it.id to it.status }
                }
            } catch (e: Throwable) {
                if (e is CancellationException) throw e
            }
        }
    }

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

    private fun formatAuthError(e: Exception, defaultMsg: String): String {
        val msg = e.message ?: ""
        return when {
            msg.contains("unexpected end of stream", ignoreCase = true) ||
            msg.contains("okhttp", ignoreCase = true) ||
            msg.contains("RecaptchaCallWrapper", ignoreCase = true) ->
                "Network connection error. Please check your internet connection and try again."
            msg.contains("INVALID_LOGIN_CREDENTIALS", ignoreCase = true) ||
            msg.contains("invalid-credential", ignoreCase = true) ||
            msg.contains("wrong-password", ignoreCase = true) ||
            msg.contains("user-not-found", ignoreCase = true) ->
                "Invalid email/username or password. Please try again."
            msg.contains("email-already-in-use", ignoreCase = true) ->
                "An account with this email already exists."
            msg.contains("An internal error has occurred", ignoreCase = true) ->
                "Network request timeout. Please check your internet connection and try again."
            else -> msg.ifBlank { defaultMsg }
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
                if (e is CancellationException) throw e
                _actionState.value = null
                _errorState.value = formatAuthError(e, "Login failed.")
            }
        }
    }

    fun signInWithPhoneAndPassword(
        phone11: String,
        password: String,
        onSuccess: () -> Unit,
        onError: (String) -> Unit = {}
    ) {
        viewModelScope.launch {
            try {
                _actionState.value = "Signing in..."
                _errorState.value = null
                val result = authRepo.signInWithPhoneAndPassword(phone11, password)
                _actionState.value = null
                result.fold(
                    onSuccess = { onSuccess() },
                    onFailure = { e ->
                        val rawCode = e.message ?: "INVALID_CREDENTIALS"
                        val localizedMsg = Strings.formatSmsError(rawCode)
                        _errorState.value = localizedMsg
                        onError(localizedMsg)
                    }
                )
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                _actionState.value = null
                val localizedMsg = Strings.formatSmsError(e.message ?: "INVALID_CREDENTIALS")
                _errorState.value = localizedMsg
                onError(localizedMsg)
            }
        }
    }

    fun sendSmsOtp(
        phone11: String,
        purpose: String = "emergency_login",
        onSuccess: () -> Unit,
        onError: (String) -> Unit = {}
    ) {
        viewModelScope.launch {
            try {
                _actionState.value = "Sending SMS OTP..."
                _errorState.value = null
                val result = authRepo.sendSmsOtp(phone11, purpose)
                _actionState.value = null
                result.fold(
                    onSuccess = { onSuccess() },
                    onFailure = { e ->
                        val rawCode = e.message ?: "SMS_PROVIDER_ERROR"
                        val localizedMsg = Strings.formatSmsError(rawCode)
                        _errorState.value = localizedMsg
                        onError(localizedMsg)
                    }
                )
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                _actionState.value = null
                val localizedMsg = Strings.formatSmsError(e.message ?: "SMS_PROVIDER_ERROR")
                _errorState.value = localizedMsg
                onError(localizedMsg)
            }
        }
    }

    fun verifySmsOtp(
        phone11: String,
        otp6: String,
        purpose: String = "emergency_login",
        newPassword: String? = null,
        onSuccess: () -> Unit,
        onError: (String) -> Unit = {}
    ) {
        viewModelScope.launch {
            try {
                _actionState.value = "Verifying Code..."
                _errorState.value = null
                val result = authRepo.verifySmsOtp(phone11, otp6, purpose, newPassword)
                _actionState.value = null
                result.fold(
                    onSuccess = { onSuccess() },
                    onFailure = { e ->
                        val rawCode = e.message ?: "INVALID_OTP"
                        val localizedMsg = Strings.formatSmsError(rawCode)
                        _errorState.value = localizedMsg
                        onError(localizedMsg)
                    }
                )
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                _actionState.value = null
                val localizedMsg = Strings.formatSmsError(e.message ?: "INVALID_OTP")
                _errorState.value = localizedMsg
                onError(localizedMsg)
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
                if (e is CancellationException) throw e
                _actionState.value = null
                _errorState.value = formatAuthError(e, "Registration failed.")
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
                if (e is CancellationException) throw e
                _actionState.value = null
                _errorState.value = formatAuthError(e, "Google Sign-In failed.")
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
                if (e is CancellationException) throw e
                _actionState.value = null
                _errorState.value = formatAuthError(e, "Failed to send reset email.")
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
                if (e is CancellationException) throw e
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
                if (e is CancellationException) throw e
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun completeFirstLoginProfile(
        fullName: String,
        phone: String,
        newPassword: String,
        onSuccess: () -> Unit
    ) {
        viewModelScope.launch {
            try {
                _errorState.value = null
                _actionState.value = "Saving profile..."
                authRepo.completeFirstLoginProfile(fullName, phone, newPassword)
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                _actionState.value = null
                _errorState.value = e.message ?: "Failed to update password and profile."
            }
        }
    }

    fun inviteMember(
        buildingId: String,
        email: String,
        tempName: String,
        role: String,
        flatId: String,
        mergeExisting: Boolean = false,
        onResult: (InviteResult) -> Unit
    ) {
        viewModelScope.launch {
            val result = inviteRepo.inviteMember(
                buildingId = buildingId,
                email = email,
                tempName = tempName,
                role = role,
                flatId = flatId,
                mergeExisting = mergeExisting
            )
            onResult(result)
        }
    }

    fun signOut() {
        viewModelScope.launch {
            withContext(Dispatchers.IO) {
                try {
                    ticketRepo.triggerManualSync()
                } catch (_: Exception) {}
                WorkManager.getInstance(getApplication()).cancelAllWork()
                ticketRepo.clearLocalCache()
            }
            prefs.edit().remove("last_uid").apply()
            _adminPreviewResidentMode.value = false
            _activePaymentSession.value = null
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
                if (e is CancellationException) throw e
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
                if (e is CancellationException) throw e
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
                withContext(Dispatchers.IO) {
                    ticketRepo.clearLocalCache()
                }
                buildingRepo.setActiveBuilding(uid, buildingId)
            } catch (e: Exception) {
                if (e is CancellationException) throw e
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
                if (e is CancellationException) throw e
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
                if (e is CancellationException) throw e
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
        photoUris: List<Uri> = emptyList(),
        preCompressedFiles: List<File> = emptyList(),
        onError: (String) -> Unit = {},
        onSuccess: (String) -> Unit
    ) {
        viewModelScope.launch {
            _errorState.value = null
            val uid = firebaseUser.value?.uid
            if (uid.isNullOrBlank()) {
                val msg = "Authentication required. Please sign in again."
                _errorState.value = msg
                onError(msg)
                return@launch
            }
            val bId = resolveActiveBuildingId(userDoc.value)
            if (bId.isEmpty()) {
                val msg = "No active building selected."
                _errorState.value = msg
                onError(msg)
                return@launch
            }
            val m = userDoc.value?.memberships?.get(bId)
            if (m == null) {
                val msg = "Building membership record not found."
                _errorState.value = msg
                onError(msg)
                return@launch
            }
            if (m.status != "approved") {
                val msg = "Data access blocked: Membership status is not approved."
                _errorState.value = msg
                onError(msg)
                return@launch
            }
            val flatId = if (scope == "common") {
                "COMMON"
            } else {
                (targetFlatId?.takeIf { it.isNotBlank() }
                    ?: getAssignedFlats(m).firstOrNull()
                    ?: m.flatId).trim().uppercase()
            }
            if (scope != "common" && flatId.isBlank()) {
                val msg = "Flat Unit ID is required for flat tickets."
                _errorState.value = msg
                onError(msg)
                return@launch
            }

            try {
                _actionState.value = "Creating Ticket..."
                val createdTicket = ticketRepo.createTicket(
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

                val context = getApplication<Application>()
                val validPreCompressed = preCompressedFiles.filter { it.exists() && it.length() > 0L }
                val totalRequestedPhotos = validPreCompressed.size + photoUris.size

                if (totalRequestedPhotos > 0) {
                    val photoFiles = mutableListOf<File>()
                    photoFiles.addAll(validPreCompressed.take(3))

                    val remainingSlots = (3 - photoFiles.size).coerceAtLeast(0)
                    val compressionErrors = mutableListOf<String>()

                    if (remainingSlots > 0 && photoUris.isNotEmpty()) {
                        _actionState.value = "Compressing Photos..."
                        withContext(Dispatchers.IO) {
                            photoUris.take(remainingSlots).forEach { uri ->
                                try {
                                    val compressed = BashaCareImageCompressor.compress(
                                        context,
                                        uri,
                                        CompressionProfile.ISSUE_PHOTO
                                    ).file
                                    photoFiles.add(compressed)
                                } catch (e: Exception) {
                                    if (e is CancellationException) throw e
                                    val err = e.localizedMessage ?: e.message ?: "Photo compression failed"
                                    Log.e("PhotoUploadDebug", "[1/4] createTicket compression failed: $err", e)
                                    compressionErrors.add(err)
                                }
                            }
                        }
                    }

                    withContext(Dispatchers.IO) {
                        val creatorUid = userDoc.value?.uid
                        photoFiles.take(3).forEach { file ->
                            // existingRemoteCount = 0 because createdTicket is brand new and pendingMediaQueue counts queuedIssueCount
                            pendingMediaQueue.enqueueIssuePhoto(
                                buildingId = bId,
                                ticketId = createdTicket.id,
                                localFile = file,
                                existingRemoteCount = 0,
                                createdByUid = creatorUid
                            )
                        }
                    }

                    if (isNetworkAvailable(context) && photoFiles.isNotEmpty()) {
                        _actionState.value = "Uploading ${photoFiles.size} photo(s)..."
                        val outcome = withContext(Dispatchers.IO) {
                            MediaClosureSyncWorker.processQueueNow(
                                context = context,
                                targetTicketId = createdTicket.id,
                                forceRetryExhausted = true
                            )
                        }
                        if (outcome.shouldScheduleRetry) {
                            MediaClosureSyncWorker.enqueue(context)
                        }
                        val allErrors = compressionErrors + outcome.failedMessages
                        if (allErrors.isNotEmpty()) {
                            val combined = allErrors.first()
                            _errorState.value = "Ticket created, photo upload issue: $combined"
                            onError("Ticket created, but photo upload failed: $combined")
                            return@launch
                        }
                    } else if (photoFiles.isNotEmpty()) {
                        MediaClosureSyncWorker.enqueue(context)
                    } else if (compressionErrors.isNotEmpty()) {
                        val combined = compressionErrors.first()
                        _errorState.value = "Ticket created, photo error: $combined"
                        onError("Ticket created, but photo could not be processed: $combined")
                        return@launch
                    }
                }
                onSuccess(createdTicket.id)
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                val msg = e.localizedMessage ?: e.message ?: "Failed to submit ticket."
                _errorState.value = msg
                onError(msg)
            } finally {
                _actionState.value = null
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
                if (e is CancellationException) throw e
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
                if (vendorName.isNotBlank() && vendorPhone.isNotBlank()) {
                    com.imono.bashacare.data.local.MistriBookStore.saveOrUpdateMistri(
                        getApplication(),
                        bId,
                        vendorName,
                        vendorPhone,
                        ticket.category
                    )
                }
                ticketRepo.completeJob(
                    ticket, vendorName, vendorPhone, partsCost, laborCost, pettyCashCost, paidFrom, chargedTo, enteredOtp
                )
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                _actionState.value = null
                _errorState.value = e.message
            }
        }
    }

    fun fetchTicketOtp(buildingId: String, ticketId: String, onResult: (String?) -> Unit) {
        viewModelScope.launch {
            try {
                val user = firebaseUser.value ?: return@launch onResult(null)
                val tokenResult = user.getIdToken(false).await()
                val idToken = tokenResult.token ?: return@launch onResult(null)
                val otp = ticketRepo.fetchTicketOtpApi(
                    buildingId = buildingId,
                    ticketId = ticketId,
                    idToken = idToken
                )
                onResult(otp)
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                Log.e("MainViewModel", "Failed to fetch ticket OTP: ${e.message}", e)
                onResult(null)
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
                if (e is CancellationException) throw e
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
                if (e is CancellationException) throw e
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
                if (e is CancellationException) throw e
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
                if (e is CancellationException) throw e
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
                if (e is CancellationException) throw e
                onResult(false, e.localizedMessage ?: "Failed to load demo data")
            }
        }
    }

    fun updateUserProfile(fullName: String, phone: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            try {
                _actionState.value = "Updating Profile..."
                authRepo.updateUserProfile(fullName, phone)
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                _actionState.value = null
                _errorState.value = e.message ?: "Failed to update profile."
            }
        }
    }

    fun changePassword(currentPass: String, newPass: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            try {
                _actionState.value = "Changing Password..."
                authRepo.changePassword(currentPass, newPass)
                _actionState.value = null
                onSuccess()
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                _actionState.value = null
                _errorState.value = e.message ?: "Failed to change password."
            }
        }
    }

    // --- Accounting Actions ---

    fun submitBillTrxId(
        billId: String,
        paymentMethod: String,
        trxId: String,
        onResult: (Boolean, String?) -> Unit
    ) {
        viewModelScope.launch {
            try {
                val u = userDoc.value
                val paidByUid = u?.uid ?: ""
                val paidByName = u?.fullName?.ifEmpty { u.username } ?: ""
                accountingRepo.submitBillTrxId(billId, paymentMethod, trxId, paidByUid, paidByName)
                onResult(true, null)
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                onResult(false, e.localizedMessage ?: "Failed to submit TrxID.")
            }
        }
    }

    fun verifyBillPayment(
        billId: String,
        paymentMethod: String? = null,
        trxId: String? = null,
        payerName: String? = null,
        onResult: (Boolean, String?) -> Unit
    ) {
        viewModelScope.launch {
            try {
                val bId = resolveActiveBuildingId(userDoc.value)
                val res = accountingRepo.verifyBillPayment(bId, billId, paymentMethod, trxId, payerName)
                if (res.isSuccess) {
                    onResult(true, null)
                } else {
                    onResult(false, res.exceptionOrNull()?.message ?: "Verification failed.")
                }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                onResult(false, e.localizedMessage ?: "Verification error.")
            }
        }
    }

    private val _activePaymentSession = MutableStateFlow<com.imono.bashacare.util.PaymentSession?>(null)
    val activePaymentSession: StateFlow<com.imono.bashacare.util.PaymentSession?> = _activePaymentSession.asStateFlow()

    fun checkActivePaymentSession() {
        val u = userDoc.value
        val bId = resolveActiveBuildingId(u)
        if (u == null || bId.isBlank()) {
            _activePaymentSession.value = null
            return
        }
        val session = com.imono.bashacare.util.PaymentSessionManager.getActiveSession(getApplication(), u.uid, bId)
        _activePaymentSession.value = session
    }

    fun clearActivePaymentSession() {
        val u = userDoc.value ?: return
        val bId = resolveActiveBuildingId(u)
        if (bId.isNotBlank()) {
            com.imono.bashacare.util.PaymentSessionManager.clearActiveSession(getApplication(), u.uid, bId)
        }
        _activePaymentSession.value = null
    }

    fun verifyActivePaymentSession(
        onResult: (Boolean, String?) -> Unit
    ) {
        val session = _activePaymentSession.value ?: run {
            onResult(false, "No active payment session found")
            return
        }
        viewModelScope.launch {
            try {
                val res = accountingRepo.verifyBillPayment(session.buildingId, session.billId)
                if (res.isSuccess) {
                    clearActivePaymentSession()
                    onResult(true, "bKash payment verified successfully!")
                } else {
                    val err = res.exceptionOrNull()?.message ?: "Payment verification pending or incomplete."
                    onResult(false, err)
                }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                onResult(false, e.localizedMessage ?: "Verification error.")
            }
        }
    }

    fun payBillWithBkash(
        billId: String,
        onError: (String) -> Unit = {},
        onCheckoutUrlReady: (String) -> Unit
    ) {
        viewModelScope.launch {
            _errorState.value = null
            _actionState.value = "Opening bKash Checkout..."
            try {
                val res = accountingRepo.createBkashCheckout(billId)
                if (res.isSuccess) {
                    val checkoutObj = res.getOrThrow()
                    val u = userDoc.value
                    val bId = resolveActiveBuildingId(u)
                    if (u != null && bId.isNotBlank()) {
                        val bill = serviceBills.value.firstOrNull { it.id == billId }
                        val session = com.imono.bashacare.util.PaymentSession(
                            paymentID = checkoutObj.paymentID,
                            billId = billId,
                            buildingId = bId,
                            uid = u.uid,
                            amount = bill?.totalDue ?: 0.0,
                            status = "initiated",
                            isSandbox = checkoutObj.isSandbox
                        )
                        com.imono.bashacare.util.PaymentSessionManager.saveSession(getApplication(), session)
                        _activePaymentSession.value = session
                    }
                    onCheckoutUrlReady(checkoutObj.bkashURL)
                } else {
                    val err = res.exceptionOrNull()?.localizedMessage
                        ?: res.exceptionOrNull()?.message
                        ?: "Failed to start bKash checkout."
                    _errorState.value = err
                    onError(err)
                }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                val err = e.localizedMessage ?: e.message ?: "Network error starting bKash checkout."
                _errorState.value = err
                onError(err)
            } finally {
                _actionState.value = null
            }
        }
    }

    fun generateMonthlyBills(
        monthKey: String,
        baseCharge: Double,
        wasaShare: Double,
        generatorShare: Double,
        otherCharge: Double,
        vacantDiscountPercent: Double,
        flatsWithVacancy: Set<String>,
        flatsList: List<String>,
        onResult: (Boolean, String?) -> Unit
    ) {
        viewModelScope.launch {
            try {
                val bId = resolveActiveBuildingId(userDoc.value)
                accountingRepo.generateMonthlyBills(
                    buildingId = bId,
                    monthKey = monthKey,
                    baseCharge = baseCharge,
                    wasaShare = wasaShare,
                    generatorShare = generatorShare,
                    otherCharge = otherCharge,
                    vacantDiscountPercent = vacantDiscountPercent,
                    flatsWithVacancy = flatsWithVacancy,
                    flatsList = flatsList
                )
                onResult(true, null)
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                onResult(false, e.localizedMessage ?: "Failed to generate bills.")
            }
        }
    }

    fun logBuildingExpense(
        monthKey: String,
        type: String,
        title: String,
        amount: Double,
        date: Long,
        dieselLiters: Double = 0.0,
        generatorHours: Double = 0.0,
        pumpOrVendor: String = "",
        staffRole: String = "",
        notes: String = "",
        onResult: (Boolean, String?) -> Unit
    ) {
        viewModelScope.launch {
            try {
                val u = userDoc.value
                val bId = resolveActiveBuildingId(u)
                val uid = u?.uid ?: ""
                val name = u?.fullName?.ifEmpty { u.username } ?: ""
                accountingRepo.logBuildingExpense(
                    buildingId = bId,
                    monthKey = monthKey,
                    type = type,
                    title = title,
                    amount = amount,
                    date = date,
                    dieselLiters = dieselLiters,
                    generatorHours = generatorHours,
                    pumpOrVendor = pumpOrVendor,
                    staffRole = staffRole,
                    notes = notes,
                    loggedByUid = uid,
                    loggedByName = name
                )
                onResult(true, null)
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                onResult(false, e.localizedMessage ?: "Failed to log expense.")
            }
        }
    }

    fun copyPreviousMonthPayroll(
        fromMonthKey: String,
        toMonthKey: String,
        onResult: (Boolean, Int, String?) -> Unit
    ) {
        viewModelScope.launch {
            try {
                val u = userDoc.value
                val bId = resolveActiveBuildingId(u)
                val uid = u?.uid ?: ""
                val name = u?.fullName?.ifEmpty { u.username } ?: ""
                val count = accountingRepo.copyPreviousMonthPayroll(
                    buildingId = bId,
                    fromMonthKey = fromMonthKey,
                    toMonthKey = toMonthKey,
                    loggedByUid = uid,
                    loggedByName = name
                )
                onResult(true, count, null)
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                onResult(false, 0, e.localizedMessage ?: "Failed to copy payroll.")
            }
        }
    }

    fun upsertMaintenanceSchedule(
        schedule: MaintenanceSchedule,
        onResult: (Boolean, String?) -> Unit
    ) {
        viewModelScope.launch {
            try {
                val bId = resolveActiveBuildingId(userDoc.value)
                val toSave = if (schedule.buildingId.isEmpty()) schedule.copy(buildingId = bId) else schedule
                accountingRepo.upsertMaintenanceSchedule(toSave)
                onResult(true, null)
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                onResult(false, e.localizedMessage ?: "Failed to save schedule.")
            }
        }
    }

    fun markScheduleCompleted(
        schedule: MaintenanceSchedule,
        onResult: (Boolean, String?) -> Unit
    ) {
        viewModelScope.launch {
            try {
                accountingRepo.markScheduleCompleted(schedule)
                onResult(true, null)
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                onResult(false, e.localizedMessage ?: "Failed to update schedule.")
            }
        }
    }

    fun postMaintenanceNotice(
        schedule: MaintenanceSchedule,
        onResult: (Boolean, String?) -> Unit
    ) {
        viewModelScope.launch {
            try {
                val u = userDoc.value
                val bId = resolveActiveBuildingId(u)
                val uid = u?.uid ?: ""
                val name = u?.fullName?.ifEmpty { u.username } ?: ""
                accountingRepo.postMaintenanceNotice(bId, schedule, uid, name)
                onResult(true, null)
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                onResult(false, e.localizedMessage ?: "Failed to post notice.")
            }
        }
    }

    fun sendMonthlyDigest(
        monthKey: String,
        dryRun: Boolean,
        onResult: (Boolean, org.json.JSONObject?, String?) -> Unit
    ) {
        viewModelScope.launch {
            try {
                val bId = resolveActiveBuildingId(userDoc.value)
                val res = accountingRepo.sendMonthlyDigest(bId, monthKey, dryRun)
                if (res.isSuccess) {
                    onResult(true, res.getOrNull(), null)
                } else {
                    onResult(false, null, res.exceptionOrNull()?.message ?: "Digest failed.")
                }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                onResult(false, null, e.localizedMessage ?: "Digest error.")
            }
        }
    }

    fun enqueueTicketPhoto(
        buildingId: String,
        ticketId: String,
        sourceUri: Uri,
        kind: String = "ISSUE_PHOTO",
        existingRemoteCount: Int = 0,
        onSuccess: () -> Unit = {},
        onError: (String) -> Unit = {}
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            val context = getApplication<Application>()
            try {
                updateTicketUploadState(ticketId, kind, "Compressing...", isUploading = true)
                val profile = if (kind == "RECEIPT_PHOTO") CompressionProfile.RECEIPT_PHOTO else CompressionProfile.ISSUE_PHOTO
                val compressedFile = BashaCareImageCompressor.compress(context, sourceUri, profile).file
                val currentUid = userDoc.value?.uid
                val job = when (kind) {
                    "RECEIPT_PHOTO" -> pendingMediaQueue.enqueueReceiptPhoto(buildingId, ticketId, compressedFile, existingRemoteCount, currentUid)
                    "PROOF_PHOTO" -> pendingMediaQueue.enqueueProofPhoto(buildingId, ticketId, compressedFile, existingRemoteCount, currentUid)
                    else -> pendingMediaQueue.enqueueIssuePhoto(buildingId, ticketId, compressedFile, existingRemoteCount, currentUid)
                }
                if (job == null) {
                    compressedFile.delete()
                    val maxCount = if (kind == "ISSUE_PHOTO") 3 else 2
                    val msg = "Maximum $maxCount photos allowed for this section."
                    updateTicketUploadState(ticketId, kind, "", isUploading = false, errorMessage = msg)
                    withContext(Dispatchers.Main) {
                        onError(msg)
                    }
                    return@launch
                }

                if (!isNetworkAvailable(context)) {
                    MediaClosureSyncWorker.enqueue(context)
                    updateTicketUploadState(ticketId, kind, "", isUploading = false)
                    withContext(Dispatchers.Main) {
                        onSuccess()
                    }
                    return@launch
                }

                val uploadResult = MediaClosureSyncWorker.processSingleJobNow(
                    context = context,
                    jobId = job.id,
                    onStageChange = { stage ->
                        updateTicketUploadState(ticketId, kind, stage, isUploading = true)
                    }
                )

                if (uploadResult.isSuccess) {
                    updateTicketUploadState(ticketId, kind, "", isUploading = false)
                    withContext(Dispatchers.Main) {
                        onSuccess()
                    }
                } else {
                    val errMsg = uploadResult.exceptionOrNull()?.localizedMessage
                        ?: uploadResult.exceptionOrNull()?.message
                        ?: "Photo upload failed"
                    Log.e("PhotoUploadDebug", "Immediate upload failed for ${job.id}: $errMsg")
                    if (!MediaClosureSyncWorker.isPermanentUploadError(errMsg)) {
                        MediaClosureSyncWorker.enqueue(context)
                    }
                    updateTicketUploadState(ticketId, kind, "", isUploading = false, errorMessage = errMsg)
                    withContext(Dispatchers.Main) {
                        _errorState.value = errMsg
                        onError(errMsg)
                    }
                }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                Log.e("PhotoUploadDebug", "Failed to process photo: ${e.message}", e)
                val msg = e.localizedMessage ?: e.message ?: "Failed to process photo"
                updateTicketUploadState(ticketId, kind, "", isUploading = false, errorMessage = msg)
                withContext(Dispatchers.Main) {
                    _errorState.value = msg
                    onError(msg)
                }
            }
        }
    }

    fun retryPendingMediaJob(
        jobId: String,
        onError: (String) -> Unit = {}
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            val context = getApplication<Application>()
            val existingJob = pendingMediaQueue.jobs.value.firstOrNull { it.id == jobId }
            pendingMediaQueue.retryJob(jobId)
            if (existingJob != null) {
                clearTicketUploadError(existingJob.ticketId, existingJob.kind)
                if (isNetworkAvailable(context)) {
                    updateTicketUploadState(existingJob.ticketId, existingJob.kind, "Retrying...", isUploading = true)
                    val res = MediaClosureSyncWorker.processSingleJobNow(
                        context = context,
                        jobId = jobId,
                        onStageChange = { stage ->
                            updateTicketUploadState(existingJob.ticketId, existingJob.kind, stage, isUploading = true)
                        }
                    )
                    if (res.isSuccess) {
                        updateTicketUploadState(existingJob.ticketId, existingJob.kind, "", isUploading = false)
                    } else {
                        val errMsg = res.exceptionOrNull()?.localizedMessage ?: "Retry failed"
                        updateTicketUploadState(existingJob.ticketId, existingJob.kind, "", isUploading = false, errorMessage = errMsg)
                        withContext(Dispatchers.Main) {
                            _errorState.value = errMsg
                            onError(errMsg)
                        }
                    }
                    return@launch
                }
            }
            MediaClosureSyncWorker.enqueue(context)
        }
    }

    fun removePendingMediaJob(jobId: String) {
        viewModelScope.launch(Dispatchers.IO) {
            val existingJob = pendingMediaQueue.jobs.value.firstOrNull { it.id == jobId }
            pendingMediaQueue.removeJob(jobId, deleteLocalFile = true)
            if (existingJob != null) {
                clearTicketUploadError(existingJob.ticketId, existingJob.kind)
            }
        }
    }

    fun enqueueOrSubmitCloseGate(
        buildingId: String,
        ticketId: String,
        otp: String? = null,
        receiptUri: Uri? = null,
        onSuccess: () -> Unit = {},
        onError: (String) -> Unit = {}
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val context = getApplication<Application>()
                val jobIds = mutableListOf<String>()
                if (receiptUri != null) {
                    val existingReceipts = buildingTickets.value
                        .firstOrNull { it.id == ticketId }
                        ?.getAllReceiptPhotoUrls()
                        ?.size ?: 0
                    val compressedFile = BashaCareImageCompressor.compress(context, receiptUri, CompressionProfile.RECEIPT_PHOTO).file
                    val currentUid = userDoc.value?.uid
                    val queuedJob = pendingMediaQueue.enqueueReceiptPhoto(
                        buildingId = buildingId,
                        ticketId = ticketId,
                        localFile = compressedFile,
                        existingRemoteCount = existingReceipts,
                        createdByUid = currentUid
                    )
                    if (queuedJob == null) {
                        compressedFile.delete()
                        withContext(Dispatchers.Main) {
                            onError("Maximum 2 receipt photos allowed for this ticket.")
                        }
                        return@launch
                    }
                    jobIds.add(queuedJob.id)
                }
                if (!otp.isNullOrBlank()) {
                    val currentUid = userDoc.value?.uid
                    val otpJob = pendingMediaQueue.enqueueOfflineOtp(buildingId, ticketId, otp, currentUid)
                    jobIds.add(otpJob.id)
                }
                if (jobIds.isNotEmpty()) {
                    if (isNetworkAvailable(context)) {
                        val outcome = MediaClosureSyncWorker.processQueueNow(
                            context = context,
                            targetTicketId = ticketId,
                            forceRetryExhausted = true
                        )
                        if (outcome.shouldScheduleRetry) {
                            MediaClosureSyncWorker.enqueue(context)
                        }
                        if (outcome.failedMessages.isNotEmpty()) {
                            val errMsg = outcome.failedMessages.first()
                            withContext(Dispatchers.Main) {
                                _errorState.value = errMsg
                                onError(errMsg)
                            }
                            return@launch
                        }
                    } else {
                        MediaClosureSyncWorker.enqueue(context)
                    }
                }
                withContext(Dispatchers.Main) {
                    onSuccess()
                }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                val msg = e.localizedMessage ?: "Failed to submit close gate"
                withContext(Dispatchers.Main) {
                    _errorState.value = msg
                    onError(msg)
                }
            }
        }
    }

    fun submitAdminOverrideClose(
        buildingId: String,
        ticketId: String,
        reason: String,
        notes: String = "",
        onSuccess: () -> Unit = {},
        onError: (String) -> Unit = {}
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val res = ticketMediaRepo.submitCloseGate(
                    buildingId = buildingId,
                    ticketId = ticketId,
                    mode = "admin_override",
                    reason = reason,
                    notes = notes
                )
                withContext(Dispatchers.Main) {
                    if (res.isSuccess && res.getOrNull()?.success == true) {
                        _adminActionMessage.value = "Ticket closed via Admin Override"
                        onSuccess()
                    } else {
                        val err = res.getOrNull()?.message ?: res.exceptionOrNull()?.message ?: "Admin Override failed"
                        _errorState.value = err
                        onError(err)
                    }
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    _errorState.value = e.localizedMessage ?: "Admin Override failed"
                    onError(e.localizedMessage ?: "Admin Override failed")
                }
            }
        }
    }

    fun verifyTicketReceipt(
        buildingId: String,
        ticketId: String,
        onSuccess: () -> Unit = {},
        onError: (String) -> Unit = {}
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            val result = ticketMediaRepo.verifyReceipt(buildingId, ticketId)
            withContext(Dispatchers.Main) {
                result.fold(
                    onSuccess = { onSuccess() },
                    onFailure = { onError(it.localizedMessage ?: "Verification failed") }
                )
            }
        }
    }

    fun syncPendingMediaNow() {
        viewModelScope.launch(Dispatchers.IO) {
            val context = getApplication<Application>()
            MediaClosureSyncWorker.enqueue(context)
        }
    }

    private val _activeAdminSubScreen = MutableStateFlow(AdminSubScreen.None)
    val activeAdminSubScreen: StateFlow<AdminSubScreen> = _activeAdminSubScreen.asStateFlow()

    fun navigateToAdminSubScreen(screen: AdminSubScreen) {
        if (screen != AdminSubScreen.None && activeRole.value != BashaCareConstants.ROLE_ADMIN) {
            _activeAdminSubScreen.value = AdminSubScreen.None
            return
        }
        _activeAdminSubScreen.value = screen
    }

    private val _ticketInitialFilter = MutableStateFlow<String?>(null)
    val ticketInitialFilter: StateFlow<String?> = _ticketInitialFilter.asStateFlow()

    fun setTicketInitialFilter(filter: String?) {
        _ticketInitialFilter.value = filter
    }

    private val _buildingMembers = MutableStateFlow<List<Membership>>(emptyList())
    val buildingMembers: StateFlow<List<Membership>> = _buildingMembers.asStateFlow()

    fun loadBuildingMemberships() {
        viewModelScope.launch(Dispatchers.IO) {
            if (activeRole.value !in setOf(BashaCareConstants.ROLE_ADMIN, BashaCareConstants.ROLE_MANAGER)) {
                _buildingMembers.value = emptyList()
                return@launch
            }
            val bId = resolveActiveBuildingId(userDoc.value)
            val members = buildingRepo.fetchBuildingMemberships(bId)
            _buildingMembers.value = members
        }
    }

    fun inviteOrAddMemberByAdmin(
        fullName: String,
        phone11: String,
        email: String,
        flatNumber: String,
        role: String,
        onSuccess: () -> Unit,
        onError: (String) -> Unit
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val bId = resolveActiveBuildingId(userDoc.value)
                val adminUid = firebaseUser.value?.uid ?: ""
                buildingRepo.inviteOrAddMemberByAdmin(
                    buildingId = bId,
                    adminUid = adminUid,
                    fullName = fullName,
                    phone11 = phone11,
                    email = email,
                    flatNumber = flatNumber,
                    role = role
                )
                val updatedMembers = buildingRepo.fetchBuildingMemberships(bId)
                _buildingMembers.value = updatedMembers
                withContext(Dispatchers.Main) {
                    onSuccess()
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    onError(e.localizedMessage ?: "Failed to add resident")
                }
            }
        }
    }

    fun updateMemberRole(uid: String, newRole: String, onSuccess: () -> Unit, onError: (String) -> Unit) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val bId = resolveActiveBuildingId(userDoc.value)
                buildingRepo.updateMemberRole(bId, uid, newRole)
                val updatedMembers = buildingRepo.fetchBuildingMemberships(bId)
                _buildingMembers.value = updatedMembers
                withContext(Dispatchers.Main) {
                    onSuccess()
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    onError(e.localizedMessage ?: "Failed to update role")
                }
            }
        }
    }

    fun removeMember(uid: String, onSuccess: () -> Unit, onError: (String) -> Unit) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val bId = resolveActiveBuildingId(userDoc.value)
                buildingRepo.removeMember(bId, uid)
                val updatedMembers = buildingRepo.fetchBuildingMemberships(bId)
                _buildingMembers.value = updatedMembers
                withContext(Dispatchers.Main) {
                    onSuccess()
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    onError(e.localizedMessage ?: "Failed to remove member")
                }
            }
        }
    }

    fun updateBuildingSettings(
        monthlyServiceCharge: Double,
        paymentDueDay: Int,
        bkashNumber: String,
        paymentInstructions: String,
        onSuccess: () -> Unit,
        onError: (String) -> Unit
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val bId = resolveActiveBuildingId(userDoc.value)
                buildingRepo.updateBuildingSettings(
                    buildingId = bId,
                    monthlyServiceCharge = monthlyServiceCharge,
                    paymentDueDay = paymentDueDay,
                    bkashNumber = bkashNumber,
                    paymentInstructions = paymentInstructions
                )
                withContext(Dispatchers.Main) {
                    onSuccess()
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    onError(e.localizedMessage ?: "Failed to update building settings")
                }
            }
        }
    }

    private val _adminActionInProgress = MutableStateFlow(false)
    val adminActionInProgress: StateFlow<Boolean> = _adminActionInProgress.asStateFlow()

    private val _adminActionMessage = MutableStateFlow<String?>(null)
    val adminActionMessage: StateFlow<String?> = _adminActionMessage.asStateFlow()

    fun clearAdminActionMessage() {
        _adminActionMessage.value = null
    }

    fun updateTicketWorkflowStatus(ticketId: String, newStatus: String) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                _adminActionInProgress.value = true
                ticketRepo.updateTicketFields(ticketId, mapOf("status" to newStatus))
                _adminActionMessage.value = "Ticket status updated to $newStatus"
            } catch (e: Exception) {
                _adminActionMessage.value = "Error updating status: ${e.localizedMessage}"
            } finally {
                _adminActionInProgress.value = false
            }
        }
    }

    fun updateTicketRepairCost(ticketId: String, amountTaka: Double) {
        if (amountTaka < 0) return
        viewModelScope.launch(Dispatchers.IO) {
            try {
                _adminActionInProgress.value = true
                ticketRepo.updateTicketFields(ticketId, mapOf("totalCost" to amountTaka, "partsCost" to amountTaka))
                _adminActionMessage.value = "Repair cost set to ৳${amountTaka.toInt()}"
            } catch (e: Exception) {
                _adminActionMessage.value = "Error setting cost: ${e.localizedMessage}"
            } finally {
                _adminActionInProgress.value = false
            }
        }
    }

    fun auditTicketReceipt(ticketId: String, verified: Boolean, note: String = "") {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                _adminActionInProgress.value = true
                val status = if (verified) "verified" else "flagged"
                val u = userDoc.value
                val now = System.currentTimeMillis()
                val updates = mapOf<String, Any?>(
                    "receiptVerificationStatus" to status,
                    "receiptVerifiedByUid" to (u?.uid ?: ""),
                    "receiptVerifiedByName" to (u?.fullName ?: "Admin"),
                    "receiptVerifiedAt" to now,
                    "receiptVerificationNote" to note.trim()
                )
                ticketRepo.updateTicketFields(ticketId, updates)
                _adminActionMessage.value = if (verified) "Receipt Verified!" else "Receipt Flagged for Revision"
            } catch (e: Exception) {
                _adminActionMessage.value = "Error auditing receipt: ${e.localizedMessage}"
            } finally {
                _adminActionInProgress.value = false
            }
        }
    }

    fun toggleFlatMonthlyBillStatus(
        flatNumber: String,
        monthKey: String,
        markPaid: Boolean,
        paymentChannel: String = "Cash"
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                _adminActionInProgress.value = true
                val bId = resolveActiveBuildingId(userDoc.value)
                val u = userDoc.value
                val b = activeBuilding.value
                val monthlyCharge = b?.monthlyServiceCharge ?: 1500.0

                accountingRepo.toggleFlatMonthlyBillStatus(
                    buildingId = bId,
                    flatNumber = flatNumber,
                    monthKey = monthKey,
                    markPaid = markPaid,
                    paymentChannel = paymentChannel,
                    monthlyCharge = monthlyCharge,
                    adminUid = u?.uid ?: "",
                    adminName = u?.fullName ?: "Admin"
                )
                _adminActionMessage.value = if (markPaid) "Flat $flatNumber marked PAID ($paymentChannel)" else "Flat $flatNumber marked DUE"
            } catch (e: Exception) {
                _adminActionMessage.value = "Error updating bill status: ${e.localizedMessage}"
            } finally {
                _adminActionInProgress.value = false
            }
        }
    }

    fun recordCommonFundExpense(
        category: String,
        amountTaka: Double,
        description: String,
        monthKey: String
    ) {
        if (amountTaka <= 0) return
        viewModelScope.launch(Dispatchers.IO) {
            try {
                _adminActionInProgress.value = true
                val bId = resolveActiveBuildingId(userDoc.value)
                val u = userDoc.value
                accountingRepo.recordCommonFundExpense(
                    buildingId = bId,
                    category = category,
                    amountTaka = amountTaka,
                    description = description,
                    monthKey = monthKey,
                    createdByUid = u?.uid ?: ""
                )
                _adminActionMessage.value = "Recorded ৳${amountTaka.toInt()} expense for $category"
            } catch (e: Exception) {
                _adminActionMessage.value = "Error recording expense: ${e.localizedMessage}"
            } finally {
                _adminActionInProgress.value = false
            }
        }
    }

    fun saveBuildingSettingsAndNotice(
        monthlyCharge: Double,
        dueDay: Int,
        bkashNumber: String,
        paymentInstructions: String,
        activeNotice: String
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                _adminActionInProgress.value = true
                val bId = resolveActiveBuildingId(userDoc.value)
                buildingRepo.updateBuildingSettings(
                    buildingId = bId,
                    monthlyServiceCharge = monthlyCharge,
                    paymentDueDay = dueDay,
                    bkashNumber = bkashNumber,
                    paymentInstructions = paymentInstructions
                )
                if (activeNotice.isNotBlank()) {
                    buildingRepo.updateBuildingNotice(bId, activeNotice)
                }
                _adminActionMessage.value = "Building settings and notice updated!"
            } catch (e: Exception) {
                _adminActionMessage.value = "Error saving settings: ${e.localizedMessage}"
            } finally {
                _adminActionInProgress.value = false
            }
        }
    }

    fun shareBuildingSummaryReport(context: Context) {
        val b = activeBuilding.value
        val bName = b?.name ?: "BashaCare Building"
        val tickets = buildingTickets.value
        val openCount = tickets.count { it.status == "open" || it.status == "in_progress" }
        val completedCount = tickets.count { it.status == "completed" }
        val totalCost = tickets.sumOf { it.totalCost }

        val summaryText = """
            🏢 BashaCare Building Summary Report
            ------------------------------------
            Building: $bName (Code: ${b?.apartmentCode ?: "N/A"})
            Open Repairs: $openCount
            Completed Repairs: $completedCount
            Total Repair Costs: ৳${totalCost.toInt()}
            Manager Phone: ${b?.managerPhone.orEmpty().ifBlank { "N/A" }}
            Payment bKash: ${b?.bkashNumber.orEmpty().ifBlank { "N/A" }}

            Exported via BashaCare Admin Systems.
        """.trimIndent()

        ShareHelper.shareText(context, summaryText, "Share Building Summary Report")
    }
}

enum class AdminSubScreen { None, ResidentsDirectory, BuildingSettings }
