package com.imono.bashacare.ui.screens

import android.widget.Toast
import androidx.compose.runtime.LaunchedEffect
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Announcement
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Payment
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.filled.Receipt
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DrawerState
import androidx.compose.material.icons.automirrored.filled.Announcement
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.model.getAssignedFlats
import com.imono.bashacare.ui.components.AppBottomBar
import com.imono.bashacare.ui.components.AppNavigationDrawer
import com.imono.bashacare.ui.components.BashaCareCard
import com.imono.bashacare.ui.components.BashaCareOutlinedButton
import com.imono.bashacare.ui.components.BashaCarePrimaryButton
import com.imono.bashacare.ui.components.BashaCareStatusBadge
import com.imono.bashacare.ui.components.BashaCareSyncBanner
import com.imono.bashacare.ui.components.BashaCareTopBar
import com.imono.bashacare.ui.components.BillPaymentInfoSheet
import com.imono.bashacare.ui.components.HomeHeaderCard
import com.imono.bashacare.ui.components.SeniorQuickBar
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.ColorSuccess
import com.imono.bashacare.ui.theme.ColorWarning
import com.imono.bashacare.ui.theme.LocalBashaCareColors
import com.imono.bashacare.ui.theme.LocalEasyMode
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.theme.StatusCompletedContainer
import com.imono.bashacare.ui.theme.StatusCompletedText
import com.imono.bashacare.ui.theme.StatusPendingContainer
import com.imono.bashacare.ui.theme.StatusPendingText
import com.imono.bashacare.ui.viewmodel.AdminSubScreen
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.ui.viewmodel.RoleViewMode
import com.imono.bashacare.util.FormatUtils
import com.imono.bashacare.util.rememberSpeechHelper
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AdminFusedHomeScreen(
    viewModel: MainViewModel,
    onNavigateToCreateTicket: () -> Unit,
    onNavigateToUnverifiedReceipts: () -> Unit,
    onNavigateToResidentsDirectory: () -> Unit,
    onNavigateToBuildingSettings: () -> Unit,
    onNavigateToBillsLedger: () -> Unit,
    onNavigateToRepairs: () -> Unit,
    onNavigateToTicketDetail: (String) -> Unit,
    onNavigateToNotices: (() -> Unit)? = null,
    onNavigateToOperations: (() -> Unit)? = null,
    onNavigateToFeedback: () -> Unit = {},
    onNavigateToTab: ((Int) -> Unit)? = null
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val lang = AppLanguageState.currentLanguage
    val isBn = lang == Language.BN
    val speechHelper = rememberSpeechHelper(lang)
    val bashaColors = LocalBashaCareColors.current

    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val tickets by viewModel.buildingTickets.collectAsState()
    val notices by viewModel.buildingNotices.collectAsState()
    val readNoticeIds by viewModel.readNoticeIds.collectAsState()
    val serviceBills by viewModel.serviceBills.collectAsState()
    val pendingSyncCount by viewModel.pendingSyncCount.collectAsState()
    val roleViewMode by viewModel.roleViewMode.collectAsState()
    val darkTheme by viewModel.darkTheme.collectAsState()
    val isNavigating by viewModel.isNavigating.collectAsState()
    val actionState by viewModel.actionState.collectAsState()
    val isLoading = isNavigating || actionState != null

    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val assignedFlats = remember(membership) { getAssignedFlats(membership) }
    val flatDisplay = if (assignedFlats.isNotEmpty()) assignedFlats.joinToString(", ") else membership?.flatId.orEmpty()

    var showBillInfoSheet by remember { mutableStateOf(false) }
    var showContactsSheet by remember { mutableStateOf(false) }
    var showQuickGuideDialog by remember { mutableStateOf(false) }

    // Derived KPIs
    val openRepairsCount = remember(tickets) { tickets.count { it.status == "open" || it.status == "in_progress" } }
    val needsClosureCount = remember(tickets) { tickets.count { it.status == "awaiting_verification" } }
    val unverifiedReceiptsCount = remember(serviceBills) { serviceBills.count { it.status == "submitted" } }

    val currentMonthKey = remember { SimpleDateFormat("yyyy-MM", Locale.US).format(Date()) }
    val monthlyCollected = remember(serviceBills, currentMonthKey) {
        serviceBills.filter { it.monthKey == currentMonthKey && (it.status == "paid" || it.status == "verified") }
            .sumOf { it.totalDue }
    }
    val monthlySpend = remember(tickets) {
        tickets.filter { it.status == "completed" || it.isLocked }.sumOf { it.totalCost }
    }
    val netBalance = monthlyCollected - monthlySpend

    // My Flat Bill & OTP (if Admin has assigned flat)
    val myUnpaidBill = remember(serviceBills, currentMonthKey, assignedFlats) {
        serviceBills.find { it.monthKey == currentMonthKey && it.flatNumber.uppercase() in assignedFlats.map { f -> f.uppercase() } }
    }
    val myOtpTicket = remember(tickets, assignedFlats) {
        tickets.find { ticket ->
            val tkFlat = ticket.flatId.trim().uppercase()
            assignedFlats.any { it.equals(tkFlat, ignoreCase = true) } &&
                    ticket.status == "awaiting_verification"
        }
    }

    var adminOtpFetched by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(myOtpTicket?.id, user?.uid) {
        adminOtpFetched = null
        val tk = myOtpTicket
        if (tk != null && bId.isNotBlank()) {
            viewModel.fetchTicketOtp(bId, tk.id) { fetched ->
                if (!fetched.isNullOrBlank()) {
                    adminOtpFetched = fetched
                }
            }
        }
    }

    // Priority Action Queue
    val priorityTickets = remember(tickets, serviceBills) {
        val urgentRepairs = tickets.filter { it.status == "awaiting_verification" || it.status == "in_progress" || it.status == "open" || it.isEmergencyOverride }
        urgentRepairs.take(4)
    }

    val drawerState = rememberDrawerState(initialValue = androidx.compose.material3.DrawerValue.Closed)

    AppNavigationDrawer(
        drawerState = drawerState,
        viewModel = viewModel,
        user = user,
        building = activeBuilding,
        isManager = true,
        openRepairsCount = openRepairsCount,
        unreadNoticesCount = notices.count { it.id !in readNoticeIds },
        onNavigateToHome = {},
        onNavigateToRepairs = onNavigateToRepairs,
        onNavigateToBills = onNavigateToBillsLedger,
        onNavigateToNotices = { onNavigateToNotices?.invoke() },
        onNavigateToMembers = onNavigateToResidentsDirectory,
        onNavigateToOperations = { onNavigateToOperations?.invoke() },
        onNavigateToContacts = { showContactsSheet = true },
        onNavigateToQuickGuide = { showQuickGuideDialog = true },
        onNavigateToSettings = { onNavigateToTab?.invoke(3) },
        onNavigateToCreateTicket = onNavigateToCreateTicket,
        onSignOut = { viewModel.signOut() }
    ) {
        Scaffold(
            topBar = {
                Column(modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface)) {
                    HomeHeaderCard(
                        user = user,
                        activeBuilding = activeBuilding,
                        roleViewMode = roleViewMode,
                        darkTheme = darkTheme,
                        isLoading = isLoading,
                        onSwitchBuilding = { buildingId -> viewModel.setActiveBuilding(buildingId) },
                        onMenuClick = { scope.launch { drawerState.open() } },
                        onDarkThemeToggle = { viewModel.setDarkTheme(!darkTheme) }
                    )
                    BashaCareSyncBanner(pendingSyncCount = pendingSyncCount, lang = lang)
                }
            },
            bottomBar = {
                AppBottomBar(
                    selectedTab = 0,
                    onTabSelected = { tab ->
                        if (tab != 0) onNavigateToTab?.invoke(tab)
                    },
                    pendingCount = openRepairsCount + needsClosureCount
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

            val adminActionMessage by viewModel.adminActionMessage.collectAsState()
            if (!adminActionMessage.isNullOrBlank()) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    color = ColorSuccess.copy(alpha = 0.14f),
                    border = BorderStroke(1.5.dp, ColorSuccess)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = adminActionMessage ?: "",
                            style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = ColorSuccess),
                            modifier = Modifier.weight(1f)
                        )
                        IconButton(onClick = { viewModel.clearAdminActionMessage() }) {
                            Icon(Icons.Default.Close, contentDescription = "Dismiss", tint = ColorSuccess)
                        }
                    }
                }
            }

            if (!activeBuilding?.activeNotice.isNullOrBlank()) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.3f),
                    border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.primary)
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.Announcement,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(24.dp)
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (isBn) "ভবন নোটিশ" else "Building Announcement",
                                style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                            )
                            Text(
                                text = activeBuilding?.activeNotice ?: "",
                                style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                            )
                        }
                    }
                }
            }

            // CARD 1: Building Overview & Monthly Cashflow
                BashaCareCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (isBn) "ভবন ও ক্যাশফ্লো সারসংক্ষেপ" else "Building Overview & Cashflow",
                            style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                        )
                        BashaCareStatusBadge(
                            label = if (isBn) "অ্যাডমিন কমান্ড" else "Admin Command",
                            containerColor = MaterialTheme.colorScheme.primaryContainer,
                            textColor = MaterialTheme.colorScheme.primary
                        )
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // 3 KPI Chips
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Surface(
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(10.dp),
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                        ) {
                            Column(modifier = Modifier.padding(10.dp)) {
                                Text(if (isBn) "উন্মুক্ত কাজ" else "Open", style = TextStyle(fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant))
                                Text(FormatUtils.toLocaleDigits(openRepairsCount, lang), style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = PrimaryBlue))
                            }
                        }

                        Surface(
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(10.dp),
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                        ) {
                            Column(modifier = Modifier.padding(10.dp)) {
                                Text(if (isBn) "বন্ধ বাকি" else "Closure", style = TextStyle(fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant))
                                Text(FormatUtils.toLocaleDigits(needsClosureCount, lang), style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = ColorWarning))
                            }
                        }

                        Surface(
                            modifier = Modifier.weight(1.2f),
                            shape = RoundedCornerShape(10.dp),
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                        ) {
                            Column(modifier = Modifier.padding(10.dp)) {
                                Text(if (isBn) "যাচাইহীন রসিদ" else "Unverified", style = TextStyle(fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant))
                                Text(FormatUtils.toLocaleDigits(unverifiedReceiptsCount, lang), style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, fontFeatureSettings = "tnum", color = ColorWarning))
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    Spacer(modifier = Modifier.height(12.dp))

                    // Tabular Cashflow Figures
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column {
                            Text(if (isBn) "চলতি মাসে সংগৃহীত (+)" else "Collected This Month (+)", style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant))
                            Text(FormatUtils.formatTaka(monthlyCollected, lang), style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, fontFeatureSettings = "tnum", color = ColorSuccess))
                        }

                        Column(horizontalAlignment = Alignment.End) {
                            Text(if (isBn) "নিট ক্যাশ ব্যালেন্স" else "Net Cash Balance", style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant))
                            Text(FormatUtils.formatTaka(netBalance, lang), style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, fontFamily = FontFamily.Monospace, fontFeatureSettings = "tnum", color = if (netBalance >= 0) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error))
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    BashaCareOutlinedButton(
                        text = Strings.viewFullLedger(lang),
                        onClick = onNavigateToBillsLedger
                    )
                }

                // CARD 2: 2x2 Admin Quick Actions
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = if (isBn) "অ্যাডমিন কুইক অ্যাকশন" else "Admin Quick Actions",
                        style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )

                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        QuickActionTile(
                            icon = Icons.Default.Add,
                            label = if (isBn) "+ নতুন রিপোর্ট" else "+ Report Issue",
                            modifier = Modifier.weight(1f),
                            onClick = onNavigateToCreateTicket
                        )

                        QuickActionTile(
                            icon = Icons.Default.Receipt,
                            label = Strings.auditReceiptsWithCount(unverifiedReceiptsCount, lang),
                            modifier = Modifier.weight(1f),
                            onClick = onNavigateToUnverifiedReceipts
                        )
                    }

                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        QuickActionTile(
                            icon = Icons.Default.Groups,
                            label = if (isBn) "সদস্য ও ফ্ল্যাট" else "Residents & Flats",
                            modifier = Modifier.weight(1f),
                            onClick = onNavigateToResidentsDirectory
                        )

                        QuickActionTile(
                            icon = Icons.Default.Settings,
                            label = if (isBn) "বিল সেটিংস" else "Bill Settings",
                            modifier = Modifier.weight(1f),
                            onClick = onNavigateToBuildingSettings
                        )
                    }

                    val unreadFeedbackCount by viewModel.unreadFeedbackCount.collectAsState()
                    val feedbackLabel = if (unreadFeedbackCount > 0) {
                        "${Strings.feedbackAndChat(lang)} ($unreadFeedbackCount)"
                    } else {
                        Strings.feedbackAndChat(lang)
                    }

                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        QuickActionTile(
                            icon = Icons.AutoMirrored.Filled.Chat,
                            label = feedbackLabel,
                            modifier = Modifier.weight(1f),
                            onClick = onNavigateToFeedback
                        )

                        QuickActionTile(
                            icon = Icons.AutoMirrored.Filled.ReceiptLong,
                            label = if (isBn) "হিসাব ও লেজার" else "Ledger & Accounts",
                            modifier = Modifier.weight(1f),
                            onClick = onNavigateToBillsLedger
                        )
                    }
                }

                // CARD 3: My Flat Status (Conditional)
                if (assignedFlats.isNotEmpty() || flatDisplay.isNotBlank()) {
                    BashaCareCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = if (isBn) "আমার ফ্ল্যাট ($flatDisplay)" else "My Flat ($flatDisplay)",
                                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                )
                                Text(
                                    text = if (isBn) "ডিসেম্বর ২০২৬ সার্ভিস বিল" else "December 2026 Service Bill",
                                    style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                )
                            }

                            BashaCareStatusBadge(
                                label = if (myUnpaidBill == null) (if (isBn) "পরিশোধিত" else "Paid") else (if (isBn) "বকেয়া" else "Due"),
                                containerColor = if (myUnpaidBill == null) bashaColors.statusVerifiedContainer else bashaColors.statusPendingContainer,
                                textColor = if (myUnpaidBill == null) bashaColors.statusVerifiedText else bashaColors.statusPendingText
                            )
                        }

                        Spacer(modifier = Modifier.height(10.dp))

                        BashaCareOutlinedButton(
                            text = Strings.viewBillPaymentInfo(lang),
                            icon = Icons.Default.Payment,
                            onClick = { showBillInfoSheet = true }
                        )

                        if (myOtpTicket != null) {
                            Spacer(modifier = Modifier.height(12.dp))
                            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                            Spacer(modifier = Modifier.height(12.dp))

                            Text(
                                text = if (isBn) "আপনার ফ্ল্যাটের সমাপ্তি কোড (ওটিপি)" else "Your Completion Code (OTP)",
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            val activeAdminOtp = adminOtpFetched
                            val displayOtp = if (!activeAdminOtp.isNullOrBlank()) activeAdminOtp.chunked(1).joinToString("  ") else "•  •  •  •"
                            Text(
                                text = displayOtp,
                                style = TextStyle(fontSize = 28.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, fontFeatureSettings = "tnum", color = PrimaryBlue)
                            )

                            Spacer(modifier = Modifier.height(8.dp))

                            val isOtpSpeaking = speechHelper.currentlySpeakingId == "otp_${myOtpTicket.id}"
                            BashaCarePrimaryButton(
                                text = if (isOtpSpeaking) (if (isBn) "কোড পড়া বন্ধ করুন" else "Stop Code Audio") else (if (isBn) "কোড শুনুন" else "Listen to Code"),
                                icon = if (isOtpSpeaking) Icons.Default.Stop else Icons.AutoMirrored.Filled.VolumeUp,
                                containerColor = if (isOtpSpeaking) MaterialTheme.colorScheme.error else PrimaryBlue,
                                enabled = !activeAdminOtp.isNullOrBlank(),
                                onClick = {
                                    if (!activeAdminOtp.isNullOrBlank()) {
                                        speechHelper.speakOtp(myOtpTicket.id, activeAdminOtp, targetLang = lang)
                                    }
                                }
                            )
                        }
                    }
                }

                // SECTION 4: Needs Admin Attention
                if (priorityTickets.isNotEmpty()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = Strings.needsYourAction(lang),
                            style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                        )

                        TextButton(onClick = onNavigateToRepairs) {
                            Text(Strings.viewAllTickets(lang), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue))
                        }
                    }

                    priorityTickets.forEach { ticket ->
                        BashaCareCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(6.dp),
                                    color = PrimaryBlue.copy(alpha = 0.12f)
                                ) {
                                    Text(
                                        text = if (ticket.flatId.isNotBlank()) "Flat ${ticket.flatId}" else "Common",
                                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue),
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                    )
                                }

                                BashaCareStatusBadge(
                                    label = Strings.statusLabel(ticket.status),
                                    containerColor = bashaColors.statusPendingContainer,
                                    textColor = bashaColors.statusPendingText
                                )
                            }

                            Spacer(modifier = Modifier.height(8.dp))

                            Text(
                                text = ticket.title,
                                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface),
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis
                            )

                            Spacer(modifier = Modifier.height(6.dp))

                            Text(
                                text = "${ticket.category} • Cost: ${FormatUtils.formatTaka(ticket.totalCost, lang)}",
                                style = TextStyle(fontSize = 13.sp, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            )

                            Spacer(modifier = Modifier.height(12.dp))

                            BashaCarePrimaryButton(
                                text = if (isBn) "টিকিট পর্যালোচনা করুন" else "Review Ticket",
                                onClick = { onNavigateToTicketDetail(ticket.id) }
                            )
                        }
                    }
                }
            }
        }
    }

    if (showBillInfoSheet) {
        BillPaymentInfoSheet(
            bill = myUnpaidBill,
            building = activeBuilding,
            flatId = flatDisplay,
            onDismiss = { showBillInfoSheet = false }
        )
    }

    if (showContactsSheet && bId.isNotEmpty()) {
        com.imono.bashacare.ui.components.ContactsBottomSheet(
            building = activeBuilding,
            isManagerOrAdmin = true,
            onDismiss = { showContactsSheet = false }
        )
    }

    if (showQuickGuideDialog) {
        com.imono.bashacare.ui.components.QuickGuideDialog(onDismiss = { showQuickGuideDialog = false })
    }
}

@Composable
private fun QuickActionTile(
    icon: ImageVector,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        modifier = modifier.heightIn(min = 60.dp),
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center
        ) {
            Icon(imageVector = icon, contentDescription = null, tint = PrimaryBlue, modifier = Modifier.size(20.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = label,
                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@androidx.compose.ui.tooling.preview.Preview(name = "Admin Fused Home Light", showBackground = true)
@androidx.compose.ui.tooling.preview.Preview(name = "Admin Fused Home Dark", uiMode = android.content.res.Configuration.UI_MODE_NIGHT_YES, showBackground = true)
@Composable
fun AdminFusedHomeScreenPreview() {
    com.imono.bashacare.ui.theme.BashaCareTheme {
        Surface(modifier = Modifier.fillMaxSize()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text("Admin Fused Home Screen Preview", style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold))
            }
        }
    }
}
