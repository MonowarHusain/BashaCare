package com.imono.bashacare.ui.components

import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.tooling.preview.Preview
import com.imono.bashacare.ui.theme.AppThemeState
import com.imono.bashacare.ui.theme.BashaCareTheme

@Composable
fun BashaCareTopBar(
    title: String,
    onBackClick: (() -> Unit)? = null,
    onMenuClick: (() -> Unit)? = null,
    onDarkThemeToggle: (() -> Unit)? = null,
    darkTheme: Boolean = AppThemeState.isDarkMode,
    isLoading: Boolean = false
) {
    SubScreenTopBar(
        title = title,
        onBackClick = onBackClick,
        onMenuClick = onMenuClick,
        onDarkThemeToggle = onDarkThemeToggle,
        darkTheme = darkTheme,
        isLoading = isLoading
    )
}

@Preview(name = "TopBar Light Loading", showBackground = true)
@Preview(name = "TopBar Dark Loading", uiMode = android.content.res.Configuration.UI_MODE_NIGHT_YES, showBackground = true)
@Composable
fun BashaCareTopBarLoadingPreview() {
    BashaCareTheme {
        Surface {
            BashaCareTopBar(
                title = "Repairs & Tickets",
                onBackClick = {},
                isLoading = true
            )
        }
    }
}
