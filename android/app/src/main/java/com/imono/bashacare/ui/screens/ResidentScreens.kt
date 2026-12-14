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
import com.imono.bashacare.ui.components.AppNavigationDrawer
import com.imono.bashacare.ui.components.AppBottomBar
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.CloudUpload
import com.imono.bashacare.data.model.toTicketSafe
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.rememberDrawerState
import com.imono.bashacare.ui.theme.LocalBashaCareColors
import com.imono.bashacare.ui.theme.LocalEasyMode
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.activity.result.PickVisualMediaRequest
import com.imono.bashacare.ui.components.BashaCarePhotoAddSection
import com.imono.bashacare.ui.components.BashaCarePhotoSection
import com.imono.bashacare.ui.components.DisplayPhotoItem
import com.imono.bashacare.util.MediaPickerHelper
import com.imono.bashacare.util.rememberBashaCareMediaLaunchers
import java.io.File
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
import androidx.compose.foundation.layout.PaddingValues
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
import androidx.compose.material.icons.automirrored.filled.Announcement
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
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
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
    val id: String,
    val titleEn: String,
    val titleBn: String,
    val category: String,
    val scope: String = "flat"
)

val dhakaChips = listOf(
    DhakaProblemChip("tap_leak", "Tap / Pipe Leak", "কল বা পাইপ লিক", "Plumbing"),
    DhakaProblemChip("toilet_flush", "Toilet Flush", "টয়লেট ফ্লাশ সমস্যা", "Plumbing"),
    DhakaProblemChip("ac_cooling", "AC Not Cooling", "এসি ঠান্ডা হচ্ছে না", "Electrical"),
    DhakaProblemChip("switch_breaker", "Switch / Breaker Trip", "সুইচ বা ব্রেকার ট্রিপ", "Electrical"),
    DhakaProblemChip("door_lock", "Door / Lock Issue", "দরজা বা তালা সমস্যা", "Civil"),
    DhakaProblemChip("wall_damp", "Wall Damp / Seepage", "দেয়ালের ড্যাম্প/পানি চুঁইয়ে পড়া", "Plumbing"),
    DhakaProblemChip("lift_problem", "Lift Problem", "লিফট সমস্যা", "Lift/Generator", scope = "common"),
    DhakaProblemChip("water_shortage", "Water Shortage", "পানির সমস্যা", "Plumbing", scope = "common")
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
    onNavigateToSettings: () -> Unit = {},
    onNavigateToFeedback: () -> Unit = {},
    onNavigateToTab: ((Int) -> Unit)? = null
) {
    val lang = AppLanguageState.currentLanguage
    val speechHelper = rememberSpeechHelper(lang)

    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val activeFlat by viewModel.activeFlat.collectAsState()
    val flatMoveInDates by viewModel.flatMoveInDates.collectAsState()
    val tickets by viewModel.buildingTickets.collectAsState()
    val notices by viewModel.buildingNotices.collectAsState()
    val readNoticeIds by viewModel.readNoticeIds.collectAsState()
    val roleViewMode by viewModel.roleViewMode.collectAsState()
    val serviceBills by viewModel.serviceBills.collectAsState()
    val pendingSyncCount by viewModel.pendingSyncCount.collectAsState()

    var showQuickGuideDialog by remember { mutableStateOf(false) }
    var showContactsSheet by remember { mutableStateOf(false) }
    var showBillInfoSheet by remember { mutableStateOf(false) }

    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isAdmin = membership?.isAdminRole() == true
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
            val isMoveInValid = !(isTenant && !isCommon && moveInDate > 0L && ticket.createdAt < moveInDate)
            (isCommon || isMyFlat) && isMoveInValid
        }
    }

    val openRepairBadgeCount = remember(myTickets) {
        myTickets.count { it.status == "open" || it.status == "in_progress" || it.status == "awaiting_approval" || it.status == "awaiting_verification" }
    }

    val unreadNoticeCount = remember(notices, readNoticeIds) {
        notices.count { it.id !in readNoticeIds }
    }

    val otpReadyTicket = remember(myTickets) {
        myTickets.find { it.status == "awaiting_verification" && it.completionOtp.isNotBlank() }
    }

    val latestTicket = myTickets.maxByOrNull { it.createdAt }
    val latestNotice = notices.maxByOrNull { it.createdAt }

    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val scope = rememberCoroutineScope()

    val unverifiedReceiptCount = remember(serviceBills) { serviceBills.count { it.status == "submitted" } }
    val summaryText = remember(unpaidBill, otpReadyTicket, openRepairBadgeCount, latestNotice, lang) {
        val billAmount = unpaidBill?.totalDue ?: 0.0
        val formattedBill = FormatUtils.formatTaka(billAmount, lang)
        if (lang == Language.BN) {
            var text = "বাসাকেয়ার সারসংক্ষেপ: "
            text += if (billAmount > 0) "আপনার চলতি বকেয়া $formattedBill। " else "আপনার কোনো বকেয়া বিল নেই। "
            if (otpReadyTicket != null) {
                val digits = otpReadyTicket.completionOtp.chunked(1).joinToString(" ")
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

    AppNavigationDrawer(
        drawerState = drawerState,
        viewModel = viewModel,
        user = user,
        building = activeBuilding,
        isManager = false,
        openRepairsCount = openRepairBadgeCount,
        unreadNoticesCount = unreadNoticeCount,
        onNavigateToHome = {},
        onNavigateToRepairs = onNavigateToRepairs,
        onNavigateToBills = onNavigateToBillsLedger,
        onNavigateToNotices = onNavigateToNotices,
        onNavigateToMembers = {},
        onNavigateToOperations = onNavigateToOperations,
        onNavigateToContacts = { showContactsSheet = true },
        onNavigateToQuickGuide = { showQuickGuideDialog = true },
        onNavigateToSettings = onNavigateToSettings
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
                        isLoading = isLoading,
                        onSwitchBuilding = { buildingId -> viewModel.setActiveBuilding(buildingId) },
                        onMenuClick = { scope.launch { drawerState.open() } },
                        onReadSummaryClick = { speechHelper.speak("home_summary", summaryText, lang) }
                    )

                    // Top Bar Extension: Dedicated Dynamic Sync Status Pill
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 6.dp),
                        horizontalArrangement = Arrangement.Start,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        // Dynamic Sync Status Pill (Theme Aware)
                        val isSynced = pendingSyncCount == 0
                        val bashaColors = LocalBashaCareColors.current
                        val containerBg = if (isSynced) bashaColors.statusVerifiedContainer else bashaColors.statusPendingContainer
                        val contentColor = if (isSynced) bashaColors.statusVerifiedText else bashaColors.statusPendingText

                        Surface(
                            shape = RoundedCornerShape(20.dp),
                            color = containerBg,
                            border = BorderStroke(1.dp, contentColor.copy(alpha = 0.4f))
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = if (isSynced) Icons.Default.CheckCircle else Icons.Default.CloudUpload,
                                    contentDescription = null,
                                    tint = contentColor,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = if (isSynced) Strings.statusSaved(lang) else Strings.statusPendingSync(pendingSyncCount, lang),
                                    style = TextStyle(
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = contentColor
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
                    pendingCount = openRepairBadgeCount,
                    isManager = false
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
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // Stitch Screen Component 1: Needs Your Action OTP Card
                if (otpReadyTicket != null) {
                    val formattedOtp = otpReadyTicket.completionOtp?.chunked(1)?.joinToString("   ") ?: ""
                    val isSpeakingOtp = speechHelper.currentlySpeakingId == "otp_${otpReadyTicket.id}"

                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer),
                        border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.35f)),
                        shape = RoundedCornerShape(20.dp)
                    ) {
                        Column(
                            modifier = Modifier.padding(20.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = Icons.Default.Lock,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.primary,
                                    modifier = Modifier.size(24.dp)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = Strings.needsYourAction(lang),
                                    style = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                )
                            }

                            Text(
                                text = Strings.otpBuildingManagerNotice(lang),
                                style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            )

                            // Formatted OTP Digits Box with Tabular Numerals
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                                color = Color.White,
                                border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outline)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 16.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = formattedOtp,
                                        style = TextStyle(
                                            fontSize = 32.sp,
                                            fontWeight = FontWeight.ExtraBold,
                                            letterSpacing = 0.16.sp,
                                            color = MaterialTheme.colorScheme.onSurface,
                                            fontFeatureSettings = "tnum"
                                        )
                                    )
                                }
                            }

                            // Solid 56.dp CTA Button
                            Button(
                                onClick = {
                                    speechHelper.speakOtp("otp_${otpReadyTicket.id}", otpReadyTicket.completionOtp, targetLang = lang)
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 56.dp),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = if (isSpeakingOtp) ColorDanger else PrimaryBlue,
                                    contentColor = Color.White
                                )
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.Center
                                ) {
                                    Icon(
                                        imageVector = if (isSpeakingOtp) Icons.Default.Stop else Icons.AutoMirrored.Filled.VolumeUp,
                                        contentDescription = null,
                                        modifier = Modifier.size(22.dp)
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = if (isSpeakingOtp) Strings.stopAudio(lang) else Strings.listenToCode(lang),
                                        style = TextStyle(fontSize = 17.sp, fontWeight = FontWeight.Bold)
                                    )
                                }
                            }
                        }
                    }
                }

                // Stitch Screen Component 2: Monthly Service Bill Card
                val billStatusText = when {
                    unpaidBill != null -> if (lang == Language.EN) "Due" else "বকেয়া"
                    unverifiedReceiptCount > 0 -> if (lang == Language.EN) "Unverified" else "যাচাইহীন"
                    else -> if (lang == Language.EN) "Paid" else "পরিশোধিত"
                }
                val billStatusBg = when {
                    unpaidBill != null -> StatusPendingContainer
                    unverifiedReceiptCount > 0 -> StatusOpenContainer
                    else -> StatusCompletedContainer
                }
                val billStatusColor = when {
                    unpaidBill != null -> StatusPendingText
                    unverifiedReceiptCount > 0 -> StatusOpenText
                    else -> StatusCompletedText
                }

                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outline),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = if (lang == Language.EN) "Monthly Service Bill" else "মাসিক সার্ভিস বিল",
                                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                )
                                Text(
                                    text = if (lang == Language.EN) "December 2026" else "ডিসেম্বর ২০২৬",
                                    style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                )
                            }

                            Surface(
                                shape = RoundedCornerShape(20.dp),
                                color = billStatusBg
                            ) {
                                Text(
                                    text = billStatusText,
                                    style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = billStatusColor),
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                                )
                            }
                        }

                        Text(
                            text = FormatUtils.formatTaka(unpaidBill?.totalDue ?: 0.0, lang),
                            style = TextStyle(
                                fontSize = 28.sp,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurface,
                                fontFeatureSettings = "tnum"
                            )
                        )

                        // Outlined 56.dp Button (does not compete visually with solid blue OTP CTA)
                        OutlinedButton(
                            onClick = { showBillInfoSheet = true },
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 56.dp),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.5.dp, PrimaryBlue),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = PrimaryBlue)
                        ) {
                            Text(
                                text = Strings.viewBillPaymentInfo(lang),
                                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold)
                            )
                        }
                    }
                }

                // Stitch Screen Component 3: Open Repairs & Primary Action Card
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outline),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = if (lang == Language.EN) "Open Repairs" else "চলমান মেরামত",
                                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                )
                                Text(
                                    text = if (openRepairBadgeCount == 0)
                                        (if (lang == Language.EN) "No active repair requests" else "কোনো সক্রিয় কাজ নেই")
                                    else
                                        "${FormatUtils.toLocaleDigits(openRepairBadgeCount, lang)} ${if (lang == Language.EN) "active tickets" else "টি সমস্যা সক্রিয়"}",
                                    style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                )
                            }

                            TextButton(onClick = onNavigateToRepairs) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = if (lang == Language.EN) "View All" else "সব দেখুন",
                                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                                    )
                                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = PrimaryBlue)
                                }
                            }
                        }

                        // Full-width Solid 56.dp CTA Button
                        Button(
                            onClick = onNavigateToCreateTicket,
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 56.dp),
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = PrimaryBlue,
                                contentColor = Color.White
                            )
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.Center
                            ) {
                                Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(24.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = Strings.reportProblemButton(lang),
                                    style = TextStyle(fontSize = 17.sp, fontWeight = FontWeight.Bold)
                                )
                            }
                        }
                    }
                }

                // Stitch Component 4: Feedback & Management Chat Tile Card
                val unreadFeedbackCount by viewModel.unreadFeedbackCount.collectAsState()
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onNavigateToFeedback() },
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outline),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(18.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = PrimaryBlue.copy(alpha = 0.12f)
                            ) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.Chat,
                                    contentDescription = null,
                                    tint = PrimaryBlue,
                                    modifier = Modifier.padding(10.dp).size(24.dp)
                                )
                            }
                            Column {
                                Text(
                                    text = Strings.feedbackAndChat(lang),
                                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                )
                                Text(
                                    text = if (lang == Language.EN) "Chat with building management" else "বিল্ডিং ম্যানেজমেন্টের সাথে কথা বলুন",
                                    style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                )
                            }
                        }

                        Row(verticalAlignment = Alignment.CenterVertically) {
                            if (unreadFeedbackCount > 0) {
                                Surface(
                                    shape = CircleShape,
                                    color = PrimaryBlue
                                ) {
                                    Text(
                                        text = unreadFeedbackCount.toString(),
                                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White),
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                                    )
                                }
                                Spacer(modifier = Modifier.width(6.dp))
                            }
                            Icon(Icons.Default.ChevronRight, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }

                // Recent Maintenance Section
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = Strings.recentMaintenanceTickets(lang),
                        style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )

                    if (latestTicket == null) {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outline),
                            shape = RoundedCornerShape(16.dp)
                        ) {
                            Text(
                                text = if (lang == Language.EN) "No repair history yet" else "এখনো কোনো মেরামতের তথ্য নেই",
                                style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurfaceVariant),
                                modifier = Modifier.padding(18.dp)
                            )
                        }
                    } else {
                        TicketItemCard(ticket = latestTicket, onClick = onNavigateToRepairs)
                    }
                }
            }
        }
    }

    if (showBillInfoSheet) {
        com.imono.bashacare.ui.components.BillPaymentInfoSheet(
            bill = unpaidBill,
            building = activeBuilding,
            flatId = activeFlat?.flatNumber ?: "",
            onDismiss = { showBillInfoSheet = false }
        )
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
    onTicketClick: (String) -> Unit,
    onNavigateToTab: ((Int) -> Unit)? = null
) {
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val activeFlat by viewModel.activeFlat.collectAsState()
    val flatMoveInDates by viewModel.flatMoveInDates.collectAsState()
    val tickets by viewModel.buildingTickets.collectAsState()

    val lang = AppLanguageState.currentLanguage
    androidx.activity.compose.BackHandler { onNavigateToTab?.invoke(0) }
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

    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val darkTheme by viewModel.darkTheme.collectAsState()

    AppNavigationDrawer(
        drawerState = drawerState,
        viewModel = viewModel,
        user = user,
        building = activeBuilding,
        isManager = false,
        openRepairsCount = activeCount,
        onNavigateToHome = { onNavigateToTab?.invoke(0) },
        onNavigateToRepairs = {},
        onNavigateToBills = { onNavigateToTab?.invoke(2) },
        onNavigateToNotices = {},
        onNavigateToMembers = {},
        onNavigateToOperations = {},
        onNavigateToContacts = {},
        onNavigateToQuickGuide = {},
        onNavigateToSettings = { onNavigateToTab?.invoke(3) },
        onNavigateToCreateTicket = onCreateTicketClick,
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
                    selectedTab = 1,
                    onTabSelected = { tab ->
                        if (tab != 1) onNavigateToTab?.invoke(tab)
                    },
                    pendingCount = activeCount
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

                        HealthSummaryCard(
                            icon = Icons.AutoMirrored.Filled.Announcement,
                            categoryLabel = notice.title,
                            statusText = if (lang == Language.EN) "Notice" else "নোটিশ",
                            statusContainerColor = StatusOpenContainer,
                            statusTextColor = StatusOpenText
                        ) {
                            Text(
                                text = notice.body,
                                style = MaterialTheme.typography.bodyMedium.copy(color = MaterialTheme.colorScheme.onSurfaceVariant)
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            Button(
                                onClick = {
                                    speechHelper.speak(speechId, "${notice.title}. ${notice.body}", lang)
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 48.dp),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = if (isSpeaking) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primaryContainer,
                                    contentColor = if (isSpeaking) MaterialTheme.colorScheme.onError else MaterialTheme.colorScheme.onPrimaryContainer
                                )
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.Center
                                ) {
                                    Icon(
                                        imageVector = if (isSpeaking) Icons.Default.Stop else Icons.AutoMirrored.Filled.VolumeUp,
                                        contentDescription = null,
                                        modifier = Modifier.size(20.dp)
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = if (isSpeaking)
                                            (if (lang == Language.EN) "Stop Audio" else "পড়া বন্ধ করুন")
                                        else
                                            (if (lang == Language.EN) "🔊 Listen to Notice" else "🔊 নোটিশ শুনুন"),
                                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                    )
                                }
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
                    Button(
                        onClick = onClick,
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 44.dp),
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                    ) {
                        Text(
                            text = if (lang == Language.EN) "View Details" else "বিস্তারিত দেখুন",
                            style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Color.White),
                            maxLines = 1,
                            softWrap = false
                        )
                    }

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
                            try {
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

/**
 * Raised Maintenance Ticket composable (Stitch node_11187166873716504706)
 * Features single-column numbered steps, canonical category mapping, and native voice-to-text.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CreateTicketScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onTicketCreated: (String) -> Unit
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
    var isEmergencyOverride by remember { mutableStateOf(false) }
    var localError by remember { mutableStateOf<String?>(null) }
    val snackbarHostState = remember { SnackbarHostState() }

    var selectedDraftFilePaths by rememberSaveable { mutableStateOf<List<String>>(emptyList()) }
    var compressingDraftCount by remember { mutableStateOf(0) }

    val draftMediaLaunchers = rememberBashaCareMediaLaunchers(
        maxRemainingSlots = (3 - selectedDraftFilePaths.size).coerceAtLeast(0),
        onImagesSelected = { uris ->
            uris.take((3 - selectedDraftFilePaths.size).coerceAtLeast(0)).forEach { uri ->
                compressingDraftCount += 1
                viewModel.prepareDraftIssuePhoto(
                    sourceUri = uri,
                    onReady = { file ->
                        compressingDraftCount = (compressingDraftCount - 1).coerceAtLeast(0)
                        if (selectedDraftFilePaths.size < 3 && file.absolutePath !in selectedDraftFilePaths) {
                            selectedDraftFilePaths = selectedDraftFilePaths + file.absolutePath
                        } else if (selectedDraftFilePaths.size >= 3) {
                            file.delete()
                        }
                    },
                    onError = { err ->
                        compressingDraftCount = (compressingDraftCount - 1).coerceAtLeast(0)
                        localError = err
                        Toast.makeText(context, err, Toast.LENGTH_LONG).show()
                    }
                )
            }
        },
        onError = { err ->
            localError = err
            Toast.makeText(context, err, Toast.LENGTH_LONG).show()
        }
    )

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    val slots = listOf(
        "9AM-12PM" to Strings.slotMorning(lang),
        "12PM-5PM" to Strings.slotAfternoon(lang),
        "5PM-9PM" to Strings.slotEvening(lang)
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
            putExtra(RecognizerIntent.EXTRA_PROMPT, Strings.speakProblemPrompt(lang))
        }
        try {
            speechLauncher.launch(intent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(context, if (lang == Language.BN) "স্পিচ ইনপুট উপলব্ধ নেই" else "Speech recognition not available", Toast.LENGTH_SHORT).show()
        }
    }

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
                title = Strings.createTicketButton(lang),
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
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // STEP 1: What needs repair?
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outline),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = Strings.stepWhatNeedsRepair(lang),
                        style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )

                    // 5 Choice Categories
                    val categoryChoices = listOf(
                        Triple("Plumbing", Strings.catPlumbingWater(lang), Icons.Default.Build),
                        Triple("Electrical", Strings.catElectricalAc(lang), Icons.Default.Bolt),
                        Triple("Civil", Strings.catDoorLockIntercom(lang), Icons.Default.Handyman),
                        Triple("Lift/Generator", Strings.catLiftCommonArea(lang), Icons.Default.Elevator),
                        Triple("Other", Strings.catOtherIssue(lang), Icons.Default.Construction)
                    )

                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        categoryChoices.forEach { (catKey, catLabel, catIcon) ->
                            val isSelected = category == catKey
                            Surface(
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    category = catKey
                                },
                                shape = RoundedCornerShape(12.dp),
                                color = if (isSelected) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.5.dp, if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 52.dp)
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(
                                        imageVector = catIcon,
                                        contentDescription = null,
                                        tint = if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                        modifier = Modifier.size(24.dp)
                                    )
                                    Spacer(modifier = Modifier.width(12.dp))
                                    Text(
                                        text = catLabel,
                                        style = TextStyle(
                                            fontSize = 16.sp,
                                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                            color = if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
                                        )
                                    )
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(4.dp))

                    // Location Scope
                    Text(
                        text = Strings.scopeLabel(lang),
                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Surface(
                            onClick = {
                                scope = "flat"
                                if (selectedFlatId.isBlank() || selectedFlatId == "COMMON") {
                                    selectedFlatId = assignedFlats.firstOrNull().orEmpty()
                                }
                            },
                            modifier = Modifier.weight(1f).heightIn(min = 48.dp),
                            shape = RoundedCornerShape(10.dp),
                            color = if (scope == "flat") MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.5.dp, if (scope == "flat") MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Text(
                                    text = Strings.scopeInsideFlat(lang),
                                    style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = if (scope == "flat") MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface)
                                )
                            }
                        }

                        Surface(
                            onClick = {
                                scope = "common"
                                selectedFlatId = "COMMON"
                            },
                            modifier = Modifier.weight(1f).heightIn(min = 48.dp),
                            shape = RoundedCornerShape(10.dp),
                            color = if (scope == "common") MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.5.dp, if (scope == "common") MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Text(
                                    text = Strings.scopeCommonArea(lang),
                                    style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = if (scope == "common") MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface)
                                )
                            }
                        }
                    }

                    if (scope == "flat" && assignedFlats.size > 1) {
                        Text(
                            text = if (lang == Language.EN) "Select Flat" else "ফ্ল্যাট নির্বাচন করুন",
                            style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                        )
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
                                    shape = RoundedCornerShape(10.dp),
                                    color = if (isSelected) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.surface,
                                    border = BorderStroke(1.5.dp, if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant),
                                    modifier = Modifier.heightIn(min = 44.dp)
                                ) {
                                    Box(
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = if (lang == Language.EN) "Flat $flatOpt" else "ফ্ল্যাট ${FormatUtils.toLocaleDigits(flatOpt, lang)}",
                                            style = TextStyle(
                                                fontSize = 14.sp,
                                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                                color = if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
                                            )
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // STEP 2: Speak Problem (Voice-to-Text)
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outline),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = Strings.stepSpeakProblem(lang),
                        style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )

                    Button(
                        onClick = { launchSpeechInput() },
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 56.dp),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = PrimaryBlue,
                            contentColor = Color.White
                        )
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center
                        ) {
                            Icon(Icons.Default.Mic, contentDescription = null, modifier = Modifier.size(24.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = Strings.speakProblemPrompt(lang),
                                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold)
                            )
                        }
                    }
                }
            }

            // STEP 3: Written Note or Photo (Optional)
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outline),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = Strings.stepWrittenNotesPhotos(lang),
                        style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )

                    OutlinedTextField(
                        value = title,
                        onValueChange = { title = it; localError = null },
                        label = { Text(Strings.ticketTitle(lang)) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = description,
                        onValueChange = { description = it; localError = null },
                        label = { Text(Strings.ticketDescription(lang)) },
                        minLines = 3,
                        modifier = Modifier.fillMaxWidth()
                    )

                    val draftPhotos = remember(selectedDraftFilePaths) {
                        selectedDraftFilePaths.mapIndexedNotNull { idx, path ->
                            val file = File(path)
                            if (!file.exists()) return@mapIndexedNotNull null
                            DisplayPhotoItem(
                                id = "draft_${idx}_${file.name}",
                                model = file,
                                isQueued = false,
                                isSaved = false,
                                sizeBytes = file.length()
                            )
                        }
                    }

                    BashaCarePhotoSection(
                        photos = draftPhotos,
                        maxPhotos = 3,
                        title = Strings.issuePhotosTitle(lang),
                        subtitle = Strings.issuePhotosHelper(lang),
                        isUploading = compressingDraftCount > 0,
                        uploadStatusText = if (compressingDraftCount > 0) {
                            if (lang == Language.BN) "ছবি প্রস্তুত হচ্ছে..." else "Preparing & compressing photo..."
                        } else null,
                        onTakePhotoClick = { draftMediaLaunchers.launchCamera() },
                        onChooseGalleryClick = { draftMediaLaunchers.launchGallery() },
                        onRemovePhotoClick = { item ->
                            val fileToRemove = item.model as? File
                            if (fileToRemove != null) {
                                selectedDraftFilePaths = selectedDraftFilePaths.filter { it != fileToRemove.absolutePath }
                                fileToRemove.delete()
                            }
                        }
                    )
                }
            }

            // STEP 4: How urgent is this?
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outline),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = Strings.stepUrgencyLevel(lang),
                        style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )

                    // Urgency Choice Cards
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Surface(
                            onClick = { isEmergencyOverride = false },
                            modifier = Modifier.weight(1f).heightIn(min = 54.dp),
                            shape = RoundedCornerShape(12.dp),
                            color = if (!isEmergencyOverride) PrimaryBlue.copy(alpha = 0.12f) else MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.5.dp, if (!isEmergencyOverride) PrimaryBlue else MaterialTheme.colorScheme.outline)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                RadioButton(selected = !isEmergencyOverride, onClick = { isEmergencyOverride = false })
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = Strings.urgencyStandardVisit(lang),
                                    style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = if (!isEmergencyOverride) PrimaryBlue else MaterialTheme.colorScheme.onSurface)
                                )
                            }
                        }

                        Surface(
                            onClick = { isEmergencyOverride = true },
                            modifier = Modifier.weight(1f).heightIn(min = 54.dp),
                            shape = RoundedCornerShape(12.dp),
                            color = if (isEmergencyOverride) ColorDanger.copy(alpha = 0.14f) else MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.5.dp, if (isEmergencyOverride) ColorDanger else MaterialTheme.colorScheme.outline)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                RadioButton(selected = isEmergencyOverride, onClick = { isEmergencyOverride = true })
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = Strings.urgencyUrgentHelpNeeded(lang),
                                    style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = if (isEmergencyOverride) ColorDanger else MaterialTheme.colorScheme.onSurface)
                                )
                            }
                        }
                    }

                    // Slot Picker
                    Text(
                        text = Strings.preferredSlot(lang),
                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        slots.forEach { (slotKey, slotLabel) ->
                            val isSelected = preferredSlot == slotKey
                            Surface(
                                onClick = { preferredSlot = slotKey },
                                shape = RoundedCornerShape(10.dp),
                                color = if (isSelected) PrimaryBlue.copy(alpha = 0.12f) else MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.outline),
                                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 14.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    RadioButton(selected = isSelected, onClick = { preferredSlot = slotKey })
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = slotLabel,
                                        style = TextStyle(fontSize = 14.sp, fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal, color = MaterialTheme.colorScheme.onSurface)
                                    )
                                }
                            }
                        }
                    }

                    (localError ?: errorState)?.let { err ->
                        Text(
                            text = err,
                            color = ColorDanger,
                            style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Medium)
                        )
                    }

                    // Full Width Solid 56.dp Submit CTA
                    Button(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            val resolvedFlat = if (scope == "common") "COMMON" else selectedFlatId.ifBlank { assignedFlats.firstOrNull().orEmpty() }
                            when {
                                title.isBlank() || description.isBlank() -> {
                                    localError = if (lang == Language.EN)
                                        "Please enter both a problem title and description."
                                    else
                                        "অনুগ্রহ করে সমস্যার শিরোনাম এবং বিবরণ লিখুন।"
                                }
                                scope == "flat" && resolvedFlat.isBlank() -> {
                                    localError = if (lang == Language.EN)
                                        "Please select a flat unit."
                                    else
                                        "অনুগ্রহ করে ফ্ল্যাট নির্বাচন করুন।"
                                }
                                else -> {
                                    localError = null
                                    val draftFiles = selectedDraftFilePaths.map { File(it) }.filter { it.exists() && it.length() > 0L }
                                    viewModel.createTicket(
                                        targetFlatId = resolvedFlat,
                                        title = title,
                                        description = description,
                                        category = category,
                                        scope = scope,
                                        isInterFlat = isInterFlat,
                                        preferredSlot = preferredSlot,
                                        preCompressedFiles = draftFiles,
                                        onError = { err ->
                                            localError = err
                                            Toast.makeText(context, err, Toast.LENGTH_LONG).show()
                                        }
                                    ) { createdId ->
                                        Toast.makeText(context, if (lang == Language.EN) "Ticket Submitted!" else "সমস্যা জমা দেওয়া হয়েছে!", Toast.LENGTH_SHORT).show()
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
                            Text(
                                text = Strings.sendRepairRequest(lang),
                                style = TextStyle(fontSize = 17.sp, fontWeight = FontWeight.Bold, color = Color.White)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun TicketDetailResidentScreen(
    ticketId: String,
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onOpenReceipt: (String) -> Unit,
    onCompleteJobClick: (String) -> Unit = {}
) {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    val lang = AppLanguageState.currentLanguage

    var fetchedTicket by remember { mutableStateOf<Ticket?>(null) }
    var isFetching by remember { mutableStateOf(false) }

    val tickets by viewModel.buildingTickets.collectAsState()
    val ticket = remember(tickets, fetchedTicket, ticketId) {
        tickets.find { it.id == ticketId } ?: fetchedTicket
    }

    LaunchedEffect(ticketId, tickets) {
        if (tickets.none { it.id == ticketId } && fetchedTicket == null) {
            isFetching = true
            try {
                val snapshot = com.google.firebase.firestore.FirebaseFirestore.getInstance()
                    .collection("tickets")
                    .document(ticketId)
                    .get()
                    .await()
                if (snapshot.exists()) {
                    fetchedTicket = snapshot.toTicketSafe()
                }
            } catch (_: Exception) {
            } finally {
                isFetching = false
            }
        }
    }
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val uploadStates by viewModel.ticketUploadStates.collectAsState()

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

    val issueLaunchers = rememberBashaCareMediaLaunchers(
        maxRemainingSlots = (3 - ((ticket?.issuePhotoUrls?.size ?: 0) + pendingIssueJobs.size)).coerceAtLeast(0),
        onImagesSelected = { uris ->
            val currentTicket = ticket ?: return@rememberBashaCareMediaLaunchers
            val resolvedBuildingId = bId.ifBlank { viewModel.resolveActiveBuildingId(viewModel.userDoc.value) }
            uris.forEach { uri ->
                viewModel.enqueueTicketPhoto(
                    buildingId = resolvedBuildingId,
                    ticketId = currentTicket.id,
                    sourceUri = uri,
                    kind = "ISSUE_PHOTO",
                    existingRemoteCount = currentTicket.issuePhotoUrls.size,
                    onError = { err -> Toast.makeText(context, err, Toast.LENGTH_LONG).show() }
                )
            }
        },
        onError = { err -> Toast.makeText(context, err, Toast.LENGTH_LONG).show() }
    )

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
            try {
                val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:${phoneNumber.trim()}"))
                context.startActivity(intent)
            } catch (_: Exception) {}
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
            val issueUploadUi = uploadStates["${ticket.id}_ISSUE_PHOTO"]
            val displayIssuePhotos = remember(ticket.issuePhotoUrls, pendingIssueJobs) {
                val remotes = ticket.issuePhotoUrls.mapIndexed { idx, url ->
                    DisplayPhotoItem(
                        id = "remote_$idx",
                        model = url,
                        isQueued = false,
                        isSaved = true
                    )
                }
                val pendings = pendingIssueJobs.mapNotNull { job ->
                    val path = job.localFilePath ?: return@mapNotNull null
                    val file = File(path)
                    if (!file.exists()) return@mapNotNull null
                    DisplayPhotoItem(
                        id = "job_${job.id}",
                        model = file,
                        isQueued = true,
                        isFailed = !job.lastError.isNullOrBlank(),
                        errorMessage = job.lastError,
                        isUploading = false,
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
                isLocked = ticket.isLocked,
                canRemove = !ticket.isLocked,
                isUploading = issueUploadUi?.isUploading == true,
                uploadStatusText = issueUploadUi?.stageLabel?.takeIf { issueUploadUi.isUploading && it.isNotBlank() },
                errorMessage = issueUploadUi?.errorMessage,
                onTakePhotoClick = { issueLaunchers.launchCamera() },
                onChooseGalleryClick = { issueLaunchers.launchGallery() },
                onRemovePhotoClick = { item ->
                    if (!ticket.isLocked && item.id.startsWith("job_")) {
                        viewModel.removePendingMediaJob(item.id.removePrefix("job_"))
                    }
                },
                onRetryPhotoClick = { item ->
                    if (!ticket.isLocked && item.id.startsWith("job_")) {
                        viewModel.retryPendingMediaJob(item.id.removePrefix("job_")) { err ->
                            Toast.makeText(context, err, Toast.LENGTH_LONG).show()
                        }
                    }
                }
            )

            Spacer(modifier = Modifier.height(16.dp))

            val pendingProofJobs = remember(ticketJobs) { ticketJobs.filter { it.kind == "PROOF_PHOTO" } }
            val displayProofPhotos = remember(ticket.proofPhotoUrls, pendingProofJobs) {
                val remotes = ticket.proofPhotoUrls.mapIndexed { idx, url ->
                    DisplayPhotoItem(id = "proof_$idx", model = url, isSaved = true)
                }
                val pendings = pendingProofJobs.mapNotNull { job ->
                    val path = job.localFilePath ?: return@mapNotNull null
                    val file = File(path)
                    if (!file.exists()) return@mapNotNull null
                    DisplayPhotoItem(
                        id = "proof_job_${job.id}",
                        model = file,
                        isQueued = true,
                        isFailed = !job.lastError.isNullOrBlank(),
                        errorMessage = job.lastError,
                        isSaved = false
                    )
                }
                remotes + pendings
            }

            if (displayProofPhotos.isNotEmpty()) {
                BashaCarePhotoSection(
                    photos = displayProofPhotos,
                    maxPhotos = 2,
                    title = Strings.proofOfWorkTitle(lang),
                    subtitle = Strings.proofOfWorkHelper(lang),
                    isLocked = true,
                    onTakePhotoClick = {},
                    onChooseGalleryClick = {}
                )
                Spacer(modifier = Modifier.height(16.dp))
            }

            val pendingReceiptJobs = remember(ticketJobs) { ticketJobs.filter { it.kind == "RECEIPT_PHOTO" } }
            val allReceiptUrls = remember(ticket) { ticket.getAllReceiptPhotoUrls() }
            val displayReceiptPhotos = remember(allReceiptUrls, pendingReceiptJobs) {
                val remotes = allReceiptUrls.mapIndexed { idx, url ->
                    DisplayPhotoItem(id = "receipt_$idx", model = url, isSaved = true)
                }
                val pendings = pendingReceiptJobs.mapNotNull { job ->
                    val path = job.localFilePath ?: return@mapNotNull null
                    val file = File(path)
                    if (!file.exists()) return@mapNotNull null
                    DisplayPhotoItem(
                        id = "receipt_job_${job.id}",
                        model = file,
                        isQueued = true,
                        isFailed = !job.lastError.isNullOrBlank(),
                        errorMessage = job.lastError,
                        isSaved = false
                    )
                }
                remotes + pendings
            }

            if (displayReceiptPhotos.isNotEmpty()) {
                BashaCarePhotoSection(
                    photos = displayReceiptPhotos,
                    maxPhotos = 2,
                    title = Strings.receiptPhotosTitle(lang),
                    subtitle = Strings.receiptPhotosHelper(lang),
                    isRequired = ticket.totalCost > 0,
                    isLocked = true,
                    onTakePhotoClick = {},
                    onChooseGalleryClick = {}
                )
                Spacer(modifier = Modifier.height(16.dp))
            }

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
                    },
                    onRemoveReceiptJob = { job -> viewModel.removePendingMediaJob(job.id) },
                    onRetryReceiptJob = { job ->
                        viewModel.retryPendingMediaJob(job.id) { err ->
                            Toast.makeText(context, err, Toast.LENGTH_LONG).show()
                        }
                    }
                )
                Spacer(modifier = Modifier.height(16.dp))
            }

            // Receipt Audit Card
            if (allReceiptUrls.isNotEmpty()) {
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

            if ((isAdmin || isPureManager) && !ticket.isLocked) {
                Spacer(modifier = Modifier.height(16.dp))
                Button(
                    onClick = { onCompleteJobClick(ticket.id) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 56.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Icon(Icons.Default.Build, contentDescription = null, tint = Color.White, modifier = Modifier.size(20.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (lang == Language.EN) "Complete Job / Add Proof & Receipts" else "কাজ সম্পন্ন ও রশিদ প্রদান করুন",
                        style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    )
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

@Preview(showBackground = true)
@Composable
fun ResidentHomeDashboardPreview() {
    com.imono.bashacare.ui.theme.BashaCareTheme {
        Surface(modifier = Modifier.fillMaxSize()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text(
                    text = "BASHACARE",
                    style = TextStyle(fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, color = PrimaryBlue)
                )
                Text(
                    text = "BashaCare Residential • Flat 4A",
                    style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                )
            }
        }
    }
}

@Preview(showBackground = true)
@Composable
fun RaiseMaintenanceTicketPreview() {
    com.imono.bashacare.ui.theme.BashaCareTheme {
        Surface(modifier = Modifier.fillMaxSize()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text(
                    text = "1. What needs repair?",
                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold)
                )
            }
        }
    }
}

@Preview(showBackground = true)
@Composable
fun CompletedTicketReceiptAuditPreview() {
    com.imono.bashacare.ui.theme.BashaCareTheme {
        Surface(modifier = Modifier.fillMaxSize()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text(
                    text = "Completed Ticket & Receipt Audit",
                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold)
                )
            }
        }
    }
}

