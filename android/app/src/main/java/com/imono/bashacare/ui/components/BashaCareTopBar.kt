package com.imono.bashacare.ui.components

import androidx.compose.runtime.Composable
import com.imono.bashacare.ui.theme.AppThemeState

@Composable
fun BashaCareTopBar(
    title: String,
    onBackClick: (() -> Unit)? = null,
    onMenuClick: (() -> Unit)? = null,
    onDarkThemeToggle: (() -> Unit)? = null,
    darkTheme: Boolean = AppThemeState.isDarkMode
) {
    SubScreenTopBar(
        title = title,
        onBackClick = onBackClick,
        onMenuClick = onMenuClick,
        onDarkThemeToggle = onDarkThemeToggle,
        darkTheme = darkTheme
    )
}
