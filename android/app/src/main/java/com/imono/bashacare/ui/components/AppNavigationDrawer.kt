package com.imono.bashacare.ui.components

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Engineering
import androidx.compose.material.icons.filled.ExitToApp
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.automirrored.filled.HelpOutline
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DrawerState
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import com.imono.bashacare.data.model.Building
import com.imono.bashacare.data.model.User
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.ColorDanger
import com.imono.bashacare.ui.theme.LocalEasyMode
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.util.FormatUtils
import kotlinx.coroutines.launch
@Composable
fun AppNavigationDrawer(
    drawerState: DrawerState,
    viewModel: MainViewModel,
    user: User?,
    building: Building?,
    isManager: Boolean,
    openRepairsCount: Int = 0,
    pendingMembersCount: Int = 0,
    unreadNoticesCount: Int = 0,
    onNavigateToHome: () -> Unit,
    onNavigateToRepairs: () -> Unit,
    onNavigateToBills: () -> Unit,
    onNavigateToNotices: () -> Unit,
    onNavigateToMembers: () -> Unit,
    onNavigateToOperations: () -> Unit,
    onNavigateToContacts: () -> Unit,
    onNavigateToQuickGuide: () -> Unit,
    onNavigateToSettings: () -> Unit,
    onNavigateToCreateTicket: (() -> Unit)? = null,
    onSignOut: (() -> Unit)? = null,
    content: @Composable () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val lang = AppLanguageState.currentLanguage
    val isEasy = LocalEasyMode.current

    val textScaleLevel by viewModel.textScaleLevel.collectAsState()
    val easyModeEnabled by viewModel.easyModeEnabled.collectAsState()

    var showSignOutDialog by remember { mutableStateOf(false) }

    BackHandler(enabled = drawerState.isOpen) {
        scope.launch { drawerState.close() }
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        gesturesEnabled = true,
        drawerContent = {
            ModalDrawerSheet(
                drawerContainerColor = MaterialTheme.colorScheme.surface,
                modifier = Modifier
                    .width(310.dp)
                    .statusBarsPadding()
                    .navigationBarsPadding()
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxHeight()
                        .padding(16.dp),
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    val bId = viewModel.resolveActiveBuildingId(user)
                    val membership = user?.memberships?.get(bId)
                    val isAdmin = membership?.isAdminRole() == true

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .verticalScroll(rememberScrollState())
                    ) {
                        // 1. Building & User Profile Header
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                            color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.25f),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.2f))
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = building?.name ?: (if (lang == Language.EN) "Apartment" else "অ্যাপার্টমেন্ট"),
                                        style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f)
                                    )
                                    Surface(
                                        shape = RoundedCornerShape(6.dp),
                                        color = MaterialTheme.colorScheme.primary
                                    ) {
                                        Text(
                                            text = when {
                                                isAdmin -> if (lang == Language.EN) "Admin" else "অ্যাডমিন"
                                                isManager -> if (lang == Language.EN) "Manager" else "ম্যানেজার"
                                                else -> if (lang == Language.EN) "Resident" else "বাসিন্দা"
                                            },
                                            style = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onPrimary),
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                }

                                if (!building?.apartmentCode.isNullOrBlank()) {
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text(
                                        text = if (lang == Language.EN) "Code: ${building?.apartmentCode}" else "কোড: ${FormatUtils.toLocaleDigits(building?.apartmentCode ?: "", lang)}",
                                        style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.primary)
                                    )
                                }

                                if (!user?.fullName.isNullOrBlank()) {
                                    Spacer(modifier = Modifier.height(6.dp))
                                    Text(
                                        text = user?.fullName ?: "",
                                        style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                    )
                                }
                            }
                        }

                        Spacer(modifier = Modifier.height(16.dp))

                        val haptic = LocalHapticFeedback.current
                        val closeDrawerAnd = { action: () -> Unit ->
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            scope.launch {
                                drawerState.close()
                                action()
                            }
                        }

                        // Primary Navigation Items
                        DrawerNavItem(
                            icon = Icons.Default.Home,
                            label = Strings.tabHome(lang),
                            onClick = { closeDrawerAnd(onNavigateToHome) }
                        )

                        DrawerNavItem(
                            icon = Icons.Default.Build,
                            label = if (lang == Language.EN) "Repairs & Tickets" else "মেরামত ও টিকেট",
                            badgeCount = openRepairsCount,
                            onClick = { closeDrawerAnd(onNavigateToRepairs) }
                        )

                        DrawerNavItem(
                            icon = Icons.Default.AccountBalanceWallet,
                            label = if (lang == Language.EN) "Bills & Ledger" else "বিল ও হিসাব",
                            onClick = { closeDrawerAnd(onNavigateToBills) }
                        )

                        DrawerNavItem(
                            icon = Icons.Default.Notifications,
                            label = if (lang == Language.EN) "Notices" else "নোটিশ বোর্ড",
                            badgeCount = unreadNoticesCount,
                            onClick = { closeDrawerAnd(onNavigateToNotices) }
                        )

                        if (isManager || isAdmin) {
                            DrawerNavItem(
                                icon = Icons.Default.Groups,
                                label = if (lang == Language.EN) "Members & Approvals" else "সদস্য ও অনুমোদন",
                                badgeCount = pendingMembersCount,
                                onClick = { closeDrawerAnd(onNavigateToMembers) }
                            )

                            DrawerNavItem(
                                icon = Icons.Default.Engineering,
                                label = if (lang == Language.EN) "Building Operations" else "ভবন পরিচালনা",
                                onClick = { closeDrawerAnd(onNavigateToOperations) }
                            )
                        }

                        if (isAdmin) {
                            HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp))
                            Text(
                                text = if (lang == Language.EN) "ADMINISTRATION" else "অ্যাডমিন সেকশন",
                                style = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary),
                                modifier = Modifier.padding(start = 12.dp, bottom = 6.dp)
                            )

                            DrawerNavItem(
                                icon = Icons.Default.Groups,
                                label = if (lang == Language.EN) "Residents & Flats" else "সদস্য ও ফ্ল্যাট ডিরেক্টরি",
                                onClick = {
                                    closeDrawerAnd {
                                        viewModel.navigateToAdminSubScreen(com.imono.bashacare.ui.viewmodel.AdminSubScreen.ResidentsDirectory)
                                    }
                                }
                            )

                            DrawerNavItem(
                                icon = Icons.Default.Settings,
                                label = if (lang == Language.EN) "Building & Payment Settings" else "ভবন ও পেমেন্ট সেটিংস",
                                onClick = {
                                    closeDrawerAnd {
                                        viewModel.navigateToAdminSubScreen(com.imono.bashacare.ui.viewmodel.AdminSubScreen.BuildingSettings)
                                    }
                                }
                            )

                            DrawerNavItem(
                                icon = Icons.Default.Share,
                                label = if (lang == Language.EN) "Share Monthly Report" else "মাসিক রিপোর্ট শেয়ার করুন",
                                onClick = {
                                    closeDrawerAnd {
                                        viewModel.shareBuildingSummaryReport(context)
                                    }
                                }
                            )
                        }

                        if (onNavigateToCreateTicket != null) {
                            Spacer(modifier = Modifier.height(8.dp))
                            Button(
                                onClick = { closeDrawerAnd(onNavigateToCreateTicket) },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 52.dp),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                            ) {
                                Icon(Icons.Default.Add, contentDescription = null, tint = Color.White, modifier = Modifier.size(20.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = Strings.reportProblemButton(lang),
                                    style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                )
                            }
                        }

                        HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp))

                        DrawerNavItem(
                            icon = Icons.Default.Call,
                            label = if (lang == Language.EN) "Call Contacts" else "জরুরি যোগাযোগ",
                            onClick = { closeDrawerAnd(onNavigateToContacts) }
                        )

                        DrawerNavItem(
                            icon = Icons.AutoMirrored.Filled.HelpOutline,
                            label = if (lang == Language.EN) "Quick Guide" else "ব্যবহারবিধি",
                            onClick = { closeDrawerAnd(onNavigateToQuickGuide) }
                        )

                        DrawerNavItem(
                            icon = Icons.Default.Settings,
                            label = Strings.tabAccountShort(lang),
                            onClick = { closeDrawerAnd(onNavigateToSettings) }
                        )
                    }

                    // 3. Docked Senior Footer Controls & Sign Out
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 8.dp)
                    ) {
                        HorizontalDivider(modifier = Modifier.padding(bottom = 12.dp))

                        SeniorQuickBar(
                            currentScale = textScaleLevel,
                            onScaleChange = { viewModel.setTextScaleLevel(it) },
                            easyModeEnabled = easyModeEnabled,
                            onEasyModeToggle = { viewModel.setEasyModeEnabled(it) }
                        )

                        if (onSignOut != null) {
                            Spacer(modifier = Modifier.height(10.dp))
                            OutlinedButton(
                                onClick = { showSignOutDialog = true },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 52.dp),
                                shape = RoundedCornerShape(12.dp),
                                border = BorderStroke(1.dp, ColorDanger),
                                colors = ButtonDefaults.outlinedButtonColors(contentColor = ColorDanger)
                            ) {
                                Icon(Icons.AutoMirrored.Filled.ExitToApp, contentDescription = null, tint = ColorDanger, modifier = Modifier.size(20.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = Strings.signOut(lang),
                                    style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = ColorDanger)
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(8.dp))
                        IMonoAttribution(lang = lang)
                    }
                }
            }
        },
        content = content
    )

    if (showSignOutDialog && onSignOut != null) {
        AlertDialog(
            onDismissRequest = { showSignOutDialog = false },
            title = {
                Text(
                    text = Strings.signOut(lang),
                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                )
            },
            text = {
                Text(
                    text = if (lang == Language.EN) "Are you sure you want to sign out?" else "আপনি কি নিশ্চিত যে সাইন আউট করতে চান?",
                    style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showSignOutDialog = false
                        scope.launch {
                            drawerState.close()
                            onSignOut()
                        }
                    },
                    modifier = Modifier.heightIn(min = 48.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = ColorDanger)
                ) {
                    Text(Strings.signOut(lang), style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White))
                }
            },
            dismissButton = {
                OutlinedButton(
                    onClick = { showSignOutDialog = false },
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

@Composable
private fun DrawerNavItem(
    icon: ImageVector,
    label: String,
    badgeCount: Int = 0,
    onClick: () -> Unit
) {
    NavigationDrawerItem(
        icon = {
            if (badgeCount > 0) {
                BadgedBox(badge = { Badge { Text("$badgeCount") } }) {
                    Icon(icon, contentDescription = label, modifier = Modifier.size(22.dp))
                }
            } else {
                Icon(icon, contentDescription = label, modifier = Modifier.size(22.dp))
            }
        },
        label = {
            Text(
                text = label,
                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold)
            )
        },
        selected = false,
        onClick = onClick,
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 56.dp),
        colors = NavigationDrawerItemDefaults.colors(
            unselectedContainerColor = Color.Transparent,
            unselectedIconColor = MaterialTheme.colorScheme.primary,
            unselectedTextColor = MaterialTheme.colorScheme.onSurface
        )
    )
}

@androidx.compose.ui.tooling.preview.Preview(name = "Light", showBackground = true)
@androidx.compose.ui.tooling.preview.Preview(name = "Dark", uiMode = android.content.res.Configuration.UI_MODE_NIGHT_YES, showBackground = true)
@Composable
fun AppNavigationDrawerPreview() {
    com.imono.bashacare.ui.theme.BashaCareTheme {
        androidx.compose.material3.ModalDrawerSheet {
            Text("BashaCare Side Drawer Preview", modifier = Modifier.padding(16.dp))
        }
    }
}
