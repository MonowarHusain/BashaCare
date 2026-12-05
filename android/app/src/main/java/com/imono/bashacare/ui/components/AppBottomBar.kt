package com.imono.bashacare.ui.components

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Build
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.theme.CardBorderColor
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.theme.TextSecondary

@Composable
fun AppBottomBar(
    selectedTab: Int,
    onTabSelected: (Int) -> Unit,
    pendingCount: Int = 0,
    isManager: Boolean = false
) {
    val lang = AppLanguageState.currentLanguage
    val tab1Label = if (lang == Language.EN) "Repairs" else "মেরামত"
    val tab2Label = if (isManager) {
        if (lang == Language.EN) "Members" else "সদস্য"
    } else {
        if (lang == Language.EN) "My Flat" else "ফ্ল্যাট"
    }
    val tab3Label = if (lang == Language.EN) "Notices" else "নোটিশ"
    val tab4Label = if (lang == Language.EN) "Account" else "অ্যাকাউন্ট"

    Column(modifier = Modifier.fillMaxWidth()) {
        HorizontalDivider(thickness = 1.dp, color = CardBorderColor)
        NavigationBar(
            containerColor = Color.White,
            tonalElevation = 0.dp
        ) {
            // Tab 0: Repairs / মেরামত
            NavigationBarItem(
                selected = selectedTab == 0,
                onClick = { onTabSelected(0) },
                icon = { Icon(Icons.Rounded.Build, contentDescription = tab1Label) },
                label = {
                    Text(
                        text = tab1Label,
                        style = TextStyle(
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        ),
                        maxLines = 1,
                        softWrap = false
                    )
                },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = PrimaryBlue,
                    selectedTextColor = PrimaryBlue,
                    indicatorColor = Color(0xFFE0F2FE),
                    unselectedIconColor = TextSecondary,
                    unselectedTextColor = TextSecondary
                )
            )

            // Tab 1: Members / My Flat
            NavigationBarItem(
                selected = selectedTab == 1,
                onClick = { onTabSelected(1) },
                icon = {
                    if (isManager && pendingCount > 0) {
                        BadgedBox(
                            badge = { Badge { Text("$pendingCount") } }
                        ) {
                            Icon(Icons.Rounded.Groups, contentDescription = tab2Label)
                        }
                    } else {
                        Icon(
                            imageVector = if (isManager) Icons.Rounded.Groups else Icons.Rounded.Home,
                            contentDescription = tab2Label
                        )
                    }
                },
                label = {
                    Text(
                        text = tab2Label,
                        style = TextStyle(
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        ),
                        maxLines = 1,
                        softWrap = false
                    )
                },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = PrimaryBlue,
                    selectedTextColor = PrimaryBlue,
                    indicatorColor = Color(0xFFE0F2FE),
                    unselectedIconColor = TextSecondary,
                    unselectedTextColor = TextSecondary
                )
            )

            // Tab 2: Notices / নোটিশ
            NavigationBarItem(
                selected = selectedTab == 2,
                onClick = { onTabSelected(2) },
                icon = { Icon(Icons.Rounded.Notifications, contentDescription = tab3Label) },
                label = {
                    Text(
                        text = tab3Label,
                        style = TextStyle(
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        ),
                        maxLines = 1,
                        softWrap = false
                    )
                },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = PrimaryBlue,
                    selectedTextColor = PrimaryBlue,
                    indicatorColor = Color(0xFFE0F2FE),
                    unselectedIconColor = TextSecondary,
                    unselectedTextColor = TextSecondary
                )
            )

            // Tab 3: Account / অ্যাকাউন্ট
            NavigationBarItem(
                selected = selectedTab == 3,
                onClick = { onTabSelected(3) },
                icon = { Icon(Icons.Rounded.Person, contentDescription = tab4Label) },
                label = {
                    Text(
                        text = tab4Label,
                        style = TextStyle(
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        ),
                        maxLines = 1,
                        softWrap = false
                    )
                },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = PrimaryBlue,
                    selectedTextColor = PrimaryBlue,
                    indicatorColor = Color(0xFFE0F2FE),
                    unselectedIconColor = TextSecondary,
                    unselectedTextColor = TextSecondary
                )
            )
        }
    }
}
