package com.imono.bashacare.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AddTask
import androidx.compose.material.icons.filled.Announcement
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ConfirmationNumber
import androidx.compose.material.icons.filled.Construction
import androidx.compose.material.icons.filled.GroupAdd
import androidx.compose.material.icons.filled.HelpOutline
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.PersonAdd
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
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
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
fun ManagerTileHubScreen(
    viewModel: MainViewModel,
    onNavigateToManagerRepairs: () -> Unit,
    onNavigateToMemberRequests: () -> Unit,
    onNavigateToNotices: () -> Unit,
    onNavigateToLogProxyJob: () -> Unit,
    onNavigateToSettings: () -> Unit
) {
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val tickets by viewModel.buildingTickets.collectAsState()
    val pendingMembers by viewModel.pendingMembers.collectAsState()
    val notices by viewModel.buildingNotices.collectAsState()
    val pendingSyncCount by viewModel.pendingSyncCount.collectAsState()
    val roleViewMode by viewModel.roleViewMode.collectAsState()

    var showQuickGuideDialog by remember { mutableStateOf(false) }
    val lang = AppLanguageState.currentLanguage

    val openRepairBadgeCount = remember(tickets) {
        tickets.count { it.status == "open" || it.status == "in_progress" }
    }
    val approvalBadgeCount = remember(tickets) {
        tickets.count { it.status == "awaiting_approval" || it.status == "awaiting_verification" }
    }
    val pendingMemberBadgeCount = remember(pendingMembers) { pendingMembers.size }
    val noticeCount = remember(notices) { notices.size }

    val lockedSpend = remember(tickets) {
        tickets.filter { it.isLocked || it.status == "completed" }.sumOf { it.totalCost }
    }

    val latestTicket = tickets.maxByOrNull { it.createdAt }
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

                        // Col 3: Locked Spend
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

            // 2. 2×2 Bento Action Grid for Manager
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Manager Tile 1: Repairs
                BentoHubTile(
                    label = if (lang == Language.EN) "Repairs" else "মেরামত",
                    subtitle = if (lang == Language.EN) "Manage all tickets" else "মেরামত আবেদনসমূহ",
                    icon = Icons.Default.Construction,
                    accentColor = PrimaryBlue,
                    badgeCount = openRepairBadgeCount + approvalBadgeCount,
                    onClick = onNavigateToManagerRepairs,
                    modifier = Modifier.weight(1f)
                )

                // Manager Tile 2: Members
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
                // Manager Tile 3: Notices
                BentoHubTile(
                    label = if (lang == Language.EN) "Notices" else "নোটিশ",
                    subtitle = if (lang == Language.EN) "Announcements" else "ঘোষণা ও বার্তা দিন",
                    icon = Icons.Default.Announcement,
                    accentColor = ColorSuccess,
                    badgeCount = noticeCount,
                    onClick = onNavigateToNotices,
                    modifier = Modifier.weight(1f)
                )

                // Manager Tile 4: New Job
                BentoHubTile(
                    label = if (lang == Language.EN) "New Job" else "নতুন কাজ",
                    subtitle = if (lang == Language.EN) "Entry on behalf" else "প্রক্সি কাজ এন্ট্রি",
                    icon = Icons.Default.AddTask,
                    accentColor = PrimaryBlue,
                    badgeCount = 0,
                    onClick = onNavigateToLogProxyJob,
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
}

@Composable
fun ManagerRepairsScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onLogProxyTicketClick: () -> Unit,
    onCompleteJobClick: (String) -> Unit
) {
    val tickets by viewModel.buildingTickets.collectAsState()
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    var estimateTicketTarget by remember { mutableStateOf<Ticket?>(null) }

    val lang = AppLanguageState.currentLanguage
    val bId = activeBuilding?.buildingId ?: ""
    val callerIsAdmin = user?.memberships?.get(bId)?.isAdminRole() == true

    val openCount = remember(tickets) {
        tickets.count { it.status == "open" || it.status == "in_progress" }
    }
    val pendingApprovalCount = remember(tickets) {
        tickets.count { it.status == "awaiting_approval" || it.status == "awaiting_verification" }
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
                            text = if (lang == Language.EN) "Open Repairs" else "খোলা সমস্যা",
                            style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "$openCount",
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
                            text = "$pendingApprovalCount",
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

            // Full-width primary CTA button (no leading "+")
            Button(
                onClick = onLogProxyTicketClick,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 54.dp),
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

            if (tickets.isEmpty()) {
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
                LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    items(tickets) { ticket ->
                        ManagerTicketCard(
                            ticket = ticket,
                            showCommonOtpForAdmin = callerIsAdmin,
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

@Composable
fun MemberRequestsScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit
) {
    val pendingMembers by viewModel.pendingMembers.collectAsState()
    val userDoc by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val lang = AppLanguageState.currentLanguage
    val bId = activeBuilding?.buildingId ?: ""
    val callerMembership = userDoc?.memberships?.get(bId)
    val callerIsAdmin = callerMembership?.isAdminRole() == true
    val callerIsPureManager = callerMembership?.isPureManagerRole() == true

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
                LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    items(pendingMembers) { (user, membership) ->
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
                                    text = if (lang == Language.EN) "Mobile: ${user.phone}" else "মোবাইল: ${user.phone}",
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
                                    text = if (lang == Language.EN) "Flat: ${membership.flatId} | Role: $roleDisplay" else "ফ্ল্যাট: ${membership.flatId} | ভূমিকা: $roleDisplay",
                                    style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Medium, color = PrimaryBlue)
                                )
                                Spacer(modifier = Modifier.height(14.dp))
                                if (canActOnMember) {
                                    Column(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Button(
                                            onClick = { viewModel.approveMember(user.uid) },
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .heightIn(min = 48.dp),
                                            shape = RoundedCornerShape(12.dp),
                                            colors = ButtonDefaults.buttonColors(containerColor = ColorSuccess)
                                        ) {
                                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = Color.White)
                                            Spacer(modifier = Modifier.width(6.dp))
                                            Text(Strings.approveMember(), style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White), maxLines = 1, softWrap = false)
                                        }
                                        OutlinedButton(
                                            onClick = { viewModel.rejectMember(user.uid) },
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .heightIn(min = 48.dp),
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
}

@Composable
fun ManagerTicketCard(
    ticket: Ticket,
    showCommonOtpForAdmin: Boolean = false,
    onEstimateClick: () -> Unit,
    onCompleteClick: () -> Unit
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
        modifier = Modifier.fillMaxWidth(),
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

            Spacer(modifier = Modifier.height(8.dp))

            // Line 1: Category • Time Slot • Short Date
            Text(
                text = "${ticket.category} • Slot: ${ticket.preferredSlot} • $formattedDate",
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

            if (ticket.isEmergencyOverride) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = if (lang == Language.EN) "Emergency: ${ticket.emergencyReason}" else "জরুরি অবস্থা: ${ticket.emergencyReason}",
                    style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = ColorDanger)
                )
            }

            // Line 3: Summary Strip (Vendor & Monospace ৳ total)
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

            // Common-area OTP strip for Building Admin ONLY (never shown to pure Managers or for flat tickets)
            val isCommonTicket = ticket.scope == "common" || ticket.flatId.equals("Common", ignoreCase = true)
            if (showCommonOtpForAdmin && isCommonTicket && !ticket.isLocked &&
                (ticket.status == "open" || ticket.status == "in_progress") &&
                ticket.completionOtp.isNotBlank()
            ) {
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
                        Text(
                            text = ticket.completionOtp,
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

            Spacer(modifier = Modifier.height(12.dp))

            // Action Buttons: Stacked Primary Workflow Buttons + Compact Utility Bottom Row
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (ticket.status == "open" && !ticket.isLocked) {
                    Button(
                        onClick = onEstimateClick,
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp),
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
                            .heightIn(min = 48.dp),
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
                                    "Ticket Details: ${ticket.title}\nFlat: ${ticket.flatId}\nStatus: ${ticket.status}\nCost: ৳${ticket.totalCost}"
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LogProxyTicketScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onTicketCreated: () -> Unit
) {
    val context = LocalContext.current
    var flatId by remember { mutableStateOf("") }
    var title by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("Plumbing") }
    var scope by remember { mutableStateOf("flat") }
    var isInterFlat by remember { mutableStateOf(false) }
    var preferredSlot by remember { mutableStateOf("9AM-12PM") }

    val categories = listOf("Plumbing", "Electrical", "Lift/Generator", "Civil")
    val slots = listOf("9AM-12PM", "12PM-5PM", "5PM-9PM")
    var categoryExpanded by remember { mutableStateOf(false) }
    var slotExpanded by remember { mutableStateOf(false) }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()
    val lang = AppLanguageState.currentLanguage

    Scaffold(
        topBar = {
            SubScreenTopBar(
                title = Strings.logProxyTicket(),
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
            OutlinedTextField(
                value = flatId,
                onValueChange = { flatId = it },
                label = { Text(Strings.flatNumber()) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(12.dp))

            Text(text = Strings.scopeLabel(), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    RadioButton(selected = scope == "flat", onClick = { scope = "flat" })
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(Strings.scopeInsideFlat(), color = MaterialTheme.colorScheme.onSurface)
                }
                Spacer(modifier = Modifier.width(16.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    RadioButton(selected = scope == "common", onClick = { scope = "common" })
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(Strings.scopeCommonArea(), color = MaterialTheme.colorScheme.onSurface)
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            ExposedDropdownMenuBox(
                expanded = categoryExpanded,
                onExpandedChange = { categoryExpanded = !categoryExpanded }
            ) {
                OutlinedTextField(
                    value = category,
                    onValueChange = {},
                    readOnly = true,
                    label = { Text(Strings.categoryLabel()) },
                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = categoryExpanded) },
                    modifier = Modifier.menuAnchor().fillMaxWidth()
                )
                ExposedDropdownMenu(
                    expanded = categoryExpanded,
                    onDismissRequest = { categoryExpanded = false }
                ) {
                    categories.forEach { cat ->
                        DropdownMenuItem(
                            text = { Text(cat) },
                            onClick = {
                                category = cat
                                categoryExpanded = false
                            }
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            ExposedDropdownMenuBox(
                expanded = slotExpanded,
                onExpandedChange = { slotExpanded = !slotExpanded }
            ) {
                OutlinedTextField(
                    value = preferredSlot,
                    onValueChange = {},
                    readOnly = true,
                    label = { Text(Strings.preferredSlot()) },
                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = slotExpanded) },
                    modifier = Modifier.menuAnchor().fillMaxWidth()
                )
                ExposedDropdownMenu(
                    expanded = slotExpanded,
                    onDismissRequest = { slotExpanded = false }
                ) {
                    slots.forEach { slot ->
                        DropdownMenuItem(
                            text = { Text(slot) },
                            onClick = {
                                preferredSlot = slot
                                slotExpanded = false
                            }
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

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
                Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 14.sp))
                Spacer(modifier = Modifier.height(12.dp))
            }

            Button(
                onClick = {
                    viewModel.createTicket(
                        targetFlatId = flatId,
                        title = title,
                        description = description,
                        category = category,
                        scope = scope,
                        isInterFlat = isInterFlat,
                        preferredSlot = preferredSlot
                    ) {
                        Toast.makeText(context, if (lang == Language.EN) "Proxy Ticket Logged!" else "প্রক্সি টিকেট জমা দেওয়া হয়েছে!", Toast.LENGTH_SHORT).show()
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
fun EstimateOverrideDialog(
    ticket: Ticket,
    viewModel: MainViewModel,
    onDismiss: () -> Unit
) {
    val lang = AppLanguageState.currentLanguage
    var estimateText by remember { mutableStateOf("") }
    var isEmergency by remember { mutableStateOf(false) }
    var emergencyReason by remember { mutableStateOf("") }
    var validationError by remember { mutableStateOf<String?>(null) }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(Strings.submitEstimateTitle(), style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)) },
        text = {
            Column(modifier = Modifier.imePadding()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(Strings.emergencyOverride(), color = MaterialTheme.colorScheme.onSurface)
                    Switch(checked = isEmergency, onCheckedChange = { isEmergency = it })
                }

                if (isEmergency) {
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = emergencyReason,
                        onValueChange = {
                            emergencyReason = it
                            validationError = null
                        },
                        label = { Text(Strings.emergencyReason()) },
                        modifier = Modifier.fillMaxWidth()
                    )
                } else {
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = estimateText,
                        onValueChange = { estimateText = it },
                        label = { Text(Strings.estimatedCostLabel()) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = Strings.estimateApprovalNote(),
                        style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    )
                }

                (validationError ?: errorState)?.let { err ->
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 14.sp))
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    if (isEmergency && emergencyReason.trim().isEmpty()) {
                        validationError = if (lang == Language.EN) "Specify the reason for emergency work." else "জরুরি কাজের সুনির্দিষ্ট কারণ লিখুন।"
                        return@Button
                    }
                    val est = estimateText.toDoubleOrNull() ?: 0.0
                    viewModel.submitEstimateOrEmergency(ticket.id, est, isEmergency, emergencyReason) {
                        onDismiss()
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 54.dp),
                shape = RoundedCornerShape(10.dp),
                enabled = actionState == null,
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
            ) {
                Text(Strings.submitButton(), style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White))
            }
        },
        dismissButton = {
            OutlinedButton(
                onClick = onDismiss,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 54.dp),
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Text(Strings.cancelButton(), style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurface))
            }
        },
        containerColor = MaterialTheme.colorScheme.surface
    )
}

@Composable
fun CompleteJobScreen(
    ticketId: String,
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onCompleteSuccess: () -> Unit
) {
    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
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

    val partsCost = partsCostText.toDoubleOrNull() ?: 0.0
    val laborCost = laborCostText.toDoubleOrNull() ?: 0.0
    val pettyCashCost = pettyCashText.toDoubleOrNull() ?: 0.0
    val calculatedTotal = partsCost + laborCost + pettyCashCost

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    if (ticket == null) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator()
        }
        return
    }

    val isLocked = ticket.isLocked

    fun dialPhone(phoneNumber: String) {
        if (phoneNumber.isNotBlank()) {
            val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:${phoneNumber.trim()}"))
            context.startActivity(intent)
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
            Text(text = if (lang == Language.EN) "Flat ${ticket.flatId}: ${ticket.title}" else "ফ্ল্যাট ${ticket.flatId}: ${ticket.title}", style = TextStyle(fontSize = 16.sp, color = MaterialTheme.colorScheme.onSurfaceVariant))

            Spacer(modifier = Modifier.height(16.dp))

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
                    onValueChange = { vendorPhone = it },
                    label = { Text(Strings.vendorPhone()) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    enabled = !isLocked,
                    modifier = Modifier.weight(1f)
                )
                if (vendorPhone.isNotBlank()) {
                    Spacer(modifier = Modifier.width(8.dp))
                    Button(
                        onClick = { dialPhone(vendorPhone) },
                        modifier = Modifier.heightIn(min = 54.dp),
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                    ) {
                        Icon(Icons.Default.Call, contentDescription = null, tint = Color.White)
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(Strings.callButton(), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Color.White))
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            OutlinedTextField(
                value = partsCostText,
                onValueChange = { partsCostText = it },
                label = { Text(Strings.partsCost()) },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                enabled = !isLocked,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(12.dp))
            OutlinedTextField(
                value = laborCostText,
                onValueChange = { laborCostText = it },
                label = { Text(Strings.laborCost()) },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                enabled = !isLocked,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(12.dp))
            OutlinedTextField(
                value = pettyCashText,
                onValueChange = {
                    pettyCashText = it
                    val cost = it.toDoubleOrNull() ?: 0.0
                    pettyCashError = if (cost > 500.0) (if (lang == Language.EN) "Petty cash cost cannot exceed ৳500." else "খুচরা খরচ ৳ ৫০০ এর বেশি হতে পারবে না।") else null
                },
                label = { Text(Strings.pettyCashCost()) },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                enabled = !isLocked,
                modifier = Modifier.fillMaxWidth()
            )

            pettyCashError?.let { err ->
                Spacer(modifier = Modifier.height(4.dp))
                Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 14.sp))
            }

            Spacer(modifier = Modifier.height(14.dp))
            Text(
                text = "${Strings.totalCost()}: ৳ $calculatedTotal",
                style = TextStyle(
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                    color = PrimaryBlue
                )
            )

            Spacer(modifier = Modifier.height(16.dp))

            Text(text = Strings.paidFrom(), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    RadioButton(
                        selected = paidFrom == "petty_cash",
                        onClick = { paidFrom = "petty_cash" },
                        enabled = !isLocked
                    )
                    Text(Strings.paidFromPettyCash(), color = MaterialTheme.colorScheme.onSurface)
                }
                Spacer(modifier = Modifier.width(12.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    RadioButton(
                        selected = paidFrom == "committee_fund",
                        onClick = { paidFrom = "committee_fund" },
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
                        onClick = { chargedTo = "flat" },
                        enabled = !isLocked
                    )
                    Text(Strings.chargedToFlat(), color = MaterialTheme.colorScheme.onSurface)
                }
                Spacer(modifier = Modifier.width(12.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    RadioButton(
                        selected = chargedTo == "common_fund",
                        onClick = { chargedTo = "common_fund" },
                        enabled = !isLocked
                    )
                    Text(Strings.chargedToCommonFund(), color = MaterialTheme.colorScheme.onSurface)
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            OutlinedTextField(
                value = residentOtp,
                onValueChange = { residentOtp = it },
                label = { Text(Strings.enterResidentOtp()) },
                leadingIcon = { Icon(Icons.Default.ConfirmationNumber, contentDescription = null) },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                enabled = !isLocked,
                modifier = Modifier.fillMaxWidth()
            )
            Text(
                text = Strings.residentNotHomeNote(),
                style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            )

            Spacer(modifier = Modifier.height(20.dp))

            errorState?.let { err ->
                Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 14.sp))
                Spacer(modifier = Modifier.height(12.dp))
            }

            if (!isLocked) {
                Button(
                    onClick = {
                        if (pettyCashCost > 500.0) {
                            pettyCashError = if (lang == Language.EN) "Petty cash cost cannot exceed ৳500." else "খুচরা খরচ ৳ ৫০০ এর বেশি হতে পারবে না।"
                            return@Button
                        }
                        viewModel.completeJob(
                            ticket = ticket,
                            vendorName = vendorName,
                            vendorPhone = vendorPhone,
                            partsCost = partsCost,
                            laborCost = laborCost,
                            pettyCashCost = pettyCashCost,
                            paidFrom = paidFrom,
                            chargedTo = chargedTo,
                            enteredOtp = residentOtp
                        ) {
                            onCompleteSuccess()
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 54.dp),
                    shape = RoundedCornerShape(12.dp),
                    enabled = actionState == null && pettyCashCost <= 500.0,
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    if (actionState != null) {
                        CircularProgressIndicator(color = Color.White, modifier = Modifier.size(28.dp))
                    } else {
                        Text(Strings.saveJobCompletion(), style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White))
                    }
                }
            }
        }
    }
}

@Composable
fun PostNoticeDialog(
    viewModel: MainViewModel,
    onDismiss: () -> Unit
) {
    var title by remember { mutableStateOf("") }
    var body by remember { mutableStateOf("") }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(Strings.postNotice(), style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)) },
        text = {
            Column(modifier = Modifier.imePadding()) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text(Strings.noticeTitleLabel()) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedTextField(
                    value = body,
                    onValueChange = { body = it },
                    label = { Text(Strings.noticeMessageLabel()) },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )

                errorState?.let { err ->
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 14.sp))
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    viewModel.createNotice(title, body) {
                        onDismiss()
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 54.dp),
                shape = RoundedCornerShape(10.dp),
                enabled = actionState == null,
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
            ) {
                Text(Strings.postButton(), style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White))
            }
        },
        dismissButton = {
            OutlinedButton(
                onClick = onDismiss,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 54.dp),
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Text(Strings.cancelButton(), style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurface))
            }
        },
        containerColor = MaterialTheme.colorScheme.surface
    )
}
