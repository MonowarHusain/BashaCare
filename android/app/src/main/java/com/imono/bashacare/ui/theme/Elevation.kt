package com.imono.bashacare.ui.theme

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * Organic Expressive v2.0 Restrained Surface Elevation Tokens
 * Prioritizes flat tonal cards with hairline borders over heavy shadows.
 */
@Immutable
data class BashaCareElevation(
    val flat: Dp = 0.dp,
    val borderHairline: Dp = 1.5.dp,
    val low: Dp = 2.dp,
    val medium: Dp = 4.dp
)

val LocalBashaCareElevation = staticCompositionLocalOf { BashaCareElevation() }
