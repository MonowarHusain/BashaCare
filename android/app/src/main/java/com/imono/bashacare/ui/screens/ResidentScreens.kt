package com.imono.bashacare.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Announcement
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ConfirmationNumber
import androidx.compose.material.icons.filled.Construction
import androidx.compose.material.icons.filled.Elevator
import androidx.compose.material.icons.filled.Handyman
import androidx.compose.material.icons.filled.HelpOutline
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Share
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import androidx.compose.runtime.rememberCoroutineScope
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
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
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
import com.imono.bashacare.ui.components.EmptyStateCard
import com.imono.bashacare.ui.components.HomeHeaderCard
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
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun ResidentTileHubScreen(
    viewModel: MainViewModel,
    onNavigateToCreateTicket: () -> Unit,
    onNavigateToRepairs: () -> Unit,
    onNavigateToNotices: () -> Unit,
    onNavigateToSettings: () -> Unit
) {
    val context = LocalContext.current
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val activeFlat by viewModel.activeFlat.collectAsState()
    val tickets by viewModel.buildingTickets.collectAsState()
    val notices by viewModel.buildingNotices.collectAsState()
    val pendingSyncCount by viewModel.pendingSyncCount.collectAsState()
    val roleViewMode by viewModel.roleViewMode.collectAsState()

    var showQuickGuideDialog by remember { mutableStateOf(false) }
    var showManagerContactDialog by remember { mutableStateOf(false) }

    val lang = AppLanguageState.currentLanguage
    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isTenant = membership?.isTenantRole() == true
    val moveInDate = activeFlat?.tenantMoveInDate ?: 0L

    val myTickets = remember(tickets, membership, isTenant, moveInDate) {
        val myFlat = membership?.flatId?.trim().orEmpty()
        tickets.filter { ticket ->
            val isCommon = ticket.scope == "common" || ticket.flatId.equals("Common", ignoreCase = true)
            val isMyFlat = myFlat.isNotEmpty() && ticket.flatId.trim().equals(myFlat, ignoreCase = true)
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
    val noticeCount = remember(notices) { notices.size }

    val latestTicket = myTickets.maxByOrNull { it.createdAt }
    val latestNotice = notices.maxByOrNull { it.createdAt }

    val scope = rememberCoroutineScope()

    fun dialPhone(phone: String) {
        val cleaned = phone.trim()
        val digits = cleaned.filter { it.isDigit() }
        if (digits.length >= 6) {
            try {
                val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$cleaned"))
                context.startActivity(intent)
            } catch (_: Exception) {
                showManagerContactDialog = true
            }
        } else {
            showManagerContactDialog = true
        }
    }

    fun callManager() {
        val bPhone = activeBuilding?.managerPhone
        if (!bPhone.isNullOrBlank() && bPhone.filter { it.isDigit() }.length >= 6) {
            dialPhone(bPhone)
            return
        }
        val creatorUid = activeBuilding?.createdBy
        if (!creatorUid.isNullOrBlank()) {
            scope.launch {
                try {
                    val userSnap = FirebaseFirestore.getInstance().collection("users").document(creatorUid).get().await()
                    val userPhone = userSnap.getString("phone")
                    if (!userPhone.isNullOrBlank() && userPhone.filter { it.isDigit() }.length >= 6) {
                        dialPhone(userPhone)
                    } else {
                        showManagerContactDialog = true
                    }
                } catch (_: Exception) {
                    showManagerContactDialog = true
                }
            }
        } else {
            showManagerContactDialog = true
        }
    }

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
            // Pinned Bottom Bar with navigationBarsPadding()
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
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // 1. Building Snapshot Card (Compact 3-Column Row)
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    // Top status pill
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
                                    (if (lang == Language.EN) "● Offline • $pendingSyncCount Pending" else "● অফলাইন • $pendingSyncCount বাকি"),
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
                        // Col 1: Open
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (lang == Language.EN) "Open" else "খোলা",
                                style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = "$openRepairBadgeCount",
                                style = TextStyle(
                                    fontSize = 20.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    color = PrimaryBlue
                                )
                            )
                        }

                        // Col 2: Approval
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (lang == Language.EN) "Approval" else "অনুমোদন",
                                style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = "$approvalBadgeCount",
                                style = TextStyle(
                                    fontSize = 20.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    color = ColorWarning
                                )
                            )
                        }

                        // Col 3: Locked Spend (Hidden for Tenants)
                        if (!isTenant) {
                            Column(modifier = Modifier.weight(1.2f)) {
                                Text(
                                    text = if (lang == Language.EN) "Locked Spend" else "পরিশোধিত বিল",
                                    style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = "৳ $lockedSpend",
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

            // 2. 2×2 Bento Action Grid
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
                    badgeCount = noticeCount,
                    onClick = onNavigateToNotices,
                    modifier = Modifier.weight(1f)
                )

                BentoHubTile(
                    label = if (lang == Language.EN) "Call Manager" else "ম্যানেজারকে কল",
                    subtitle = if (lang == Language.EN) "Direct phone call" else "তাত্ক্ষণিক কথা বলুন",
                    icon = Icons.Default.Call,
                    accentColor = ColorSuccess,
                    badgeCount = 0,
                    onClick = { callManager() },
                    modifier = Modifier.weight(1f)
                )
            }

            // 3. "Recent Activity" Preview Section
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

    if (showQuickGuideDialog) {
        QuickGuideDialog(onDismiss = { showQuickGuideDialog = false })
    }

    if (showManagerContactDialog) {
        AlertDialog(
            onDismissRequest = { showManagerContactDialog = false },
            title = {
                Text(
                    text = if (lang == Language.EN) "Manager Contact" else "ম্যানেজার যোগাযোগ",
                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                )
            },
            text = {
                Text(
                    text = if (lang == Language.EN)
                        "Building: ${activeBuilding?.name ?: ""}\nApartment Code: ${activeBuilding?.apartmentCode ?: ""}\nNo phone number recorded. Please consult your building committee."
                    else
                        "ভবন: ${activeBuilding?.name ?: ""}\nঅ্যাপার্টমেন্ট কোড: ${activeBuilding?.apartmentCode ?: ""}\nকোনো নির্দিষ্ট ফোন নম্বর যুক্ত নেই। কমিটির সাথে যোগাযোগ করুন।",
                    style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                )
            },
            confirmButton = {
                TextButton(onClick = { showManagerContactDialog = false }) {
                    Text(if (lang == Language.EN) "OK" else "ঠিক আছে", style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold))
                }
            },
            containerColor = MaterialTheme.colorScheme.surface
        )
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
                // Top Row: Soft 44.dp tinted icon badge (12% opacity)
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

                // Bottom Labels (16sp SemiBold, maxLines = 1)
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

            // Numeric Pill Badge
            if (badgeCount > 0) {
                Surface(
                    modifier = Modifier.align(Alignment.TopEnd),
                    shape = CircleShape,
                    color = ColorDanger
                ) {
                    Text(
                        text = "$badgeCount",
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
    val tickets by viewModel.buildingTickets.collectAsState()

    val lang = AppLanguageState.currentLanguage
    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isAdmin = membership?.isAdminRole() == true
    val isPureManager = membership?.isPureManagerRole() == true
    val isOwner = membership?.isOwnerRole() == true
    val isTenant = membership?.isTenantRole() == true
    val moveInDate = activeFlat?.tenantMoveInDate ?: 0L

    val filteredTickets = remember(tickets, membership, isTenant, moveInDate) {
        val myFlat = membership?.flatId?.trim().orEmpty()
        tickets.filter { ticket ->
            val isCommon = ticket.scope == "common" || ticket.flatId.equals("Common", ignoreCase = true)
            val isMyFlat = myFlat.isNotEmpty() && ticket.flatId.trim().equals(myFlat, ignoreCase = true)
            val isMoveInValid = if (isTenant && !isCommon && moveInDate > 0L) ticket.createdAt >= moveInDate else true
            (isCommon || isMyFlat) && isMoveInValid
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
            // 2-column KPI Row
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
                            text = "$activeCount",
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
                                text = "৳ $totalCostSum",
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

            // Full-width primary CTA button (no leading "+")
            Button(
                onClick = onCreateTicketClick,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 54.dp),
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

            if (filteredTickets.isEmpty()) {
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
                LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    items(filteredTickets) { ticket ->
                        val isCommon = ticket.scope == "common" || ticket.flatId.equals("Common", ignoreCase = true)
                        val myFlat = membership?.flatId?.trim().orEmpty()
                        val isMyFlat = !isCommon && myFlat.isNotEmpty() && ticket.flatId.trim().equals(myFlat, ignoreCase = true)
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

    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isManager = membership?.isAdminRole() == true || membership?.isPureManagerRole() == true

    var isPostNoticeDialogOpen by remember { mutableStateOf(false) }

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
                        .heightIn(min = 54.dp),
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
                LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    items(notices) { notice ->
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                            shape = RoundedCornerShape(16.dp)
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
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
                                Spacer(modifier = Modifier.height(6.dp))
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
fun QuickGuideDialog(
    onDismiss: () -> Unit
) {
    val lang = AppLanguageState.currentLanguage

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = if (lang == Language.EN) "Quick Guide" else "ব্যবহারবিধি",
                style = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                val bullet1 = if (lang == Language.EN)
                    "🛠️ Report Problems: Tap 'Report Problem' to send repair requests directly to your manager."
                else
                    "🛠️ সমস্যা জানান: ভবনের ম্যানেজারকে মেরামতের আবেদন পাঠাতে 'সমস্যা জানান' বাটনে চাপ দিন।"

                val bullet2 = if (lang == Language.EN)
                    "📋 Track Repairs: Check 'Repairs' to view job progress, cost estimates, and receipts."
                else
                    "📋 কাজ পর্যবেক্ষণ: খরচের হিসাব ও কাজের অগ্রগতির জন্য 'মেরামত' তালিকা দেখুন।"

                val bullet3 = if (lang == Language.EN)
                    "📢 Notice Board: Read official announcements and updates from the apartment committee."
                else
                    "📢 নোটিশ বোর্ড: অ্যাপার্টমেন্ট কমিটির জরুরি বার্তা ও নোটিশ দেখতে নোটিশ বোর্ডে যান।"

                val bullet4 = if (lang == Language.EN)
                    "📞 Call Manager: Tap 'Call Manager' anytime for immediate apartment assistance."
                else
                    "📞 ম্যানেজারকে কল: যেকোনো জরুরি দরকারে সরাসরি যোগাযোগ করতে 'ম্যানেজারকে কল' করুন।"

                Text(bullet1, style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurface))
                Text(bullet2, style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurface))
                Text(bullet3, style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurface))
                Text(bullet4, style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurface))
            }
        },
        confirmButton = {
            Button(
                onClick = onDismiss,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 54.dp),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
            ) {
                Text(
                    text = if (lang == Language.EN) "Close" else "বন্ধ করুন",
                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                )
            }
        },
        containerColor = MaterialTheme.colorScheme.surface
    )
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
    val formattedDate = remember(ticket.createdAt) { dateFormat.format(Date(ticket.createdAt)) }

    val (statusBg, statusText) = when (ticket.status) {
        "completed" -> StatusCompletedContainer to StatusCompletedText
        "awaiting_approval", "awaiting_verification" -> StatusPendingContainer to StatusPendingText
        "rejected" -> StatusRejectedContainer to StatusRejectedText
        else -> StatusOpenContainer to StatusOpenText
    }

    val flatLabel = if (lang == Language.EN) "Flat ${ticket.flatId}" else "ফ্ল্যাট ${ticket.flatId}"

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() },
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            // Header: Flat Badge + 17sp Title on left, Status Pill on right
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    modifier = Modifier.weight(1f),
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
                        Spacer(modifier = Modifier.width(8.dp))
                    }
                    Text(
                        text = ticket.title,
                        style = TextStyle(fontSize = 17.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Spacer(modifier = Modifier.width(8.dp))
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

            Spacer(modifier = Modifier.height(8.dp))

            // Line 1: Category • Time Slot • Short Date
            Text(
                text = "${ticket.category} • ${ticket.preferredSlot} • $formattedDate",
                style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            )

            // Line 2: Description Preview (if non-blank)
            if (ticket.description.isNotBlank()) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = ticket.description,
                    style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurface),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }

            // Line 3: Tinted Summary Strip (Vendor & Monospace ৳ total, hidden for tenants)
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
                            text = "৳ ${ticket.totalCost}",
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

            // Line 4: Highlighted OTP Code Bar for Residents on open/active tickets
            if (showOtp && (ticket.status == "open" || ticket.status == "in_progress") && ticket.completionOtp.isNotBlank()) {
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
                            text = ticket.completionOtp,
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

            // Action Buttons: Stacked Primary Workflow Buttons + Compact Utility Bottom Row
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                // Utility Actions Row (Max 2 equal width buttons)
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
                                    "Repair Ticket: ${ticket.title}\nStatus: ${ticket.status}\nSlot: ${ticket.preferredSlot}\nCost: ৳${ticket.totalCost}"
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

@Composable
fun CreateTicketScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onTicketCreated: () -> Unit
) {
    val context = LocalContext.current
    var title by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var scope by remember { mutableStateOf("flat") }
    var category by remember { mutableStateOf("Plumbing") }
    var isInterFlat by remember { mutableStateOf(false) }
    var preferredSlot by remember { mutableStateOf("9AM-12PM") }

    val slots = listOf(
        "9AM-12PM" to Strings.slotMorning(),
        "12PM-5PM" to Strings.slotAfternoon(),
        "5PM-9PM" to Strings.slotEvening()
    )

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()
    val lang = AppLanguageState.currentLanguage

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
            // Scope Selection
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

            OutlinedTextField(
                value = title,
                onValueChange = { title = it },
                label = { Text(Strings.ticketTitle()) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(12.dp))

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
                    viewModel.createTicket(
                        targetFlatId = null,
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
                    .heightIn(min = 54.dp),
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
    val myFlat = membership?.flatId?.trim().orEmpty()
    val isMyFlat = !isCommonTicket && myFlat.isNotEmpty() && ticket?.flatId?.trim().equals(myFlat, ignoreCase = true)
    val canViewOtp = !isPureManager && !ticket?.completionOtp.isNullOrBlank() &&
        (if (isCommonTicket) isAdmin else (isMyFlat && (isOwner || isTenant || isAdmin)))
    val canApprove = !isPureManager && (if (isCommonTicket) isAdmin else (isOwner && isMyFlat) || isAdmin)
    val canViewFinancials = !isTenant
    val actionState by viewModel.actionState.collectAsState()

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
            Text(
                text = "${ticket.category} • ${if (ticket.scope == "flat") Strings.scopeInsideFlat() else Strings.scopeCommonArea()} • Slot: ${ticket.preferredSlot}",
                style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            )

            Spacer(modifier = Modifier.height(16.dp))

            // Large 32sp Monospace OTP Card for Open/In-Progress Tickets (Anti-Fraud Gated)
            if ((ticket.status == "open" || ticket.status == "in_progress") && canViewOtp) {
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

                        val otpSpaced = ticket.completionOtp.map { it.toString() }.joinToString("   ")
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
                            text = "${Strings.totalCost()}: ৳ ${ticket.totalCost}",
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
                                        if (ticket.totalCost > 2000.0) {
                                            showConfirmDialogOver2000 = true
                                        } else {
                                            viewModel.approveEstimate(ticket.id)
                                        }
                                    },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 48.dp),
                                    shape = RoundedCornerShape(12.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = StatusCompletedText),
                                    enabled = actionState == null
                                ) {
                                    Text(Strings.approveEstimate(), style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White), maxLines = 1, softWrap = false)
                                }
                                OutlinedButton(
                                    onClick = { viewModel.rejectTicket(ticket.id) },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 48.dp),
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
                            text = "${Strings.partsCost()}: ৳ ${ticket.partsCost}",
                            style = TextStyle(fontSize = 14.sp, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                        Text(
                            text = "${Strings.laborCost()}: ৳ ${ticket.laborCost}",
                            style = TextStyle(fontSize = 14.sp, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                        Text(
                            text = "${Strings.pettyCashCost()}: ৳ ${ticket.pettyCashCost}",
                            style = TextStyle(fontSize = 14.sp, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )

                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = "${Strings.totalCost()}: ৳ ${ticket.totalCost}",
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
                                onClick = { viewModel.confirmAndLockBill(ticket.id) },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 48.dp),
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
                            Button(
                                onClick = { onOpenReceipt(ticket.id) },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 48.dp),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                            ) {
                                Icon(Icons.Default.Share, contentDescription = null, tint = Color.White)
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(Strings.shareReceipt(), style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White), maxLines = 1, softWrap = false)
                            }
                        }
                    }
                }
            }
        }
    }

    // Confirmation Dialog for estimates > ৳2,000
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
                        "Estimated cost is ৳ ${ticket.totalCost} (over ৳2,000). Do you agree to proceed with this work?"
                    else
                        "কাজের আনুমানিক খরচ ৳ ${ticket.totalCost} (৳২,০০০ এর বেশি)। আপনি কি এই খরচে কাজ শুরু করতে সম্মত?",
                    style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showConfirmDialogOver2000 = false
                        viewModel.approveEstimate(ticket.id)
                    },
                    modifier = Modifier.heightIn(min = 48.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Text(if (lang == Language.EN) "Yes, Approve" else "হ্যাঁ, অনুমোদন দিন", style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White))
                }
            },
            dismissButton = {
                OutlinedButton(
                    onClick = { showConfirmDialogOver2000 = false },
                    modifier = Modifier.heightIn(min = 48.dp),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Text(if (lang == Language.EN) "Cancel" else "বাতিল", style = TextStyle(fontSize = 15.sp))
                }
            },
            containerColor = MaterialTheme.colorScheme.surface
        )
    }
}
