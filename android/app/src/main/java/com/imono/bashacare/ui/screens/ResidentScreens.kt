package com.imono.bashacare.ui.screens

import android.content.ActivityNotFoundException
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
import com.imono.bashacare.ui.theme.LocalEasyMode
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Announcement
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.ConfirmationNumber
import androidx.compose.material.icons.filled.Construction
import androidx.compose.material.icons.filled.Elevator
import androidx.compose.material.icons.filled.Handyman
import androidx.compose.material.icons.filled.HelpOutline
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.rounded.Build
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.firebase.firestore.FirebaseFirestore
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.model.getAssignedFlats
import com.imono.bashacare.ui.components.ContactsBottomSheet
import com.imono.bashacare.ui.components.EmptyStateCard
import com.imono.bashacare.ui.components.HomeHeaderCard
import com.imono.bashacare.ui.components.PostNoticeDialog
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
import com.imono.bashacare.util.rememberSpeechHelper
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class DhakaProblemChip(
    val titleEn: String,
    val titleBn: String,
    val category: String,
    val scope: String = "flat"
)

val dhakaChips = listOf(
    DhakaProblemChip("Tap / Pipe Leak", "কল বা পাইপ লিক", "Plumbing"),
    DhakaProblemChip("Toilet Flush", "টয়লেট ফ্লাশ সমস্যা", "Plumbing"),
    DhakaProblemChip("AC Not Cooling", "এসি ঠান্ডা হচ্ছে না", "Electrical"),
    DhakaProblemChip("Switch / Breaker Trip", "সুইচ বা ব্রেকার ট্রিপ", "Electrical"),
    DhakaProblemChip("Door / Lock Issue", "দরজা বা তালা সমস্যা", "Civil"),
    DhakaProblemChip("Wall Damp / Seepage", "দেয়ালের ড্যাম্প/পানি চুঁইয়ে পড়া", "Plumbing"),
    DhakaProblemChip("Lift Problem", "লিফট সমস্যা", "Lift/Generator", scope = "common"),
    DhakaProblemChip("Water Shortage", "পানির সমস্যা", "Plumbing", scope = "common")
)

@Composable
fun ResidentTileHubScreen(
    viewModel: MainViewModel,
    onNavigateToCreateTicket: () -> Unit,
    onNavigateToRepairs: () -> Unit,
    onNavigateToNotices: () -> Unit,
    onNavigateToBillsLedger: () -> Unit = {},
    onNavigateToBilling: () -> Unit = {},
    onNavigateToOperations: () -> Unit = {},
    onNavigateToSettings: () -> Unit
) {
    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
    val speechHelper = rememberSpeechHelper(lang)
    val haptic = LocalHapticFeedback.current

    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val activeFlat by viewModel.activeFlat.collectAsState()
    val flatMoveInDates by viewModel.flatMoveInDates.collectAsState()
    val tickets by viewModel.buildingTickets.collectAsState()
    val notices by viewModel.buildingNotices.collectAsState()
    val readNoticeIds by viewModel.readNoticeIds.collectAsState()
    val pendingSyncCount by viewModel.pendingSyncCount.collectAsState()
    val roleViewMode by viewModel.roleViewMode.collectAsState()
    val serviceBills by viewModel.serviceBills.collectAsState()

    var showQuickGuideDialog by remember { mutableStateOf(false) }
    var showContactsSheet by remember { mutableStateOf(false) }

    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isAdmin = membership?.isAdminRole() == true
    val isOwner = membership?.isOwnerRole() == true
    val isTenant = membership?.isTenantRole() == true
    val assignedFlats = remember(membership) { getAssignedFlats(membership) }
    val fallbackMoveInDate = activeFlat?.tenantMoveInDate ?: 0L

    val currentMonthKey = remember { SimpleDateFormat("yyyy-MM", Locale.US).format(Date()) }
    val unpaidBill = remember(serviceBills, currentMonthKey, assignedFlats) {
        serviceBills.find { it.monthKey == currentMonthKey && it.status == "unpaid" && it.flatNumber.uppercase() in assignedFlats.map { f -> f.uppercase() } }
    }

    val myTickets = remember(tickets, assignedFlats, isTenant, flatMoveInDates, fallbackMoveInDate) {
        tickets.filter { ticket ->
            val tkFlat = ticket.flatId.trim().uppercase()
            val isCommon = ticket.scope == "common" || tkFlat == "COMMON"
            val isMyFlat = assignedFlats.any { it.equals(tkFlat, ignoreCase = true) }
            val moveInDate = flatMoveInDates[tkFlat] ?: fallbackMoveInDate
            val isMoveInValid = if (isTenant && !isCommon && moveInDate > 0L) ticket.createdAt >= moveInDate else true
            (isCommon || isMyFlat) && isMoveInValid
        }
    }

    val openRepairBadgeCount = remember(myTickets) {
        myTickets.count { it.status == "open" || it.status == "in_progress" }
    }
    val approvalBadgeCount = remember(myTickets) {
        myTickets.count { it.status == "awaiting_approval" || it.status == "awaiting_verification" }
    }
    val lockedSpend = remember(myTickets) {
        myTickets.filter { it.isLocked || it.status == "completed" }.sumOf { it.totalCost }
    }

    val unreadNoticeCount = remember(notices, readNoticeIds) {
        notices.count { it.id !in readNoticeIds }
    }

    val otpReadyTicket = remember(myTickets) {
        myTickets.find { it.status == "awaiting_verification" && !it.completionOtp.isNullOrBlank() }
    }
    val approvalNeededTicket = remember(myTickets, isOwner, isAdmin) {
        if (isOwner || isAdmin) {
            myTickets.find { it.status == "awaiting_approval" }
        } else null
    }

    val latestTicket = myTickets.maxByOrNull { it.createdAt }
    val latestNotice = notices.maxByOrNull { it.createdAt }

    Scaffold(
        topBar = {
            HomeHeaderCard(
                user = user,
                activeBuilding = activeBuilding,
                roleViewMode = roleViewMode,
                onSwitchBuilding = { buildingId -> viewModel.setActiveBuilding(buildingId) }
            )
        },
        bottomBar = {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding(),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    OutlinedButton(
                        onClick = { showQuickGuideDialog = true },
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 52.dp),
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        colors = ButtonDefaults.outlinedButtonColors(
                            containerColor = MaterialTheme.colorScheme.surface,
                            contentColor = MaterialTheme.colorScheme.onSurface
                        )
                    ) {
                        Icon(Icons.Default.HelpOutline, contentDescription = null, tint = MaterialTheme.colorScheme.onSurface)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (lang == Language.EN) "Quick Guide" else "ব্যবহারবিধি",
                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                        )
                    }

                    OutlinedButton(
                        onClick = onNavigateToSettings,
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 52.dp),
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        colors = ButtonDefaults.outlinedButtonColors(
                            containerColor = MaterialTheme.colorScheme.surface,
                            contentColor = MaterialTheme.colorScheme.onSurface
                        )
                    ) {
                        Icon(Icons.Default.Settings, contentDescription = null, tint = MaterialTheme.colorScheme.onSurface)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (lang == Language.EN) "Settings" else "সেটিংস",
                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                        )
                    }
                }
            }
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
            val isSpeakingSummary = speechHelper.currentlySpeakingId == "home_summary"
            val summaryText = remember(unpaidBill, otpReadyTicket, openRepairBadgeCount, latestNotice, lang) {
                val billAmount = unpaidBill?.totalDue ?: 0.0
                val formattedBill = FormatUtils.formatTaka(billAmount, lang)
                if (lang == Language.BN) {
                    var text = "বাসাকেয়ার সারসংক্ষেপ: "
                    text += if (billAmount > 0) "আপনার চলতি বকেয়া $formattedBill। " else "আপনার কোনো বকেয়া বিল নেই। "
                    if (otpReadyTicket != null) {
                        val digits = otpReadyTicket.completionOtp?.chunked(1)?.joinToString(" ") ?: ""
                        text += "আপনার কাজ সমাপ্তির কোড হলো $digits। "
                    } else if (openRepairBadgeCount > 0) {
                        text += "আপনার $openRepairBadgeCount টি মেরামত প্রক্রিয়াধীন আছে। "
                    } else {
                        text += "আপনার সব মেরামত সমাপ্ত হয়েছে। "
                    }
                    if (latestNotice != null) {
                        text += "সর্বশেষ নোটিশ: ${latestNotice.title}।"
                    }
                    text
                } else {
                    var text = "BashaCare summary: "
                    text += if (billAmount > 0) "Your current due is $formattedBill. " else "You have no due bills. "
                    if (otpReadyTicket != null) {
                        val digits = otpReadyTicket.completionOtp?.chunked(1)?.joinToString(" ") ?: ""
                        text += "Your completion code is $digits. "
                    } else if (openRepairBadgeCount > 0) {
                        text += "You have $openRepairBadgeCount active repairs. "
                    } else {
                        text += "All repairs completed. "
                    }
                    if (latestNotice != null) {
                        text += "Latest notice: ${latestNotice.title}."
                    }
                    text
                }
            }

            Button(
                onClick = {
                    speechHelper.speak("home_summary", summaryText, lang)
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
                            (if (lang == Language.EN) "🔊 Read My Summary" else "🔊 সারসংক্ষেপ শুনুন"),
                        style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold)
                    )
                }
            }

            // Apple Health Summary Card 1: Current Bill / Building Dues Card
            val billStatusText = when {
                unpaidBill != null -> if (lang == Language.EN) "Due" else "বকেয়া"
                unverifiedReceiptCount > 0 -> if (lang == Language.EN) "Unverified Receipt" else "রসিদ যাচাই বাকি"
                else -> if (lang == Language.EN) "Paid" else "পরিশোধিত"
            }
            val billStatusContainer = when {
                unpaidBill != null -> StatusPendingContainer
                unverifiedReceiptCount > 0 -> StatusOpenContainer
                else -> StatusCompletedContainer
            }
            val billStatusColor = when {
                unpaidBill != null -> StatusPendingText
                unverifiedReceiptCount > 0 -> StatusOpenText
                else -> StatusCompletedText
            }

            HealthSummaryCard(
                icon = Icons.Rounded.AccountBalanceWallet,
                categoryLabel = if (lang == Language.EN) "Current Bill & Dues" else "চলতি বিল ও বকেয়া",
                metricText = FormatUtils.formatTaka(unpaidBill?.totalDue ?: 0.0, lang),
                statusText = billStatusText,
                statusContainerColor = billStatusContainer,
                statusTextColor = billStatusColor,
                actionButtonText = if (lang == Language.EN) "View Bill Details" else "বিলের বিবরণ দেখুন",
                onActionClick = onNavigateToBillsLedger
            )

            // Apple Health Summary Card 2: Active Completion OTP / Pending Action Card
            if (otpReadyTicket != null) {
                val formattedOtp = otpReadyTicket.completionOtp?.chunked(1)?.joinToString(" ") ?: ""
                val isSpeakingOtp = speechHelper.currentlySpeakingId == "otp_${otpReadyTicket.id}"
                HealthSummaryCard(
                    icon = Icons.Default.Lock,
                    categoryLabel = if (lang == Language.EN) "Active Completion OTP" else "কাজ সমাপ্তি কোড",
                    metricText = formattedOtp,
                    statusText = if (lang == Language.EN) "Awaiting Code Verification" else "কোড যাচাইয়ের অপেক্ষায়",
                    statusContainerColor = StatusOpenContainer,
                    statusTextColor = StatusOpenText
                ) {
                    Button(
                        onClick = {
                            speechHelper.speakOtp("otp_${otpReadyTicket.id}", otpReadyTicket.completionOtp ?: "", targetLang = lang)
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 56.dp),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (isSpeakingOtp) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary,
                            contentColor = Color.White
                        )
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = if (isSpeakingOtp) Icons.Default.Stop else Icons.AutoMirrored.Filled.VolumeUp,
                                contentDescription = null,
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = if (isSpeakingOtp)
                                    (if (lang == Language.EN) "Stop Audio" else "কোড বলা বন্ধ করুন")
                                else
                                    (if (lang == Language.EN) "🔊 Listen to Code" else "🔊 কোড শুনুন"),
                                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold)
                            )
                        }
                    }
                }
            } else {
                HealthSummaryCard(
                    icon = Icons.Rounded.Build,
                    categoryLabel = if (lang == Language.EN) "Active Repairs" else "চলমান মেরামত",
                    metricText = if (openRepairBadgeCount == 0) (if (lang == Language.EN) "No Active Repairs" else "কোনো নতুন মেরামত নেই") else "${FormatUtils.toLocaleDigits(openRepairBadgeCount, lang)} ${if (lang == Language.EN) "Active" else "টি সক্রিয়"}",
                    statusText = if (openRepairBadgeCount > 0) (if (lang == Language.EN) "In Progress" else "প্রক্রিয়াধীন") else (if (lang == Language.EN) "Clear" else "সম্পন্ন"),
                    statusContainerColor = if (openRepairBadgeCount > 0) StatusOpenContainer else StatusCompletedContainer,
                    statusTextColor = if (openRepairBadgeCount > 0) StatusOpenText else StatusCompletedText,
                    actionButtonText = if (lang == Language.EN) "View Repairs" else "মেরামত তালিকা দেখুন",
                    onActionClick = onNavigateToRepairs
                )
            }

            // Apple Health Summary Card 3: Latest Building Notice Card
            val isNoticeSpeaking = latestNotice != null && speechHelper.currentlySpeakingId == "notice_${latestNotice.id}"
            HealthSummaryCard(
                icon = Icons.Rounded.Notifications,
                categoryLabel = if (lang == Language.EN) "Latest Building Notice" else "সর্বশেষ বিল্ডিং নোটিশ",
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
                                (if (lang == Language.EN) "🔊 Listen" else "🔊 শুনুন"),
                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        )
                    }
                }
            }

            // Apple Health Summary Card 4: Primary Action Card
            Button(
                onClick = onNavigateToCreateTicket,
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
                        text = if (lang == Language.EN) "+ Report a Problem" else "+ সমস্যা জানান",
                        style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold)
                    )
                }
            }
            // 1. Building Snapshot Card (Compact 3-Column Row)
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
                            text = if (lang == Language.EN) "Building Snapshot" else "সারসংক্ষেপ",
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
                                style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = FormatUtils.toLocaleDigits(openRepairBadgeCount, lang),
                                style = TextStyle(
                                    fontSize = 20.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    color = PrimaryBlue
                                )
                            )
                        }

                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (lang == Language.EN) "Approval" else "অনুমোদন",
                                style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = FormatUtils.toLocaleDigits(approvalBadgeCount, lang),
                                style = TextStyle(
                                    fontSize = 20.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    color = ColorWarning
                                )
                            )
                        }

                        if (!isTenant) {
                            Column(
                                modifier = Modifier
                                    .weight(1.2f)
                                    .clickable { onNavigateToBillsLedger() }
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = if (lang == Language.EN) "Locked Spend" else "পরিশোধিত বিল",
                                        style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    )
                                    Spacer(modifier = Modifier.width(2.dp))
                                    Icon(Icons.Default.ChevronRight, contentDescription = "Ledger", tint = PrimaryBlue, modifier = Modifier.size(14.dp))
                                }
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = FormatUtils.formatTaka(lockedSpend, lang),
                                    style = TextStyle(
                                        fontSize = 20.sp,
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
            }

            // 2. "Needs Your Action" Priority Banner
            if (otpReadyTicket != null || approvalNeededTicket != null) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(2.dp, if (otpReadyTicket != null) PrimaryBlue else ColorWarning),
                    shape = RoundedCornerShape(16.dp),
                    elevation = CardDefaults.cardElevation(defaultElevation = 4.dp)
                ) {
                    Column(modifier = Modifier.padding(18.dp)) {
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = (if (otpReadyTicket != null) PrimaryBlue else ColorWarning).copy(alpha = 0.15f)
                        ) {
                            Text(
                                text = if (lang == Language.EN) "NEEDS YOUR ACTION" else "আপনার প্রতিক্রিয়া প্রয়োজন",
                                style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.ExtraBold, color = if (otpReadyTicket != null) PrimaryBlue else ColorWarning),
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                            )
                        }

                        Spacer(modifier = Modifier.height(10.dp))

                        if (otpReadyTicket != null) {
                            val ticket = otpReadyTicket
                            Text(
                                text = if (lang == Language.EN) "Flat ${ticket.flatId} • ${ticket.title}" else "ফ্ল্যাট ${FormatUtils.toLocaleDigits(ticket.flatId, lang)} • ${ticket.title}",
                                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                            )

                            Spacer(modifier = Modifier.height(12.dp))

                            val spacedOtp = FormatUtils.toLocaleDigits(ticket.completionOtp.map { it.toString() }.joinToString("   "), lang)
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(PrimaryBlue.copy(alpha = 0.1f), RoundedCornerShape(12.dp))
                                    .padding(vertical = 12.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = spacedOtp,
                                    style = TextStyle(
                                        fontSize = 34.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        fontFamily = FontFamily.Monospace,
                                        color = PrimaryBlue,
                                        letterSpacing = 2.sp
                                    )
                                )
                            }

                            Spacer(modifier = Modifier.height(8.dp))

                            Text(
                                text = if (lang == Language.EN) "Read this code to the Manager at your door" else "দরজায় ম্যানেজারকে এই কোডটি বলুন",
                                style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Medium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            )

                            Spacer(modifier = Modifier.height(12.dp))

                            val speechId = "banner_otp_${ticket.id}"
                            val isSpeaking = speechHelper.currentlySpeakingId == speechId

                            OutlinedButton(
                                onClick = {
                                    speechHelper.speakOtp(
                                        id = speechId,
                                        otp = ticket.completionOtp,
                                        prefixText = if (lang == Language.BN) {
                                            "আপনার কাজ শেষের যাচাইকরণ কোডটি হলো"
                                        } else {
                                            "Your 4-digit completion code is"
                                        }
                                    )
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 48.dp),
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.5.dp, PrimaryBlue),
                                colors = ButtonDefaults.outlinedButtonColors(
                                    containerColor = if (isSpeaking) PrimaryBlue.copy(alpha = 0.12f) else MaterialTheme.colorScheme.surface,
                                    contentColor = PrimaryBlue
                                )
                            ) {
                                Icon(
                                    imageVector = if (isSpeaking) Icons.Default.Stop else Icons.AutoMirrored.Filled.VolumeUp,
                                    contentDescription = "Listen",
                                    tint = PrimaryBlue,
                                    modifier = Modifier.size(20.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = if (isSpeaking) (if (lang == Language.EN) "Stop" else "থামান") else (if (lang == Language.EN) "Listen OTP Code" else "কোডটি শুনুন"),
                                    style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                                )
                            }
                        } else if (approvalNeededTicket != null) {
                            val ticket = approvalNeededTicket
                            Text(
                                text = ticket.title,
                                style = TextStyle(fontSize = 17.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "${if (lang == Language.EN) "Total Expense" else "মোট হিসাব"}: ${FormatUtils.formatTaka(ticket.totalCost, lang)}",
                                style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, fontFamily = FontFamily.Monospace, color = ColorWarning)
                            )

                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = if (lang == Language.EN) "Approval needed (> ৳2,000)" else "অনুমোদন প্রয়োজন (> ৳২,০০০)",
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = ColorDanger)
                            )

                            Spacer(modifier = Modifier.height(14.dp))

                            Button(
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    onNavigateToRepairs()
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
                                    text = if (lang == Language.EN) "Review & Approve" else "যাচাই ও অনুমোদন করুন",
                                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                )
                            }
                        }
                    }
                }
            } else if (unpaidBill != null) {
                val bill = unpaidBill
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(2.dp, PrimaryBlue),
                    shape = RoundedCornerShape(16.dp),
                    elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                ) {
                    Column(modifier = Modifier.padding(18.dp)) {
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = PrimaryBlue.copy(alpha = 0.15f)
                        ) {
                            Text(
                                text = if (lang == Language.EN) "SERVICE CHARGE DUE" else "মাসিক সার্ভিস চার্জ বকেয়া",
                                style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.ExtraBold, color = PrimaryBlue),
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                            )
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = if (lang == Language.EN) "Flat ${bill.flatNumber} • Month: ${bill.monthKey}" else "ফ্ল্যাট ${FormatUtils.toLocaleDigits(bill.flatNumber, lang)} • মাস: ${FormatUtils.toLocaleDigits(bill.monthKey, lang)}",
                            style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "${if (lang == Language.EN) "Total Due" else "সর্বমোট বকেয়া"}: ${FormatUtils.formatTaka(bill.totalDue, lang)}",
                            style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, fontFamily = FontFamily.Monospace, color = PrimaryBlue)
                        )
                        Spacer(modifier = Modifier.height(14.dp))
                        Button(
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                onNavigateToBilling()
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(56.dp),
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                        ) {
                            Text(
                                text = if (lang == Language.EN) "Pay / Submit TrxID" else "পরিশোধ / TrxID জমা দিন",
                                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                            )
                        }
                    }
                }
            }

            // 3. 2×2 Bento Action Grid
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                BentoHubTile(
                    label = if (lang == Language.EN) "Report Problem" else "সমস্যা জানান",
                    subtitle = if (lang == Language.EN) "Request repairs" else "নতুন সমস্যা বলুন",
                    icon = Icons.Default.Handyman,
                    accentColor = PrimaryBlue,
                    badgeCount = 0,
                    onClick = onNavigateToCreateTicket,
                    modifier = Modifier.weight(1f)
                )

                BentoHubTile(
                    label = if (lang == Language.EN) "Repairs" else "মেরামত",
                    subtitle = if (lang == Language.EN) "Track status & costs" else "কাজের অগ্রগতি ও বিল",
                    icon = Icons.Default.Construction,
                    accentColor = ColorWarning,
                    badgeCount = openRepairBadgeCount + approvalBadgeCount,
                    onClick = onNavigateToRepairs,
                    modifier = Modifier.weight(1f)
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                BentoHubTile(
                    label = if (lang == Language.EN) "Notices" else "নোটিশ",
                    subtitle = if (lang == Language.EN) "Building updates" else "জরুরি বার্তা ও নোটিশ",
                    icon = Icons.Default.Announcement,
                    accentColor = ColorSuccess,
                    badgeCount = unreadNoticeCount,
                    onClick = onNavigateToNotices,
                    modifier = Modifier.weight(1f)
                )

                BentoHubTile(
                    label = if (lang == Language.EN) "Call Manager" else "ম্যানেজারকে কল",
                    subtitle = if (lang == Language.EN) "Direct phone & emergency" else "জরুরি ও ভবন হটলাইন",
                    icon = Icons.Default.Call,
                    accentColor = ColorSuccess,
                    badgeCount = 0,
                    onClick = { showContactsSheet = true },
                    modifier = Modifier.weight(1f)
                )
            }

            // Quick Access Strip (Billing & Operations)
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
                            Surface(
                                shape = CircleShape,
                                color = if (unpaidBill != null) PrimaryBlue.copy(alpha = 0.12f) else ColorSuccess.copy(alpha = 0.12f)
                            ) {
                                Text(
                                    text = if (unpaidBill != null) (if (lang == Language.EN) "Due" else "বকেয়া") else (if (lang == Language.EN) "Paid" else "পরিশোধিত"),
                                    style = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (unpaidBill != null) PrimaryBlue else ColorSuccess),
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                )
                            }
                        }
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = if (unpaidBill != null) FormatUtils.formatTaka(unpaidBill.totalDue, lang) else (if (lang == Language.EN) "All Paid" else "সব পরিশোধিত"),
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
                            text = if (isTenant) (if (lang == Language.EN) "Schedules" else "রক্ষণাবেক্ষণ সূচি") else "Diesel • Payroll • Schedules",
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
                        TicketItemCard(ticket = ticket, onClick = onNavigateToRepairs)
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
                                    Icon(Icons.Default.Announcement, contentDescription = null, tint = PrimaryBlue, modifier = Modifier.size(20.dp))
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
            isManagerOrAdmin = isAdmin,
            onDismiss = { showContactsSheet = false }
        )
    }

    if (showQuickGuideDialog) {
        QuickGuideDialog(onDismiss = { showQuickGuideDialog = false })
    }
}

@Composable
fun BentoHubTile(
    label: String,
    subtitle: String,
    icon: ImageVector,
    accentColor: Color,
    badgeCount: Int,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val lang = AppLanguageState.currentLanguage
    Card(
        modifier = modifier
            .fillMaxWidth()
            .height(140.dp)
            .clickable { onClick() },
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        shape = RoundedCornerShape(16.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(14.dp)
        ) {
            Column(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .background(accentColor.copy(alpha = 0.12f), RoundedCornerShape(10.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = label,
                        tint = accentColor,
                        modifier = Modifier.size(24.dp)
                    )
                }

                Column {
                    Text(
                        text = label,
                        style = TextStyle(
                            fontSize = 16.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onSurface
                        ),
                        maxLines = 1,
                        softWrap = false,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = subtitle,
                        style = TextStyle(
                            fontSize = 12.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        ),
                        maxLines = 1,
                        softWrap = false,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            if (badgeCount > 0) {
                Surface(
                    modifier = Modifier.align(Alignment.TopEnd),
                    shape = CircleShape,
                    color = ColorDanger
                ) {
                    Text(
                        text = FormatUtils.toLocaleDigits(badgeCount, lang),
                        style = TextStyle(
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        ),
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                    )
                }
            }
        }
    }
}

@Composable
fun ResidentRepairsScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onCreateTicketClick: () -> Unit,
    onTicketClick: (String) -> Unit
) {
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val activeFlat by viewModel.activeFlat.collectAsState()
    val flatMoveInDates by viewModel.flatMoveInDates.collectAsState()
    val tickets by viewModel.buildingTickets.collectAsState()

    val lang = AppLanguageState.currentLanguage
    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isAdmin = membership?.isAdminRole() == true
    val isPureManager = membership?.isPureManagerRole() == true
    val isOwner = membership?.isOwnerRole() == true
    val isTenant = membership?.isTenantRole() == true
    val assignedFlats = remember(membership) { getAssignedFlats(membership) }
    val fallbackMoveInDate = activeFlat?.tenantMoveInDate ?: 0L

    var selectedStatusFilter by remember { mutableStateOf("All") }

    val filteredTickets = remember(tickets, assignedFlats, isTenant, flatMoveInDates, fallbackMoveInDate) {
        tickets.filter { ticket ->
            val tkFlat = ticket.flatId.trim().uppercase()
            val isCommon = ticket.scope == "common" || tkFlat == "COMMON"
            val isMyFlat = assignedFlats.any { it.equals(tkFlat, ignoreCase = true) }
            val moveInDate = flatMoveInDates[tkFlat] ?: fallbackMoveInDate
            val isMoveInValid = if (isTenant && !isCommon && moveInDate > 0L) ticket.createdAt >= moveInDate else true
            (isCommon || isMyFlat) && isMoveInValid
        }
    }

    val statusFilterList = listOf("All", "open", "awaiting_approval", "in_progress", "awaiting_verification", "Unverified Receipts", "completed")

    val statusFilteredTickets = remember(filteredTickets, selectedStatusFilter) {
        when (selectedStatusFilter) {
            "All" -> filteredTickets
            "Unverified Receipts" -> filteredTickets.filter { it.receiptPhotoUrl.isNotBlank() && it.receiptVerificationStatus != "verified" }
            else -> filteredTickets.filter { it.status == selectedStatusFilter }
        }
    }

    val activeCount = remember(filteredTickets) {
        filteredTickets.count { it.status == "open" || it.status == "in_progress" || it.status == "awaiting_approval" }
    }
    val totalCostSum = remember(filteredTickets) {
        filteredTickets.sumOf { it.totalCost }
    }

    Scaffold(
        topBar = {
            SubScreenTopBar(
                title = if (lang == Language.EN) "Repairs" else "মেরামত",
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
                            text = if (lang == Language.EN) "Active Repairs" else "চলতি কাজ",
                            style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = FormatUtils.toLocaleDigits(activeCount, lang),
                            style = TextStyle(
                                fontSize = 24.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                                color = PrimaryBlue
                            )
                        )
                    }
                }

                if (!isTenant) {
                    Card(
                        modifier = Modifier.weight(1f),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        shape = RoundedCornerShape(16.dp)
                    ) {
                        Column(modifier = Modifier.padding(14.dp)) {
                            Text(
                                text = if (lang == Language.EN) "Total Spend" else "মোট ব্যয়",
                                style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = FormatUtils.formatTaka(totalCostSum, lang),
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
            }

            Spacer(modifier = Modifier.height(14.dp))

            // Status Filter Pills Strip
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                items(
                    items = statusFilterList,
                    key = { it },
                    contentType = { "status_filter" }
                ) { statusKey ->
                    val isSelected = selectedStatusFilter == statusKey
                    val count = when (statusKey) {
                        "All" -> filteredTickets.size
                        "Unverified Receipts" -> filteredTickets.count { it.receiptPhotoUrl.isNotBlank() && it.receiptVerificationStatus != "verified" }
                        else -> filteredTickets.count { it.status == statusKey }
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
                onClick = onCreateTicketClick,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
            ) {
                Icon(Icons.Default.Add, contentDescription = null, tint = Color.White, modifier = Modifier.size(24.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = Strings.createTicketButton(),
                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                )
            }

            Spacer(modifier = Modifier.height(14.dp))

            if (statusFilteredTickets.isEmpty()) {
                EmptyStateCard(
                    icon = Icons.Rounded.Build,
                    title = if (lang == Language.EN) "No Repair Tickets" else "কোনো মেরামতের সমস্যা নেই",
                    subtitle = if (lang == Language.EN)
                        "Report any maintenance or repair issue in your apartment"
                    else
                        "আপনার ফ্ল্যাট বা বিল্ডিংয়ে কোনো সমস্যা থাকলে জানান",
                    actionLabel = Strings.createTicketButton(),
                    onActionClick = onCreateTicketClick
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
                        val isCommon = ticket.scope == "common" || ticket.flatId.equals("Common", ignoreCase = true)
                        val isMyFlat = !isCommon && assignedFlats.any { ticket.flatId.trim().equals(it, ignoreCase = true) }
                        val canShowOtp = !isPureManager && (if (isCommon) isAdmin else (isMyFlat && (isOwner || isTenant || isAdmin)))
                        TicketItemCard(
                            ticket = ticket,
                            showOtp = canShowOtp,
                            showCost = !isTenant,
                            onClick = { onTicketClick(ticket.id) }
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun NoticesScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit
) {
    val notices by viewModel.buildingNotices.collectAsState()
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val lang = AppLanguageState.currentLanguage
    val speechHelper = rememberSpeechHelper(lang)

    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isManager = membership?.isAdminRole() == true || membership?.isPureManagerRole() == true

    var isPostNoticeDialogOpen by remember { mutableStateOf(false) }

    LaunchedEffect(notices) {
        if (notices.isNotEmpty()) {
            viewModel.markNoticesAsRead(notices.map { it.id })
        }
    }

    Scaffold(
        topBar = {
            SubScreenTopBar(
                title = if (lang == Language.EN) "Notices" else "নোটিশ",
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
            if (isManager) {
                Button(
                    onClick = { isPostNoticeDialogOpen = true },
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 56.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Icon(Icons.Default.Add, contentDescription = null, tint = Color.White)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = Strings.postNotice(),
                        style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    )
                }
                Spacer(modifier = Modifier.height(14.dp))
            }

            if (notices.isEmpty()) {
                EmptyStateCard(
                    icon = Icons.Rounded.Notifications,
                    title = if (lang == Language.EN) "No Notices Posted" else "কোনো নোটিশ নেই",
                    subtitle = if (lang == Language.EN)
                        "Important building announcements will appear here"
                    else
                        "গুরুত্বপূর্ণ ঘোষণা ও নোটিশ এখানে দেখানো হবে"
                )
            } else {
                LazyColumn(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    items(
                        items = notices,
                        key = { it.id },
                        contentType = { "notice" }
                    ) { notice ->
                        val speechId = "notice_${notice.id}"
                        val isSpeaking = speechHelper.currentlySpeakingId == speechId

                        Card(
                            modifier = Modifier.fillMaxWidth(),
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
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Icon(
                                            Icons.Default.Announcement,
                                            contentDescription = null,
                                            tint = PrimaryBlue,
                                            modifier = Modifier.size(24.dp)
                                        )
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Text(
                                            text = notice.title,
                                            style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                        )
                                    }

                                    OutlinedButton(
                                        onClick = {
                                            speechHelper.speak(speechId, "${notice.title}. ${notice.body}")
                                        },
                                        modifier = Modifier.heightIn(min = 44.dp),
                                        shape = RoundedCornerShape(20.dp),
                                        border = BorderStroke(1.dp, PrimaryBlue),
                                        colors = ButtonDefaults.outlinedButtonColors(
                                            containerColor = if (isSpeaking) PrimaryBlue.copy(alpha = 0.12f) else MaterialTheme.colorScheme.surface,
                                            contentColor = PrimaryBlue
                                        )
                                    ) {
                                        Icon(
                                            imageVector = if (isSpeaking) Icons.Default.Stop else Icons.AutoMirrored.Filled.VolumeUp,
                                            contentDescription = "Listen",
                                            tint = PrimaryBlue,
                                            modifier = Modifier.size(16.dp)
                                        )
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            text = if (isSpeaking) (if (lang == Language.EN) "Stop" else "থামান") else (if (lang == Language.EN) "Listen" else "শুনুন"),
                                            style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                                        )
                                    }
                                }
                                Spacer(modifier = Modifier.height(8.dp))
                                Text(
                                    text = notice.body,
                                    style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    if (isPostNoticeDialogOpen) {
        PostNoticeDialog(
            viewModel = viewModel,
            onDismiss = { isPostNoticeDialogOpen = false }
        )
    }
}

@Composable
fun TicketItemCard(
    ticket: Ticket,
    showOtp: Boolean = false,
    showCost: Boolean = true,
    onClick: () -> Unit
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
            .clickable { onClick() },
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
                    onClick = { },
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
                text = "${ticket.category} • ${ticket.preferredSlot} • $formattedDate",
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

            if (showCost && (ticket.vendorName.isNotBlank() || ticket.totalCost > 0)) {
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

            if (showOtp && (ticket.status == "open" || ticket.status == "in_progress" || ticket.status == "awaiting_verification") && ticket.completionOtp.isNotBlank()) {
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
                            text = if (lang == Language.EN) "Completion OTP:" else "কাজের কোড (OTP):",
                            style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                        )
                        Text(
                            text = FormatUtils.toLocaleDigits(ticket.completionOtp, lang),
                            style = TextStyle(
                                fontSize = 18.sp,
                                fontWeight = FontWeight.ExtraBold,
                                fontFamily = FontFamily.Monospace,
                                color = PrimaryBlue
                            )
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = {
                            val sendIntent = Intent().apply {
                                action = Intent.ACTION_SEND
                                putExtra(
                                    Intent.EXTRA_TEXT,
                                    "Repair Ticket: ${ticket.title}\nStatus: ${ticket.status}\nSlot: ${ticket.preferredSlot}\nCost: ${FormatUtils.formatTaka(ticket.totalCost, lang)}"
                                )
                                type = "text/plain"
                            }
                            context.startActivity(Intent.createChooser(sendIntent, "Share Ticket"))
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

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CreateTicketScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onTicketCreated: () -> Unit
) {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    val lang = AppLanguageState.currentLanguage
    val user by viewModel.userDoc.collectAsState()
    val bId = viewModel.resolveActiveBuildingId(user)
    val membership = user?.memberships?.get(bId)
    val assignedFlats = remember(membership) { getAssignedFlats(membership) }

    var selectedFlatId by remember(assignedFlats) {
        mutableStateOf(assignedFlats.firstOrNull().orEmpty())
    }
    var title by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var scope by remember { mutableStateOf("flat") }
    var category by remember { mutableStateOf("Plumbing") }
    var isInterFlat by remember { mutableStateOf(false) }
    var preferredSlot by remember { mutableStateOf("9AM-12PM") }
    var selectedChipTitle by remember { mutableStateOf<String?>(null) }

    val slots = listOf(
        "9AM-12PM" to Strings.slotMorning(),
        "12PM-5PM" to Strings.slotAfternoon(),
        "5PM-9PM" to Strings.slotEvening()
    )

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

    Scaffold(
        topBar = {
            SubScreenTopBar(
                title = Strings.createTicketButton(),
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
                    val isSelected = selectedChipTitle == chipTitle

                    Surface(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            selectedChipTitle = chipTitle
                            title = chipTitle
                            category = chip.category
                            scope = chip.scope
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

            Text(text = Strings.scopeLabel(), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface))
            Spacer(modifier = Modifier.height(8.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .clickable { scope = "flat" }
                        .padding(vertical = 8.dp)
                ) {
                    RadioButton(selected = scope == "flat", onClick = { scope = "flat" })
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(Strings.scopeInsideFlat(), color = MaterialTheme.colorScheme.onSurface)
                }
                Spacer(modifier = Modifier.width(20.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .clickable { scope = "common" }
                        .padding(vertical = 8.dp)
                ) {
                    RadioButton(selected = scope == "common", onClick = { scope = "common" })
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(Strings.scopeCommonArea(), color = MaterialTheme.colorScheme.onSurface)
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            if (scope == "flat" && assignedFlats.size > 1) {
                Text(
                    text = if (lang == Language.EN) "Select Flat" else "ফ্ল্যাট নির্বাচন করুন",
                    style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                )
                Spacer(modifier = Modifier.height(8.dp))
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    assignedFlats.forEach { flatOpt ->
                        val isSelected = selectedFlatId.equals(flatOpt, ignoreCase = true)
                        Surface(
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                selectedFlatId = flatOpt
                            },
                            shape = RoundedCornerShape(12.dp),
                            color = if (isSelected) PrimaryBlue.copy(alpha = 0.15f) else MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.5.dp, if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.outline),
                            modifier = Modifier.heightIn(min = 48.dp)
                        ) {
                            Box(
                                modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = if (lang == Language.EN) "Flat $flatOpt" else "ফ্ল্যাট ${FormatUtils.toLocaleDigits(flatOpt, lang)}",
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
                Spacer(modifier = Modifier.height(16.dp))
            }

            Text(text = Strings.categoryLabel(), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface))
            Spacer(modifier = Modifier.height(8.dp))

            val categoryOptions = listOf(
                Triple("Plumbing", Strings.catPlumbing(), Icons.Default.Build),
                Triple("Electrical", Strings.catElectrical(), Icons.Default.Bolt),
                Triple("Lift/Generator", Strings.catLiftGenerator(), Icons.Default.Elevator),
                Triple("Civil", Strings.catCivil(), Icons.Default.Handyman)
            )

            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    CategoryGridCard(
                        title = categoryOptions[0].second,
                        icon = categoryOptions[0].third,
                        isSelected = category == categoryOptions[0].first,
                        onClick = { category = categoryOptions[0].first },
                        modifier = Modifier.weight(1f)
                    )
                    CategoryGridCard(
                        title = categoryOptions[1].second,
                        icon = categoryOptions[1].third,
                        isSelected = category == categoryOptions[1].first,
                        onClick = { category = categoryOptions[1].first },
                        modifier = Modifier.weight(1f)
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    CategoryGridCard(
                        title = categoryOptions[2].second,
                        icon = categoryOptions[2].third,
                        isSelected = category == categoryOptions[2].first,
                        onClick = { category = categoryOptions[2].first },
                        modifier = Modifier.weight(1f)
                    )
                    CategoryGridCard(
                        title = categoryOptions[3].second,
                        icon = categoryOptions[3].third,
                        isSelected = category == categoryOptions[3].first,
                        onClick = { category = categoryOptions[3].first },
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            Spacer(modifier = Modifier.height(20.dp))

            Text(text = Strings.preferredSlot(), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface))
            Spacer(modifier = Modifier.height(8.dp))

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                slots.forEach { (slotKey, slotLabel) ->
                    val isSelected = preferredSlot == slotKey
                    Surface(
                        onClick = { preferredSlot = slotKey },
                        shape = RoundedCornerShape(12.dp),
                        color = if (isSelected) Color(0xFFE5F1FF) else MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.outline),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 54.dp)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 16.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            RadioButton(selected = isSelected, onClick = { preferredSlot = slotKey })
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = slotLabel,
                                style = TextStyle(fontSize = 15.sp, fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal, color = MaterialTheme.colorScheme.onSurface)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(text = Strings.isInterFlatLeak(), style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurface))
                Switch(checked = isInterFlat, onCheckedChange = { isInterFlat = it })
            }

            Spacer(modifier = Modifier.height(16.dp))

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
                onValueChange = { description = it },
                label = { Text(Strings.ticketDescription()) },
                minLines = 3,
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(20.dp))

            errorState?.let { err ->
                Text(
                    text = err,
                    color = ColorDanger,
                    style = TextStyle(fontSize = 14.sp)
                )
                Spacer(modifier = Modifier.height(12.dp))
            }

            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    viewModel.createTicket(
                        targetFlatId = if (scope == "common") "COMMON" else selectedFlatId.ifBlank { null },
                        title = title,
                        description = description,
                        category = category,
                        scope = scope,
                        isInterFlat = isInterFlat,
                        preferredSlot = preferredSlot
                    ) {
                        Toast.makeText(context, if (lang == Language.EN) "Ticket Submitted!" else "সমস্যা জমা দেওয়া হয়েছে!", Toast.LENGTH_SHORT).show()
                        onTicketCreated()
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
                    Text(
                        text = Strings.submitTicket(),
                        style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    )
                }
            }
        }
    }
}

@Composable
fun CategoryGridCard(
    title: String,
    icon: ImageVector,
    isSelected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = if (isSelected) Color(0xFFE5F1FF) else MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.outline),
        modifier = modifier.height(84.dp)
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(28.dp)
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = title,
                style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.onSurface)
            )
        }
    }
}

@Composable
fun TicketDetailResidentScreen(
    ticketId: String,
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onOpenReceipt: (String) -> Unit
) {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    val lang = AppLanguageState.currentLanguage
    val tickets by viewModel.buildingTickets.collectAsState()
    val ticket = remember(tickets, ticketId) { tickets.find { it.id == ticketId } }
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()

    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isAdmin = membership?.isAdminRole() == true
    val isPureManager = membership?.isPureManagerRole() == true
    val isOwner = membership?.isOwnerRole() == true
    val isTenant = membership?.isTenantRole() == true
    val isCommonTicket = ticket?.let { it.scope == "common" || it.flatId.equals("Common", ignoreCase = true) } == true
    val assignedFlats = remember(membership) { getAssignedFlats(membership) }
    val isMyFlat = !isCommonTicket && assignedFlats.any { ticket?.flatId?.trim().equals(it, ignoreCase = true) == true }
    val canViewOtp = !isPureManager && !ticket?.completionOtp.isNullOrBlank() &&
        (if (isCommonTicket) isAdmin else (isMyFlat && (isOwner || isTenant || isAdmin)))
    val canApprove = !isPureManager && (if (isCommonTicket) isAdmin else (isOwner && isMyFlat) || isAdmin)
    val canViewFinancials = !isTenant
    val actionState by viewModel.actionState.collectAsState()

    val pendingJobs by viewModel.pendingMediaJobs.collectAsState()
    val otpErrors by viewModel.otpErrors.collectAsState()
    val ticketJobs = remember(pendingJobs, ticket?.id) { pendingJobs.filter { it.ticketId == ticket?.id } }
    val pendingIssueJobs = remember(ticketJobs) { ticketJobs.filter { it.kind == "ISSUE_PHOTO" } }

    var showPhotoPicker by remember { mutableStateOf(false) }
    var isReceiptUploadTarget by remember { mutableStateOf(false) }
    var selectedLightboxPhoto by remember { mutableStateOf<DisplayPhoto?>(null) }

    var showConfirmDialogOver2000 by remember { mutableStateOf(false) }

    if (ticket == null) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator()
        }
        return
    }

    fun dialPhone(phoneNumber: String) {
        if (phoneNumber.isNotBlank()) {
            val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:${phoneNumber.trim()}"))
            context.startActivity(intent)
        }
    }

    Scaffold(
        topBar = {
            SubScreenTopBar(
                title = ticket.title,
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
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = ticket.title,
                    style = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface),
                    modifier = Modifier.weight(1f)
                )
                AssistChip(onClick = {}, label = { Text(Strings.statusLabel(ticket.status)) })
            }

            Spacer(modifier = Modifier.height(8.dp))

            RepairProgressTracker(
                status = ticket.status,
                isLocked = ticket.isLocked,
                isEmergencyOverride = ticket.isEmergencyOverride,
                lang = lang
            )

            Spacer(modifier = Modifier.height(12.dp))

            Text(
                text = "${ticket.category} • ${if (ticket.scope == "flat") Strings.scopeInsideFlat() else Strings.scopeCommonArea()} • Slot: ${ticket.preferredSlot}",
                style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            )

            Spacer(modifier = Modifier.height(16.dp))

            if ((ticket.status == "open" || ticket.status == "in_progress" || ticket.status == "awaiting_verification") && canViewOtp) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, PrimaryBlue),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                Icons.Default.ConfirmationNumber,
                                contentDescription = null,
                                tint = PrimaryBlue,
                                modifier = Modifier.size(28.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = Strings.completionOtpLabel(),
                                style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                            )
                        }
                        Spacer(modifier = Modifier.height(12.dp))

                        val otpSpaced = FormatUtils.toLocaleDigits(ticket.completionOtp.map { it.toString() }.joinToString("   "), lang)
                        Text(
                            text = otpSpaced,
                            fontSize = 32.sp,
                            fontWeight = FontWeight.ExtraBold,
                            fontFamily = FontFamily.Monospace,
                            letterSpacing = 2.sp,
                            color = PrimaryBlue
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = Strings.completionOtpDescription(),
                            style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Medium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                    }
                }
                Spacer(modifier = Modifier.height(16.dp))
            }

            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(text = Strings.ticketDescription(), style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface))
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(text = ticket.description, style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurfaceVariant))
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Issue Photos Section
            val totalIssuePhotos = ticket.issuePhotoUrls.size + pendingIssueJobs.size
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = if (lang == Language.EN) "Issue Photos ($totalIssuePhotos/2)" else "সমস্যার ছবি ($totalIssuePhotos/২)",
                        style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )
                    if (!ticket.isLocked && totalIssuePhotos < 2) {
                        OutlinedButton(
                            onClick = {
                                isReceiptUploadTarget = false
                                showPhotoPicker = true
                            },
                            shape = RoundedCornerShape(8.dp)
                        ) {
                            Text(if (lang == Language.EN) "+ Add Photo" else "+ ছবি যোগ করুন")
                        }
                    }
                }

                TicketPhotoStrip(
                    remoteUrls = ticket.issuePhotoUrls,
                    pendingJobs = pendingIssueJobs,
                    onPhotoClick = { selectedLightboxPhoto = it }
                )
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Dual-Gate Closure Panel
            if (ticket.status == "awaiting_verification") {
                DualGateClosurePanel(
                    ticket = ticket,
                    pendingJobs = pendingJobs,
                    otpErrors = otpErrors,
                    onAddReceiptClick = {
                        isReceiptUploadTarget = true
                        showPhotoPicker = true
                    },
                    onSubmitOtp = { otp ->
                        viewModel.enqueueOrSubmitCloseGate(
                            buildingId = bId,
                            ticketId = ticket.id,
                            otp = otp
                        )
                    }
                )
                Spacer(modifier = Modifier.height(16.dp))
            }

            // Receipt Audit Card
            if (ticket.receiptPhotoUrl.isNotBlank()) {
                ReceiptAuditCard(
                    ticket = ticket,
                    userRole = membership?.role ?: "tenant",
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

            Spacer(modifier = Modifier.height(16.dp))

            if (canViewFinancials && ticket.status == "awaiting_approval") {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, ColorDanger),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(modifier = Modifier.padding(18.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Info, contentDescription = null, tint = ColorDanger, modifier = Modifier.size(28.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = Strings.ownerPreApprovalNotice(),
                                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = ColorDanger)
                            )
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = "${Strings.totalCost()}: ${FormatUtils.formatTaka(ticket.totalCost, lang)}",
                            style = TextStyle(
                                fontSize = 20.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                                color = ColorDanger
                            )
                        )

                        if (canApprove && !ticket.isLocked) {
                            Spacer(modifier = Modifier.height(16.dp))
                            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Button(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                        if (ticket.totalCost > 2000.0) {
                                            showConfirmDialogOver2000 = true
                                        } else {
                                            viewModel.approveEstimate(ticket.id)
                                        }
                                    },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 56.dp),
                                    shape = RoundedCornerShape(12.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = StatusCompletedText),
                                    enabled = actionState == null
                                ) {
                                    Text(Strings.approveEstimate(), style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White), maxLines = 1, softWrap = false)
                                }
                                OutlinedButton(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                        viewModel.rejectTicket(ticket.id)
                                    },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 56.dp),
                                    shape = RoundedCornerShape(12.dp),
                                    border = BorderStroke(1.dp, ColorDanger),
                                    colors = ButtonDefaults.outlinedButtonColors(contentColor = ColorDanger),
                                    enabled = actionState == null
                                ) {
                                    Text(Strings.rejectEstimate(), style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = ColorDanger), maxLines = 1, softWrap = false)
                                }
                            }
                        }
                    }
                }
                Spacer(modifier = Modifier.height(16.dp))
            }

            if (canViewFinancials && (ticket.status == "awaiting_verification" || ticket.status == "completed")) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(modifier = Modifier.padding(18.dp)) {
                        Text(
                            text = Strings.itemizedExpenseBill(),
                            style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                        )
                        Spacer(modifier = Modifier.height(8.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(text = "${Strings.vendorName()}: ${ticket.vendorName}", style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurface))
                            if (ticket.vendorPhone.isNotBlank()) {
                                Button(
                                    onClick = { dialPhone(ticket.vendorPhone) },
                                    modifier = Modifier.heightIn(min = 44.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                                ) {
                                    Icon(Icons.Default.Call, contentDescription = null, modifier = Modifier.size(20.dp), tint = Color.White)
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(Strings.callButton(), color = Color.White)
                                }
                            }
                        }

                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "${Strings.partsCost()}: ${FormatUtils.formatTaka(ticket.partsCost, lang)}",
                            style = TextStyle(fontSize = 14.sp, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                        Text(
                            text = "${Strings.laborCost()}: ${FormatUtils.formatTaka(ticket.laborCost, lang)}",
                            style = TextStyle(fontSize = 14.sp, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                        Text(
                            text = "${Strings.pettyCashCost()}: ${FormatUtils.formatTaka(ticket.pettyCashCost, lang)}",
                            style = TextStyle(fontSize = 14.sp, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )

                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = "${Strings.totalCost()}: ${FormatUtils.formatTaka(ticket.totalCost, lang)}",
                            style = TextStyle(
                                fontSize = 20.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                                color = PrimaryBlue
                            )
                        )

                        if (canApprove && ticket.status == "awaiting_verification" && !ticket.isLocked) {
                            Spacer(modifier = Modifier.height(16.dp))
                            Button(
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    viewModel.confirmAndLockBill(ticket.id)
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 56.dp),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                                enabled = actionState == null
                            ) {
                                Icon(Icons.Default.CheckCircle, contentDescription = null, tint = Color.White)
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(Strings.confirmAndLockBill(), style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White), maxLines = 1, softWrap = false)
                            }
                        }

                        if (ticket.isLocked) {
                            Spacer(modifier = Modifier.height(12.dp))
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Lock, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(text = Strings.billLockedMessage(), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface))
                            }
                            Spacer(modifier = Modifier.height(14.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                OutlinedButton(
                                    onClick = {
                                        ReceiptPdfHelper.printOrSavePdf(
                                            context = context,
                                            ticket = ticket,
                                            buildingName = activeBuilding?.name ?: "Apartment",
                                            lang = lang
                                        )
                                    },
                                    modifier = Modifier
                                        .weight(1f)
                                        .heightIn(min = 56.dp),
                                    shape = RoundedCornerShape(12.dp),
                                    border = BorderStroke(1.dp, PrimaryBlue),
                                    colors = ButtonDefaults.outlinedButtonColors(contentColor = PrimaryBlue)
                                ) {
                                    Icon(Icons.Default.Print, contentDescription = "PDF", tint = PrimaryBlue)
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(if (lang == Language.EN) "PDF" else "পিডিএফ", style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold))
                                }

                                Button(
                                    onClick = { onOpenReceipt(ticket.id) },
                                    modifier = Modifier
                                        .weight(1f)
                                        .heightIn(min = 56.dp),
                                    shape = RoundedCornerShape(12.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                                ) {
                                    Icon(Icons.Default.Share, contentDescription = null, tint = Color.White)
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(Strings.shareReceipt(), style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White), maxLines = 1, softWrap = false)
                                }
                            }
                        }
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
                    isReceipt = isReceiptUploadTarget,
                    existingRemoteCount = ticket.issuePhotoUrls.size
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

    if (showConfirmDialogOver2000) {
        AlertDialog(
            onDismissRequest = { showConfirmDialogOver2000 = false },
            title = {
                Text(
                    text = if (lang == Language.EN) "Confirm Approval (> ৳2,000)" else "অনুমোদন নিশ্চিতকরণ (> ৳২,০০০)",
                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                )
            },
            text = {
                Text(
                    text = if (lang == Language.EN)
                        "Estimated cost is ${FormatUtils.formatTaka(ticket.totalCost, lang)} (over ৳2,000). Do you agree to proceed with this work?"
                    else
                        "কাজের আনুমানিক খরচ ${FormatUtils.formatTaka(ticket.totalCost, lang)} (৳২,০০০ এর বেশি)। আপনি কি এই খরচে কাজ শুরু করতে সম্মত?",
                    style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                        showConfirmDialogOver2000 = false
                        viewModel.approveEstimate(ticket.id)
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 56.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Text(if (lang == Language.EN) "Yes, Approve" else "হ্যাঁ, অনুমোদন দিন", style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White))
                }
            },
            dismissButton = {
                OutlinedButton(
                    onClick = { showConfirmDialogOver2000 = false },
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 56.dp),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Text(if (lang == Language.EN) "Cancel" else "বাতিল", style = TextStyle(fontSize = 15.sp))
                }
            },
            containerColor = MaterialTheme.colorScheme.surface
        )
    }
}
