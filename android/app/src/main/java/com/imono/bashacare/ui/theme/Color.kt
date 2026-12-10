package com.imono.bashacare.ui.theme

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

// Stitch High-Contrast Senior-Friendly Light Palette
val LightPageBackground = Color(0xFFFBFBFD)      // Canvas (#FBFBFD)
val LightCardBackground = Color(0xFFFFFFFF)      // Card surface (#FFFFFF)
val LightHairlineBorder = Color(0xFFCBD5E1)      // Crisp 1.5dp border (#CBD5E1)
val LightTextPrimary = Color(0xFF111827)         // High-contrast primary text (#111827)
val LightTextSecondary = Color(0xFF374151)       // Readable secondary text (#374151)

// Senior-Friendly Action & Status Ink Colors
val PrimaryBlue = Color(0xFF0066CC)              // Primary action blue (#0066CC - WCAG AA)
val ColorSuccess = Color(0xFF047857)             // Emerald - Verified / Paid (#047857)
val ColorWarning = Color(0xFFB45309)             // Amber - Pending / Due (#B45309)
val ColorDanger = Color(0xFFB91C1C)              // Red - Urgent / Error (#B91C1C)

// Tonal Container Colors - Light
val PrimaryContainerLight = Color(0xFFEFF6FF)
val OnPrimaryContainerLight = Color(0xFF111827)

val EmeraldContainerLight = Color(0xFFECFDF5)
val OnEmeraldContainerLight = Color(0xFF047857)

val AmberContainerLight = Color(0xFFFFFBEB)
val OnAmberContainerLight = Color(0xFFB45309)

val RedContainerLight = Color(0xFFFEF2F2)
val OnRedContainerLight = Color(0xFFB91C1C)

// Dark Mode Senior OLED-Safe Palette
val DarkPageBackground = Color(0xFF0B0B0D)      // OLED Canvas (#0B0B0D)
val DarkCardBackground = Color(0xFF16181D)      // Card Surface (#16181D)
val DarkHairlineBorder = Color(0xFF2E3440)      // Border (#2E3440)
val DarkTextPrimary = Color(0xFFF9FAFB)         // Primary text (#F9FAFB)
val DarkTextSecondary = Color(0xFFD1D5DB)       // Secondary text (#D1D5DB)

val DarkAccentBlue = Color(0xFF3B82F6)          // Primary action blue dark (#3B82F6)
val DarkColorSuccess = Color(0xFF34D399)        // Emerald dark (#34D399)
val DarkColorWarning = Color(0xFFFBBF24)        // Amber dark (#FBBF24)
val DarkColorDanger = Color(0xFFF87171)         // Red dark (#F87171)

// Tonal Container Colors - Dark
val PrimaryContainerDark = Color(0xFF1E293B)
val OnPrimaryContainerDark = Color(0xFFF9FAFB)

val EmeraldContainerDark = Color(0xFF064E3B)
val OnEmeraldContainerDark = Color(0xFF34D399)

val AmberContainerDark = Color(0xFF451A03)
val OnAmberContainerDark = Color(0xFFFBBF24)

val RedContainerDark = Color(0xFF450A0A)
val OnRedContainerDark = Color(0xFFF87171)

// Semantic BashaCare Custom Colors Local
@Immutable
data class BashaCareColors(
    val statusVerifiedContainer: Color,
    val statusVerifiedText: Color,
    val statusPendingContainer: Color,
    val statusPendingText: Color,
    val statusUrgentContainer: Color,
    val statusUrgentText: Color,
    val elevatedSurface: Color,
    val border: Color
)

val LocalBashaCareColors = staticCompositionLocalOf {
    BashaCareColors(
        statusVerifiedContainer = EmeraldContainerLight,
        statusVerifiedText = ColorSuccess,
        statusPendingContainer = AmberContainerLight,
        statusPendingText = ColorWarning,
        statusUrgentContainer = RedContainerLight,
        statusUrgentText = ColorDanger,
        elevatedSurface = Color(0xFFF1F5F9),
        border = LightHairlineBorder
    )
}

// Status Pill Colors (Senior High-Contrast System)
val StatusOpenContainer = PrimaryContainerLight
val StatusOpenText = PrimaryBlue

val StatusPendingContainer = AmberContainerLight
val StatusPendingText = ColorWarning

val StatusInProgressContainer = PrimaryContainerLight
val StatusInProgressText = PrimaryBlue

val StatusCompletedContainer = EmeraldContainerLight
val StatusCompletedText = ColorSuccess

val StatusRejectedContainer = RedContainerLight
val StatusRejectedText = ColorDanger

// Backward Compatibility Aliases
val ScreenBackground = LightPageBackground
val CardSurface = LightCardBackground
val CardBorderColor = LightHairlineBorder
val TextPrimary = LightTextPrimary
val TextSecondary = LightTextSecondary

val BluePrimary = PrimaryBlue
val BlueOnPrimary = Color.White
val BluePrimaryContainer = PrimaryContainerLight
val BlueOnPrimaryContainer = OnPrimaryContainerLight

val BlueSecondary = LightTextSecondary
val BlueOnSecondary = Color.White
val BlueSecondaryContainer = Color(0xFFE2E8F0)
val BlueOnSecondaryContainer = LightTextPrimary

val WarmTertiary = ColorWarning
val WarmOnTertiary = Color.White
val WarmTertiaryContainer = AmberContainerLight
val WarmOnTertiaryContainer = ColorWarning

val LightBackground = LightPageBackground
val LightOnBackground = LightTextPrimary
val LightSurface = LightCardBackground
val LightOnSurface = LightTextPrimary
val LightSurfaceVariant = LightPageBackground
val LightOnSurfaceVariant = LightTextSecondary

val DarkBluePrimary = DarkAccentBlue
val DarkBlueOnPrimary = Color.White
val DarkBluePrimaryContainer = PrimaryContainerDark
val DarkBlueOnPrimaryContainer = OnPrimaryContainerDark

val DarkBlueSecondary = DarkTextSecondary
val DarkBlueOnSecondary = Color.White
val DarkBlueSecondaryContainer = Color(0xFF1F232B)
val DarkBlueOnSecondaryContainer = DarkTextPrimary

val DarkWarmTertiary = DarkColorWarning
val DarkWarmOnTertiary = Color.Black
val DarkWarmTertiaryContainer = AmberContainerDark
val DarkWarmOnTertiaryContainer = OnAmberContainerDark

val DarkBackground = DarkPageBackground
val DarkOnBackground = DarkTextPrimary
val DarkSurface = DarkCardBackground
val DarkOnSurface = DarkTextPrimary
val DarkSurfaceVariant = DarkPageBackground
val DarkOnSurfaceVariant = DarkTextSecondary
