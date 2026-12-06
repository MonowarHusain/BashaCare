package com.imono.bashacare.ui.components

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.theme.LocalEasyMode

@Composable
fun AppBottomBar(
    selectedTab: Int,
    onTabSelected: (Int) -> Unit,
    pendingCount: Int = 0,
    isManager: Boolean = false,
    modifier: Modifier = Modifier
) {
    val lang = AppLanguageState.currentLanguage
    val isEasy = LocalEasyMode.current
    val minItemHeight = if (isEasy) 56.dp else 48.dp

    val tab0Label = if (lang == Language.EN) "Home" else "হোম"
    val tab1Label = if (lang == Language.EN) "Bills" else "বিল"
    val tab2Label = if (lang == Language.EN) "Notices" else "নোটিশ"
    val tab3Label = if (lang == Language.EN) "Account" else "অ্যাকাউন্ট"

    Column(modifier = modifier.fillMaxWidth()) {
        HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outline)
        NavigationBar(
            containerColor = MaterialTheme.colorScheme.surface,
            tonalElevation = 0.dp
        ) {
            // Tab 0: Home / হোম
            NavigationBarItem(
                selected = selectedTab == 0,
                onClick = { onTabSelected(0) },
                alwaysShowLabel = true,
                modifier = Modifier.defaultMinSize(minHeight = minItemHeight),
                icon = { Icon(Icons.Rounded.Home, contentDescription = tab0Label) },
                label = {
                    Text(
                        text = tab0Label,
                        style = TextStyle(
                            fontSize = if (isEasy) 13.sp else 12.sp,
                            fontWeight = if (selectedTab == 0) FontWeight.Bold else FontWeight.Medium
                        ),
                        maxLines = 1,
                        softWrap = false
                    )
                },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = MaterialTheme.colorScheme.primary,
                    selectedTextColor = MaterialTheme.colorScheme.primary,
                    indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                    unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                    unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                )
            )

            // Tab 1: Bills / বিল
            NavigationBarItem(
                selected = selectedTab == 1,
                onClick = { onTabSelected(1) },
                alwaysShowLabel = true,
                modifier = Modifier.defaultMinSize(minHeight = minItemHeight),
                icon = {
                    if (isManager && pendingCount > 0) {
                        BadgedBox(
                            badge = { Badge { Text("$pendingCount") } }
                        ) {
                            Icon(Icons.Rounded.AccountBalanceWallet, contentDescription = tab1Label)
                        }
                    } else {
                        Icon(
                            imageVector = Icons.Rounded.AccountBalanceWallet,
                            contentDescription = tab1Label
                        )
                    }
                },
                label = {
                    Text(
                        text = tab1Label,
                        style = TextStyle(
                            fontSize = if (isEasy) 13.sp else 12.sp,
                            fontWeight = if (selectedTab == 1) FontWeight.Bold else FontWeight.Medium
                        ),
                        maxLines = 1,
                        softWrap = false
                    )
                },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = MaterialTheme.colorScheme.primary,
                    selectedTextColor = MaterialTheme.colorScheme.primary,
                    indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                    unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                    unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                )
            )

            // Tab 2: Notices / নোটিশ
            NavigationBarItem(
                selected = selectedTab == 2,
                onClick = { onTabSelected(2) },
                alwaysShowLabel = true,
                modifier = Modifier.defaultMinSize(minHeight = minItemHeight),
                icon = { Icon(Icons.Rounded.Notifications, contentDescription = tab2Label) },
                label = {
                    Text(
                        text = tab2Label,
                        style = TextStyle(
                            fontSize = if (isEasy) 13.sp else 12.sp,
                            fontWeight = if (selectedTab == 2) FontWeight.Bold else FontWeight.Medium
                        ),
                        maxLines = 1,
                        softWrap = false
                    )
                },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = MaterialTheme.colorScheme.primary,
                    selectedTextColor = MaterialTheme.colorScheme.primary,
                    indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                    unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                    unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                )
            )

            // Tab 3: Account / অ্যাকাউন্ট
            NavigationBarItem(
                selected = selectedTab == 3,
                onClick = { onTabSelected(3) },
                alwaysShowLabel = true,
                modifier = Modifier.defaultMinSize(minHeight = minItemHeight),
                icon = { Icon(Icons.Rounded.Person, contentDescription = tab3Label) },
                label = {
                    Text(
                        text = tab3Label,
                        style = TextStyle(
                            fontSize = if (isEasy) 13.sp else 12.sp,
                            fontWeight = if (selectedTab == 3) FontWeight.Bold else FontWeight.Medium
                        ),
                        maxLines = 1,
                        softWrap = false
                    )
                },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = MaterialTheme.colorScheme.primary,
                    selectedTextColor = MaterialTheme.colorScheme.primary,
                    indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                    unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                    unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                )
            )
        }
    }
}
