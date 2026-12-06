package com.imono.bashacare.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.ui.components.SubScreenTopBar
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.AppThemeState
import com.imono.bashacare.ui.theme.ColorDanger
import com.imono.bashacare.ui.theme.FontScaleOption
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.ui.viewmodel.RoleViewMode

@Composable
fun SettingsScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit
) {
    val context = LocalContext.current
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val roleViewMode by viewModel.roleViewMode.collectAsState()

    var showSignOutDialog by remember { mutableStateOf(false) }
    var isLoadingDemoData by remember { mutableStateOf(false) }

    val bId = viewModel.resolveActiveBuildingId(user)
    val membership = user?.memberships?.get(bId)

    val isPureManager = membership?.isPureManagerRole() == true
    val isAdmin = membership?.isAdminRole() == true
    val isManagerRole = isPureManager || isAdmin

    val canSwitchMode = isAdmin && (membership?.hasResidentialFlat() == true)

    val apartmentCode = activeBuilding?.apartmentCode ?: ""
    val lang = AppLanguageState.currentLanguage

    Scaffold(
        topBar = {
            SubScreenTopBar(
                title = if (lang == Language.EN) "Settings" else "সেটিংস",
                onBackClick = onBackClick
            )
        },
        containerColor = MaterialTheme.colorScheme.background
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // User Profile Section (iOS/macOS Preference Style Card)
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = user?.fullName ?: "User",
                        style = TextStyle(
                            fontSize = 20.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    if (!user?.phone.isNullOrEmpty()) {
                        Text(
                            text = user?.phone ?: "",
                            style = TextStyle(
                                fontSize = 14.sp,
                                fontFamily = FontFamily.Monospace,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        )
                    }
                    if (!user?.email.isNullOrEmpty()) {
                        Text(
                            text = user?.email ?: "",
                            style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                    }
                }
            }

            // Apartment Code Section (Admin & Manager only)
            if (isManagerRole && apartmentCode.isNotEmpty()) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(
                            text = if (lang == Language.EN) "Apartment Code" else "অ্যাপার্টমেন্ট কোড",
                            style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = apartmentCode,
                            style = TextStyle(
                                fontSize = 22.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                                color = PrimaryBlue
                            )
                        )
                        Spacer(modifier = Modifier.height(12.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            OutlinedButton(
                                onClick = {
                                    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                    val clip = ClipData.newPlainText("Apartment Code", apartmentCode)
                                    clipboard.setPrimaryClip(clip)
                                    val msg = if (lang == Language.EN) "Code copied: $apartmentCode" else "কোড কপি করা হয়েছে: $apartmentCode"
                                    Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                                },
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 54.dp),
                                shape = RoundedCornerShape(12.dp),
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                                colors = ButtonDefaults.outlinedButtonColors(
                                    containerColor = MaterialTheme.colorScheme.surface,
                                    contentColor = MaterialTheme.colorScheme.onSurface
                                )
                            ) {
                                Icon(Icons.Default.ContentCopy, contentDescription = "Copy")
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(if (lang == Language.EN) "Copy" else "কপি", style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.SemiBold))
                            }

                            OutlinedButton(
                                onClick = {
                                    val sendIntent = Intent().apply {
                                        action = Intent.ACTION_SEND
                                        putExtra(
                                            Intent.EXTRA_TEXT,
                                            "Join ${activeBuilding?.name} on BashaCare using Apartment Code: $apartmentCode"
                                        )
                                        type = "text/plain"
                                    }
                                    context.startActivity(Intent.createChooser(sendIntent, "Share Apartment Code"))
                                },
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 54.dp),
                                shape = RoundedCornerShape(12.dp),
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                                colors = ButtonDefaults.outlinedButtonColors(
                                    containerColor = MaterialTheme.colorScheme.surface,
                                    contentColor = MaterialTheme.colorScheme.onSurface
                                )
                            ) {
                                Icon(Icons.Default.Share, contentDescription = "Share")
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(if (lang == Language.EN) "Share" else "শেয়ার", style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.SemiBold))
                            }
                        }
                    }
                }
            }

            // Text Size Group
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = if (lang == Language.EN) "Text Size" else "লেখার সাইজ",
                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface)
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        FontScaleOption.entries.forEach { option ->
                            val isSelected = AppThemeState.fontScaleOption == option
                            val label = if (lang == Language.EN) option.labelEn else option.labelBn
                            BoxedSelectorButton(
                                text = label,
                                isSelected = isSelected,
                                onClick = { AppThemeState.setFontScale(context, option) },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }

            // Theme Group
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = if (lang == Language.EN) "Theme" else "থিম",
                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface)
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        BoxedSelectorButton(
                            text = if (lang == Language.EN) "Light" else "লাইট",
                            isSelected = !AppThemeState.isDarkMode,
                            onClick = { AppThemeState.setDarkTheme(context, false) },
                            modifier = Modifier.weight(1f)
                        )
                        BoxedSelectorButton(
                            text = if (lang == Language.EN) "Dark" else "ডার্ক",
                            isSelected = AppThemeState.isDarkMode,
                            onClick = { AppThemeState.setDarkTheme(context, true) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }

            // Language Group
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = if (lang == Language.EN) "Language" else "ভাষা",
                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface)
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        BoxedSelectorButton(
                            text = "বাংলা",
                            isSelected = lang == Language.BN,
                            onClick = { AppLanguageState.currentLanguage = Language.BN },
                            modifier = Modifier.weight(1f)
                        )
                        BoxedSelectorButton(
                            text = "English",
                            isSelected = lang == Language.EN,
                            onClick = { AppLanguageState.currentLanguage = Language.EN },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }

            // Alerts & Notifications Group
            var alertsEnabled by remember {
                mutableStateOf(context.getSharedPreferences("bashacare_prefs", Context.MODE_PRIVATE).getBoolean("alerts_enabled", true))
            }

            val permissionLauncher = androidx.activity.compose.rememberLauncherForActivityResult(
                contract = androidx.activity.result.contract.ActivityResultContracts.RequestPermission()
            ) { isGranted ->
                alertsEnabled = isGranted
                context.getSharedPreferences("bashacare_prefs", Context.MODE_PRIVATE)
                    .edit()
                    .putBoolean("alerts_enabled", isGranted)
                    .apply()
            }

            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                shape = RoundedCornerShape(16.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (lang == Language.EN) "Alerts & Notifications" else "নোটিফিকেশন ও অ্যালার্ট",
                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface)
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = if (lang == Language.EN) "Real-time updates for approvals, OTP & notices" else "অনুমোদন, ওটিপি ও নোটিশের তাৎক্ষণিক বার্তা",
                            style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                    }
                    androidx.compose.material3.Switch(
                        checked = alertsEnabled,
                        onCheckedChange = { checked ->
                            if (checked && android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU) {
                                permissionLauncher.launch(android.Manifest.permission.POST_NOTIFICATIONS)
                            } else {
                                alertsEnabled = checked
                                context.getSharedPreferences("bashacare_prefs", Context.MODE_PRIVATE)
                                    .edit()
                                    .putBoolean("alerts_enabled", checked)
                                    .apply()
                            }
                        }
                    )
                }
            }

            // Mode Switch (Manager Mode <-> Resident Mode)
            if (canSwitchMode) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(
                            text = if (lang == Language.EN) "Switch Mode" else "অ্যাপ মোড পরিবর্তন",
                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface)
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            BoxedSelectorButton(
                                text = if (lang == Language.EN) "Resident Mode" else "রেসিডেন্স মোড",
                                isSelected = roleViewMode == RoleViewMode.RESIDENT,
                                onClick = {
                                    if (roleViewMode != RoleViewMode.RESIDENT) viewModel.toggleRoleViewMode()
                                },
                                modifier = Modifier.weight(1f)
                            )
                            BoxedSelectorButton(
                                text = if (lang == Language.EN) "Manager Mode" else "ম্যানেজার মোড",
                                isSelected = roleViewMode == RoleViewMode.MANAGER,
                                onClick = {
                                    if (roleViewMode != RoleViewMode.MANAGER) viewModel.toggleRoleViewMode()
                                },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }

            // Load Demo Data Button (visible strictly to admin when activeBuildingId is non-empty)
            if (isAdmin && bId.isNotEmpty()) {
                Button(
                    onClick = {
                        isLoadingDemoData = true
                        viewModel.loadDemoData { success, errorMsg ->
                            isLoadingDemoData = false
                            if (success) {
                                Toast.makeText(
                                    context,
                                    if (lang == Language.EN) "Demo data loaded successfully" else "ডেমো ডাটা সফলভাবে লোড হয়েছে",
                                    Toast.LENGTH_SHORT
                                ).show()
                            } else {
                                Toast.makeText(
                                    context,
                                    errorMsg ?: "Failed to load demo data",
                                    Toast.LENGTH_SHORT
                                ).show()
                            }
                        }
                    },
                    enabled = !isLoadingDemoData,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 54.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = PrimaryBlue,
                        contentColor = Color.White
                    )
                ) {
                    if (isLoadingDemoData) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(24.dp),
                            color = Color.White,
                            strokeWidth = 2.dp
                        )
                    } else {
                        Text(
                            text = if (lang == Language.EN) "Load Demo Data" else "ডেমো ডাটা লোড করুন",
                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            // Sign Out Full-Width Outlined Red Button
            OutlinedButton(
                onClick = { showSignOutDialog = true },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 54.dp),
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, ColorDanger),
                colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = MaterialTheme.colorScheme.surface,
                    contentColor = ColorDanger
                )
            ) {
                Icon(Icons.AutoMirrored.Filled.ExitToApp, contentDescription = "Sign Out", tint = ColorDanger)
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = Strings.signOut(),
                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = ColorDanger)
                )
            }
        }
    }

    // Sign Out Confirmation Dialog
    if (showSignOutDialog) {
        AlertDialog(
            onDismissRequest = { showSignOutDialog = false },
            title = {
                Text(
                    text = Strings.signOut(),
                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                )
            },
            text = {
                Text(
                    text = if (lang == Language.EN)
                        "Are you sure you want to sign out of your account?"
                    else
                        "আপনি কি নিশ্চিত যে অ্যাকাউন্ট থেকে সাইন আউট করতে চান?",
                    style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        showSignOutDialog = false
                        viewModel.signOut()
                    }
                ) {
                    Text(
                        text = if (lang == Language.EN) "Yes" else "হ্যাঁ",
                        style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = ColorDanger)
                    )
                }
            },
            dismissButton = {
                TextButton(onClick = { showSignOutDialog = false }) {
                    Text(
                        text = if (lang == Language.EN) "Cancel" else "বাতিল",
                        style = TextStyle(fontSize = 16.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    )
                }
            },
            containerColor = MaterialTheme.colorScheme.surface
        )
    }
}

@Composable
fun BoxedSelectorButton(
    text: String,
    isSelected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    if (isSelected) {
        Button(
            onClick = onClick,
            modifier = modifier.heightIn(min = 54.dp),
            shape = RoundedCornerShape(12.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = PrimaryBlue,
                contentColor = Color.White
            ),
            contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp)
        ) {
            Text(
                text = text,
                style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold),
                maxLines = 1
            )
        }
    } else {
        OutlinedButton(
            onClick = onClick,
            modifier = modifier.heightIn(min = 54.dp),
            shape = RoundedCornerShape(12.dp),
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
            colors = ButtonDefaults.outlinedButtonColors(
                containerColor = MaterialTheme.colorScheme.surface,
                contentColor = MaterialTheme.colorScheme.onSurface
            ),
            contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp)
        ) {
            Text(
                text = text,
                style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Medium),
                maxLines = 1
            )
        }
    }
}
