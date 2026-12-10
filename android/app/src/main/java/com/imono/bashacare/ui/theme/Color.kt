package com.imono.bashacare.ui.theme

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

// Tonal Container Colors
val PrimaryContainerLight = Color(0xFFEFF6FF)
val OnPrimaryContainerLight = Color(0xFF111827)

val EmeraldContainerLight = Color(0xFFECFDF5)
val OnEmeraldContainerLight = Color(0xFF047857)

val AmberContainerLight = Color(0xFFFFFBEB)
val OnAmberContainerLight = Color(0xFFB45309)

val RedContainerLight = Color(0xFFFEF2F2)
val OnRedContainerLight = Color(0xFFB91C1C)

// Dark Mode Palette (Preserved & Safe)
val DarkPageBackground = Color(0xFF0F172A)
val DarkCardBackground = Color(0xFF1E293B)
val DarkHairlineBorder = Color(0xFF334155)
val DarkTextPrimary = Color(0xFFF8FAFC)
val DarkTextSecondary = Color(0xFF94A3B8)
val DarkAccentBlue = Color(0xFF38BDF8)
val DarkColorSuccess = Color(0xFF34D399)
val DarkColorWarning = Color(0xFFFBBF24)
val DarkColorDanger = Color(0xFFF87171)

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

// Backward Compatibility Aliases & Surface Mappings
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
val DarkBlueOnPrimary = Color.Black
val DarkBluePrimaryContainer = Color(0xFF0369A1)
val DarkBlueOnPrimaryContainer = Color(0xFFF0F9FF)

val DarkBlueSecondary = DarkTextSecondary
val DarkBlueOnSecondary = Color.Black
val DarkBlueSecondaryContainer = Color(0xFF334155)
val DarkBlueOnSecondaryContainer = DarkTextPrimary

val DarkWarmTertiary = DarkColorWarning
val DarkWarmOnTertiary = Color.Black
val DarkWarmTertiaryContainer = Color(0xFF78350F)
val DarkWarmOnTertiaryContainer = Color(0xFFFEF3C7)

val DarkBackground = DarkPageBackground
val DarkOnBackground = DarkTextPrimary
val DarkSurface = DarkCardBackground
val DarkOnSurface = DarkTextPrimary
val DarkSurfaceVariant = DarkPageBackground
val DarkOnSurfaceVariant = DarkTextSecondary
