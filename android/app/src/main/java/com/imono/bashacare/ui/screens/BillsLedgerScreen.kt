package com.imono.bashacare.ui.screens

import android.widget.Toast
import com.imono.bashacare.ui.components.ReceiptAuditCard
import com.imono.bashacare.ui.components.PhotoLightboxDialog
import com.imono.bashacare.ui.components.DisplayPhoto
import com.imono.bashacare.ui.components.AppBottomBar
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.rememberCoroutineScope
import com.imono.bashacare.ui.components.AppNavigationDrawer
import kotlinx.coroutines.launch
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Payment
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Receipt
import androidx.compose.material.icons.filled.Share
import com.imono.bashacare.ui.theme.LocalEasyMode
import com.imono.bashacare.util.ShareHelper
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.model.getAssignedFlats
import com.imono.bashacare.ui.components.EmptyStateCard
import com.imono.bashacare.ui.components.SubScreenTopBar
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.theme.ColorSuccess
import com.imono.bashacare.ui.theme.ColorWarning
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.util.FormatUtils
import com.imono.bashacare.util.ReceiptPdfHelper
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BillsLedgerScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onOpenReceipt: (String) -> Unit,
    onNavigateToBilling: (() -> Unit)? = null,
    onNavigateToOperations: (() -> Unit)? = null,
    onNavigateToNotices: (() -> Unit)? = null,
    onNavigateToMembers: (() -> Unit)? = null,
    onNavigateToTab: ((Int) -> Unit)? = null
) {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    val lang = AppLanguageState.currentLanguage
    val isBn = lang == Language.BN
    androidx.activity.compose.BackHandler { onNavigateToTab?.invoke(0) }

    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val tickets by viewModel.buildingTickets.collectAsState()
    val serviceBills by viewModel.serviceBills.collectAsState()
    val buildingExpenses by viewModel.buildingExpenses.collectAsState()
    val digestLogs by viewModel.digestLogs.collectAsState()
    val isNavigating by viewModel.isNavigating.collectAsState()
    val actionState by viewModel.actionState.collectAsState()
    val isLoading = isNavigating || actionState != null

    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isAdmin = membership?.isAdminRole() == true
    val isPureManager = membership?.isPureManagerRole() == true
    val isOwner = membership?.isOwnerRole() == true
    val canViewFinancialLedger = isAdmin || isPureManager || isOwner
    val assignedFlats = remember(membership) { getAssignedFlats(membership) }
    val myFlatId = remember(assignedFlats, membership) { assignedFlats.firstOrNull() ?: membership?.flatId?.trim().orEmpty() }
    val flatsLabel = remember(assignedFlats, membership) {
        if (assignedFlats.isNotEmpty()) assignedFlats.joinToString(", ") else membership?.flatId?.trim().orEmpty()
    }

    var ownerTabIndex by remember { mutableIntStateOf(0) }
    var selectedMonthFilter by remember { mutableStateOf("All") }
    var showNrbDigestSheet by remember { mutableStateOf(false) }
    var showBillPaymentInfoSheet by remember { mutableStateOf(false) }

    val monthFormatter = remember { SimpleDateFormat("MMM yyyy", Locale.US) }
    val monthKeyFormatter = remember { SimpleDateFormat("yyyy-MM", Locale.US) }

    val currentMonthKey = remember { monthKeyFormatter.format(Date()) }

    val activeMonthKey = remember(selectedMonthFilter) {
        if (selectedMonthFilter != "All") {
            try {
                val d = monthFormatter.parse(selectedMonthFilter)
                if (d != null) monthKeyFormatter.format(d) else currentMonthKey
            } catch (_: Exception) { currentMonthKey }
        } else currentMonthKey
    }

    val relevantTickets = remember(tickets, isAdmin, isPureManager, isOwner, assignedFlats, ownerTabIndex) {
        when {
            isAdmin || isPureManager -> tickets
            isOwner -> {
                if (ownerTabIndex == 0) {
                    tickets.filter { tk ->
                        assignedFlats.any { tk.flatId.trim().equals(it, ignoreCase = true) }
                    }
                } else {
                    tickets.filter { it.scope == "common" || it.flatId.equals("Common", ignoreCase = true) }
                }
            }
            else -> emptyList()
        }
    }

    val availableMonths = remember(relevantTickets) {
        val monthsSet = mutableSetOf<String>()
        relevantTickets.forEach { t ->
            if (t.createdAt > 0L) {
                monthsSet.add(monthFormatter.format(Date(t.createdAt)))
            }
        }
        listOf("All") + monthsSet.toList().sortedDescending()
    }

    var showUnverifiedOnly by remember { mutableStateOf(false) }
    var selectedLightboxPhoto by remember { mutableStateOf<DisplayPhoto?>(null) }

    val unverifiedCount = remember(relevantTickets) {
        relevantTickets.count { it.getAllReceiptPhotoUrls().isNotEmpty() && it.receiptVerificationStatus != "verified" }
    }

    val filteredTickets = remember(relevantTickets, selectedMonthFilter) {
        if (selectedMonthFilter == "All") relevantTickets
        else relevantTickets.filter { t -> monthFormatter.format(Date(t.createdAt)) == selectedMonthFilter }
    }

    val displayTickets = remember(filteredTickets, showUnverifiedOnly) {
        if (showUnverifiedOnly) {
            filteredTickets.filter { it.getAllReceiptPhotoUrls().isNotEmpty() && it.receiptVerificationStatus != "verified" }
        } else {
            filteredTickets
        }
    }

    val lockedSpendSum = remember(filteredTickets) {
        filteredTickets.filter { it.isLocked || it.status == "completed" }.sumOf { it.totalCost }
    }

    val managerPettyCashDueSum = remember(tickets) {
        tickets.filter { (it.isLocked || it.status == "completed") && it.paidFrom == "petty_cash" }.sumOf { it.pettyCashCost }
    }

    // Cashflow Statement Calculations
    val monthServiceCollected = remember(serviceBills, selectedMonthFilter, activeMonthKey) {
        serviceBills.filter { (selectedMonthFilter == "All" || it.monthKey == activeMonthKey) && it.status == "paid" }.sumOf { it.totalDue }
    }

    val monthDieselExpense = remember(buildingExpenses, selectedMonthFilter, activeMonthKey) {
        buildingExpenses.filter { (selectedMonthFilter == "All" || it.monthKey == activeMonthKey) && it.type == "diesel" }.sumOf { it.amount }
    }

    val monthPayrollExpense = remember(buildingExpenses, selectedMonthFilter, activeMonthKey) {
        buildingExpenses.filter { (selectedMonthFilter == "All" || it.monthKey == activeMonthKey) && it.type != "diesel" }.sumOf { it.amount }
    }

    val monthNetBalance = monthServiceCollected - lockedSpendSum - monthDieselExpense - monthPayrollExpense

    val latestDigest = remember(digestLogs) { digestLogs.maxByOrNull { it.sentAt } }
    val latestDigestDateStr = remember(latestDigest) {
        if (latestDigest != null && latestDigest.sentAt > 0) {
            SimpleDateFormat("dd MMM, hh:mm a", Locale.getDefault()).format(Date(latestDigest.sentAt))
        } else null
    }

    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val darkTheme by viewModel.darkTheme.collectAsState()

    var showQuickGuideDialog by remember { mutableStateOf(false) }
    var showContactsSheet by remember { mutableStateOf(false) }

    AppNavigationDrawer(
        drawerState = drawerState,
        viewModel = viewModel,
        user = user,
        building = activeBuilding,
        isManager = isPureManager || isAdmin,
        onNavigateToHome = { onNavigateToTab?.invoke(0) },
        onNavigateToRepairs = { onNavigateToTab?.invoke(1) },
        onNavigateToBills = {},
        onNavigateToNotices = { onNavigateToNotices?.invoke() },
        onNavigateToMembers = { onNavigateToMembers?.invoke() },
        onNavigateToOperations = { onNavigateToOperations?.invoke() },
        onNavigateToContacts = { showContactsSheet = true },
        onNavigateToQuickGuide = { showQuickGuideDialog = true },
        onNavigateToSettings = { onNavigateToTab?.invoke(3) },
        onSignOut = { viewModel.signOut() }
    ) {
        Scaffold(
            bottomBar = {
                AppBottomBar(
                    selectedTab = 2,
                    onTabSelected = { tab ->
                        if (tab != 2) onNavigateToTab?.invoke(tab)
                    },
                    billsBadgeCount = unverifiedCount
                )
            },
            containerColor = MaterialTheme.colorScheme.background
        ) { innerPadding ->
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
                contentPadding = PaddingValues(bottom = 20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // Item 1: Top Bar Header & Title (Scrolls away)
                item(key = "bills_header") {
                    SubScreenTopBar(
                        title = if (isBn) "বিল ও হিসাব লেজার" else "Bills & Financial Ledger",
                        onMenuClick = { scope.launch { drawerState.open() } },
                        onDarkThemeToggle = { viewModel.setDarkTheme(!darkTheme) },
                        darkTheme = darkTheme,
                        isLoading = isLoading
                    )
                }

                // Item 2: Owner Tabs (My Flat vs Common Fund)
                if (isOwner && !isAdmin) {
                    item(key = "owner_tabs") {
                        Box(modifier = Modifier.padding(horizontal = 20.dp)) {
                            TabRow(
                                selectedTabIndex = ownerTabIndex,
                                containerColor = MaterialTheme.colorScheme.surface
                            ) {
                                Tab(
                                    selected = ownerTabIndex == 0,
                                    onClick = { ownerTabIndex = 0 },
                                    text = {
                                        Text(
                                            text = if (isBn) "আমার ফ্ল্যাট ($flatsLabel)" else "My Flat ($flatsLabel)",
                                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                        )
                                    }
                                )
                                Tab(
                                    selected = ownerTabIndex == 1,
                                    onClick = { ownerTabIndex = 1 },
                                    text = {
                                        Text(
                                            text = if (isBn) "কমন ফান্ড" else "Common Fund",
                                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                        )
                                    }
                                )
                            }
                        }
                    }
                }

                // Item 3: Cashflow Statement Card / Tenant Information Card
                item(key = "cashflow_summary") {
                    Box(modifier = Modifier.padding(horizontal = 20.dp)) {
                        if (!canViewFinancialLedger) {
                            // Tenant Service Charges Card
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outlineVariant),
                                shape = RoundedCornerShape(20.dp)
                            ) {
                                Column(
                                    modifier = Modifier.padding(20.dp),
                                    verticalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    Text(
                                        text = if (isBn) "আমার মাসিক সার্ভিস চার্জ" else "My Monthly Service Charges",
                                        style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                    )
                                    Text(
                                        text = if (isBn)
                                            "আপনার ফ্ল্যাটের মাসিক সার্ভিস বিল দেখুন, TrxID জমা দিন এবং পেমেন্ট তথ্য পান।"
                                        else
                                            "View your flat's monthly service charge bills, submit bKash/Nagad TrxID, and check payment details.",
                                        style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    )
                                    if (onNavigateToBilling != null) {
                                        Button(
                                            onClick = onNavigateToBilling,
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .heightIn(min = 56.dp),
                                            shape = RoundedCornerShape(16.dp),
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = MaterialTheme.colorScheme.primary,
                                                contentColor = MaterialTheme.colorScheme.onPrimary
                                            )
                                        ) {
                                            Text(
                                                text = if (isBn) "আমার সার্ভিস বিল দেখুন" else "Open My Service Bills",
                                                style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onPrimary)
                                            )
                                        }
                                    }
                                    OutlinedButton(
                                        onClick = { showBillPaymentInfoSheet = true },
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .heightIn(min = 52.dp),
                                        shape = RoundedCornerShape(16.dp),
                                        border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.primary)
                                    ) {
                                        Icon(Icons.Default.Payment, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(
                                            text = if (isBn) "পেমেন্ট নির্দেশিকা ও বিবরণ" else "How to Pay / Payment Info",
                                            style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                                        )
                                    }
                                }
                            }
                        } else {
                            // Committee Cashflow Statement Card
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outlineVariant),
                                shape = RoundedCornerShape(20.dp)
                            ) {
                                Column(modifier = Modifier.padding(20.dp)) {
                                    Text(
                                        text = if (isBn) "কমিটি ক্যাশফ্লো স্টেটমেন্ট (${FormatUtils.toLocaleDigits(if (selectedMonthFilter == "All") currentMonthKey else selectedMonthFilter, lang)})"
                                        else "Committee Cashflow Statement (${FormatUtils.toLocaleDigits(if (selectedMonthFilter == "All") currentMonthKey else selectedMonthFilter, lang)})",
                                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                    )
                                    Spacer(modifier = Modifier.height(10.dp))

                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text(if (isBn) "সার্ভিস চার্জ সংগ্রহ (+):" else "Service Charge Collected (+):", style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant))
                                        Text(FormatUtils.formatTaka(monthServiceCollected, lang), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum", color = ColorSuccess))
                                    }
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text(if (isBn) "লকড মেরামত খরচ (−):" else "Locked Repairs (−):", style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant))
                                        Text(FormatUtils.formatTaka(lockedSpendSum, lang), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum"))
                                    }
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text(if (isBn) "জেনারেটর ডিজেল (−):" else "Generator Diesel (−):", style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant))
                                        Text(FormatUtils.formatTaka(monthDieselExpense, lang), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum"))
                                    }
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text(if (isBn) "স্টাফ বেতন ও খরচ (−):" else "Staff & Overheads (−):", style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant))
                                        Text(FormatUtils.formatTaka(monthPayrollExpense, lang), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum"))
                                    }

                                    HorizontalDivider(modifier = Modifier.padding(vertical = 10.dp))

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            text = if (isBn) "মাসিক নিট ক্যাশ ব্যালেন্স:" else "Net Monthly Balance:",
                                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                        )
                                        Text(
                                            text = FormatUtils.formatTaka(monthNetBalance, lang),
                                            style = TextStyle(
                                                fontSize = 22.sp,
                                                fontWeight = FontWeight.ExtraBold,
                                                fontFamily = FontFamily.Monospace,
                                                fontFeatureSettings = "tnum",
                                                color = if (monthNetBalance >= 0) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error
                                            )
                                        )
                                    }

                                    Spacer(modifier = Modifier.height(10.dp))
                                    OutlinedButton(
                                        onClick = { showBillPaymentInfoSheet = true },
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .heightIn(min = 52.dp),
                                        shape = RoundedCornerShape(16.dp),
                                        border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.primary)
                                    ) {
                                        Icon(Icons.Default.Payment, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(
                                            text = if (isBn) "পেমেন্ট নির্দেশিকা ও বিবরণ" else "How to Pay / Payment Info",
                                            style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                                        )
                                    }

                                    Spacer(modifier = Modifier.height(8.dp))
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        OutlinedButton(
                                            onClick = {
                                                val monthK = if (selectedMonthFilter == "All") currentMonthKey else selectedMonthFilter
                                                com.imono.bashacare.util.PdfService.executeDocumentAction(
                                                    context = context,
                                                    scope = scope,
                                                    action = com.imono.bashacare.util.PdfService.Action.PREVIEW,
                                                    type = "committee_monthly_statement",
                                                    buildingId = bId,
                                                    lang = lang,
                                                    monthKey = monthK
                                                )
                                            },
                                            modifier = Modifier.weight(1f),
                                            shape = RoundedCornerShape(8.dp)
                                        ) {
                                            Icon(Icons.Default.Print, contentDescription = null, modifier = Modifier.size(14.dp))
                                            Spacer(modifier = Modifier.width(4.dp))
                                            Text(if (isBn) "কমিটি রিপোর্ট PDF" else "Monthly Statement PDF", fontSize = 11.sp)
                                        }

                                        if (myFlatId.isNotBlank() && myFlatId != "COMMON") {
                                            OutlinedButton(
                                                onClick = {
                                                    com.imono.bashacare.util.PdfService.executeDocumentAction(
                                                        context = context,
                                                        scope = scope,
                                                        action = com.imono.bashacare.util.PdfService.Action.PREVIEW,
                                                        type = "flat_financial_statement",
                                                        buildingId = bId,
                                                        lang = lang,
                                                        flatNumber = myFlatId
                                                    )
                                                },
                                                modifier = Modifier.weight(1f),
                                                shape = RoundedCornerShape(8.dp)
                                            ) {
                                                Icon(Icons.Default.Print, contentDescription = null, modifier = Modifier.size(14.dp))
                                                Spacer(modifier = Modifier.width(4.dp))
                                                Text(if (isBn) "ফ্ল্যাট লেজার PDF" else "Flat Statement PDF", fontSize = 11.sp)
                                            }
                                        }
                                    }

                                    if (onNavigateToBilling != null || onNavigateToOperations != null) {
                                        Spacer(modifier = Modifier.height(12.dp))
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            if (onNavigateToBilling != null) {
                                                OutlinedButton(
                                                    onClick = onNavigateToBilling,
                                                    modifier = Modifier.weight(1f),
                                                    shape = RoundedCornerShape(8.dp)
                                                ) {
                                                    Text(if (isBn) "সার্ভিস চার্জ" else "Billing", fontSize = 12.sp)
                                                }
                                            }
                                            if (onNavigateToOperations != null) {
                                                OutlinedButton(
                                                    onClick = onNavigateToOperations,
                                                    modifier = Modifier.weight(1f),
                                                    shape = RoundedCornerShape(8.dp)
                                                ) {
                                                    Text(if (isBn) "ভবন পরিচালনা" else "Operations", fontSize = 12.sp)
                                                }
                                            }
                                        }
                                    }

                                    if (isPureManager || isAdmin) {
                                        Spacer(modifier = Modifier.height(10.dp))
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(
                                                text = if (isBn) "ম্যানেজার পেটি ক্যাশ পাওনা:" else "Manager Petty Cash Due:",
                                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                            )
                                            Text(
                                                text = FormatUtils.formatTaka(managerPettyCashDueSum, lang),
                                                style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, fontFeatureSettings = "tnum", color = ColorWarning)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Admin-Only NRB Monthly Email Digest Card
                if (isAdmin) {
                    item(key = "nrb_digest_card") {
                        Box(modifier = Modifier.padding(horizontal = 20.dp)) {
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.3f)),
                                shape = RoundedCornerShape(12.dp),
                                border = BorderStroke(1.dp, PrimaryBlue.copy(alpha = 0.3f))
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(12.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = if (isBn) "প্রবাসী (NRB) মাসিক ডাইজেস্ট" else "NRB Monthly Email Digest",
                                            style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                        )
                                        if (latestDigestDateStr != null) {
                                            Text(
                                                text = if (isBn) "সর্বশেষ পাঠানো হয়েছে: ${FormatUtils.toLocaleDigits(latestDigestDateStr, lang)}"
                                                else "Last Sent: $latestDigestDateStr",
                                                style = TextStyle(fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                            )
                                        }
                                    }

                                    Button(
                                        onClick = {
                                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                            showNrbDigestSheet = true
                                        },
                                        shape = RoundedCornerShape(8.dp),
                                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                                    ) {
                                        Icon(Icons.Default.Email, contentDescription = null, modifier = Modifier.size(16.dp))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(if (isBn) "ডাইজেস্ট দিন" else "Send Digest", fontSize = 12.sp)
                                    }
                                }
                            }
                        }
                    }
                }

                // Item 4: Month Filters & Unverified Receipts Strip
                if (canViewFinancialLedger) {
                    item(key = "month_filters_strip") {
                        LazyRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            contentPadding = PaddingValues(horizontal = 20.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            items(
                                items = availableMonths,
                                key = { it },
                                contentType = { "month_chip" }
                            ) { monthName ->
                                val isSelected = selectedMonthFilter == monthName
                                val displayLabel = if (monthName == "All") (if (isBn) "সব মাস" else "All Months") else monthName

                                Surface(
                                    onClick = { selectedMonthFilter = monthName },
                                    shape = RoundedCornerShape(12.dp),
                                    color = if (isSelected) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.surface,
                                    border = BorderStroke(1.5.dp, if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant),
                                    modifier = Modifier.heightIn(min = 40.dp)
                                ) {
                                    Box(
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = displayLabel,
                                            style = TextStyle(
                                                fontSize = 13.sp,
                                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                                color = if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
                                            )
                                        )
                                    }
                                }
                            }
                            item {
                                val unverifiedLabel = if (isBn) "যাচাইহীন রসিদ ($unverifiedCount)" else "Unverified Receipts ($unverifiedCount)"
                                Surface(
                                    onClick = { showUnverifiedOnly = !showUnverifiedOnly },
                                    shape = RoundedCornerShape(12.dp),
                                    color = if (showUnverifiedOnly) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.surface,
                                    border = BorderStroke(1.5.dp, if (showUnverifiedOnly) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant),
                                    modifier = Modifier.heightIn(min = 40.dp)
                                ) {
                                    Box(
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = unverifiedLabel,
                                            style = TextStyle(
                                                fontSize = 13.sp,
                                                fontWeight = if (showUnverifiedOnly) FontWeight.Bold else FontWeight.Medium,
                                                color = if (showUnverifiedOnly) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
                                            )
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // Item 5: Financial Records / Empty State
                if (displayTickets.isEmpty() && canViewFinancialLedger) {
                    item(key = "ledger_empty_state") {
                        Box(modifier = Modifier.padding(horizontal = 20.dp)) {
                            EmptyStateCard(
                                icon = Icons.Default.Receipt,
                                title = if (isBn) "কোনো বিল নথিভুক্ত নেই" else "No Bills Recorded",
                                subtitle = if (isBn) "এই ফিল্টারে কোনো খরচের হিসাব পাওয়া যায়নি" else "No maintenance bills found for this selection"
                            )
                        }
                    }
                } else if (canViewFinancialLedger) {
                    items(
                        items = displayTickets,
                        key = { it.id },
                        contentType = { "bill_card" }
                    ) { ticket ->
                        Box(modifier = Modifier.padding(horizontal = 20.dp)) {
                            val userRole = membership?.role ?: "tenant"
                            val bId = activeBuilding?.buildingId ?: ""
                            val canShareOtp = isAdmin || (isOwner && assignedFlats.any { ticket.flatId.trim().equals(it, ignoreCase = true) })
                            LedgerBillCard(
                                ticket = ticket,
                                userRole = userRole,
                                lang = lang,
                                includeOtpOnShare = canShareOtp,
                                onOpenReceipt = { onOpenReceipt(ticket.id) },
                                onPrintPdf = {
                                    com.imono.bashacare.util.PdfService.executeDocumentAction(
                                        context = context,
                                        scope = scope,
                                        action = com.imono.bashacare.util.PdfService.Action.PRINT,
                                        type = "repair_expense_receipt",
                                        buildingId = ticket.buildingId.ifBlank { bId },
                                        lang = lang,
                                        ticketId = ticket.id,
                                        fallbackLocalPrint = {
                                            ReceiptPdfHelper.printOrSavePdf(
                                                context = context,
                                                ticket = ticket,
                                                buildingName = activeBuilding?.name ?: "Apartment",
                                                lang = lang
                                            )
                                        }
                                    )
                                },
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
                        }
                    }
                }
            }
        }
    }

    // Sheet: Admin NRB Email Digest Preview & Send
    if (showNrbDigestSheet) {
        NrbDigestSheet(
            viewModel = viewModel,
            monthKey = activeMonthKey,
            lang = lang,
            onDismiss = { showNrbDigestSheet = false }
        )
    }

    if (selectedLightboxPhoto != null) {
        PhotoLightboxDialog(
            photo = selectedLightboxPhoto!!,
            onDismissRequest = { selectedLightboxPhoto = null }
        )
    }

    if (showBillPaymentInfoSheet) {
        val currentMonthBill = remember(serviceBills, currentMonthKey, assignedFlats) {
            serviceBills.find { it.monthKey == currentMonthKey && it.flatNumber.uppercase() in assignedFlats.map { f -> f.uppercase() } }
        }
        com.imono.bashacare.ui.components.BillPaymentInfoSheet(
            bill = currentMonthBill,
            building = activeBuilding,
            flatId = flatsLabel,
            onDismiss = { showBillPaymentInfoSheet = false }
        )
    }

    if (showContactsSheet && bId.isNotEmpty()) {
        com.imono.bashacare.ui.components.ContactsBottomSheet(
            building = activeBuilding,
            isManagerOrAdmin = isPureManager || isAdmin,
            onDismiss = { showContactsSheet = false }
        )
    }

    if (showQuickGuideDialog) {
        com.imono.bashacare.ui.components.QuickGuideDialog(onDismiss = { showQuickGuideDialog = false })
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun NrbDigestSheet(
    viewModel: MainViewModel,
    monthKey: String,
    lang: Language,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    val isBn = lang == Language.BN
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    var isLoadingPreview by remember { mutableStateOf(true) }
    var isSendingLive by remember { mutableStateOf(false) }
    var previewJson by remember { mutableStateOf<JSONObject?>(null) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(monthKey) {
        isLoadingPreview = true
        errorMsg = null
        viewModel.sendMonthlyDigest(monthKey = monthKey, dryRun = true) { success, json, err ->
            isLoadingPreview = false
            if (success && json != null) {
                previewJson = json
            } else {
                errorMsg = err ?: "Failed to generate preview."
            }
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(
                text = if (isBn) "প্রবাসী (NRB) বাড়িওয়ালাদের ইমেইল ডাইজেস্ট" else "NRB Monthly Email Digest",
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold)
            )

            if (isLoadingPreview) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(24.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CircularProgressIndicator(modifier = Modifier.size(24.dp))
                    Spacer(modifier = Modifier.width(12.dp))
                    Text(if (isBn) "ইমেইল প্রিভিউ প্রস্তুত করা হচ্ছে..." else "Preparing email preview...")
                }
            } else if (errorMsg != null) {
                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer)
                ) {
                    Text(
                        text = errorMsg ?: "Error",
                        modifier = Modifier.padding(14.dp),
                        color = MaterialTheme.colorScheme.onErrorContainer
                    )
                }
            } else if (previewJson != null) {
                val json = previewJson!!
                val recipientCount = json.optInt("recipientCount", 0)
                val totalCollected = json.optDouble("totalCollected", 0.0)
                val totalExpense = json.optDouble("totalExpenses", 0.0)
                val netBalance = json.optDouble("netBalance", 0.0)

                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(
                            text = if (isBn) "প্রাপক সংখ্যা: ${FormatUtils.toLocaleDigits(recipientCount.toString(), lang)} জন বাড়িওয়ালা"
                            else "Recipients: $recipientCount Owner(s)",
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(if (isBn) "মোট আয় (সার্ভিস চার্জ):" else "Total Income:")
                            Text(FormatUtils.formatTaka(totalCollected, lang), fontWeight = FontWeight.Bold)
                        }
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(if (isBn) "মোট ব্যয় (মেরামত ও পরিচালনা):" else "Total Expenses:")
                            Text(FormatUtils.formatTaka(totalExpense, lang), fontWeight = FontWeight.Bold)
                        }
                        HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(if (isBn) "নিট ক্যাশফ্লো ব্যালেন্স:" else "Net Balance:", fontWeight = FontWeight.Bold)
                            Text(FormatUtils.formatTaka(netBalance, lang), fontWeight = FontWeight.ExtraBold, color = MaterialTheme.colorScheme.primary)
                        }
                    }
                }

                // Stacked 56.dp Send Button & Cancel
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Button(
                        onClick = {
                            isSendingLive = true
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            viewModel.sendMonthlyDigest(monthKey = monthKey, dryRun = false) { success, _, err ->
                                isSendingLive = false
                                if (success) {
                                    Toast.makeText(context, if (isBn) "প্রবাসী বাড়িওয়ালাদের ইমেইল ডাইজেস্ট পাঠানো হয়েছে!" else "NRB Email Digest sent successfully!", Toast.LENGTH_LONG).show()
                                    onDismiss()
                                } else {
                                    Toast.makeText(context, err ?: "Send failed", Toast.LENGTH_LONG).show()
                                }
                            }
                        },
                        enabled = !isSendingLive && recipientCount > 0,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(56.dp),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                    ) {
                        if (isSendingLive) {
                            CircularProgressIndicator(modifier = Modifier.size(20.dp), color = Color.White)
                        } else {
                            Text(
                                text = if (isBn) "${FormatUtils.toLocaleDigits(recipientCount.toString(), lang)} জন বাড়িওয়ালাকে ইমেইল ডাইজেস্ট পাঠান"
                                else "Send Email Digest to $recipientCount Owners",
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                            )
                        }
                    }

                    OutlinedButton(
                        onClick = onDismiss,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text(if (isBn) "বাতিল" else "Cancel")
                    }
                }
            }
        }
    }
}

@Composable
fun LedgerBillCard(
    ticket: Ticket,
    userRole: String,
    lang: Language,
    includeOtpOnShare: Boolean = false,
    onOpenReceipt: () -> Unit,
    onPrintPdf: () -> Unit,
    onVerifyClick: () -> Unit,
    onPhotoClick: (String) -> Unit
) {
    val context = LocalContext.current
    val isEasy = LocalEasyMode.current
    val dateFormat = remember { SimpleDateFormat("dd MMM yyyy", Locale.getDefault()) }
    val dateStr = FormatUtils.toLocaleDigits(dateFormat.format(Date(if (ticket.completedAt != null) ticket.completedAt else ticket.createdAt)), lang)

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onOpenReceipt() },
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(modifier = Modifier.padding(if (isEasy) 18.dp else 16.dp)) {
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
                        text = if (lang == Language.EN) "Flat ${FormatUtils.toLocaleDigits(ticket.flatId, lang)}" else "ফ্ল্যাট ${FormatUtils.toLocaleDigits(ticket.flatId, lang)}",
                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue),
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Lock, contentDescription = null, tint = ColorSuccess, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = if (ticket.isLocked) (if (lang == Language.EN) "Locked" else "লকড") else (if (lang == Language.EN) "Pending" else "চলমান"),
                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = if (ticket.isLocked) ColorSuccess else ColorWarning)
                    )
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = ticket.title,
                style = TextStyle(fontSize = if (isEasy) 18.sp else 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface),
                maxLines = if (isEasy) 2 else 1,
                overflow = TextOverflow.Ellipsis
            )

            Spacer(modifier = Modifier.height(4.dp))

            Text(
                text = "${ticket.category} • $dateStr",
                style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            )

            Spacer(modifier = Modifier.height(10.dp))

            if (isEasy) {
                // Stacked layout for Easy Mode
                Text(
                    text = FormatUtils.formatTaka(ticket.totalCost, lang),
                    style = TextStyle(
                        fontSize = 22.sp,
                        fontWeight = FontWeight.ExtraBold,
                        fontFamily = FontFamily.Monospace,
                        color = PrimaryBlue,
                        fontFeatureSettings = "tnum"
                    )
                )

                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    OutlinedButton(
                        onClick = { ShareHelper.shareTicketRecord(context, ticket, lang, includeOtp = includeOtpOnShare) },
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 48.dp),
                        shape = RoundedCornerShape(10.dp),
                        contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                    ) {
                        Icon(Icons.Default.Share, contentDescription = "Share", modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = if (lang == Language.EN) "Share" else "শেয়ার",
                            style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold),
                            maxLines = 1,
                            softWrap = false
                        )
                    }

                    OutlinedButton(
                        onClick = onPrintPdf,
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 48.dp),
                        shape = RoundedCornerShape(10.dp),
                        contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.primary)
                    ) {
                        Icon(Icons.Default.Print, contentDescription = "PDF", modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = if (lang == Language.EN) "PDF" else "পিডিএফ",
                            style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold),
                            maxLines = 1,
                            softWrap = false
                        )
                    }

                    Button(
                        onClick = onOpenReceipt,
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 48.dp),
                        shape = RoundedCornerShape(10.dp),
                        contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MaterialTheme.colorScheme.primary,
                            contentColor = MaterialTheme.colorScheme.onPrimary
                        )
                    ) {
                        Icon(Icons.Default.Receipt, contentDescription = "Receipt", modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = if (lang == Language.EN) "Receipt" else "রসিদ",
                            style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold),
                            maxLines = 1,
                            softWrap = false
                        )
                    }
                }
            } else {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = FormatUtils.formatTaka(ticket.totalCost, lang),
                        style = TextStyle(
                            fontSize = 18.sp,
                            fontWeight = FontWeight.ExtraBold,
                            fontFamily = FontFamily.Monospace,
                            color = MaterialTheme.colorScheme.primary,
                            fontFeatureSettings = "tnum"
                        )
                    )

                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        OutlinedButton(
                            onClick = { ShareHelper.shareTicketRecord(context, ticket, lang, includeOtp = includeOtpOnShare) },
                            modifier = Modifier.heightIn(min = 40.dp),
                            shape = RoundedCornerShape(10.dp),
                            contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                        ) {
                            Icon(Icons.Default.Share, contentDescription = "Share", modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = if (lang == Language.EN) "Share" else "শেয়ার",
                                style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                maxLines = 1,
                                softWrap = false
                            )
                        }

                        OutlinedButton(
                            onClick = onPrintPdf,
                            modifier = Modifier.heightIn(min = 40.dp),
                            shape = RoundedCornerShape(10.dp),
                            contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.primary)
                        ) {
                            Icon(Icons.Default.Print, contentDescription = "PDF", modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = if (lang == Language.EN) "PDF" else "পিডিএফ",
                                style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                maxLines = 1,
                                softWrap = false
                            )
                        }

                        Button(
                            onClick = onOpenReceipt,
                            modifier = Modifier.heightIn(min = 40.dp),
                            shape = RoundedCornerShape(10.dp),
                            contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = MaterialTheme.colorScheme.primary,
                                contentColor = MaterialTheme.colorScheme.onPrimary
                            )
                        ) {
                            Icon(Icons.Default.Receipt, contentDescription = "Receipt", modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = if (lang == Language.EN) "Receipt" else "রসিদ",
                                style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold),
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }
            }

            if (ticket.getAllReceiptPhotoUrls().isNotEmpty()) {
                Spacer(modifier = Modifier.height(10.dp))
                ReceiptAuditCard(
                    ticket = ticket,
                    userRole = userRole,
                    onVerifyClick = onVerifyClick,
                    onPhotoClick = onPhotoClick
                )
            }
        }
    }
}
