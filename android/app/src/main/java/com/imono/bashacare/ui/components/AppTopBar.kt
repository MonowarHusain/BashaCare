package com.imono.bashacare.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.model.Building
import com.imono.bashacare.data.model.User
import com.imono.bashacare.data.model.getAssignedFlats
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.AppThemeState
import com.imono.bashacare.ui.viewmodel.RoleViewMode

@Composable
fun HomeHeaderCard(
    user: User?,
    activeBuilding: Building?,
    roleViewMode: RoleViewMode = RoleViewMode.RESIDENT,
    darkTheme: Boolean = AppThemeState.isDarkMode,
    isLoading: Boolean = false,
    easyModeEnabled: Boolean = false,
    onSwitchBuilding: (String) -> Unit = {},
    onMenuClick: (() -> Unit)? = null,
    onReadSummaryClick: (() -> Unit)? = null,
    onDarkThemeToggle: (() -> Unit)? = null,
    onEasyModeToggle: (() -> Unit)? = null
) {
    val context = LocalContext.current
    var buildingMenuExpanded by remember { mutableStateOf(false) }

    val approvedMemberships = remember(user) {
        user?.memberships?.filter { it.value.status.equals("approved", ignoreCase = true) } ?: emptyMap()
    }

    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isAdmin = membership?.isAdminRole() == true
    val isPureManager = membership?.isPureManagerRole() == true
    val isOwner = membership?.isOwnerRole() == true
    val isTenant = membership?.isTenantRole() == true

    val roleLabel = remember(roleViewMode, membership, isAdmin, isPureManager, isOwner, isTenant) {
        if (roleViewMode == RoleViewMode.MANAGER && (isAdmin || isPureManager)) {
            if (isAdmin) "Admin" else "Manager"
        } else {
            val assignedFlats = getAssignedFlats(membership)
            val flatStr = when {
                assignedFlats.size > 1 -> "Flats ${assignedFlats.joinToString(", ")}"
                assignedFlats.size == 1 -> "Flat ${assignedFlats.first()}"
                else -> ""
            }
            val rStr = when {
                isAdmin -> "Admin"
                isPureManager -> "Manager"
                isOwner -> "Owner"
                isTenant -> "Tenant"
                else -> "Resident"
            }
            if (flatStr.isNotEmpty()) "$flatStr ($rStr)" else rStr
        }
    }

    val apartmentCode = activeBuilding?.apartmentCode ?: ""
    val subtitleText = if ((isAdmin || isPureManager) && apartmentCode.isNotEmpty()) {
        "$roleLabel • $apartmentCode"
    } else {
        roleLabel
    }

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .statusBarsPadding(),
        color = MaterialTheme.colorScheme.surface
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                // Menu Button (Left)
                if (onMenuClick != null) {
                    IconButton(
                        onClick = onMenuClick,
                        modifier = Modifier.size(44.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Menu,
                            contentDescription = if (AppLanguageState.currentLanguage == Language.EN) "Menu" else "মেনু",
                            tint = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.size(24.dp)
                        )
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                }

                // Left: Building Name + Monospace Subtitle
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clickable(enabled = approvedMemberships.size > 1) {
                            buildingMenuExpanded = true
                        }
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = activeBuilding?.name ?: Strings.appTitle(),
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (approvedMemberships.size > 1) {
                            Spacer(modifier = Modifier.width(4.dp))
                            Icon(
                                Icons.Default.ArrowDropDown,
                                contentDescription = "Select Building",
                                tint = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                    Text(
                        text = subtitleText,
                        style = MaterialTheme.typography.bodySmall,
                        fontFamily = FontFamily.Monospace,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )

                    if (approvedMemberships.size > 1) {
                        DropdownMenu(
                            expanded = buildingMenuExpanded,
                            onDismissRequest = { buildingMenuExpanded = false }
                        ) {
                            approvedMemberships.forEach { (buildingId, m) ->
                                val flats = getAssignedFlats(m).joinToString(", ").ifBlank { m.flatId }
                                DropdownMenuItem(
                                    text = { Text("$flats (${m.buildingName.ifBlank { buildingId }})") },
                                    onClick = {
                                        buildingMenuExpanded = false
                                        onSwitchBuilding(buildingId)
                                    }
                                )
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.width(10.dp))

                // Right: Compact 🔊 Read Summary + বাংলা / EN pill + Sun/Moon theme toggle button
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    if (onReadSummaryClick != null) {
                        Surface(
                            shape = CircleShape,
                            color = MaterialTheme.colorScheme.secondaryContainer,
                            modifier = Modifier.size(36.dp)
                        ) {
                            IconButton(
                                onClick = onReadSummaryClick,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.VolumeUp,
                                    contentDescription = "Read Summary",
                                    tint = MaterialTheme.colorScheme.primary,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = { AppLanguageState.toggle() },
                        modifier = Modifier.height(36.dp),
                        shape = RoundedCornerShape(18.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                        colors = ButtonDefaults.outlinedButtonColors(
                            containerColor = MaterialTheme.colorScheme.surface,
                            contentColor = MaterialTheme.colorScheme.onSurface
                        )
                    ) {
                        Text(
                            text = if (AppLanguageState.currentLanguage == Language.EN) "বাংলা" else "EN",
                            style = TextStyle(
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        )
                    }

                    if (onEasyModeToggle != null) {
                        Surface(
                            shape = CircleShape,
                            color = if (easyModeEnabled) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                            modifier = Modifier.size(36.dp)
                        ) {
                            IconButton(
                                onClick = onEasyModeToggle,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Visibility,
                                    contentDescription = "Toggle Easy View",
                                    tint = if (easyModeEnabled) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                    }

                    Surface(
                        shape = CircleShape,
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        modifier = Modifier.size(36.dp)
                    ) {
                        IconButton(
                            onClick = {
                                if (onDarkThemeToggle != null) {
                                    onDarkThemeToggle()
                                } else {
                                    AppThemeState.setDarkTheme(context, !darkTheme)
                                }
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(
                                imageVector = if (darkTheme) Icons.Default.LightMode else Icons.Default.DarkMode,
                                contentDescription = "Toggle Theme",
                                tint = MaterialTheme.colorScheme.onSurface,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }
            }
            BashaCareTopProgressBar(isLoading = isLoading)
            HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outline)
        }
    }
}

@Composable
fun SubScreenTopBar(
    title: String,
    onBackClick: (() -> Unit)? = null,
    onMenuClick: (() -> Unit)? = null,
    onDarkThemeToggle: (() -> Unit)? = null,
    darkTheme: Boolean = AppThemeState.isDarkMode,
    isLoading: Boolean = false
) {
    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
    val backButtonLabel = if (lang == Language.EN) "Back" else "ফিরে যান"
    val menuLabel = if (lang == Language.EN) "Menu" else "মেনু"

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .statusBarsPadding(),
        color = MaterialTheme.colorScheme.surface
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    if (onBackClick != null) {
                        OutlinedButton(
                            onClick = onBackClick,
                            modifier = Modifier.heightIn(min = 48.dp),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                            colors = ButtonDefaults.outlinedButtonColors(
                                containerColor = MaterialTheme.colorScheme.surface,
                                contentColor = MaterialTheme.colorScheme.onSurface
                            ),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp)
                        ) {
                            Icon(
                                Icons.AutoMirrored.Rounded.ArrowBack,
                                contentDescription = "Back",
                                tint = MaterialTheme.colorScheme.onSurface
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = backButtonLabel,
                                style = TextStyle(
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                            )
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                    } else if (onMenuClick != null) {
                        IconButton(
                            onClick = onMenuClick,
                            modifier = Modifier.size(44.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Menu,
                                contentDescription = menuLabel,
                                tint = MaterialTheme.colorScheme.onSurface,
                                modifier = Modifier.size(24.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                    }

                    Text(
                        text = title,
                        style = TextStyle(
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface
                        ),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                // Right action items (Language & Dark Mode Toggle)
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    // EN / বাং Toggle Chip
                    OutlinedButton(
                        onClick = { AppLanguageState.toggle() },
                        modifier = Modifier.height(36.dp),
                        shape = RoundedCornerShape(18.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                        colors = ButtonDefaults.outlinedButtonColors(
                            containerColor = MaterialTheme.colorScheme.surface,
                            contentColor = MaterialTheme.colorScheme.onSurface
                        )
                    ) {
                        Text(
                            text = if (AppLanguageState.currentLanguage == Language.EN) "বাংলা" else "EN",
                            style = TextStyle(
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        )
                    }

                    // Sun / Moon Dark Mode Toggle
                    Surface(
                        shape = CircleShape,
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        modifier = Modifier.size(36.dp)
                    ) {
                        IconButton(
                            onClick = {
                                if (onDarkThemeToggle != null) {
                                    onDarkThemeToggle()
                                } else {
                                    AppThemeState.setDarkTheme(context, !darkTheme)
                                }
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(
                                imageVector = if (darkTheme) Icons.Default.LightMode else Icons.Default.DarkMode,
                                contentDescription = "Toggle Theme",
                                tint = MaterialTheme.colorScheme.onSurface,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }
            }
            BashaCareTopProgressBar(isLoading = isLoading)
            HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outline)
        }
    }
}
