package com.imono.bashacare.ui.screens

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.speech.RecognizerIntent
import android.widget.Toast
import com.imono.bashacare.ui.components.PhotoSourceSheet
import com.imono.bashacare.ui.components.TicketPhotoStrip
import com.imono.bashacare.ui.components.PhotoLightboxDialog
import com.imono.bashacare.ui.components.DisplayPhoto
import com.imono.bashacare.ui.components.DualGateClosurePanel
import com.imono.bashacare.ui.components.ReceiptAuditCard
import com.imono.bashacare.ui.components.HealthSummaryCard
import com.imono.bashacare.ui.components.SeniorQuickBar
import com.imono.bashacare.ui.components.VoiceInputButton
import com.imono.bashacare.ui.components.AppBottomBar
import com.imono.bashacare.ui.theme.LocalEasyMode
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import com.imono.bashacare.ui.components.BashaCarePhotoSection
import com.imono.bashacare.ui.components.DisplayPhotoItem
import com.imono.bashacare.util.rememberBashaCareMediaLaunchers
import com.imono.bashacare.ui.components.AppNavigationDrawer
import kotlinx.coroutines.launch
import com.imono.bashacare.ui.theme.StatusCompletedText
import com.imono.bashacare.ui.theme.StatusOpenContainer
import com.imono.bashacare.ui.theme.StatusOpenText
import com.imono.bashacare.ui.theme.StatusPendingContainer
import com.imono.bashacare.ui.theme.StatusPendingText
import com.imono.bashacare.util.PhoneValidation
import com.imono.bashacare.util.rememberSpeechHelper
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.foundation.background
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CloudUpload
import androidx.compose.material.icons.rounded.Notifications
import androidx.activity.result.PickVisualMediaRequest
import com.imono.bashacare.util.MediaPickerHelper
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AddTask
import androidx.compose.material.icons.automirrored.filled.Announcement
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.automirrored.filled.HelpOutline
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ConfirmationNumber
import androidx.compose.material.icons.filled.Construction
import androidx.compose.material.icons.filled.GroupAdd
import androidx.compose.material.icons.filled.HelpOutline
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.rounded.Build
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.local.MistriBookStore
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.repository.ExistingInviteUser
import com.imono.bashacare.data.repository.InviteResult
import com.imono.bashacare.ui.components.ContactsBottomSheet
import com.imono.bashacare.ui.components.EmptyStateCard
import com.imono.bashacare.ui.components.AdminOverrideCloseDialog
import com.imono.bashacare.ui.components.EstimateOverrideDialog
import com.imono.bashacare.ui.components.HomeHeaderCard
import com.imono.bashacare.ui.components.InviteMemberDialog
import com.imono.bashacare.ui.components.QuickGuideDialog
import com.imono.bashacare.ui.components.RepairProgressTracker
import com.imono.bashacare.ui.components.SubScreenTopBar
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.ColorDanger
import com.imono.bashacare.ui.theme.ColorSuccess
import com.imono.bashacare.ui.theme.ColorWarning
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.theme.StatusCompletedContainer
import com.imono.bashacare.ui.theme.StatusCompletedText
import com.imono.bashacare.ui.theme.StatusOpenContainer
import com.imono.bashacare.ui.theme.StatusOpenText
import com.imono.bashacare.ui.theme.StatusPendingContainer
import com.imono.bashacare.ui.theme.StatusPendingText
import com.imono.bashacare.ui.theme.StatusRejectedContainer
import com.imono.bashacare.ui.theme.StatusRejectedText
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.util.FormatUtils
import com.imono.bashacare.util.ReceiptPdfHelper
import com.imono.bashacare.util.formatTaka
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun ManagerTileHubScreen(
    viewModel: MainViewModel,
    onNavigateToManagerRepairs: () -> Unit,
    onNavigateToMemberRequests: () -> Unit,
    onNavigateToNotices: () -> Unit,
    onNavigateToLogProxyJob: () -> Unit,
    onNavigateToBillsLedger: () -> Unit = {},
    onNavigateToBilling: () -> Unit = {},
    onNavigateToOperations: () -> Unit = {},
    onNavigateToSettings: () -> Unit = {},
    onNavigateToFeedback: () -> Unit = {},
    onNavigateToTab: ((Int) -> Unit)? = null
) {
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val tickets by viewModel.buildingTickets.collectAsState()
    val pendingMembers by viewModel.pendingMembers.collectAsState()
    val notices by viewModel.buildingNotices.collectAsState()
    val readNoticeIds by viewModel.readNoticeIds.collectAsState()
    val pendingSyncCount by viewModel.pendingSyncCount.collectAsState()
    val roleViewMode by viewModel.roleViewMode.collectAsState()
    val serviceBills by viewModel.serviceBills.collectAsState()

    var showQuickGuideDialog by remember { mutableStateOf(false) }
    var showContactsSheet by remember { mutableStateOf(false) }

    val lang = AppLanguageState.currentLanguage
    val speechHelper = rememberSpeechHelper(lang)
    val haptic = LocalHapticFeedback.current

    val pendingTrxCount = remember(serviceBills) { serviceBills.count { it.status == "submitted" } }

    val openRepairBadgeCount = remember(tickets) {
        tickets.count { it.status == "open" || it.status == "in_progress" }
    }
    val approvalBadgeCount = remember(tickets) {
        tickets.count { it.status == "awaiting_approval" || it.status == "awaiting_verification" }
    }
    val pendingMemberBadgeCount = remember(pendingMembers) { pendingMembers.size }
    val unreadNoticeCount = remember(notices, readNoticeIds) { notices.count { it.id !in readNoticeIds } }

    val lockedSpend = remember(tickets) {
        tickets.filter { it.isLocked || it.status == "completed" }.sumOf { it.totalCost }
    }

    val managerPettyCashDueSum = remember(tickets) {
        tickets.filter { (it.isLocked || it.status == "completed") && it.paidFrom == "petty_cash" }.sumOf { it.pettyCashCost }
    }

    val latestTicket = remember(tickets) { tickets.maxByOrNull { it.createdAt } }
    val latestNotice = remember(notices) { notices.maxByOrNull { it.createdAt } }

    val awaitingVerificationCount = remember(tickets) {
        tickets.count { it.status == "awaiting_verification" }
    }

    val unverifiedReceiptCount = remember(serviceBills) { serviceBills.count { it.status == "submitted" } }
    val summaryText = remember(openRepairBadgeCount, unverifiedReceiptCount, pendingSyncCount, latestNotice, lang) {
        if (lang == Language.BN) {
            var text = "ব্যবস্থাপক সারসংক্ষেপ: আপনার $openRepairBadgeCount টি খোলা টিকিট, $unverifiedReceiptCount টি রসিদ যাচাই বাকি, এবং $pendingSyncCount টি অফলাইন সিঙ্ক অপেক্ষমাণ। "
            if (latestNotice != null) {
                text += "সর্বশেষ নোটিশ: ${latestNotice.title}।"
            }
            text
        } else {
            var text = "Manager summary: You have $openRepairBadgeCount open tickets, $unverifiedReceiptCount unverified receipts, and $pendingSyncCount pending offline sync items. "
            if (latestNotice != null) {
                text += "Latest notice: ${latestNotice.title}."
            }
            text
        }
    }

    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val darkTheme by viewModel.darkTheme.collectAsState()

    AppNavigationDrawer(
        drawerState = drawerState,
        viewModel = viewModel,
        user = user,
        building = activeBuilding,
        isManager = true,
        openRepairsCount = openRepairBadgeCount + approvalBadgeCount,
        pendingMembersCount = pendingMemberBadgeCount,
        unreadNoticesCount = unreadNoticeCount,
        onNavigateToHome = {},
        onNavigateToRepairs = onNavigateToManagerRepairs,
        onNavigateToBills = onNavigateToBillsLedger,
        onNavigateToNotices = onNavigateToNotices,
        onNavigateToMembers = onNavigateToMemberRequests,
        onNavigateToOperations = onNavigateToOperations,
        onNavigateToContacts = { showContactsSheet = true },
        onNavigateToQuickGuide = { showQuickGuideDialog = true },
        onNavigateToSettings = onNavigateToSettings,
        onNavigateToCreateTicket = onNavigateToLogProxyJob,
        onSignOut = { viewModel.signOut() }
    ) {
        Scaffold(
            topBar = {
                Column(modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface)) {
                    val isNavigating by viewModel.isNavigating.collectAsState()
                    val actionState by viewModel.actionState.collectAsState()
                    val isLoading = isNavigating || actionState != null

                    HomeHeaderCard(
                        user = user,
                        activeBuilding = activeBuilding,
                        roleViewMode = roleViewMode,
                        darkTheme = darkTheme,
                        isLoading = isLoading,
                        onSwitchBuilding = { buildingId -> viewModel.setActiveBuilding(buildingId) },
                        onMenuClick = { scope.launch { drawerState.open() } },
                        onReadSummaryClick = { speechHelper.speak("manager_summary", summaryText, lang) },
                        onDarkThemeToggle = { viewModel.setDarkTheme(!darkTheme) }
                    )

                    // Top Bar Extension: Dedicated Dynamic Sync Status Pill
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 6.dp),
                        horizontalArrangement = Arrangement.Start,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        // Dynamic Sync Status Pill
                        val isSynced = pendingSyncCount == 0
                        Surface(
                            shape = RoundedCornerShape(20.dp),
                            color = if (isSynced) ColorSuccess.copy(alpha = 0.14f) else ColorWarning.copy(alpha = 0.14f),
                            border = BorderStroke(1.dp, if (isSynced) ColorSuccess else ColorWarning)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = if (isSynced) Icons.Default.CheckCircle else Icons.Default.CloudUpload,
                                    contentDescription = null,
                                    tint = if (isSynced) ColorSuccess else ColorWarning,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = if (isSynced) Strings.statusSaved(lang) else Strings.statusPendingSync(pendingSyncCount, lang),
                                    style = TextStyle(
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (isSynced) ColorSuccess else ColorWarning
                                    )
                                )
                            }
                        }
                    }
                    HorizontalDivider(color = MaterialTheme.colorScheme.outline, thickness = 1.5.dp)
                }
            },
        bottomBar = {
            AppBottomBar(
                selectedTab = 0,
                onTabSelected = { tab ->
                    if (tab != 0) onNavigateToTab?.invoke(tab)
                },
                pendingCount = openRepairBadgeCount + approvalBadgeCount,
                isManager = true
            )
        },
        containerColor = MaterialTheme.colorScheme.background
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            val textScaleLevel by viewModel.textScaleLevel.collectAsState()
            val easyModeEnabled by viewModel.easyModeEnabled.collectAsState()
            val unverifiedReceiptCount = remember(serviceBills) { serviceBills.count { it.status == "submitted" } }

            // Senior Controls Quick Bar
            SeniorQuickBar(
                currentScale = textScaleLevel,
                onScaleChange = { viewModel.setTextScaleLevel(it) },
                easyModeEnabled = easyModeEnabled,
                onEasyModeToggle = { viewModel.setEasyModeEnabled(it) }
            )

            // 1-Tap "Read My Summary" Button
            val isSpeakingSummary = speechHelper.currentlySpeakingId == "manager_summary"
            val summaryText = remember(openRepairBadgeCount, unverifiedReceiptCount, pendingSyncCount, latestNotice, lang) {
                if (lang == Language.BN) {
                    var text = "ব্যবস্থাপক সারসংক্ষেপ: আপনার $openRepairBadgeCount টি খোলা টিকিট, $unverifiedReceiptCount টি রসিদ যাচাই বাকি, এবং $pendingSyncCount টি অফলাইন সিঙ্ক অপেক্ষমাণ। "
                    if (latestNotice != null) {
                        text += "সর্বশেষ নোটিশ: ${latestNotice.title}।"
                    }
                    text
                } else {
                    var text = "Manager summary: You have $openRepairBadgeCount open tickets, $unverifiedReceiptCount unverified receipts, and $pendingSyncCount pending offline sync items. "
                    if (latestNotice != null) {
                        text += "Latest notice: ${latestNotice.title}."
                    }
                    text
                }
            }

            Button(
                onClick = {
                    speechHelper.speak("manager_summary", summaryText, lang)
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = if (LocalEasyMode.current) 56.dp else 48.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (isSpeakingSummary) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primaryContainer,
                    contentColor = if (isSpeakingSummary) MaterialTheme.colorScheme.onError else MaterialTheme.colorScheme.onPrimaryContainer
                )
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center
                ) {
                    Icon(
                        imageVector = if (isSpeakingSummary) Icons.Default.Stop else Icons.AutoMirrored.Filled.VolumeUp,
                        contentDescription = null,
                        modifier = Modifier.size(22.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (isSpeakingSummary)
                            (if (lang == Language.EN) "Stop Reading" else "পড়া বন্ধ করুন")
                        else
                            (if (lang == Language.EN) "Read My Summary" else "সারসংক্ষেপ শুনুন"),
                        style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold)
                    )
                }
            }

            // Apple Health Summary Card 1: Dues & Accounting Summary
            HealthSummaryCard(
                icon = Icons.Rounded.AccountBalanceWallet,
                categoryLabel = if (lang == Language.EN) "Petty Cash & Dues Summary" else "পেটি ক্যাশ ও বকেয়া হিসাব",
                metricText = FormatUtils.formatTaka(managerPettyCashDueSum, lang),
                statusText = if (managerPettyCashDueSum > 0) (if (lang == Language.EN) "Claim Due" else "দাবি বাকি") else (if (lang == Language.EN) "Balanced" else "সমতা"),
                statusContainerColor = if (managerPettyCashDueSum > 0) StatusPendingContainer else StatusCompletedContainer,
                statusTextColor = if (managerPettyCashDueSum > 0) StatusPendingText else StatusCompletedText,
                actionButtonText = if (lang == Language.EN) "Open Bills & Ledger" else "বিল ও খাতা দেখুন",
                onActionClick = onNavigateToBillsLedger
            )

            // Apple Health Summary Card 2: Pending Action Card (Open Tickets, Offline Sync, Unverified Receipts)
            val pendingActionStatusText = when {
                openRepairBadgeCount > 0 || unverifiedReceiptCount > 0 -> if (lang == Language.EN) "Action Needed" else "পদক্ষেপ প্রয়োজন"
                else -> if (lang == Language.EN) "All Clear" else "সব ঠিক আছে"
            }
            val pendingActionContainer = if (openRepairBadgeCount > 0 || unverifiedReceiptCount > 0) StatusPendingContainer else StatusCompletedContainer
            val pendingActionColor = if (openRepairBadgeCount > 0 || unverifiedReceiptCount > 0) StatusPendingText else StatusCompletedText

            HealthSummaryCard(
                icon = Icons.Default.Build,
                categoryLabel = if (lang == Language.EN) "Pending Action Items" else "অপেক্ষমাণ কাজ",
                metricText = "${FormatUtils.toLocaleDigits(openRepairBadgeCount, lang)} ${if (lang == Language.EN) "Open Tickets" else "টি টিকিট"}",
                statusText = pendingActionStatusText,
                statusContainerColor = pendingActionContainer,
                statusTextColor = pendingActionColor,
                actionButtonText = if (lang == Language.EN) "Manage Repairs & Sync" else "মেরামত ও সিঙ্ক নিয়ন্ত্রণ",
                onActionClick = onNavigateToManagerRepairs
            )

            // Apple Health Summary Card 3: Latest Building Notice Card
            val isNoticeSpeaking = latestNotice != null && speechHelper.currentlySpeakingId == "notice_${latestNotice.id}"
            HealthSummaryCard(
                icon = Icons.Rounded.Notifications,
                categoryLabel = if (lang == Language.EN) "Latest Notice" else "সর্বশেষ নোটিশ",
                metricText = latestNotice?.title ?: (if (lang == Language.EN) "No Recent Notices" else "কোনো নতুন নোটিশ নেই"),
                statusText = if (latestNotice != null) (if (lang == Language.EN) "Notice" else "নোটিশ") else null,
                statusContainerColor = StatusOpenContainer,
                statusTextColor = StatusOpenText
            ) {
                if (latestNotice != null) {
                    Text(
                        text = latestNotice.body,
                        style = MaterialTheme.typography.bodyMedium.copy(color = MaterialTheme.colorScheme.onSurfaceVariant),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedButton(
                        onClick = {
                            speechHelper.speak("notice_${latestNotice.id}", "${latestNotice.title}. ${latestNotice.body}", lang)
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = if (isNoticeSpeaking) Icons.Default.Stop else Icons.AutoMirrored.Filled.VolumeUp,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (isNoticeSpeaking)
                                (if (lang == Language.EN) "Stop Notice Audio" else "নোটিশ পড়া বন্ধ করুন")
                            else
                                (if (lang == Language.EN) "Listen" else "শুনুন"),
                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        )
                    }
                }
            }

            // Apple Health Summary Card 4: Primary Action Card
            Button(
                onClick = onNavigateToLogProxyJob,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.primary,
                    contentColor = Color.White
                )
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(24.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = Strings.logBuildingIssue(lang),
                        style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold)
                    )
                }
            }
            // 1. Building Snapshot Card (4-Column Metrics for Manager)
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (lang == Language.EN) "Building Snapshot" else "ভবন সারসংক্ষেপ",
                            style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                        Surface(
                            shape = CircleShape,
                            color = if (pendingSyncCount == 0) ColorSuccess.copy(alpha = 0.12f) else ColorWarning.copy(alpha = 0.12f)
                        ) {
                            Text(
                                text = if (pendingSyncCount == 0)
                                    (if (lang == Language.EN) "● Online" else "● অনলাইন")
                                else
                                    (if (lang == Language.EN) "● Offline • ${FormatUtils.toLocaleDigits(pendingSyncCount, lang)} Pending" else "● অফলাইন • ${FormatUtils.toLocaleDigits(pendingSyncCount, lang)} বাকি"),
                                style = TextStyle(
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (pendingSyncCount == 0) ColorSuccess else ColorWarning
                                ),
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))
                    HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                    Spacer(modifier = Modifier.height(10.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (lang == Language.EN) "Open" else "খোলা",
                                style = TextStyle(fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = FormatUtils.toLocaleDigits(openRepairBadgeCount, lang),
                                style = TextStyle(
                                    fontSize = 18.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    color = PrimaryBlue
                                )
                            )
                        }

                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (lang == Language.EN) "Approval" else "অনুমোদন",
                                style = TextStyle(fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = FormatUtils.toLocaleDigits(approvalBadgeCount, lang),
                                style = TextStyle(
                                    fontSize = 18.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    color = ColorWarning
                                )
                            )
                        }

                        // Feature 4: Petty Cash Due KPI Metric
                        Column(modifier = Modifier.weight(1.1f)) {
                            Text(
                                text = if (lang == Language.EN) "Petty Cash Due" else "পেটি ক্যাশ পাওনা",
                                style = TextStyle(fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = FormatUtils.formatTaka(managerPettyCashDueSum, lang),
                                style = TextStyle(
                                    fontSize = 18.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    color = ColorWarning
                                ),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }

                        Column(
                            modifier = Modifier
                                .weight(1.2f)
                                .clickable { onNavigateToBillsLedger() }
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = if (lang == Language.EN) "Locked Spend" else "পরিশোধিত বিল",
                                    style = TextStyle(fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Spacer(modifier = Modifier.width(2.dp))
                                Icon(Icons.Default.ChevronRight, contentDescription = "Ledger", tint = PrimaryBlue, modifier = Modifier.size(12.dp))
                            }
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = FormatUtils.formatTaka(lockedSpend, lang),
                                style = TextStyle(
                                    fontSize = 18.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    color = ColorSuccess
                                ),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }

            // 2. Manager Operational Banner
            if (pendingMembers.isNotEmpty() || awaitingVerificationCount > 0) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(2.dp, ColorWarning),
                    shape = RoundedCornerShape(16.dp),
                    elevation = CardDefaults.cardElevation(defaultElevation = 4.dp)
                ) {
                    Column(modifier = Modifier.padding(18.dp)) {
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = ColorWarning.copy(alpha = 0.15f)
                        ) {
                            Text(
                                text = if (lang == Language.EN) "OPERATIONAL ACTION NEEDED" else "জরুরি ব্যবস্থাপনা প্রয়োজন",
                                style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.ExtraBold, color = ColorWarning),
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                            )
                        }

                        Spacer(modifier = Modifier.height(10.dp))

                        if (pendingMembers.isNotEmpty()) {
                            Text(
                                text = if (lang == Language.EN)
                                    "${FormatUtils.toLocaleDigits(pendingMembers.size, lang)} resident join request(s) pending approval."
                                else
                                    "${FormatUtils.toLocaleDigits(pendingMembers.size, lang)} টি বাসিন্দার আবেদন আপনার অনুমোদনের অপেক্ষায় আছে।",
                                style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                            )
                            Spacer(modifier = Modifier.height(12.dp))
                            Button(
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    onNavigateToMemberRequests()
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 56.dp),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                            ) {
                                Icon(Icons.Default.GroupAdd, contentDescription = null, tint = Color.White)
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = if (lang == Language.EN) "Review Join Requests" else "আবেদনসমূহ যাচাই করুন",
                                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                )
                            }
                        }

                        if (awaitingVerificationCount > 0) {
                            if (pendingMembers.isNotEmpty()) {
                                Spacer(modifier = Modifier.height(12.dp))
                                HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                                Spacer(modifier = Modifier.height(12.dp))
                            }

                            Text(
                                text = if (lang == Language.EN)
                                    "${FormatUtils.toLocaleDigits(awaitingVerificationCount, lang)} ticket(s) ready for resident OTP entry."
                                else
                                    "${FormatUtils.toLocaleDigits(awaitingVerificationCount, lang)} টি কাজের বিল যাচাইয়ের জন্য প্রস্তুত।",
                                style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                            )
                            Spacer(modifier = Modifier.height(12.dp))
                            Button(
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    onNavigateToManagerRepairs()
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 56.dp),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                            ) {
                                Icon(Icons.Default.Build, contentDescription = null, tint = Color.White)
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = if (lang == Language.EN) "Verify & Complete Jobs" else "কাজ সমাপ্তি ও কোড দিন",
                                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                )
                            }
                        }

                        if (pendingTrxCount > 0) {
                            if (pendingMembers.isNotEmpty() || awaitingVerificationCount > 0) {
                                Spacer(modifier = Modifier.height(12.dp))
                                HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                                Spacer(modifier = Modifier.height(12.dp))
                            }

                            Text(
                                text = if (lang == Language.EN)
                                    "${FormatUtils.toLocaleDigits(pendingTrxCount, lang)} Service Charge TrxID(s) waiting verification."
                                else
                                    "${FormatUtils.toLocaleDigits(pendingTrxCount, lang)} টি সার্ভিস চার্জ TrxID যাচাইয়ের অপেক্ষায়।",
                                style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                            )
                            Spacer(modifier = Modifier.height(12.dp))
                            Button(
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    onNavigateToBilling()
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 56.dp),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                            ) {
                                Icon(Icons.Default.CheckCircle, contentDescription = null, tint = Color.White)
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = if (lang == Language.EN) "Verify TrxIDs & Send Receipts" else "TrxID যাচাই ও রসিদ পাঠান",
                                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                )
                            }
                        }
                    }
                }
            }

            // 3. 2×2 Bento Action Grid for Manager
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                BentoHubTile(
                    label = if (lang == Language.EN) "Repairs" else "মেরামত",
                    subtitle = if (lang == Language.EN) "Manage all tickets" else "মেরামত আবেদনসমূহ",
                    icon = Icons.Default.Construction,
                    accentColor = PrimaryBlue,
                    badgeCount = openRepairBadgeCount + approvalBadgeCount,
                    onClick = onNavigateToManagerRepairs,
                    modifier = Modifier.weight(1f)
                )

                BentoHubTile(
                    label = if (lang == Language.EN) "Members" else "সদস্য",
                    subtitle = if (lang == Language.EN) "Approve residents" else "নতুন বাসিন্দা যোগ",
                    icon = Icons.Default.GroupAdd,
                    accentColor = ColorWarning,
                    badgeCount = pendingMemberBadgeCount,
                    onClick = onNavigateToMemberRequests,
                    modifier = Modifier.weight(1f)
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                BentoHubTile(
                    label = if (lang == Language.EN) "Notices" else "নোটিশ",
                    subtitle = if (lang == Language.EN) "Announcements" else "ঘোষণা ও বার্তা দিন",
                    icon = Icons.AutoMirrored.Filled.Announcement,
                    accentColor = ColorSuccess,
                    badgeCount = unreadNoticeCount,
                    onClick = onNavigateToNotices,
                    modifier = Modifier.weight(1f)
                )

                BentoHubTile(
                    label = if (lang == Language.EN) "Call Contacts" else "জরুরি যোগাযোগ",
                    subtitle = if (lang == Language.EN) "Phone & emergency" else "ম্যানেজার ও ভবন হটলাইন",
                    icon = Icons.Default.Call,
                    accentColor = PrimaryBlue,
                    badgeCount = 0,
                    onClick = { showContactsSheet = true },
                    modifier = Modifier.weight(1f)
                )
            }

            val unreadFeedbackCount by viewModel.unreadFeedbackCount.collectAsState()
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                BentoHubTile(
                    label = Strings.feedbackAndChat(lang),
                    subtitle = if (lang == Language.EN) "Resident queries & chat" else "বাসিন্দাদের মতামত ও চ্যাট",
                    icon = Icons.AutoMirrored.Filled.Chat,
                    accentColor = PrimaryBlue,
                    badgeCount = unreadFeedbackCount,
                    onClick = onNavigateToFeedback,
                    modifier = Modifier.weight(1f)
                )

                BentoHubTile(
                    label = if (lang == Language.EN) "Quick Guide" else "ব্যবহার নির্দেশিকা",
                    subtitle = if (lang == Language.EN) "App features guide" else "অ্যাপ ব্যবহারের নিয়ম",
                    icon = Icons.AutoMirrored.Filled.HelpOutline,
                    accentColor = PrimaryBlue,
                    badgeCount = 0,
                    onClick = { showQuickGuideDialog = true },
                    modifier = Modifier.weight(1f)
                )
            }

            // Quick Access Strip for Manager
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Card(
                    modifier = Modifier
                        .weight(1f)
                        .clickable { onNavigateToBilling() },
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = if (lang == Language.EN) "Service Charge" else "সার্ভিস চার্জ",
                                style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold)
                            )
                            if (pendingTrxCount > 0) {
                                Surface(
                                    shape = CircleShape,
                                    color = ColorWarning.copy(alpha = 0.15f)
                                ) {
                                    Text(
                                        text = FormatUtils.toLocaleDigits("$pendingTrxCount Verify", lang),
                                        style = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Bold, color = ColorWarning),
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                    )
                                }
                            }
                        }
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = if (pendingTrxCount > 0) (if (lang == Language.EN) "$pendingTrxCount waiting verification" else "$pendingTrxCount টি যাচাই বাকি") else (if (lang == Language.EN) "Billing Dashboard" else "বিলিং ড্যাশবোর্ড"),
                            style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                    }
                }

                Card(
                    modifier = Modifier
                        .weight(1f)
                        .clickable { onNavigateToOperations() },
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(
                            text = if (lang == Language.EN) "Building Operations" else "ভবন পরিচালনা",
                            style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold)
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = if (lang == Language.EN) "Diesel • Payroll • Schedules" else "ডিজেল • বেতন • সূচি",
                            style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }

            // 4. "Recent Activity" Preview Section
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = if (lang == Language.EN) "Recent Activity" else "সাম্প্রতিক কার্যক্রম",
                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface)
                )

                if (latestTicket == null && latestNotice == null) {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text(
                            text = if (lang == Language.EN) "All caught up — no open repairs" else "সব ঠিক আছে — কোনো উন্মুক্ত কাজ নেই",
                            style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant),
                            modifier = Modifier.padding(14.dp)
                        )
                    }
                } else {
                    latestTicket?.let { ticket ->
                        ManagerTicketCard(
                            ticket = ticket,
                            onEstimateClick = onNavigateToManagerRepairs,
                            onCompleteClick = { onNavigateToManagerRepairs() }
                        )
                    }

                    latestNotice?.let { notice ->
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onNavigateToNotices() },
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.AutoMirrored.Filled.Announcement, contentDescription = null, tint = PrimaryBlue, modifier = Modifier.size(20.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = notice.title,
                                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = notice.body,
                                    style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    if (showContactsSheet) {
        ContactsBottomSheet(
            building = activeBuilding,
            isManagerOrAdmin = true,
            onDismiss = { showContactsSheet = false }
        )
    }

    if (showQuickGuideDialog) {
        QuickGuideDialog(onDismiss = { showQuickGuideDialog = false })
    }
}
}

@Composable
fun ManagerRepairsScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onLogProxyTicketClick: () -> Unit,
    onCompleteJobClick: (String) -> Unit,
    onNavigateToTab: ((Int) -> Unit)? = null
) {
    val tickets by viewModel.buildingTickets.collectAsState()
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    var estimateTicketTarget by remember { mutableStateOf<Ticket?>(null) }

    val lang = AppLanguageState.currentLanguage
    androidx.activity.compose.BackHandler { onNavigateToTab?.invoke(0) }
    val bId = activeBuilding?.buildingId ?: ""
    val callerIsAdmin = user?.memberships?.get(bId)?.isAdminRole() == true

    var selectedStatusFilter by remember { mutableStateOf("All") }

    val statusFilterList = listOf("All", "open", "awaiting_approval", "in_progress", "awaiting_verification", "Unverified Receipts", "completed")

    val statusFilteredTickets = remember(tickets, selectedStatusFilter) {
        when (selectedStatusFilter) {
            "All" -> tickets
            "Unverified Receipts" -> tickets.filter { it.receiptPhotoUrl.isNotBlank() && it.receiptVerificationStatus != "verified" }
            else -> tickets.filter { it.status == selectedStatusFilter }
        }
    }

    val openCount = remember(tickets) {
        tickets.count { it.status == "open" || it.status == "in_progress" }
    }
    val pendingApprovalCount = remember(tickets) {
        tickets.count { it.status == "awaiting_approval" || it.status == "awaiting_verification" }
    }

    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val darkTheme by viewModel.darkTheme.collectAsState()

    AppNavigationDrawer(
        drawerState = drawerState,
        viewModel = viewModel,
        user = user,
        building = activeBuilding,
        isManager = true,
        openRepairsCount = openCount + pendingApprovalCount,
        onNavigateToHome = { onNavigateToTab?.invoke(0) },
        onNavigateToRepairs = {},
        onNavigateToBills = { onNavigateToTab?.invoke(2) },
        onNavigateToNotices = {},
        onNavigateToMembers = {},
        onNavigateToOperations = {},
        onNavigateToContacts = {},
        onNavigateToQuickGuide = {},
        onNavigateToSettings = { onNavigateToTab?.invoke(3) },
        onNavigateToCreateTicket = onLogProxyTicketClick,
        onSignOut = { viewModel.signOut() }
    ) {
        Scaffold(
            topBar = {
                SubScreenTopBar(
                    title = if (lang == Language.EN) "Repairs" else "মেরামত",
                    onMenuClick = { scope.launch { drawerState.open() } },
                    onDarkThemeToggle = { viewModel.setDarkTheme(!darkTheme) },
                    darkTheme = darkTheme
                )
            },
            bottomBar = {
                AppBottomBar(
                    selectedTab = 2,
                    onTabSelected = { tab ->
                        if (tab != 2) onNavigateToTab?.invoke(tab)
                    },
                    pendingCount = openCount + pendingApprovalCount,
                    isManager = true
                )
            },
            containerColor = MaterialTheme.colorScheme.background
        ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Card(
                    modifier = Modifier.weight(1f),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(
                            text = if (lang == Language.EN) "Open Repairs" else "খোলা সমস্যা",
                            style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = FormatUtils.toLocaleDigits(openCount, lang),
                            style = TextStyle(
                                fontSize = 24.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                                color = PrimaryBlue
                            )
                        )
                    }
                }

                Card(
                    modifier = Modifier.weight(1f),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(
                            text = if (lang == Language.EN) "Pending Approval" else "অনুমোদন অপেক্ষা",
                            style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = FormatUtils.toLocaleDigits(pendingApprovalCount, lang),
                            style = TextStyle(
                                fontSize = 24.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            // Single-Tap Status Filter Pills
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(horizontal = 16.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                items(
                    items = statusFilterList,
                    key = { it },
                    contentType = { "status_filter" }
                ) { statusKey ->
                    val isSelected = selectedStatusFilter == statusKey
                    val count = when (statusKey) {
                        "All" -> tickets.size
                        "Unverified Receipts" -> tickets.count { it.receiptPhotoUrl.isNotBlank() && it.receiptVerificationStatus != "verified" }
                        else -> tickets.count { it.status == statusKey }
                    }
                    val label = when (statusKey) {
                        "All" -> if (lang == Language.EN) "All" else "সব"
                        "open" -> if (lang == Language.EN) "Open" else "খোলা"
                        "awaiting_approval" -> if (lang == Language.EN) "Approval" else "অনুমোদন"
                        "in_progress" -> if (lang == Language.EN) "Working" else "চলমান"
                        "awaiting_verification" -> if (lang == Language.EN) "OTP Ready" else "ওটিপি প্রস্তুত"
                        "Unverified Receipts" -> if (lang == Language.EN) "Unverified Receipts" else "যাচাইহীন রসিদ"
                        "completed" -> if (lang == Language.EN) "Locked" else "লকড"
                        else -> statusKey
                    }
                    val displayText = "$label (${FormatUtils.toLocaleDigits(count, lang)})"

                    Surface(
                        onClick = { selectedStatusFilter = statusKey },
                        shape = RoundedCornerShape(12.dp),
                        color = if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.outline),
                        modifier = Modifier.heightIn(min = 40.dp)
                    ) {
                        Box(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = displayText,
                                style = TextStyle(
                                    fontSize = 13.sp,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                    color = if (isSelected) Color.White else MaterialTheme.colorScheme.onSurface
                                )
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            Button(
                onClick = onLogProxyTicketClick,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
            ) {
                Icon(Icons.Default.PersonAdd, contentDescription = null, tint = Color.White)
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = if (lang == Language.EN) "Log Proxy Job" else "নতুন কাজ লিখুন",
                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                )
            }

            Spacer(modifier = Modifier.height(14.dp))

            if (statusFilteredTickets.isEmpty()) {
                EmptyStateCard(
                    icon = Icons.Rounded.Build,
                    title = if (lang == Language.EN) "No Repair Tickets" else "কোনো মেরামতের সমস্যা নেই",
                    subtitle = if (lang == Language.EN)
                        "No open maintenance requests in this apartment"
                    else
                        "আপনার বিল্ডিংয়ে কোনো মেরামতের আবেদন জমা পড়েনি",
                    actionLabel = if (lang == Language.EN) "Log Proxy Job" else "নতুন কাজ লিখুন",
                    onActionClick = onLogProxyTicketClick
                )
            } else {
                LazyColumn(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    items(
                        items = statusFilteredTickets,
                        key = { it.id },
                        contentType = { "ticket" }
                    ) { ticket ->
                        ManagerTicketCard(
                            ticket = ticket,
                            showCommonOtpForAdmin = callerIsAdmin,
                            viewModel = viewModel,
                            buildingId = bId,
                            onEstimateClick = { estimateTicketTarget = ticket },
                            onCompleteClick = { onCompleteJobClick(ticket.id) }
                        )
                    }
                }
            }
        }
    }

    estimateTicketTarget?.let { ticket ->
        EstimateOverrideDialog(
            ticket = ticket,
            viewModel = viewModel,
            onDismiss = { estimateTicketTarget = null }
        )
    }
}
}

@Composable
fun MemberRequestsScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit
) {
    val context = LocalContext.current
    val pendingMembers by viewModel.pendingMembers.collectAsState()
    val userDoc by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val haptic = LocalHapticFeedback.current
    val lang = AppLanguageState.currentLanguage
    val bId = activeBuilding?.buildingId ?: ""
    val callerMembership = userDoc?.memberships?.get(bId)
    val callerIsAdmin = callerMembership?.isAdminRole() == true
    val callerIsPureManager = callerMembership?.isPureManagerRole() == true
    val canInvite = callerIsAdmin || callerIsPureManager

    var showInviteDialog by remember { mutableStateOf(false) }
    var inviteBannerText by remember { mutableStateOf<String?>(null) }

    Scaffold(
        topBar = {
            SubScreenTopBar(
                title = if (lang == Language.EN) "Members" else "সদস্য",
                onBackClick = onBackClick
            )
        },
        containerColor = MaterialTheme.colorScheme.background
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(16.dp)
        ) {
            if (canInvite && bId.isNotEmpty()) {
                Button(
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                        showInviteDialog = true
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 56.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Icon(Icons.Default.PersonAdd, contentDescription = null, tint = Color.White)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (lang == Language.EN) "Invite Member" else "সদস্য আমন্ত্রণ",
                        style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    )
                }
                Spacer(modifier = Modifier.height(12.dp))
            }

            inviteBannerText?.let { bannerMsg ->
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = ColorSuccess.copy(alpha = 0.12f)),
                    border = BorderStroke(1.dp, ColorSuccess),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            modifier = Modifier.weight(1f),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = ColorSuccess)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = bannerMsg,
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = ColorSuccess)
                            )
                        }
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Dismiss",
                            tint = ColorSuccess,
                            modifier = Modifier
                                .size(20.dp)
                                .clickable { inviteBannerText = null }
                        )
                    }
                }
                Spacer(modifier = Modifier.height(12.dp))
            }

            if (pendingMembers.isEmpty()) {
                EmptyStateCard(
                    icon = Icons.Rounded.Groups,
                    title = if (lang == Language.EN) "No Pending Requests" else "কোনো সদস্য আবেদন নেই",
                    subtitle = if (lang == Language.EN)
                        "Share your apartment code to invite residents to join (${activeBuilding?.apartmentCode ?: ""})"
                    else
                        "বাসিন্দাদের ভবনে যুক্ত করতে আপনার অ্যাপার্টমেন্ট কোড শেয়ার করুন (${activeBuilding?.apartmentCode ?: ""})"
                )
            } else {
                LazyColumn(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    items(
                        items = pendingMembers,
                        key = { it.first.uid },
                        contentType = { "pending_member" }
                    ) { (user, membership) ->
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                            shape = RoundedCornerShape(16.dp)
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Text(
                                    text = user.fullName,
                                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = if (lang == Language.EN) "Mobile: ${FormatUtils.toLocaleDigits(user.phone, lang)}" else "মোবাইল: ${FormatUtils.toLocaleDigits(user.phone, lang)}",
                                    style = TextStyle(fontSize = 14.sp, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                )
                                val roleDisplay = when {
                                    membership.isAdminRole() -> if (lang == Language.EN) "Admin" else "অ্যাডমিন"
                                    membership.isPureManagerRole() -> if (lang == Language.EN) "Manager" else "ম্যানেজার"
                                    membership.isOwnerRole() -> Strings.roleOwner()
                                    else -> Strings.roleTenant()
                                }
                                val targetIsResident = membership.isOwnerRole() || (!membership.isAdminRole() && !membership.isPureManagerRole())
                                val canActOnMember = callerIsAdmin || (callerIsPureManager && targetIsResident)

                                Text(
                                    text = if (lang == Language.EN) "Flat: ${FormatUtils.toLocaleDigits(membership.flatId, lang)} | Role: $roleDisplay" else "ফ্ল্যাট: ${FormatUtils.toLocaleDigits(membership.flatId, lang)} | ভূমিকা: $roleDisplay",
                                    style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Medium, color = PrimaryBlue)
                                )
                                Spacer(modifier = Modifier.height(14.dp))
                                if (canActOnMember) {
                                    Column(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Button(
                                            onClick = {
                                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                                viewModel.approveMember(user.uid)
                                            },
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .heightIn(min = 56.dp),
                                            shape = RoundedCornerShape(12.dp),
                                            colors = ButtonDefaults.buttonColors(containerColor = ColorSuccess)
                                        ) {
                                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = Color.White)
                                            Spacer(modifier = Modifier.width(6.dp))
                                            Text(Strings.approveMember(), style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White), maxLines = 1, softWrap = false)
                                        }
                                        OutlinedButton(
                                            onClick = {
                                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                                viewModel.rejectMember(user.uid)
                                            },
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .heightIn(min = 56.dp),
                                            shape = RoundedCornerShape(12.dp),
                                            border = BorderStroke(1.dp, ColorDanger),
                                            colors = ButtonDefaults.outlinedButtonColors(contentColor = ColorDanger)
                                        ) {
                                            Icon(Icons.Default.Close, contentDescription = null, tint = ColorDanger)
                                            Spacer(modifier = Modifier.width(6.dp))
                                            Text(Strings.rejectMember(), style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = ColorDanger), maxLines = 1, softWrap = false)
                                        }
                                    }
                                } else {
                                    Text(
                                        text = if (lang == Language.EN)
                                            "Building Admin approval is required for Admin/Manager requests."
                                        else
                                            "অ্যাডমিন বা ম্যানেজার আবেদনের জন্য বিল্ডিং অ্যাডমিনের অনুমোদন প্রয়োজন।",
                                        style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showInviteDialog && bId.isNotEmpty()) {
        InviteMemberDialog(
            buildingId = bId,
            callerIsAdmin = callerIsAdmin,
            viewModel = viewModel,
            onDismiss = { showInviteDialog = false },
            onSuccess = { msg ->
                showInviteDialog = false
                inviteBannerText = msg
                Toast.makeText(context, msg, Toast.LENGTH_LONG).show()
            }
        )
    }
}

@Composable
fun ManagerTicketCard(
    ticket: Ticket,
    showCommonOtpForAdmin: Boolean = false,
    viewModel: MainViewModel? = null,
    buildingId: String = "",
    onEstimateClick: () -> Unit,
    onCompleteClick: () -> Unit,
    onCardClick: () -> Unit = onCompleteClick
) {
    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
    val dateFormat = remember { SimpleDateFormat("dd MMM, hh:mm a", Locale.getDefault()) }
    val formattedDateRaw = remember(ticket.createdAt) { dateFormat.format(Date(ticket.createdAt)) }
    val formattedDate = remember(formattedDateRaw, lang) { FormatUtils.toLocaleDigits(formattedDateRaw, lang) }

    val (statusBg, statusText) = when (ticket.status) {
        "completed" -> StatusCompletedContainer to StatusCompletedText
        "awaiting_approval", "awaiting_verification" -> StatusPendingContainer to StatusPendingText
        "rejected" -> StatusRejectedContainer to StatusRejectedText
        else -> StatusOpenContainer to StatusOpenText
    }

    val flatLabel = if (lang == Language.EN) "Flat ${FormatUtils.toLocaleDigits(ticket.flatId, lang)}" else "ফ্ল্যাট ${FormatUtils.toLocaleDigits(ticket.flatId, lang)}"

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onCardClick() },
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (ticket.flatId.isNotBlank()) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = PrimaryBlue.copy(alpha = 0.12f)
                    ) {
                        Text(
                            text = flatLabel,
                            style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue),
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                } else {
                    Spacer(modifier = Modifier.width(1.dp))
                }

                AssistChip(
                    onClick = {},
                    label = {
                        Text(
                            text = Strings.statusLabel(ticket.status),
                            style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = statusText)
                        )
                    },
                    colors = AssistChipDefaults.assistChipColors(containerColor = statusBg)
                )
            }

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = ticket.title,
                style = TextStyle(fontSize = 17.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )

            Spacer(modifier = Modifier.height(8.dp))

            RepairProgressTracker(
                status = ticket.status,
                isLocked = ticket.isLocked,
                isEmergencyOverride = ticket.isEmergencyOverride,
                lang = lang
            )

            Spacer(modifier = Modifier.height(8.dp))

            Text(
                text = "${ticket.category} • Slot: ${ticket.preferredSlot} • $formattedDate",
                style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            )

            if (ticket.description.isNotBlank()) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = ticket.description,
                    style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurface),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }

            if (ticket.isEmergencyOverride) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = if (lang == Language.EN) "Emergency: ${ticket.emergencyReason}" else "জরুরি অবস্থা: ${ticket.emergencyReason}",
                    style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = ColorDanger)
                )
            }

            if (ticket.vendorName.isNotBlank() || ticket.totalCost > 0) {
                Spacer(modifier = Modifier.height(8.dp))
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = MaterialTheme.colorScheme.background,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (lang == Language.EN) (if (ticket.vendorName.isNotBlank()) "Vendor: ${ticket.vendorName}" else "Estimated Cost") else (if (ticket.vendorName.isNotBlank()) "ভেন্ডর: ${ticket.vendorName}" else "আনুমানিক খরচ"),
                            style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                        Text(
                            text = FormatUtils.formatTaka(ticket.totalCost, lang),
                            style = TextStyle(
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                                color = PrimaryBlue
                            )
                        )
                    }
                }
            }

            val isCommonTicket = ticket.scope == "common" || ticket.flatId.equals("Common", ignoreCase = true)
            if (showCommonOtpForAdmin && isCommonTicket && !ticket.isLocked &&
                (ticket.status == "open" || ticket.status == "in_progress" || ticket.status == "awaiting_verification")
            ) {
                var managerFetchedOtp by remember { mutableStateOf<String?>(null) }
                var isFetchingOtp by remember { mutableStateOf(false) }

                Spacer(modifier = Modifier.height(8.dp))
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = PrimaryBlue.copy(alpha = 0.12f),
                    border = BorderStroke(1.dp, PrimaryBlue),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (lang == Language.EN) "Common Area OTP (Admin):" else "কমন এরিয়া কোড (অ্যাডমিন):",
                            style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                        )
                        if (!managerFetchedOtp.isNullOrBlank()) {
                            Text(
                                text = FormatUtils.toLocaleDigits(managerFetchedOtp!!, lang),
                                style = TextStyle(
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    color = PrimaryBlue
                                )
                            )
                        } else {
                            OutlinedButton(
                                onClick = {
                                    if (!isFetchingOtp && viewModel != null && buildingId.isNotBlank()) {
                                        isFetchingOtp = true
                                        viewModel.fetchTicketOtp(buildingId, ticket.id) { fetched ->
                                            isFetchingOtp = false
                                            if (!fetched.isNullOrBlank()) managerFetchedOtp = fetched
                                        }
                                    }
                                },
                                modifier = Modifier.height(32.dp),
                                enabled = !isFetchingOtp,
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp)
                            ) {
                                Text(
                                    text = if (isFetchingOtp) "..." else (if (lang == Language.EN) "View Code" else "কোড দেখুন"),
                                    style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                )
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = onCardClick,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 44.dp),
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, PrimaryBlue),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = PrimaryBlue)
                ) {
                    Text(
                        text = if (lang == Language.EN) "View Details & Photos →" else "বিস্তারিত ও ছবি দেখুন →",
                        style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold),
                        maxLines = 1,
                        softWrap = false
                    )
                }

                if (ticket.status == "open" && !ticket.isLocked) {
                    Button(
                        onClick = onEstimateClick,
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 56.dp),
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                    ) {
                        Text(
                            text = Strings.submitEstimateTitle(),
                            style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold),
                            maxLines = 1,
                            softWrap = false
                        )
                    }
                }

                if (ticket.status == "in_progress" || ticket.status == "open" || ticket.status == "awaiting_verification" || ticket.isLocked) {
                    Button(
                        onClick = onCompleteClick,
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 56.dp),
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = if (ticket.isLocked) ColorSuccess else PrimaryBlue)
                    ) {
                        Icon(if (ticket.isLocked) Icons.Default.Lock else Icons.Default.Build, contentDescription = null, tint = Color.White)
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (ticket.isLocked) Strings.billLockedMessage() else Strings.completeJobTitle(),
                            style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Color.White),
                            maxLines = 1,
                            softWrap = false
                        )
                    }
                }

                // 1-Tap Call Mistri Action Row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    if (ticket.vendorPhone.isNotBlank()) {
                        OutlinedButton(
                            onClick = {
                                try {
                                    val clean = ticket.vendorPhone.filter { it.isDigit() || it == '+' }
                                    val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$clean"))
                                    context.startActivity(intent)
                                } catch (_: Exception) {}
                            },
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 44.dp),
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, PrimaryBlue),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = PrimaryBlue)
                        ) {
                            Icon(Icons.Default.Call, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = if (lang == Language.EN) "Call Mistri" else "মিস্ত্রিকে কল",
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            )
                        }
                    }

                    OutlinedButton(
                        onClick = {
                            try {
                                val sendIntent = Intent().apply {
                                    action = Intent.ACTION_SEND
                                    putExtra(
                                        Intent.EXTRA_TEXT,
                                        "Ticket Details: ${ticket.title}\nFlat: ${ticket.flatId}\nStatus: ${ticket.status}\nCost: ${FormatUtils.formatTaka(ticket.totalCost, lang)}"
                                    )
                                    type = "text/plain"
                                }
                                context.startActivity(Intent.createChooser(sendIntent, "Share Ticket"))
                            } catch (_: Exception) {}
                        },
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 44.dp),
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.onSurface)
                    ) {
                        Icon(Icons.Default.Share, contentDescription = "Share", tint = MaterialTheme.colorScheme.onSurface, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = if (lang == Language.EN) "Share" else "শেয়ার",
                            style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Medium),
                            maxLines = 1,
                            softWrap = false
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun LogProxyTicketScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onTicketCreated: (String) -> Unit
) {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    val lang = AppLanguageState.currentLanguage
    val activeBuilding by viewModel.activeBuilding.collectAsState()

    var flatId by remember { mutableStateOf("") }
    var title by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("Plumbing") }
    var scope by remember { mutableStateOf("flat") }
    var isInterFlat by remember { mutableStateOf(false) }
    var preferredSlot by remember { mutableStateOf("9AM-12PM") }
    var selectedChipId by remember { mutableStateOf<String?>(null) }
    var localError by remember { mutableStateOf<String?>(null) }
    val snackbarHostState = remember { SnackbarHostState() }

    val categories = listOf(
        "Plumbing" to Strings.catPlumbing(lang),
        "Electrical" to Strings.catElectrical(lang),
        "Lift/Generator" to Strings.catLiftGenerator(lang),
        "Civil" to Strings.catCivil(lang)
    )
    val slots = listOf(
        "9AM-12PM" to Strings.slotMorning(lang),
        "12PM-5PM" to Strings.slotAfternoon(lang),
        "5PM-9PM" to Strings.slotEvening(lang)
    )
    var categoryExpanded by remember { mutableStateOf(false) }
    var slotExpanded by remember { mutableStateOf(false) }

    val savedMistris = remember(activeBuilding) {
        MistriBookStore.getSavedMistris(context, activeBuilding?.buildingId ?: "")
    }

    val speechLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == android.app.Activity.RESULT_OK) {
            val spokenText = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
            if (!spokenText.isNullOrBlank()) {
                description = if (description.isBlank()) spokenText else "$description\n$spokenText"
                if (title.isBlank()) {
                    title = spokenText.split(" ").take(6).joinToString(" ")
                }
            }
        }
    }

    fun launchSpeechInput() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, if (lang == Language.BN) "bn-BD" else "en-US")
            putExtra(RecognizerIntent.EXTRA_PROMPT, if (lang == Language.BN) "সমস্যা বলুন..." else "Speak problem...")
        }
        try {
            speechLauncher.launch(intent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(context, if (lang == Language.BN) "স্পিচ ইনপুট উপলব্ধ নেই" else "Speech recognition not available", Toast.LENGTH_SHORT).show()
        }
    }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    LaunchedEffect(errorState) {
        val msg = errorState
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
        }
    }
    LaunchedEffect(localError) {
        val msg = localError
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
        }
    }

    Scaffold(
        topBar = {
            SubScreenTopBar(
                title = Strings.logProxyTicket(),
                onBackClick = onBackClick
            )
        },
        snackbarHost = { SnackbarHost(snackbarHostState) },
        containerColor = MaterialTheme.colorScheme.background
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .navigationBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(20.dp)
        ) {
            Text(
                text = if (lang == Language.EN) "1-Tap Common Issues (Dhaka Flats)" else "এক ট্যাকে সাধারণ সমস্যা নির্বাচন করুন",
                style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )
            Spacer(modifier = Modifier.height(8.dp))

            FlowRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                dhakaChips.forEach { chip ->
                    val chipTitle = if (lang == Language.EN) chip.titleEn else chip.titleBn
                    val isSelected = selectedChipId == chip.id

                    Surface(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            val prevChip = dhakaChips.find { it.id == selectedChipId }
                            val prevTitle = prevChip?.let { if (lang == Language.EN) it.titleEn else it.titleBn }
                            selectedChipId = chip.id
                            title = chipTitle
                            category = chip.category
                            scope = chip.scope
                            localError = null
                            if (chip.scope == "common") {
                                isInterFlat = false
                                flatId = "COMMON"
                            } else if (flatId == "COMMON") {
                                flatId = ""
                            }
                            if (description.isBlank() || (prevTitle != null && description.trim() == prevTitle)) {
                                description = chipTitle
                            }
                        },
                        shape = RoundedCornerShape(12.dp),
                        color = if (isSelected) PrimaryBlue.copy(alpha = 0.15f) else MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.outline),
                        modifier = Modifier.heightIn(min = 48.dp)
                    ) {
                        Box(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = chipTitle,
                                style = TextStyle(
                                    fontSize = 14.sp,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                    color = if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.onSurface
                                )
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(18.dp))
            HorizontalDivider(color = MaterialTheme.colorScheme.outline)
            Spacer(modifier = Modifier.height(18.dp))

            if (scope == "flat") {
                OutlinedTextField(
                    value = flatId,
                    onValueChange = {
                        flatId = it
                        localError = null
                    },
                    label = { Text(Strings.flatNumber()) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(12.dp))
            }

            Text(text = Strings.scopeLabel(), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.clickable {
                        scope = "flat"
                        localError = null
                        if (flatId == "COMMON") flatId = ""
                    }
                ) {
                    RadioButton(
                        selected = scope == "flat",
                        onClick = {
                            scope = "flat"
                            localError = null
                            if (flatId == "COMMON") flatId = ""
                        }
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(Strings.scopeInsideFlat(), color = MaterialTheme.colorScheme.onSurface)
                }
                Spacer(modifier = Modifier.width(16.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.clickable {
                        scope = "common"
                        isInterFlat = false
                        flatId = "COMMON"
                        localError = null
                    }
                ) {
                    RadioButton(
                        selected = scope == "common",
                        onClick = {
                            scope = "common"
                            isInterFlat = false
                            flatId = "COMMON"
                            localError = null
                        }
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(Strings.scopeCommonArea(), color = MaterialTheme.colorScheme.onSurface)
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            val selectedCategoryLabel = categories.find { it.first == category }?.second ?: category
            ExposedDropdownMenuBox(
                expanded = categoryExpanded,
                onExpandedChange = { categoryExpanded = !categoryExpanded }
            ) {
                OutlinedTextField(
                    value = selectedCategoryLabel,
                    onValueChange = {},
                    readOnly = true,
                    label = { Text(Strings.categoryLabel()) },
                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = categoryExpanded) },
                    modifier = Modifier.menuAnchor(MenuAnchorType.PrimaryNotEditable).fillMaxWidth()
                )
                ExposedDropdownMenu(
                    expanded = categoryExpanded,
                    onDismissRequest = { categoryExpanded = false }
                ) {
                    categories.forEach { (catKey, catLabel) ->
                        DropdownMenuItem(
                            text = { Text(catLabel) },
                            onClick = {
                                category = catKey
                                categoryExpanded = false
                            }
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            val selectedSlotLabel = slots.find { it.first == preferredSlot }?.second ?: preferredSlot
            ExposedDropdownMenuBox(
                expanded = slotExpanded,
                onExpandedChange = { slotExpanded = !slotExpanded }
            ) {
                OutlinedTextField(
                    value = selectedSlotLabel,
                    onValueChange = {},
                    readOnly = true,
                    label = { Text(Strings.preferredSlot()) },
                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = slotExpanded) },
                    modifier = Modifier.menuAnchor(MenuAnchorType.PrimaryNotEditable).fillMaxWidth()
                )
                ExposedDropdownMenu(
                    expanded = slotExpanded,
                    onDismissRequest = { slotExpanded = false }
                ) {
                    slots.forEach { (slotKey, slotLabel) ->
                        DropdownMenuItem(
                            text = { Text(slotLabel) },
                            onClick = {
                                preferredSlot = slotKey
                                slotExpanded = false
                            }
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            Text(
                text = Strings.ticketTitle(),
                style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )
            Spacer(modifier = Modifier.height(4.dp))
            OutlinedTextField(
                value = title,
                onValueChange = { title = it },
                label = { Text(Strings.ticketTitle()) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(14.dp))

            Text(
                text = Strings.ticketDescription(),
                style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )
            Spacer(modifier = Modifier.height(4.dp))

            VoiceInputButton(
                onTextRecognized = { spoken ->
                    description = if (description.isBlank()) spoken else "$description\n$spoken"
                    if (title.isBlank()) {
                        title = spoken.split(" ").take(6).joinToString(" ")
                    }
                },
                modifier = Modifier.padding(vertical = 4.dp)
            )

            Spacer(modifier = Modifier.height(8.dp))

            OutlinedTextField(
                value = description,
                onValueChange = {
                    description = it
                    localError = null
                },
                label = { Text(Strings.ticketDescription()) },
                minLines = 3,
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(20.dp))

            (localError ?: errorState)?.let { err ->
                Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Medium))
                Spacer(modifier = Modifier.height(12.dp))
            }

            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    when {
                        scope == "flat" && flatId.isBlank() -> {
                            localError = if (lang == Language.EN)
                                "Flat number is required for flat tickets."
                            else
                                "ফ্ল্যাট নম্বর লিখুন।"
                        }
                        title.isBlank() || description.isBlank() -> {
                            localError = if (lang == Language.EN)
                                "Please enter both a problem title and description."
                            else
                                "অনুগ্রহ করে সমস্যার শিরোনাম এবং বিবরণ লিখুন।"
                        }
                        else -> {
                            localError = null
                            viewModel.createTicket(
                                targetFlatId = if (scope == "common") "COMMON" else flatId.trim().uppercase(),
                                title = title,
                                description = description,
                                category = category,
                                scope = scope,
                                isInterFlat = isInterFlat,
                                preferredSlot = preferredSlot
                            ) { createdId ->
                                Toast.makeText(context, if (lang == Language.EN) "Proxy Ticket Logged!" else "প্রক্সি টিকেট জমা দেওয়া হয়েছে!", Toast.LENGTH_SHORT).show()
                                onTicketCreated(createdId)
                            }
                        }
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                shape = RoundedCornerShape(12.dp),
                enabled = actionState == null,
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
            ) {
                if (actionState != null) {
                    CircularProgressIndicator(color = Color.White, modifier = Modifier.size(28.dp))
                } else {
                    Text(Strings.submitTicket(), style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White))
                }
            }
            Spacer(modifier = Modifier.height(24.dp))
        }
    }
}

@Composable
fun CompleteJobScreen(
    ticketId: String,
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onCompleteSuccess: () -> Unit
) {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    val lang = AppLanguageState.currentLanguage
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val tickets by viewModel.buildingTickets.collectAsState()
    val ticket = remember(tickets, ticketId) { tickets.find { it.id == ticketId } }

    var vendorName by remember { mutableStateOf(ticket?.vendorName ?: "") }
    var vendorPhone by remember { mutableStateOf(ticket?.vendorPhone ?: "") }
    var partsCostText by remember { mutableStateOf(ticket?.partsCost?.toString() ?: "0.0") }
    var laborCostText by remember { mutableStateOf(ticket?.laborCost?.toString() ?: "0.0") }
    var pettyCashText by remember { mutableStateOf(ticket?.pettyCashCost?.toString() ?: "0.0") }

    var paidFrom by remember { mutableStateOf(ticket?.paidFrom ?: "petty_cash") }
    var chargedTo by remember { mutableStateOf(ticket?.chargedTo ?: "flat") }
    var residentOtp by remember { mutableStateOf("") }
    var pettyCashError by remember { mutableStateOf<String?>(null) }
    var vendorPhoneError by remember { mutableStateOf<String?>(null) }

    val savedMistris = remember(activeBuilding) {
        MistriBookStore.getSavedMistris(context, activeBuilding?.buildingId ?: "")
    }

    val partsCost = partsCostText.toDoubleOrNull() ?: 0.0
    val laborCost = laborCostText.toDoubleOrNull() ?: 0.0
    val pettyCashCost = pettyCashText.toDoubleOrNull() ?: 0.0
    val calculatedTotal = partsCost + laborCost + pettyCashCost

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    val pendingJobs by viewModel.pendingMediaJobs.collectAsState()
    val otpErrors by viewModel.otpErrors.collectAsState()
    val uploadStates by viewModel.ticketUploadStates.collectAsState()
    val userDoc by viewModel.userDoc.collectAsState()
    val bId = activeBuilding?.buildingId ?: ""
    val membership = userDoc?.memberships?.get(bId)

    var showPhotoPicker by remember { mutableStateOf(false) }
    var showAdminOverrideDialog by remember { mutableStateOf(false) }
    var isReceiptUploadTarget by remember { mutableStateOf(false) }
    var selectedLightboxPhoto by remember { mutableStateOf<DisplayPhoto?>(null) }

    val ticketJobs = remember(pendingJobs, ticket?.id) { pendingJobs.filter { it.ticketId == ticket?.id } }

    val issueLaunchers = rememberBashaCareMediaLaunchers(
        maxRemainingSlots = (3 - ((ticket?.issuePhotoUrls?.size ?: 0) + ticketJobs.count { it.kind == "ISSUE_PHOTO" })).coerceAtLeast(0),
        onImagesSelected = { uris ->
            if (ticket != null) {
                uris.forEach { uri ->
                    viewModel.enqueueTicketPhoto(
                        buildingId = bId,
                        ticketId = ticket.id,
                        sourceUri = uri,
                        kind = "ISSUE_PHOTO",
                        existingRemoteCount = ticket.issuePhotoUrls.size,
                        onError = { err -> Toast.makeText(context, err, Toast.LENGTH_LONG).show() }
                    )
                }
            }
        },
        onError = { err -> Toast.makeText(context, err, Toast.LENGTH_LONG).show() }
    )

    val proofLaunchers = rememberBashaCareMediaLaunchers(
        maxRemainingSlots = (2 - ((ticket?.proofPhotoUrls?.size ?: 0) + ticketJobs.count { it.kind == "PROOF_PHOTO" })).coerceAtLeast(0),
        onImagesSelected = { uris ->
            if (ticket != null) {
                uris.forEach { uri ->
                    viewModel.enqueueTicketPhoto(
                        buildingId = bId,
                        ticketId = ticket.id,
                        sourceUri = uri,
                        kind = "PROOF_PHOTO",
                        existingRemoteCount = ticket.proofPhotoUrls.size,
                        onError = { err -> Toast.makeText(context, err, Toast.LENGTH_LONG).show() }
                    )
                }
            }
        },
        onError = { err -> Toast.makeText(context, err, Toast.LENGTH_LONG).show() }
    )

    val receiptLaunchers = rememberBashaCareMediaLaunchers(
        maxRemainingSlots = (2 - ((ticket?.getAllReceiptPhotoUrls()?.size ?: 0) + ticketJobs.count { it.kind == "RECEIPT_PHOTO" })).coerceAtLeast(0),
        onImagesSelected = { uris ->
            if (ticket != null) {
                uris.forEach { uri ->
                    viewModel.enqueueTicketPhoto(
                        buildingId = bId,
                        ticketId = ticket.id,
                        sourceUri = uri,
                        kind = "RECEIPT_PHOTO",
                        existingRemoteCount = ticket.getAllReceiptPhotoUrls().size,
                        onError = { err -> Toast.makeText(context, err, Toast.LENGTH_LONG).show() }
                    )
                }
            }
        },
        onError = { err -> Toast.makeText(context, err, Toast.LENGTH_LONG).show() }
    )

    if (ticket == null) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator()
        }
        return
    }

    val isLocked = ticket.isLocked

    fun dialPhone(phoneNumber: String) {
        if (phoneNumber.isNotBlank()) {
            try {
                val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:${phoneNumber.trim()}"))
                context.startActivity(intent)
            } catch (_: Exception) {}
        }
    }

    Scaffold(
        topBar = {
            SubScreenTopBar(
                title = Strings.completeJobTitle(),
                onBackClick = onBackClick
            )
        },
        containerColor = MaterialTheme.colorScheme.background
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(20.dp)
                .verticalScroll(rememberScrollState())
                .imePadding()
        ) {
            Text(text = if (lang == Language.EN) "Flat ${FormatUtils.toLocaleDigits(ticket.flatId, lang)}: ${ticket.title}" else "ফ্ল্যাট ${FormatUtils.toLocaleDigits(ticket.flatId, lang)}: ${ticket.title}", style = TextStyle(fontSize = 16.sp, color = MaterialTheme.colorScheme.onSurfaceVariant))

            Spacer(modifier = Modifier.height(16.dp))

            RepairProgressTracker(
                status = ticket.status,
                isLocked = ticket.isLocked,
                isEmergencyOverride = ticket.isEmergencyOverride,
                lang = lang
            )

            Spacer(modifier = Modifier.height(16.dp))

            // Autocomplete Saved Mistris Chip Row
            if (savedMistris.isNotEmpty() && !isLocked) {
                Text(
                    text = if (lang == Language.EN) "Saved Mistris" else "সংরক্ষিত মিস্ত্রি",
                    style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                )
                Spacer(modifier = Modifier.height(6.dp))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(savedMistris, key = { "${it.name}_${it.phone}" }) { m ->
                        Surface(
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                vendorName = m.name
                                vendorPhone = m.phone
                            },
                            shape = RoundedCornerShape(8.dp),
                            color = PrimaryBlue.copy(alpha = 0.1f),
                            border = BorderStroke(1.dp, PrimaryBlue)
                        ) {
                            Text(
                                text = "${m.name} (${FormatUtils.toLocaleDigits(m.phone, lang)})",
                                style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue),
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                            )
                        }
                    }
                }
                Spacer(modifier = Modifier.height(12.dp))
            }

            OutlinedTextField(
                value = vendorName,
                onValueChange = { vendorName = it },
                label = { Text(Strings.vendorName()) },
                enabled = !isLocked,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedTextField(
                    value = vendorPhone,
                    onValueChange = {
                        vendorPhone = PhoneValidation.normalizeInput(it)
                        vendorPhoneError = null
                    },
                    label = { Text(Strings.vendorPhone()) },
                    placeholder = { Text("017XXXXXXXX") },
                    enabled = !isLocked,
                    isError = vendorPhoneError != null,
                    supportingText = vendorPhoneError?.let { err -> { Text(err, color = ColorDanger) } },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    modifier = Modifier.weight(1f)
                )
                if (vendorPhone.isNotBlank()) {
                    Spacer(modifier = Modifier.width(8.dp))
                    Button(
                        onClick = { dialPhone(vendorPhone) },
                        modifier = Modifier.heightIn(min = 56.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                    ) {
                        Icon(Icons.Default.Call, contentDescription = null, tint = Color.White)
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(Strings.callButton(), color = Color.White)
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            OutlinedTextField(
                value = partsCostText,
                onValueChange = { partsCostText = it },
                label = { Text(Strings.partsCost()) },
                enabled = !isLocked,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(12.dp))

            OutlinedTextField(
                value = laborCostText,
                onValueChange = { laborCostText = it },
                label = { Text(Strings.laborCost()) },
                enabled = !isLocked,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(12.dp))

            OutlinedTextField(
                value = pettyCashText,
                onValueChange = {
                    pettyCashText = it
                    val entered = it.toDoubleOrNull() ?: 0.0
                    if (entered > 500.0) {
                        pettyCashError = if (lang == Language.EN) "Petty Cash exceeds limit of ৳ 500." else "খুচরা খরচ ৳ ৫০০ এর সীমা অতিক্রম করেছে।"
                    } else {
                        pettyCashError = null
                    }
                },
                label = { Text(Strings.pettyCashCost()) },
                enabled = !isLocked,
                isError = pettyCashError != null,
                supportingText = {
                    pettyCashError?.let { Text(it, color = ColorDanger) }
                },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(16.dp))

            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, PrimaryBlue)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(text = Strings.totalCost(), style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface))
                    Text(
                        text = FormatUtils.formatTaka(calculatedTotal, lang),
                        style = TextStyle(
                            fontSize = 22.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            color = PrimaryBlue
                        )
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            Text(text = Strings.paidFrom(), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    RadioButton(
                        selected = paidFrom == "petty_cash",
                        onClick = { if (!isLocked) paidFrom = "petty_cash" },
                        enabled = !isLocked
                    )
                    Text(Strings.paidFromPettyCash(), color = MaterialTheme.colorScheme.onSurface)
                }
                Spacer(modifier = Modifier.width(16.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    RadioButton(
                        selected = paidFrom == "committee_fund",
                        onClick = { if (!isLocked) paidFrom = "committee_fund" },
                        enabled = !isLocked
                    )
                    Text(Strings.paidFromCommitteeFund(), color = MaterialTheme.colorScheme.onSurface)
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            Text(text = Strings.chargedTo(), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    RadioButton(
                        selected = chargedTo == "flat",
                        onClick = { if (!isLocked) chargedTo = "flat" },
                        enabled = !isLocked
                    )
                    Text(Strings.chargedToFlat(), color = MaterialTheme.colorScheme.onSurface)
                }
                Spacer(modifier = Modifier.width(16.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    RadioButton(
                        selected = chargedTo == "common_fund",
                        onClick = { if (!isLocked) chargedTo = "common_fund" },
                        enabled = !isLocked
                    )
                    Text(Strings.chargedToCommonFund(), color = MaterialTheme.colorScheme.onSurface)
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            if (!isLocked) {
                OutlinedTextField(
                    value = residentOtp,
                    onValueChange = { residentOtp = it },
                    label = { Text(Strings.enterResidentOtp()) },
                    supportingText = { Text(Strings.residentNotHomeNote()) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(modifier = Modifier.height(20.dp))
            }

            // Section 1: Issue Photos (Max 3)
            val issueUploadUi = uploadStates["${ticket.id}_ISSUE_PHOTO"]
            val pendingIssueJobs = remember(ticketJobs) { ticketJobs.filter { it.kind == "ISSUE_PHOTO" } }
            val displayIssuePhotos = remember(ticket.issuePhotoUrls, pendingIssueJobs) {
                val remotes = ticket.issuePhotoUrls.mapIndexed { idx, url ->
                    DisplayPhotoItem(id = "issue_$idx", model = url, isSaved = true)
                }
                val pendings = pendingIssueJobs.mapNotNull { job ->
                    val path = job.localFilePath ?: return@mapNotNull null
                    val f = java.io.File(path)
                    if (!f.exists()) return@mapNotNull null
                    DisplayPhotoItem(
                        id = "issue_job_${job.id}",
                        model = f,
                        isQueued = true,
                        isFailed = !job.lastError.isNullOrBlank(),
                        errorMessage = job.lastError,
                        isSaved = false
                    )
                }
                remotes + pendings
            }

            BashaCarePhotoSection(
                photos = displayIssuePhotos,
                maxPhotos = 3,
                title = Strings.issuePhotosTitle(lang),
                subtitle = Strings.issuePhotosHelper(lang),
                isLocked = isLocked,
                canRemove = !isLocked,
                isUploading = issueUploadUi?.isUploading == true,
                uploadStatusText = issueUploadUi?.stageLabel?.takeIf { issueUploadUi.isUploading && it.isNotBlank() },
                errorMessage = issueUploadUi?.errorMessage,
                onTakePhotoClick = { issueLaunchers.launchCamera() },
                onChooseGalleryClick = { issueLaunchers.launchGallery() },
                onRemovePhotoClick = { item ->
                    if (!isLocked && item.id.startsWith("issue_job_")) {
                        viewModel.removePendingMediaJob(item.id.removePrefix("issue_job_"))
                    }
                },
                onRetryPhotoClick = { item ->
                    if (!isLocked && item.id.startsWith("issue_job_")) {
                        viewModel.retryPendingMediaJob(item.id.removePrefix("issue_job_")) { err ->
                            Toast.makeText(context, err, Toast.LENGTH_LONG).show()
                        }
                    }
                }
            )

            Spacer(modifier = Modifier.height(16.dp))

            // Section 2: Proof of Work Photos (Max 2)
            val proofUploadUi = uploadStates["${ticket.id}_PROOF_PHOTO"]
            val pendingProofJobs = remember(ticketJobs) { ticketJobs.filter { it.kind == "PROOF_PHOTO" } }
            val displayProofPhotos = remember(ticket.proofPhotoUrls, pendingProofJobs) {
                val remotes = ticket.proofPhotoUrls.mapIndexed { idx, url ->
                    DisplayPhotoItem(id = "proof_$idx", model = url, isSaved = true)
                }
                val pendings = pendingProofJobs.mapNotNull { job ->
                    val path = job.localFilePath ?: return@mapNotNull null
                    val f = java.io.File(path)
                    if (!f.exists()) return@mapNotNull null
                    DisplayPhotoItem(
                        id = "proof_job_${job.id}",
                        model = f,
                        isQueued = true,
                        isFailed = !job.lastError.isNullOrBlank(),
                        errorMessage = job.lastError,
                        isSaved = false
                    )
                }
                remotes + pendings
            }

            BashaCarePhotoSection(
                photos = displayProofPhotos,
                maxPhotos = 2,
                title = Strings.proofOfWorkTitle(lang),
                subtitle = Strings.proofOfWorkHelper(lang),
                isLocked = isLocked,
                canRemove = !isLocked,
                isUploading = proofUploadUi?.isUploading == true,
                uploadStatusText = proofUploadUi?.stageLabel?.takeIf { proofUploadUi.isUploading && it.isNotBlank() },
                errorMessage = proofUploadUi?.errorMessage,
                onTakePhotoClick = { proofLaunchers.launchCamera() },
                onChooseGalleryClick = { proofLaunchers.launchGallery() },
                onRemovePhotoClick = { item ->
                    if (!isLocked && item.id.startsWith("proof_job_")) {
                        viewModel.removePendingMediaJob(item.id.removePrefix("proof_job_"))
                    }
                },
                onRetryPhotoClick = { item ->
                    if (!isLocked && item.id.startsWith("proof_job_")) {
                        viewModel.retryPendingMediaJob(item.id.removePrefix("proof_job_")) { err ->
                            Toast.makeText(context, err, Toast.LENGTH_LONG).show()
                        }
                    }
                }
            )

            Spacer(modifier = Modifier.height(16.dp))

            // Section 3: Vendor Receipt Photos (Max 2)
            val receiptUploadUi = uploadStates["${ticket.id}_RECEIPT_PHOTO"]
            val pendingReceiptJobs = remember(ticketJobs) { ticketJobs.filter { it.kind == "RECEIPT_PHOTO" } }
            val allReceiptUrls = remember(ticket) { ticket.getAllReceiptPhotoUrls() }
            val displayReceiptPhotos = remember(allReceiptUrls, pendingReceiptJobs) {
                val remotes = allReceiptUrls.mapIndexed { idx, url ->
                    DisplayPhotoItem(id = "receipt_$idx", model = url, isSaved = true)
                }
                val pendings = pendingReceiptJobs.mapNotNull { job ->
                    val path = job.localFilePath ?: return@mapNotNull null
                    val f = java.io.File(path)
                    if (!f.exists()) return@mapNotNull null
                    DisplayPhotoItem(
                        id = "receipt_job_${job.id}",
                        model = f,
                        isQueued = true,
                        isFailed = !job.lastError.isNullOrBlank(),
                        errorMessage = job.lastError,
                        isSaved = false
                    )
                }
                remotes + pendings
            }

            BashaCarePhotoSection(
                photos = displayReceiptPhotos,
                maxPhotos = 2,
                title = Strings.receiptPhotosTitle(lang),
                subtitle = Strings.receiptPhotosHelper(lang),
                isRequired = calculatedTotal > 0,
                isLocked = isLocked,
                canRemove = !isLocked,
                isUploading = receiptUploadUi?.isUploading == true,
                uploadStatusText = receiptUploadUi?.stageLabel?.takeIf { receiptUploadUi.isUploading && it.isNotBlank() },
                errorMessage = receiptUploadUi?.errorMessage,
                onTakePhotoClick = { receiptLaunchers.launchCamera() },
                onChooseGalleryClick = { receiptLaunchers.launchGallery() },
                onRemovePhotoClick = { item ->
                    if (!isLocked && item.id.startsWith("receipt_job_")) {
                        viewModel.removePendingMediaJob(item.id.removePrefix("receipt_job_"))
                    }
                },
                onRetryPhotoClick = { item ->
                    if (!isLocked && item.id.startsWith("receipt_job_")) {
                        viewModel.retryPendingMediaJob(item.id.removePrefix("receipt_job_")) { err ->
                            Toast.makeText(context, err, Toast.LENGTH_LONG).show()
                        }
                    }
                }
            )

            Spacer(modifier = Modifier.height(16.dp))

            DualGateClosurePanel(
                ticket = ticket,
                pendingJobs = pendingJobs,
                otpErrors = otpErrors,
                onAddReceiptClick = { receiptLaunchers.launchCamera() },
                onSubmitOtp = { otp ->
                    viewModel.enqueueOrSubmitCloseGate(
                        buildingId = bId,
                        ticketId = ticket.id,
                        otp = otp
                    )
                },
                onTakeReceiptPhotoClick = { receiptLaunchers.launchCamera() },
                onChooseReceiptGalleryClick = { receiptLaunchers.launchGallery() },
                onRemoveReceiptJob = { job -> viewModel.removePendingMediaJob(job.id) },
                onRetryReceiptJob = { job -> viewModel.retryPendingMediaJob(job.id) }
            )

            Spacer(modifier = Modifier.height(16.dp))

            if (allReceiptUrls.isNotEmpty()) {
                ReceiptAuditCard(
                    ticket = ticket,
                    userRole = membership?.role ?: "manager",
                    onVerifyClick = {
                        viewModel.verifyTicketReceipt(
                            buildingId = bId,
                            ticketId = ticket.id,
                            onSuccess = { Toast.makeText(context, "Receipt Verified!", Toast.LENGTH_SHORT).show() },
                            onError = { Toast.makeText(context, it, Toast.LENGTH_SHORT).show() }
                        )
                    },
                    onPhotoClick = { selectedLightboxPhoto = DisplayPhoto(it, false) }
                )
                Spacer(modifier = Modifier.height(16.dp))
            }

            val callerIsAdmin = membership?.isAdminRole() == true
            if (callerIsAdmin && !isLocked) {
                OutlinedButton(
                    onClick = { showAdminOverrideDialog = true },
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp),
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, ColorDanger),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = ColorDanger)
                ) {
                    Text(
                        text = if (lang == Language.EN) "Admin Override Close (Resident Unavailable)" else "অ্যাডমিন ওভাররাইড সমাপ্তি (বাসিন্দা অনুপস্থিত)",
                        style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold)
                    )
                }
                Spacer(modifier = Modifier.height(16.dp))
            }

            if (showAdminOverrideDialog) {
                AdminOverrideCloseDialog(
                    buildingId = bId,
                    ticket = ticket,
                    viewModel = viewModel,
                    onDismiss = { showAdminOverrideDialog = false },
                    onSuccess = {
                        showAdminOverrideDialog = false
                        Toast.makeText(context, if (lang == Language.EN) "Ticket Closed via Admin Override" else "অ্যাডমিন ওভাররাইডে টিকেট সমাপ্ত করা হয়েছে", Toast.LENGTH_LONG).show()
                        onBackClick()
                    }
                )
            }

            errorState?.let { err ->
                Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 14.sp))
                Spacer(modifier = Modifier.height(12.dp))
            }

            if (!isLocked) {
                Button(
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                        val pCost = partsCostText.toDoubleOrNull() ?: 0.0
                        val lCost = laborCostText.toDoubleOrNull() ?: 0.0
                        val pcCost = pettyCashText.toDoubleOrNull() ?: 0.0
                        if (pcCost > 500.0) {
                            pettyCashError = if (lang == Language.EN) "Petty Cash exceeds limit of ৳ 500." else "খুচরা খরচ ৳ ৫০০ এর সীমা অতিক্রম করেছে।"
                            return@Button
                        }
                        if (!PhoneValidation.isValidOptionalBdMobile(vendorPhone)) {
                            vendorPhoneError = Strings.invalidBdMobile(lang)
                            return@Button
                        }
                        val normalizedVendorPhone = if (vendorPhone.isNotBlank()) PhoneValidation.normalizeInput(vendorPhone) else ""
                        viewModel.completeJob(
                            ticket = ticket,
                            vendorName = vendorName,
                            vendorPhone = normalizedVendorPhone,
                            partsCost = pCost,
                            laborCost = lCost,
                            pettyCashCost = pcCost,
                            paidFrom = paidFrom,
                            chargedTo = chargedTo,
                            enteredOtp = residentOtp
                        ) {
                            Toast.makeText(context, if (lang == Language.EN) "Repair Saved!" else "হিসাব সংরক্ষিত হয়েছে!", Toast.LENGTH_SHORT).show()
                            onCompleteSuccess()
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 56.dp),
                    shape = RoundedCornerShape(12.dp),
                    enabled = actionState == null && pettyCashError == null,
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    if (actionState != null) {
                        CircularProgressIndicator(color = Color.White, modifier = Modifier.size(28.dp))
                    } else {
                        Text(Strings.saveJobCompletion(), style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White))
                    }
                }
            } else {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = ColorSuccess.copy(alpha = 0.12f),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.Lock, contentDescription = null, tint = ColorSuccess, modifier = Modifier.size(28.dp))
                        Spacer(modifier = Modifier.width(12.dp))
                        Text(
                            text = Strings.billLockedMessage(),
                            style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = ColorSuccess)
                        )
                    }
                }
            }
        }
    }

    if (showPhotoPicker) {
        PhotoSourceSheet(
            onDismissRequest = { showPhotoPicker = false },
            onPhotoCaptured = { uri ->
                viewModel.enqueueTicketPhoto(
                    buildingId = bId,
                    ticketId = ticket.id,
                    sourceUri = uri,
                    kind = if (isReceiptUploadTarget) "RECEIPT_PHOTO" else "ISSUE_PHOTO",
                    existingRemoteCount = if (isReceiptUploadTarget) {
                        ticket.getAllReceiptPhotoUrls().size
                    } else {
                        ticket.issuePhotoUrls.size
                    },
                    onError = { err -> Toast.makeText(context, err, Toast.LENGTH_SHORT).show() }
                )
            }
        )
    }

    if (selectedLightboxPhoto != null) {
        PhotoLightboxDialog(
            photo = selectedLightboxPhoto!!,
            onDismissRequest = { selectedLightboxPhoto = null }
        )
    }
}

@androidx.compose.ui.tooling.preview.Preview(showBackground = true)
@Composable
fun ManagerDualGateTicketDetailPreview() {
    com.imono.bashacare.ui.theme.BashaCareTheme {
        Surface(modifier = Modifier.fillMaxSize()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text(
                    text = "Ticket Detail (Manager View)",
                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold)
                )
            }
        }
    }
}
