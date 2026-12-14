package com.imono.bashacare.ui.theme

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Easing
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf

/**
 * Organic Expressive v2.0 Motion & Transition Spec Tokens
 * Exported values: state-change 140ms ease-out, surface-enter 240ms cubic-bezier(0.2, 0, 0, 1).
 */
@Immutable
data class BashaCareMotion(
    val stateChangeDurationMs: Int = 140,
    val surfaceEnterDurationMs: Int = 240,
    val surfaceEnterEasing: Easing = CubicBezierEasing(0.2f, 0.0f, 0.0f, 1.0f)
)

val LocalBashaCareMotion = staticCompositionLocalOf { BashaCareMotion() }
