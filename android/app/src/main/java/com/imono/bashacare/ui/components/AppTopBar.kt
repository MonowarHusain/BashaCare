package com.imono.bashacare.ui.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.imono.bashacare.data.model.Building
import com.imono.bashacare.data.model.User
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.viewmodel.RoleViewMode

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppTopBar(
    user: User?,
    activeBuilding: Building?,
    pendingSyncCount: Int,
    roleViewMode: RoleViewMode,
    onToggleRole: () -> Unit,
    onSwitchBuilding: (String) -> Unit,
    onSignOut: () -> Unit,
    onManualSync: () -> Unit
) {
    var buildingMenuExpanded by remember { mutableStateOf(false) }

    val approvedMemberships = remember(user) {
        user?.memberships?.filter { it.value.status == "approved" } ?: emptyMap()
    }

    val isManagerRole = remember(user, activeBuilding) {
        val bId = activeBuilding?.buildingId ?: ""
        val m = user?.memberships?.get(bId)
        m?.role == "admin" || m?.role == "manager"
    }

    TopAppBar(
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = Strings.appTitle(),
                    style = MaterialTheme.typography.titleLarge
                )
                if (approvedMemberships.isNotEmpty()) {
                    Spacer(modifier = Modifier.width(8.dp))
                    Box {
                        OutlinedButton(
                            onClick = { buildingMenuExpanded = true },
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp)
                        ) {
                            Text(
                                text = activeBuilding?.name ?: "Building",
                                style = MaterialTheme.typography.labelMedium
                            )
                            Icon(Icons.Default.ArrowDropDown, contentDescription = "Select Building")
                        }
                        DropdownMenu(
                            expanded = buildingMenuExpanded,
                            onDismissRequest = { buildingMenuExpanded = false }
                        ) {
                            approvedMemberships.forEach { (bId, m) ->
                                DropdownMenuItem(
                                    text = { Text("${m.flatId} ($bId)") },
                                    onClick = {
                                        buildingMenuExpanded = false
                                        onSwitchBuilding(bId)
                                    }
                                )
                            }
                        }
                    }
                }
            }
        },
        actions = {
            // Offline pending chip
            if (pendingSyncCount > 0) {
                AssistChip(
                    onClick = onManualSync,
                    label = { Text(Strings.offlinePendingChip(pendingSyncCount)) },
                    leadingIcon = {
                        Icon(
                            Icons.Default.CloudOff,
                            contentDescription = "Offline Pending",
                            tint = MaterialTheme.colorScheme.error
                        )
                    },
                    colors = AssistChipDefaults.assistChipColors(
                        containerColor = MaterialTheme.colorScheme.errorContainer,
                        labelColor = MaterialTheme.colorScheme.onErrorContainer
                    ),
                    modifier = Modifier.padding(end = 4.dp)
                )
            }

            // Role toggle button if admin/manager
            if (isManagerRole) {
                IconButton(onClick = onToggleRole) {
                    Icon(
                        Icons.Default.SwapHoriz,
                        contentDescription = "Toggle Manager/Resident",
                        tint = MaterialTheme.colorScheme.primary
                    )
                }
            }

            // Instant Language Toggle
            OutlinedButton(
                onClick = { AppLanguageState.toggle() },
                modifier = Modifier.padding(horizontal = 4.dp)
            ) {
                Icon(Icons.Default.Language, contentDescription = "Language")
                Spacer(modifier = Modifier.width(4.dp))
                Text(if (AppLanguageState.currentLanguage == Language.EN) "বাংলা" else "EN")
            }

            // Sign out button
            if (user != null) {
                IconButton(onClick = onSignOut) {
                    Icon(
                        Icons.AutoMirrored.Filled.ExitToApp,
                        contentDescription = Strings.signOut()
                    )
                }
            }
        },
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = MaterialTheme.colorScheme.surfaceVariant
        )
    )
}
