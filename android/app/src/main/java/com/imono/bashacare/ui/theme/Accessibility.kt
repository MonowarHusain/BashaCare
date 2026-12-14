package com.imono.bashacare.ui.theme

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * Organic Expressive v2.0 Accessibility Dimensions & Sizing Strategy
 * Enforces senior-friendly touch target minimums and system font scaling up to 200%.
 */
@Immutable
data class BashaCareAccessibility(
    val minTouchTargetSize: Dp = 48.dp,
    val primaryActionMinHeight: Dp = 60.dp,
    val easyViewActionMinHeight: Dp = 72.dp,
    val targetSystemFontScaleMax: Float = 2.0f,
    val temporaryStagedFontScaleCap: Float = 1.8f
)

val LocalBashaCareAccessibility = staticCompositionLocalOf { BashaCareAccessibility() }
