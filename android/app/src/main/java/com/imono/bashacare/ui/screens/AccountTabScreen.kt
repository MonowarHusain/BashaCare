package com.imono.bashacare.ui.screens

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.rememberCoroutineScope
import com.imono.bashacare.ui.components.AppNavigationDrawer
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import com.imono.bashacare.BuildConfig
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import com.imono.bashacare.ui.components.AppBottomBar
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Apartment
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.DataObject
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.FormatSize
import androidx.compose.material.icons.filled.HelpOutline
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.MarkEmailRead
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.RecordVoiceOver
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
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
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.local.MistriBookStore
import com.imono.bashacare.data.model.getAssignedFlats
import com.imono.bashacare.ui.components.ChangePasswordDialog
import com.imono.bashacare.ui.components.EditProfileSheet
import com.imono.bashacare.ui.components.MistriBookSheet
import com.imono.bashacare.ui.components.QuickGuideDialog
import com.imono.bashacare.ui.components.SegmentedPillOption
import com.imono.bashacare.ui.components.SettingDivider
import com.imono.bashacare.ui.components.SettingGroupCard
import com.imono.bashacare.ui.components.SettingRowItem
import com.imono.bashacare.ui.components.SettingSectionHeader
import com.imono.bashacare.ui.components.SubScreenTopBar
import com.imono.bashacare.ui.components.SwitchBuildingSheet
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.AppThemeState
import com.imono.bashacare.ui.theme.ColorDanger
import com.imono.bashacare.ui.theme.ColorSuccess
import com.imono.bashacare.ui.theme.ColorWarning
import com.imono.bashacare.ui.theme.FontScaleOption
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.util.FormatUtils
import com.imono.bashacare.util.SpeechHelper
import com.imono.bashacare.util.VoiceOption
import com.imono.bashacare.util.rememberSpeechHelper
import kotlinx.coroutines.launch

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SettingsScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onNavigateToTab: ((Int) -> Unit)? = null
) {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    val lang = AppLanguageState.currentLanguage
    val speechHelper = rememberSpeechHelper(lang)
    androidx.activity.compose.BackHandler { onNavigateToTab?.invoke(0) }

    val user by viewModel.userDoc.collectAsState()
    val firebaseUser by viewModel.firebaseUser.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val notices by viewModel.buildingNotices.collectAsState()
    val readNoticeIds by viewModel.readNoticeIds.collectAsState()
    val pendingSyncCount by viewModel.pendingSyncCount.collectAsState()
    val pendingMediaJobs by viewModel.pendingMediaJobs.collectAsState()
    val textScaleLevel by viewModel.textScaleLevel.collectAsState()
    val easyModeEnabled by viewModel.easyModeEnabled.collectAsState()

    val bId = viewModel.resolveActiveBuildingId(user)
    val membership = user?.memberships?.get(bId)
    val isPureManager = membership?.isPureManagerRole() == true
    val isAdmin = membership?.isAdminRole() == true
    val isManagerRole = isPureManager || isAdmin

    val approvedBuildingsCount = remember(user) {
        user?.memberships?.values?.count { it.status == "approved" } ?: 0
    }

    val assignedFlats = remember(membership) { getAssignedFlats(membership) }
    val assignedFlatsDisplay = remember(assignedFlats, lang) {
        if (assignedFlats.isEmpty()) {
            if (lang == Language.EN) "Office" else "অফিস"
        } else if (assignedFlats.size == 1) {
            "${if (lang == Language.EN) "Flat " else "ফ্ল্যাট "}${FormatUtils.toLocaleDigits(assignedFlats.first(), lang)}"
        } else {
            "${if (lang == Language.EN) "Flats " else "ফ্ল্যাটস "}${FormatUtils.toLocaleDigits(assignedFlats.joinToString(", "), lang)}"
        }
    }

    val roleDisplay = when {
        isAdmin -> if (lang == Language.EN) "Admin" else "অ্যাডমিন"
        isPureManager -> if (lang == Language.EN) "Manager" else "ম্যানেজার"
        membership?.isOwnerRole() == true -> Strings.roleOwner(lang)
        else -> Strings.roleTenant(lang)
    }

    val apartmentCode = activeBuilding?.apartmentCode.orEmpty()
    val isEmailVerified = firebaseUser?.isEmailVerified == true || firebaseUser?.email?.lowercase()?.endsWith("@bashacare.demo") == true

    // Leaf Sheet / Dialog Visibility States
    var showEditProfileSheet by remember { mutableStateOf(false) }
    var showSwitchBuildingSheet by remember { mutableStateOf(false) }
    var showMistriBookSheet by remember { mutableStateOf(false) }
    var showChangePasswordDialog by remember { mutableStateOf(false) }
    var showQuickGuideDialog by remember { mutableStateOf(false) }
    var showSignOutDialog by remember { mutableStateOf(false) }
    var showVoicePickerSheet by remember { mutableStateOf(false) }

    var isLoadingDemoData by remember { mutableStateOf(false) }

    // SharedPreferences State
    val prefs = remember { context.getSharedPreferences("bashacare_prefs", Context.MODE_PRIVATE) }
    var alertsEnabled by remember { mutableStateOf(prefs.getBoolean("alerts_enabled", true)) }
    var hapticsEnabled by remember { mutableStateOf(prefs.getBoolean("haptics_enabled", true)) }
    var voiceSpeed by remember { mutableStateOf(speechHelper.getSpeechRate()) }
    var preferredVoiceNameBn by remember { mutableStateOf(speechHelper.readPreferredVoiceName(Language.BN).orEmpty()) }
    var preferredVoiceLabelBn by remember { mutableStateOf(speechHelper.readPreferredVoiceLabel(Language.BN)) }

    val snackbarHostState = remember { SnackbarHostState() }
    val coroutineScope = rememberCoroutineScope()

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { isGranted ->
        alertsEnabled = isGranted
        prefs.edit().putBoolean("alerts_enabled", isGranted).apply()
    }

    val unreadNoticeCount = remember(notices, readNoticeIds) {
        notices.count { it.id !in readNoticeIds }
    }

    val mistriCount = remember(bId) {
        MistriBookStore.getSavedMistris(context, bId).size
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
        onNavigateToHome = { onNavigateToTab?.invoke(0) },
        onNavigateToRepairs = { onNavigateToTab?.invoke(1) },
        onNavigateToBills = { onNavigateToTab?.invoke(2) },
        onNavigateToNotices = {},
        onNavigateToMembers = {},
        onNavigateToOperations = {},
        onNavigateToContacts = {},
        onNavigateToQuickGuide = {},
        onNavigateToSettings = {},
        onSignOut = { viewModel.signOut() }
    ) {
        Scaffold(
            topBar = {
                SubScreenTopBar(
                    title = if (lang == Language.EN) "Settings" else "সেটিংস",
                    onMenuClick = { scope.launch { drawerState.open() } },
                    onDarkThemeToggle = { viewModel.setDarkTheme(!darkTheme) },
                    darkTheme = darkTheme
                )
            },
            bottomBar = {
                AppBottomBar(
                    selectedTab = 3,
                    onTabSelected = { tab ->
                        if (tab != 3) onNavigateToTab?.invoke(tab)
                    }
                )
            },
            snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
            containerColor = MaterialTheme.colorScheme.background
        ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .navigationBarsPadding()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp)
        ) {

            if (com.imono.bashacare.BuildConfig.DEBUG) {
                item(key = "debug_role_switcher", contentType = "debug") {
                    val debugRoleOverride by viewModel.debugRoleOverride.collectAsState()
                    val pendingJobs by viewModel.pendingMediaJobs.collectAsState()

                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.5.dp, PrimaryBlue),
                        shape = RoundedCornerShape(16.dp)
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "🛠️ Developer Role Inspector",
                                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                                )
                                Surface(
                                    shape = RoundedCornerShape(6.dp),
                                    color = PrimaryBlue.copy(alpha = 0.15f)
                                ) {
                                    Text(
                                        text = "DEBUG ONLY",
                                        style = TextStyle(fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue),
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                    )
                                }
                            }

                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                text = "Test RBAC roles instantly without logging out. Offline queue: ${pendingJobs.size} pending job(s).",
                                style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            )

                            Spacer(modifier = Modifier.height(12.dp))

                            val roles = listOf(
                                null to "Live Role",
                                "owner" to "Owner",
                                "tenant" to "Tenant",
                                "manager" to "Manager",
                                "admin" to "Admin"
                            )

                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                for ((roleKey, roleLabel) in roles) {
                                    val isSelected = debugRoleOverride == roleKey
                                    Surface(
                                        onClick = { viewModel.setDebugRoleOverride(roleKey) },
                                        shape = RoundedCornerShape(10.dp),
                                        color = if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.surface,
                                        border = BorderStroke(1.dp, if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.outline),
                                        modifier = Modifier.heightIn(min = 44.dp)
                                    ) {
                                        Text(
                                            text = roleLabel,
                                            style = TextStyle(
                                                fontSize = 13.sp,
                                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                                color = if (isSelected) Color.White else MaterialTheme.colorScheme.onSurface
                                            ),
                                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Section 1: PROFILE & IDENTITY HERO CARD
            item(key = "profile_hero", contentType = "hero") {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.weight(1f)
                            ) {
                                // Monogram Avatar
                                val initials = user?.fullName?.split(" ")
                                    ?.mapNotNull { it.firstOrNull()?.toString()?.uppercase() }
                                    ?.take(2)?.joinToString("")?.ifBlank { "U" } ?: "U"

                                Surface(
                                    modifier = Modifier.size(52.dp),
                                    shape = CircleShape,
                                    color = PrimaryBlue.copy(alpha = 0.12f),
                                    border = BorderStroke(1.5.dp, PrimaryBlue)
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Text(
                                            text = initials,
                                            style = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                                        )
                                    }
                                }

                                Spacer(modifier = Modifier.width(12.dp))

                                Column {
                                    Text(
                                        text = user?.fullName.orEmpty().ifBlank { "BashaCare User" },
                                        style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        text = user?.email.orEmpty(),
                                        style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    if (!user?.phone.isNullOrBlank()) {
                                        Spacer(modifier = Modifier.height(2.dp))
                                        Text(
                                            text = FormatUtils.toLocaleDigits(user?.phone.orEmpty(), lang),
                                            style = TextStyle(fontSize = 13.sp, fontFamily = FontFamily.Monospace, color = PrimaryBlue),
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    } else {
                                        Spacer(modifier = Modifier.height(2.dp))
                                        Text(
                                            text = if (lang == Language.EN) "Add phone number" else "ফোন নম্বর দিন",
                                            style = TextStyle(fontSize = 12.sp, color = ColorWarning, fontWeight = FontWeight.Medium)
                                        )
                                    }
                                }
                            }
                        }

                        Spacer(modifier = Modifier.height(14.dp))
                        HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
                        Spacer(modifier = Modifier.height(12.dp))

                        // Metadata Pill Row
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.weight(1f)
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = PrimaryBlue.copy(alpha = 0.12f),
                                    border = BorderStroke(0.5.dp, PrimaryBlue)
                                ) {
                                    Text(
                                        text = roleDisplay,
                                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue),
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                    )
                                }

                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = MaterialTheme.colorScheme.surfaceVariant,
                                    border = BorderStroke(0.5.dp, MaterialTheme.colorScheme.outline)
                                ) {
                                    Text(
                                        text = assignedFlatsDisplay,
                                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant),
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                    )
                                }

                                if (isEmailVerified) {
                                    Surface(
                                        shape = RoundedCornerShape(8.dp),
                                        color = ColorSuccess.copy(alpha = 0.12f),
                                        border = BorderStroke(0.5.dp, ColorSuccess)
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                        ) {
                                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = ColorSuccess, modifier = Modifier.size(12.dp))
                                            Spacer(modifier = Modifier.width(4.dp))
                                            Text(
                                                text = if (lang == Language.EN) "Verified" else "যাচাইকৃত",
                                                style = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Bold, color = ColorSuccess)
                                            )
                                        }
                                    }
                                }
                            }

                            OutlinedButton(
                                onClick = { showEditProfileSheet = true },
                                modifier = Modifier.heightIn(min = 38.dp),
                                shape = RoundedCornerShape(8.dp),
                                border = BorderStroke(1.dp, PrimaryBlue),
                                colors = ButtonDefaults.outlinedButtonColors(contentColor = PrimaryBlue)
                            ) {
                                Icon(Icons.Default.Edit, contentDescription = null, modifier = Modifier.size(14.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = if (lang == Language.EN) "Edit" else "সম্পাদন",
                                    style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold)
                                )
                            }
                        }
                    }
                }
            }

            // Section 2: WORKSPACE & BUILDING
            item(key = "workspace_building", contentType = "group") {
                Column {
                    SettingSectionHeader(if (lang == Language.EN) "Workspace & Building" else "ওয়ার্কস্পেস ও বিল্ডিং")
                    SettingGroupCard {
                        SettingRowItem(
                            title = activeBuilding?.name.orEmpty().ifBlank { if (lang == Language.EN) "No Building" else "কোনো ভবন নেই" },
                            subtitle = assignedFlatsDisplay,
                            icon = Icons.Default.Apartment,
                            onClick = if (approvedBuildingsCount >= 2) { { showSwitchBuildingSheet = true } } else null,
                            trailing = {
                                if (approvedBuildingsCount >= 2) {
                                    Surface(
                                        shape = RoundedCornerShape(8.dp),
                                        color = PrimaryBlue.copy(alpha = 0.12f)
                                    ) {
                                        Text(
                                            text = if (lang == Language.EN) "Switch ($approvedBuildingsCount)" else "পরিবর্তন ($approvedBuildingsCount)",
                                            style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue),
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                        )
                                    }
                                }
                            }
                        )

                        if (isManagerRole && apartmentCode.isNotEmpty()) {
                            SettingDivider()
                            SettingRowItem(
                                title = if (lang == Language.EN) "Building Join Code: $apartmentCode" else "বিল্ডিং কোড: ${FormatUtils.toLocaleDigits(apartmentCode, lang)}",
                                subtitle = if (lang == Language.EN) "Tap copy to invite residents" else "বাসিন্দাদের দিতে কোডটি কপি করুন",
                                icon = Icons.Default.Key,
                                onClick = {
                                    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                    clipboard.setPrimaryClip(ClipData.newPlainText("Apartment Code", apartmentCode))
                                    Toast.makeText(context, if (lang == Language.EN) "Code copied: $apartmentCode" else "কোড কপি করা হয়েছে: $apartmentCode", Toast.LENGTH_SHORT).show()
                                },
                                trailing = {
                                    OutlinedButton(
                                        onClick = {
                                            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                            clipboard.setPrimaryClip(ClipData.newPlainText("Apartment Code", apartmentCode))
                                            Toast.makeText(context, if (lang == Language.EN) "Code copied: $apartmentCode" else "কোড কপি করা হয়েছে: $apartmentCode", Toast.LENGTH_SHORT).show()
                                        },
                                        modifier = Modifier.heightIn(min = 36.dp),
                                        shape = RoundedCornerShape(8.dp),
                                        border = BorderStroke(1.dp, PrimaryBlue),
                                        colors = ButtonDefaults.outlinedButtonColors(contentColor = PrimaryBlue)
                                    ) {
                                        Icon(Icons.Default.ContentCopy, contentDescription = null, modifier = Modifier.size(14.dp))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(if (lang == Language.EN) "Copy" else "কপি", style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold))
                                    }
                                }
                            )
                        }
                    }
                }
            }

            // Section 3: DISPLAY & ACCESSIBILITY
            item(key = "display_accessibility", contentType = "group") {
                Column {
                    SettingSectionHeader(if (lang == Language.EN) "Display & Accessibility" else "ডিসপ্লে ও অ্যাক্সেসিবিলিটি")
                    SettingGroupCard {
                        // Language
                        SettingRowItem(
                            title = if (lang == Language.EN) "App Language" else "অ্যাপের ভাষা",
                            subtitle = if (lang == Language.EN) "Switch English / বাংলা" else "ইংরেজি বা বাংলা ভাষা বেছে নিন",
                            icon = Icons.Default.Language,
                            trailing = {
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    SegmentedPillOption(
                                        text = "English",
                                        isSelected = lang == Language.EN,
                                        onClick = { AppLanguageState.currentLanguage = Language.EN }
                                    )
                                    SegmentedPillOption(
                                        text = "বাংলা",
                                        isSelected = lang == Language.BN,
                                        onClick = { AppLanguageState.currentLanguage = Language.BN }
                                    )
                                }
                            }
                        )

                        SettingDivider()

                        // Appearance
                        SettingRowItem(
                            title = if (lang == Language.EN) "Theme Appearance" else "থিম ও কালার",
                            subtitle = if (lang == Language.EN) "Light or Dark mode" else "দিন বা রাতের থিম বেছে নিন",
                            icon = Icons.Default.Palette,
                            trailing = {
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    SegmentedPillOption(
                                        text = if (lang == Language.EN) "Light" else "লাইট",
                                        isSelected = !AppThemeState.isDarkMode,
                                        onClick = { AppThemeState.setDarkTheme(context, false) }
                                    )
                                    SegmentedPillOption(
                                        text = if (lang == Language.EN) "Dark" else "ডার্ক",
                                        isSelected = AppThemeState.isDarkMode,
                                        onClick = { AppThemeState.setDarkTheme(context, true) }
                                    )
                                }
                            }
                        )

                        SettingDivider()

                        // Text Scale
                        SettingRowItem(
                            title = if (lang == Language.EN) "Text Scale" else "লেখার সাইজ",
                            subtitle = if (lang == Language.EN) "Senior-friendly font scale" else "পড়ার সুবিধার্থে বড় লেখা",
                            icon = Icons.Default.FormatSize,
                            trailing = {
                                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    val scales = listOf(
                                        0.90f to "A-",
                                        1.0f to "A",
                                        1.20f to "A+"
                                    )
                                    scales.forEach { (scaleVal, labelStr) ->
                                        val isSelected = Math.abs(textScaleLevel - scaleVal) < 0.05f
                                        SegmentedPillOption(
                                            text = labelStr,
                                            isSelected = isSelected,
                                            onClick = {
                                                viewModel.setTextScaleLevel(scaleVal)
                                                AppThemeState.setFontScale(
                                                    context,
                                                    when (scaleVal) {
                                                        1.15f -> FontScaleOption.LARGE
                                                        1.30f -> FontScaleOption.EXTRA_LARGE
                                                        else -> FontScaleOption.NORMAL
                                                    }
                                                )
                                            }
                                        )
                                    }
                                }
                            }
                        )

                        SettingDivider()

                        // Easy View Mode
                        SettingRowItem(
                            title = if (lang == Language.EN) "Easy View Mode" else "সহজ ভিউ মোড",
                            subtitle = if (lang == Language.EN) "56dp touch targets & high contrast" else "সহজ বড় বাটন ও স্পর্শ সুবিধা",
                            icon = Icons.Default.Visibility,
                            trailing = {
                                Switch(
                                    checked = easyModeEnabled,
                                    onCheckedChange = { viewModel.setEasyModeEnabled(it) }
                                )
                            }
                        )

                        // Live Readability Preview Strip
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 8.dp)
                                .background(MaterialTheme.colorScheme.background, RoundedCornerShape(10.dp))
                                .border(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.5f), RoundedCornerShape(10.dp))
                                .padding(12.dp)
                        ) {
                            Column {
                                Text(
                                    text = if (lang == Language.EN) "LIVE READABILITY PREVIEW" else "পড়ার সুবিধার প্রিভিউ",
                                    style = TextStyle(fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue, letterSpacing = 0.8.sp)
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = if (lang == Language.EN)
                                        "Flat 5B • ৳ 3,550 — Bathroom tap leak"
                                    else
                                        "ফ্ল্যাট ৫বি • ৳ ৩,৫৫০ — বাথরুমের কল লিক",
                                    style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                )
                            }
                        }
                    }
                }
            }

            // Section 4: ALERTS, VOICE & TOUCH
            item(key = "alerts_voice_touch", contentType = "group") {
                Column {
                    SettingSectionHeader(if (lang == Language.EN) "Alerts, Voice & Touch" else "নোটিফিকেশন, ভয়েস ও টাচ")
                    SettingGroupCard {
                        // Smart Local Alerts Switch
                        SettingRowItem(
                            title = if (lang == Language.EN) "Smart Local Alerts" else "তাৎক্ষণিক নোটিফিকেশন",
                            subtitle = if (lang == Language.EN) "Real-time approval & notice alerts" else "অনুমোদন ও জরুরি নোটিশ বার্তা",
                            icon = Icons.Default.Notifications,
                            trailing = {
                                Switch(
                                    checked = alertsEnabled,
                                    onCheckedChange = { checked ->
                                        if (checked && android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU) {
                                            permissionLauncher.launch(android.Manifest.permission.POST_NOTIFICATIONS)
                                        } else {
                                            alertsEnabled = checked
                                            prefs.edit().putBoolean("alerts_enabled", checked).apply()
                                        }
                                    }
                                )
                            }
                        )

                        // Android 13 blocked permission banner
                        if (alertsEnabled && android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU) {
                            val isGranted = androidx.core.content.ContextCompat.checkSelfPermission(
                                context,
                                android.Manifest.permission.POST_NOTIFICATIONS
                            ) == android.content.pm.PackageManager.PERMISSION_GRANTED

                            if (!isGranted) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 14.dp, vertical = 6.dp)
                                        .background(ColorWarning.copy(alpha = 0.12f), RoundedCornerShape(10.dp))
                                        .border(1.dp, ColorWarning, RoundedCornerShape(10.dp))
                                        .padding(10.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            text = if (lang == Language.EN) "System notifications blocked" else "সিস্টেম নোটিফিকেশন বন্ধ আছে",
                                            style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = ColorWarning),
                                            modifier = Modifier.weight(1f)
                                        )
                                        TextButton(
                                            onClick = {
                                                try {
                                                    val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                                                        putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                                                    }
                                                    context.startActivity(intent)
                                                } catch (_: Exception) {}
                                            }
                                        ) {
                                            Text(
                                                text = if (lang == Language.EN) "Open Settings" else "সেটিংস খুলুন",
                                                style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        SettingDivider()

                        // Voice Read-Aloud Speed
                        SettingRowItem(
                            title = if (lang == Language.EN) "Voice Read-Aloud Speed" else "ভয়েস পড়ার গতি",
                            subtitle = if (lang == Language.EN) "Slow (0.8x) or Normal (0.95x)" else "ধীর (০.৮x) বা সাধারণ (০.৯৫x)",
                            icon = Icons.Default.Notifications,
                            trailing = {
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    SegmentedPillOption(
                                        text = if (lang == Language.EN) "Slow" else "ধীর",
                                        isSelected = voiceSpeed < 0.90f,
                                        onClick = {
                                            voiceSpeed = 0.80f
                                            speechHelper.setSpeechRate(0.80f)
                                        }
                                    )
                                    SegmentedPillOption(
                                        text = if (lang == Language.EN) "Normal" else "সাধারণ",
                                        isSelected = voiceSpeed >= 0.90f,
                                        onClick = {
                                            voiceSpeed = 0.95f
                                            speechHelper.setSpeechRate(0.95f)
                                        }
                                    )

                                    OutlinedButton(
                                        onClick = {
                                            val sampleText = if (lang == Language.BN) {
                                                "ফ্ল্যাট ৫ বি, মোট বিল ৩,৫৫০ টাকা। কোড হলো চার, আট, দুই, নয়।"
                                            } else {
                                                "Flat 5B, total bill 3,550 Taka. Code is four, eight, two, nine."
                                            }
                                            speechHelper.speak("settings_test", sampleText, lang)
                                        },
                                        modifier = Modifier.heightIn(min = 36.dp),
                                        shape = RoundedCornerShape(8.dp),
                                        border = BorderStroke(1.dp, PrimaryBlue)
                                    ) {
                                        Text(
                                            text = if (lang == Language.EN) "🔊 Test" else "🔊 পরীক্ষা",
                                            style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                                        )
                                    }
                                }
                            }
                        )

                        SettingDivider()

                        // Dedicated Offline Bangla Voice Row
                        val activeBanglaSummary = preferredVoiceLabelBn.ifBlank {
                            if (preferredVoiceNameBn.isBlank()) Strings.voiceAutoBestShort(lang) else preferredVoiceNameBn
                        }
                        SettingRowItem(
                            title = Strings.offlineBanglaVoiceTitle(lang),
                            subtitle = activeBanglaSummary,
                            icon = Icons.Default.RecordVoiceOver,
                            onClick = { showVoicePickerSheet = true },
                            trailing = {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        )

                        SettingDivider()

                        // Free Google Voice Pack Installer Shortcut
                        SettingRowItem(
                            title = Strings.installBanglaVoiceTitle(lang),
                            subtitle = Strings.installBanglaVoiceSubtitle(lang),
                            icon = Icons.Default.Download,
                            onClick = {
                                val installIntent = Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA)
                                try {
                                    context.startActivity(installIntent)
                                } catch (_: ActivityNotFoundException) {
                                    try {
                                        context.startActivity(Intent("com.android.settings.TTS_SETTINGS"))
                                    } catch (_: ActivityNotFoundException) {
                                        try {
                                            context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                                        } catch (_: ActivityNotFoundException) {
                                            coroutineScope.launch {
                                                snackbarHostState.showSnackbar(
                                                    if (lang == Language.EN)
                                                        "Open Android Settings > Text-to-speech output to install voice data"
                                                    else
                                                        "ভয়েস প্যাক ইনস্টল করতে ফোনের Settings > Text-to-speech এ যান"
                                                )
                                            }
                                        }
                                    }
                                }
                            },
                            trailing = {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        )

                        SettingDivider()

                        // Haptic Feedback Switch
                        SettingRowItem(
                            title = if (lang == Language.EN) "Tactile Haptic Vibrations" else "স্পর্শ ভাইব্রেশন প্রতিক্রিয়া",
                            subtitle = if (lang == Language.EN) "Vibrate on button confirmations" else "বাটনে চাপে ভাইব্রেশন অনুভব",
                            icon = Icons.Default.Notifications,
                            trailing = {
                                Switch(
                                    checked = hapticsEnabled,
                                    onCheckedChange = { checked ->
                                        hapticsEnabled = checked
                                        prefs.edit().putBoolean("haptics_enabled", checked).apply()
                                        if (checked) haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    }
                                )
                            }
                        )
                    }
                }
            }

            // Section 5: OFFLINE & FIELD DATA
            item(key = "offline_field_data", contentType = "group") {
                Column {
                    SettingSectionHeader(if (lang == Language.EN) "Offline & Field Data" else "অফলাইন ও ফিল্ড ডাটা")
                    SettingGroupCard {
                        val totalPending = pendingSyncCount + pendingMediaJobs.size
                        // Sync Status Row
                        SettingRowItem(
                            title = if (totalPending == 0)
                                (if (lang == Language.EN) "Sync Status: Online" else "সব ডাটা সিঙ্ক করা আছে")
                            else
                                (if (lang == Language.EN) "$totalPending offline items pending sync" else "$totalPending টি আইটেম সিঙ্ক বাকি"),
                            subtitle = if (totalPending == 0)
                                (if (lang == Language.EN) "All tickets & photos synced" else "সকল স্থানীয় ডাটা ও মিডিয়া সার্ভারে আপটুডেট")
                            else
                                (if (lang == Language.EN) "Room: $pendingSyncCount • Photos/OTPs: ${pendingMediaJobs.size}" else "রুম: $pendingSyncCount • মিডিয়া/ওটিপি: ${pendingMediaJobs.size}"),
                            icon = Icons.Default.MarkEmailRead,
                            iconTint = if (totalPending == 0) ColorSuccess else ColorWarning,
                            trailing = {
                                OutlinedButton(
                                    onClick = {
                                        viewModel.triggerManualSync()
                                        viewModel.syncPendingMediaNow()
                                        Toast.makeText(context, if (lang == Language.EN) "Sync triggered" else "সিঙ্ক শুরু হয়েছে", Toast.LENGTH_SHORT).show()
                                    },
                                    modifier = Modifier.heightIn(min = 36.dp),
                                    shape = RoundedCornerShape(8.dp),
                                    border = BorderStroke(1.dp, PrimaryBlue)
                                ) {
                                    Text(if (lang == Language.EN) "Sync Now" else "সিঙ্ক করুন", style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue))
                                }
                            }
                        )

                        // Saved Mistri Phonebook (Admin & Manager)
                        if (isManagerRole && bId.isNotEmpty()) {
                            SettingDivider()
                            SettingRowItem(
                                title = if (lang == Language.EN) "Saved Mistri Directory" else "সংরক্ষিত মিস্ত্রি তালিকা",
                                subtitle = if (lang == Language.EN) "$mistriCount technician contact(s) saved" else "$mistriCount টি মিস্ত্রির নম্বর সংরক্ষিত",
                                icon = Icons.Default.Build,
                                onClick = { showMistriBookSheet = true },
                                trailing = {
                                    OutlinedButton(
                                        onClick = { showMistriBookSheet = true },
                                        modifier = Modifier.heightIn(min = 36.dp),
                                        shape = RoundedCornerShape(8.dp),
                                        border = BorderStroke(1.dp, PrimaryBlue)
                                    ) {
                                        Text(if (lang == Language.EN) "View ($mistriCount)" else "দেখুন ($mistriCount)", style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue))
                                    }
                                }
                            )
                        }

                        SettingDivider()

                        // Notices State Row
                        SettingRowItem(
                            title = if (lang == Language.EN) "Notice Board State" else "নোটিশ বোর্ড স্ট্যাটাস",
                            subtitle = if (unreadNoticeCount == 0)
                                (if (lang == Language.EN) "All notices read" else "সব নোটিশ পড়া হয়েছে")
                            else
                                (if (lang == Language.EN) "$unreadNoticeCount unread notice(s)" else "$unreadNoticeCount টি না পড়া নোটিশ"),
                            icon = Icons.Default.MarkEmailRead,
                            trailing = {
                                if (unreadNoticeCount > 0) {
                                    OutlinedButton(
                                        onClick = {
                                            viewModel.markNoticesAsRead(notices.map { it.id })
                                            Toast.makeText(context, if (lang == Language.EN) "All marked read" else "সব নোটিশ পড়া চিহ্নিত", Toast.LENGTH_SHORT).show()
                                        },
                                        modifier = Modifier.heightIn(min = 36.dp),
                                        shape = RoundedCornerShape(8.dp),
                                        border = BorderStroke(1.dp, PrimaryBlue)
                                    ) {
                                        Text(if (lang == Language.EN) "Mark All Read" else "পড়া চিহ্নিত করুন", style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue))
                                    }
                                }
                            }
                        )
                    }
                }
            }

            // Section 6: SECURITY & HELP
            item(key = "security_help", contentType = "group") {
                Column {
                    SettingSectionHeader(if (lang == Language.EN) "Security & Help" else "নিরাপত্তা ও সাহায্য")
                    SettingGroupCard {
                        // Change Password
                        SettingRowItem(
                            title = if (lang == Language.EN) "Change Password" else "পাসওয়ার্ড পরিবর্তন",
                            subtitle = if (lang == Language.EN) "Re-authenticate & set new password" else "পাসওয়ার্ড নতুন করে পরিবর্তন করুন",
                            icon = Icons.Default.Lock,
                            onClick = { showChangePasswordDialog = true },
                            trailing = {
                                Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
                            }
                        )

                        SettingDivider()

                        // Senior Quick Guide
                        SettingRowItem(
                            title = if (lang == Language.EN) "Senior Quick Guide" else "অ্যাপ ব্যবহারবিধি",
                            subtitle = if (lang == Language.EN) "Step-by-step features walkthrough" else "সহজ ধাপে অ্যাপের সুবিধা জানুন",
                            icon = Icons.Default.HelpOutline,
                            onClick = { showQuickGuideDialog = true },
                            trailing = {
                                Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
                            }
                        )

                        // Load Demo Data (Admin Only)
                        if (isAdmin && bId.isNotEmpty()) {
                            SettingDivider()
                            SettingRowItem(
                                title = if (lang == Language.EN) "Seed Demo Data" else "ডেমো ডাটা লোড করুন",
                                subtitle = if (lang == Language.EN) "Populate sample repairs & notices" else "পরীক্ষামূলক নমুনা এন্ট্রি যুক্ত করুন",
                                icon = Icons.Default.DataObject,
                                trailing = {
                                    Button(
                                        onClick = {
                                            isLoadingDemoData = true
                                            viewModel.loadDemoData { success, errorMsg ->
                                                isLoadingDemoData = false
                                                if (success) {
                                                    Toast.makeText(context, if (lang == Language.EN) "Demo data loaded successfully" else "ডেমো ডাটা সফলভাবে লোড হয়েছে", Toast.LENGTH_SHORT).show()
                                                } else {
                                                    Toast.makeText(context, errorMsg ?: "Failed to load demo data", Toast.LENGTH_SHORT).show()
                                                }
                                            }
                                        },
                                        enabled = !isLoadingDemoData,
                                        modifier = Modifier.heightIn(min = 36.dp),
                                        shape = RoundedCornerShape(8.dp),
                                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                                    ) {
                                        if (isLoadingDemoData) {
                                            CircularProgressIndicator(color = Color.White, modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
                                        } else {
                                            Text(if (lang == Language.EN) "Seed Data" else "ডাটা লোড", style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White))
                                        }
                                    }
                                }
                            )
                        }
                    }
                }
            }

            // Section 7: SIGN OUT (Separated Bottom Group)
            item(key = "sign_out_group", contentType = "group") {
                Column {
                    SettingSectionHeader(if (lang == Language.EN) "Account Session" else "অ্যাকাউন্ট সেশন")
                    SettingGroupCard {
                        SettingRowItem(
                            title = Strings.signOut(lang),
                            subtitle = if (lang == Language.EN) "Safely log out of BashaCare" else "অ্যাপ থেকে নিরাপদ সাইন আউট",
                            icon = Icons.AutoMirrored.Filled.ExitToApp,
                            iconTint = ColorDanger,
                            onClick = { showSignOutDialog = true },
                            trailing = {
                                Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = null, tint = ColorDanger, modifier = Modifier.size(18.dp))
                            }
                        )
                    }
                }
            }

            // Section 8: BRAND FOOTER
            item(key = "brand_footer", contentType = "footer") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = "BashaCare v1.0.0",
                        style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "Developed by iMono • imono.pro.bd",
                        style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f)),
                        textAlign = TextAlign.Center
                    )
                }
            }
        }
    }

    // Leaf Sheets & Dialogs
    if (showEditProfileSheet) {
        EditProfileSheet(
            user = user,
            membership = membership,
            viewModel = viewModel,
            onDismiss = { showEditProfileSheet = false }
        )
    }

    if (showSwitchBuildingSheet) {
        SwitchBuildingSheet(
            user = user,
            currentBuildingId = bId,
            viewModel = viewModel,
            onDismiss = { showSwitchBuildingSheet = false }
        )
    }

    if (showMistriBookSheet && bId.isNotEmpty()) {
        MistriBookSheet(
            buildingId = bId,
            onDismiss = { showMistriBookSheet = false }
        )
    }

    if (showChangePasswordDialog) {
        ChangePasswordDialog(
            viewModel = viewModel,
            onDismiss = { showChangePasswordDialog = false }
        )
    }

    if (showQuickGuideDialog) {
        QuickGuideDialog(onDismiss = { showQuickGuideDialog = false })
    }

    if (showVoicePickerSheet) {
        VoicePickerSheet(
            lang = lang,
            speechHelper = speechHelper,
            selectedVoiceName = preferredVoiceNameBn,
            onSelectVoice = { voiceName, voiceLabel ->
                preferredVoiceNameBn = voiceName
                preferredVoiceLabelBn = voiceLabel
                speechHelper.setPreferredVoice(Language.BN, voiceName, voiceLabel)
                showVoicePickerSheet = false
            },
            onDismiss = {
                speechHelper.stop()
                showVoicePickerSheet = false
            }
        )
    }

    if (showSignOutDialog) {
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
                    text = if (lang == Language.EN)
                        "Are you sure you want to sign out of BashaCare?"
                    else
                        "আপনি কি নিশ্চিত যে বাসাকেয়ার অ্যাপ থেকে সাইন আউট করতে চান?",
                    style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showSignOutDialog = false
                        viewModel.signOut()
                    },
                    modifier = Modifier.heightIn(min = 48.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = ColorDanger)
                ) {
                    Text(
                        text = if (lang == Language.EN) "Yes, Sign Out" else "হ্যাঁ, সাইন আউট করুন",
                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    )
                }
            },
            dismissButton = {
                OutlinedButton(
                    onClick = { showSignOutDialog = false },
                    modifier = Modifier.heightIn(min = 48.dp),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Text(
                        text = Strings.cancelButton(lang),
                        style = TextStyle(fontSize = 15.sp)
                    )
                }
            },
            containerColor = MaterialTheme.colorScheme.surface
        )
    }
}
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun VoicePickerSheet(
    lang: Language,
    speechHelper: SpeechHelper,
    selectedVoiceName: String,
    onSelectVoice: (voiceName: String, voiceLabel: String) -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var voices by remember { mutableStateOf<List<VoiceOption>>(emptyList()) }
    var isLoading by remember { mutableStateOf(true) }

    LaunchedEffect(Unit) {
        isLoading = true
        speechHelper.loadBanglaVoices { loaded ->
            voices = loaded
            isLoading = false
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = Strings.offlineBanglaVoiceTitle(lang),
                style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )
            Text(
                text = if (speechHelper.isUsingGoogleEngine) {
                    if (lang == Language.EN) "Engine: Google Speech Services" else "ইঞ্জিন: গুগল স্পিচ সার্ভিস"
                } else {
                    if (lang == Language.EN) "Engine: Device Default TTS" else "ইঞ্জিন: ডিভাইস ডিফল্ট টিটিএস"
                },
                style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            )

            // Auto (Best Available) option
            VoiceOptionRow(
                label = Strings.voiceAutoBest(lang),
                badgeText = if (lang == Language.EN) "Recommended" else "সুপারিশকৃত",
                isSelected = selectedVoiceName.isBlank(),
                isPreviewPlaying = speechHelper.currentlySpeakingId == "preview_",
                onClick = { onSelectVoice("", "") },
                onPreview = {
                    speechHelper.previewVoice(
                        voiceName = "",
                        targetLang = Language.BN
                    )
                }
            )

            if (isLoading) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 16.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CircularProgressIndicator(modifier = Modifier.size(22.dp), strokeWidth = 2.dp, color = PrimaryBlue)
                    Spacer(modifier = Modifier.width(10.dp))
                    Text(
                        text = if (lang == Language.EN) "Loading installed Bangla voices..." else "বাংলা ভয়েস লোড হচ্ছে...",
                        style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    )
                }
            } else if (voices.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(ColorWarning.copy(alpha = 0.12f), RoundedCornerShape(12.dp))
                        .border(1.dp, ColorWarning, RoundedCornerShape(12.dp))
                        .padding(14.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Info, contentDescription = null, tint = ColorWarning, modifier = Modifier.size(20.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = Strings.noOfflineBanglaVoiceDetected(lang),
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                            )
                        }
                        Button(
                            onClick = {
                                val installIntent = Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA)
                                try {
                                    context.startActivity(installIntent)
                                } catch (_: ActivityNotFoundException) {
                                    try {
                                        context.startActivity(Intent("com.android.settings.TTS_SETTINGS"))
                                    } catch (_: ActivityNotFoundException) {}
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                            shape = RoundedCornerShape(8.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.Download, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = Strings.installBanglaVoiceTitle(lang),
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Color.White)
                            )
                        }
                    }
                }
            } else {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 320.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(voices, key = { it.name }) { opt ->
                        VoiceOptionRow(
                            label = opt.displayName,
                            badgeText = opt.qualityLabel,
                            isSelected = selectedVoiceName == opt.name,
                            isPreviewPlaying = speechHelper.currentlySpeakingId == "preview_${opt.name}",
                            onClick = { onSelectVoice(opt.name, opt.displayName) },
                            onPreview = {
                                speechHelper.previewVoice(
                                    voiceName = opt.name,
                                    targetLang = Language.BN
                                )
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun VoiceOptionRow(
    label: String,
    badgeText: String,
    isSelected: Boolean,
    isPreviewPlaying: Boolean,
    onClick: () -> Unit,
    onPreview: () -> Unit
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(10.dp),
        color = if (isSelected) PrimaryBlue.copy(alpha = 0.08f) else MaterialTheme.colorScheme.surface,
        border = BorderStroke(
            width = 1.dp,
            color = if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.outlineVariant
        ),
        shadowElevation = 0.dp
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                modifier = Modifier.weight(1f),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (isSelected) {
                    Icon(
                        imageVector = Icons.Default.Check,
                        contentDescription = null,
                        tint = PrimaryBlue,
                        modifier = Modifier.size(18.dp)
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = label,
                        style = TextStyle(
                            fontSize = 14.sp,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                            color = MaterialTheme.colorScheme.onSurface
                        ),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = badgeText,
                        style = TextStyle(fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    )
                }
            }

            IconButton(onClick = onPreview) {
                Icon(
                    imageVector = if (isPreviewPlaying) Icons.Default.Stop else Icons.AutoMirrored.Filled.VolumeUp,
                    contentDescription = "Preview Voice",
                    tint = PrimaryBlue,
                    modifier = Modifier.size(20.dp)
                )
            }
        }
    }
}
