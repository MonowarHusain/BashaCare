package com.imono.bashacare.ui.theme

import androidx.compose.ui.graphics.Color

// Native macOS Utilitarian Color Palette - Light Mode
val LightPageBackground = Color(0xFFFBFBFD)
val LightCardBackground = Color(0xFFFFFFFF)
val LightHairlineBorder = Color(0xFFE5E5EA)
val LightTextPrimary = Color(0xFF1D1D1F)
val LightTextSecondary = Color(0xFF6E6E73)

// Native macOS Utilitarian Color Palette - Dark Mode
val DarkPageBackground = Color(0xFF0B0B0D)
val DarkCardBackground = Color(0xFF141417)
val DarkHairlineBorder = Color(0xFF2C2C2E)
val DarkTextPrimary = Color(0xFFF5F5F7)
val DarkTextSecondary = Color(0xFFA1A1A6)

// System Accents
val PrimaryBlue = Color(0xFF007AFF)
val ColorSuccess = Color(0xFF34C759)
val ColorDanger = Color(0xFFFF3B30)
val ColorWarning = Color(0xFFFF9500)

// Status Pill Colors
val StatusOpenContainer = Color(0xFFE5F1FF)
val StatusOpenText = Color(0xFF007AFF)

val StatusPendingContainer = Color(0xFFFFF3E0)
val StatusPendingText = Color(0xFFFF9500)

val StatusInProgressContainer = Color(0xFFE0F2FE)
val StatusInProgressText = Color(0xFF007AFF)

val StatusCompletedContainer = Color(0xFFE8F8EE)
val StatusCompletedText = Color(0xFF34C759)

val StatusRejectedContainer = Color(0xFFFFEBEB)
val StatusRejectedText = Color(0xFFFF3B30)

// Backward compatibility colors
val ScreenBackground = LightPageBackground
val CardSurface = LightCardBackground
val CardBorderColor = LightHairlineBorder
val TextPrimary = LightTextPrimary
val TextSecondary = LightTextSecondary

val BluePrimary = PrimaryBlue
val BlueOnPrimary = Color.White
val BluePrimaryContainer = Color(0xFFE5F1FF)
val BlueOnPrimaryContainer = PrimaryBlue

val BlueSecondary = LightTextSecondary
val BlueOnSecondary = Color.White
val BlueSecondaryContainer = Color(0xFFF1F1F4)
val BlueOnSecondaryContainer = LightTextPrimary

val WarmTertiary = ColorWarning
val WarmOnTertiary = Color.White
val WarmTertiaryContainer = Color(0xFFFFF3E0)
val WarmOnTertiaryContainer = ColorWarning

val LightBackground = LightPageBackground
val LightOnBackground = LightTextPrimary
val LightSurface = LightCardBackground
val LightOnSurface = LightTextPrimary
val LightSurfaceVariant = LightPageBackground
val LightOnSurfaceVariant = LightTextSecondary

val DarkBluePrimary = PrimaryBlue
val DarkBlueOnPrimary = Color.White
val DarkBluePrimaryContainer = Color(0xFF003875)
val DarkBlueOnPrimaryContainer = Color(0xFFE5F1FF)

val DarkBlueSecondary = DarkTextSecondary
val DarkBlueOnSecondary = Color.White
val DarkBlueSecondaryContainer = Color(0xFF2C2C2E)
val DarkBlueOnSecondaryContainer = DarkTextPrimary

val DarkWarmTertiary = ColorWarning
val DarkWarmOnTertiary = Color.White
val DarkWarmTertiaryContainer = Color(0xFF4D2C00)
val DarkWarmOnTertiaryContainer = Color(0xFFFFF3E0)

val DarkBackground = DarkPageBackground
val DarkOnBackground = DarkTextPrimary
val DarkSurface = DarkCardBackground
val DarkOnSurface = DarkTextPrimary
val DarkSurfaceVariant = DarkPageBackground
val DarkOnSurfaceVariant = DarkTextSecondary
