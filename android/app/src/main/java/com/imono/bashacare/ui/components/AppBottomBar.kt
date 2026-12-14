package com.imono.bashacare.ui.components

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.Build
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.ColorDanger
import com.imono.bashacare.ui.theme.LocalEasyMode
import com.imono.bashacare.ui.theme.PrimaryBlue

@Composable
fun AppBottomBar(
    selectedTab: Int,
    onTabSelected: (Int) -> Unit,
    pendingCount: Int = 0,
    billsBadgeCount: Int = 0,
    isManager: Boolean = false,
    modifier: Modifier = Modifier,
    overrideLang: Language? = null
) {
    val lang = overrideLang ?: AppLanguageState.currentLanguage
    val isEasy = LocalEasyMode.current
    val haptic = LocalHapticFeedback.current
    val minItemHeight = if (isEasy) 68.dp else 64.dp
    val labelFontSize = if (isEasy) 14.sp else 13.sp

    val tab0Label = Strings.tabHome(lang)
    val tab1Label = Strings.tabTicketsShort(lang)
    val tab2Label = Strings.tabBillsShort(lang)
    val tab3Label = Strings.tabAccountShort(lang)

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .navigationBarsPadding(),
        color = MaterialTheme.colorScheme.surface,
        shadowElevation = 0.dp
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            HorizontalDivider(thickness = 1.5.dp, color = MaterialTheme.colorScheme.outlineVariant)
            NavigationBar(
                containerColor = MaterialTheme.colorScheme.surface,
                tonalElevation = 0.dp
            ) {
                // Tab 0: Home / হোম
                NavigationBarItem(
                    selected = selectedTab == 0,
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onTabSelected(0)
                    },
                    alwaysShowLabel = true,
                    modifier = Modifier.defaultMinSize(minHeight = minItemHeight),
                    icon = {
                        Icon(
                            imageVector = Icons.Rounded.Home,
                            contentDescription = tab0Label,
                            modifier = Modifier.size(24.dp)
                        )
                    },
                    label = {
                        Text(
                            text = tab0Label,
                            style = TextStyle(
                                fontSize = labelFontSize,
                                fontWeight = if (selectedTab == 0) FontWeight.Bold else FontWeight.Medium
                            ),
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = MaterialTheme.colorScheme.primary,
                        selectedTextColor = MaterialTheme.colorScheme.primary,
                        indicatorColor = MaterialTheme.colorScheme.secondaryContainer,
                        unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                        unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                )

                // Tab 1: Tickets / টিকেট
                NavigationBarItem(
                    selected = selectedTab == 1,
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onTabSelected(1)
                    },
                    alwaysShowLabel = true,
                    modifier = Modifier.defaultMinSize(minHeight = minItemHeight),
                    icon = {
                        if (pendingCount > 0) {
                            BadgedBox(
                                badge = {
                                    Badge(
                                        containerColor = ColorDanger,
                                        contentColor = Color.White
                                    ) {
                                        Text(
                                            text = "$pendingCount",
                                            style = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                        )
                                    }
                                }
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Build,
                                    contentDescription = tab1Label,
                                    modifier = Modifier.size(24.dp)
                                )
                            }
                        } else {
                            Icon(
                                imageVector = Icons.Rounded.Build,
                                contentDescription = tab1Label,
                                modifier = Modifier.size(24.dp)
                            )
                        }
                    },
                    label = {
                        Text(
                            text = tab1Label,
                            style = TextStyle(
                                fontSize = labelFontSize,
                                fontWeight = if (selectedTab == 1) FontWeight.Bold else FontWeight.Medium
                            ),
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = MaterialTheme.colorScheme.primary,
                        selectedTextColor = MaterialTheme.colorScheme.primary,
                        indicatorColor = MaterialTheme.colorScheme.secondaryContainer,
                        unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                        unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                )

                // Tab 2: Bills / বিল
                NavigationBarItem(
                    selected = selectedTab == 2,
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onTabSelected(2)
                    },
                    alwaysShowLabel = true,
                    modifier = Modifier.defaultMinSize(minHeight = minItemHeight),
                    icon = {
                        if (billsBadgeCount > 0) {
                            BadgedBox(
                                badge = {
                                    Badge(
                                        containerColor = ColorDanger,
                                        contentColor = Color.White
                                    ) {
                                        Text(
                                            text = "$billsBadgeCount",
                                            style = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                        )
                                    }
                                }
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.AccountBalanceWallet,
                                    contentDescription = tab2Label,
                                    modifier = Modifier.size(24.dp)
                                )
                            }
                        } else {
                            Icon(
                                imageVector = Icons.Rounded.AccountBalanceWallet,
                                contentDescription = tab2Label,
                                modifier = Modifier.size(24.dp)
                            )
                        }
                    },
                    label = {
                        Text(
                            text = tab2Label,
                            style = TextStyle(
                                fontSize = labelFontSize,
                                fontWeight = if (selectedTab == 2) FontWeight.Bold else FontWeight.Medium
                            ),
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = MaterialTheme.colorScheme.primary,
                        selectedTextColor = MaterialTheme.colorScheme.primary,
                        indicatorColor = MaterialTheme.colorScheme.secondaryContainer,
                        unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                        unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                )

                // Tab 3: Account / অ্যাকাউন্ট
                NavigationBarItem(
                    selected = selectedTab == 3,
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onTabSelected(3)
                    },
                    alwaysShowLabel = true,
                    modifier = Modifier.defaultMinSize(minHeight = minItemHeight),
                    icon = {
                        Icon(
                            imageVector = Icons.Rounded.AccountCircle,
                            contentDescription = tab3Label,
                            modifier = Modifier.size(24.dp)
                        )
                    },
                    label = {
                        Text(
                            text = tab3Label,
                            style = TextStyle(
                                fontSize = labelFontSize,
                                fontWeight = if (selectedTab == 3) FontWeight.Bold else FontWeight.Medium
                            ),
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = MaterialTheme.colorScheme.primary,
                        selectedTextColor = MaterialTheme.colorScheme.primary,
                        indicatorColor = MaterialTheme.colorScheme.secondaryContainer,
                        unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                        unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                )
            }
        }
    }
}

@Preview(showBackground = true)
@Composable
fun AppBottomBarEnglishPreview() {
    com.imono.bashacare.ui.theme.BashaCareTheme {
        AppBottomBar(
            selectedTab = 0,
            onTabSelected = {},
            pendingCount = 2,
            overrideLang = Language.EN
        )
    }
}

@Preview(showBackground = true)
@Composable
fun AppBottomBarBanglaPreview() {
    com.imono.bashacare.ui.theme.BashaCareTheme {
        AppBottomBar(
            selectedTab = 1,
            onTabSelected = {},
            pendingCount = 2,
            overrideLang = Language.BN
        )
    }
}
