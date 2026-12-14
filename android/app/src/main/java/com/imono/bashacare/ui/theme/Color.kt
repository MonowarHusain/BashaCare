package com.imono.bashacare.ui.theme

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

// Organic Expressive v2.0 Light Palette Tokens
val OrganicLightPrimary = Color(0xFF144227)                  // Forest Green (#144227)
val OrganicLightOnPrimary = Color(0xFFFFFFFF)                // On Primary (#FFFFFF)
val OrganicLightPrimaryContainer = Color(0xFF2D5A3D)         // Forest Container (#2D5A3D)
val OrganicLightOnPrimaryContainer = Color(0xFFE8F5EB)       // On Primary Container (#E8F5EB)

val OrganicLightSecondary = Color(0xFF2E543B)                // Sage Green (#2E543B)
val OrganicLightOnSecondary = Color(0xFFFFFFFF)              // On Secondary (#FFFFFF)
val OrganicLightSecondaryContainer = Color(0xFFE4EDE5)       // Sage Container (#E4EDE5)
val OrganicLightOnSecondaryContainer = Color(0xFF183623)     // On Secondary Container (#183623)

val OrganicLightTertiary = Color(0xFF6E3211)                 // Warm Peach / Brown (#6E3211)
val OrganicLightOnTertiary = Color(0xFFFFFFFF)               // On Tertiary (#FFFFFF)
val OrganicLightTertiaryContainer = Color(0xFFFFE4D1)        // Peach Container (#FFE4D1)
val OrganicLightOnTertiaryContainer = Color(0xFF4D2007)      // On Tertiary Container (#4D2007)

val OrganicLightBackground = Color(0xFFFFF8F0)               // Warm Ivory Canvas (#FFF8F0)
val OrganicLightOnBackground = Color(0xFF1E1B16)             // On Background (#1E1B16)

val OrganicLightSurface = Color(0xFFFFF8F0)                  // Surface Canvas (#FFF8F0)
val OrganicLightSurfaceDim = Color(0xFFDFD9D0)               // Surface Dim (#DFD9D0)
val OrganicLightSurfaceBright = Color(0xFFFFF8F0)            // Surface Bright (#FFF8F0)
val OrganicLightSurfaceContainerLowest = Color(0xFFFFFFFF)   // White Card Surface (#FFFFFF)
val OrganicLightSurfaceContainerLow = Color(0xFFF9F3EA)      // Container Low (#F9F3EA)
val OrganicLightSurfaceContainer = Color(0xFFF4EDE4)         // Container Base (#F4EDE4)
val OrganicLightSurfaceContainerHigh = Color(0xFFEEE7DE)     // Container High (#EEE7DE)
val OrganicLightSurfaceContainerHighest = Color(0xFFE8E2D9)  // Container Highest (#E8E2D9)
val OrganicLightOnSurface = Color(0xFF1E1B16)                // On Surface (#1E1B16)
val OrganicLightSurfaceVariant = Color(0xFFE4EDE5)           // Surface Variant (#E4EDE5)
val OrganicLightOnSurfaceVariant = Color(0xFF3D453E)         // On Surface Variant (#3D453E)

val OrganicLightOutline = Color(0xFF6D756D)                  // Outline (#6D756D)
val OrganicLightOutlineVariant = Color(0xFFC1C9C0)           // Outline Variant (#C1C9C0)
val OrganicLightInverseSurface = Color(0xFF33302A)           // Inverse Surface (#33302A)
val OrganicLightInverseOnSurface = Color(0xFFF6F0E7)        // Inverse On Surface (#F6F0E7)
val OrganicLightInversePrimary = Color(0xFFA1D2AD)          // Inverse Primary (#A1D2AD)

val BkashBrandColor = Color(0xFFE2136E)                      // Signature bKash Pink (#E2136E)

val OrganicLightSecondaryText = Color(0xFF526158)           // Secondary Text (#526158)

// Backward Compatibility Light Aliases
val LightPageBackground = OrganicLightBackground
val LightCardBackground = OrganicLightSurfaceContainerLowest
val LightHairlineBorder = OrganicLightOutlineVariant
val LightTextPrimary = OrganicLightOnBackground
val LightTextSecondary = OrganicLightSecondaryText

// Action & Status Ink Colors (Organic Expressive Mapped)
val PrimaryBlue = OrganicLightPrimary            // Mapped to Forest Green (#144227)
val ColorSuccess = Color(0xFF047857)             // Emerald - Verified / Paid (#047857)
val ColorWarning = Color(0xFFB45309)             // Amber - Pending / Due (#B45309)
val ColorDanger = Color(0xFFB91C1C)              // Red - Urgent / Error (#B91C1C)

// Tonal Container Colors - Light
val PrimaryContainerLight = OrganicLightPrimaryContainer
val OnPrimaryContainerLight = OrganicLightOnPrimaryContainer

val EmeraldContainerLight = Color(0xFFECFDF5)
val OnEmeraldContainerLight = Color(0xFF047857)

val AmberContainerLight = Color(0xFFFFFBEB)
val OnAmberContainerLight = Color(0xFFB45309)

val RedContainerLight = Color(0xFFFFDAD6)
val OnRedContainerLight = Color(0xFF93000B)

// Organic Expressive v2.0 Dark Palette Tokens
val OrganicDarkPrimary = Color(0xFFA1D2AD)                   // Soft Mint (#A1D2AD)
val OrganicDarkOnPrimary = Color(0xFF07381E)                 // On Primary (#07381E)
val OrganicDarkPrimaryContainer = Color(0xFF244D34)          // Primary Container (#244D34)
val OrganicDarkOnPrimaryContainer = Color(0xFFD6F2DC)        // On Primary Container (#D6F2DC)

val OrganicDarkSecondary = Color(0xFFB4D6BC)                 // Soft Sage (#B4D6BC)
val OrganicDarkOnSecondary = Color(0xFF12301D)               // On Secondary (#12301D)
val OrganicDarkSecondaryContainer = Color(0xFF24382A)        // Secondary Container (#24382A)
val OrganicDarkOnSecondaryContainer = Color(0xFFD3EBDA)      // On Secondary Container (#D3EBDA)

val OrganicDarkTertiary = Color(0xFFF6C2A1)                  // Soft Peach (#F6C2A1)
val OrganicDarkOnTertiary = Color(0xFF4A2007)                // On Tertiary (#4A2007)
val OrganicDarkTertiaryContainer = Color(0xFF4F2B16)         // Tertiary Container (#4F2B16)
val OrganicDarkOnTertiaryContainer = Color(0xFFFFE4D1)       // On Tertiary Container (#FFE4D1)

val OrganicDarkBackground = Color(0xFF15130E)                // Warm Dark Canvas (#15130E)
val OrganicDarkOnBackground = Color(0xFFE8E2D9)              // On Background (#E8E2D9)

val OrganicDarkSurface = Color(0xFF15130E)                   // Surface Canvas (#15130E)
val OrganicDarkSurfaceDim = Color(0xFF15130E)                // Surface Dim (#15130E)
val OrganicDarkSurfaceBright = Color(0xFF3C3933)             // Surface Bright (#3C3933)
val OrganicDarkSurfaceContainerLowest = Color(0xFF100E09)    // Dark Card Surface (#100E09)
val OrganicDarkSurfaceContainerLow = Color(0xFF1E1B16)       // Container Low (#1E1B16)
val OrganicDarkSurfaceContainer = Color(0xFF24211B)          // Container Base (#24211B)
val OrganicDarkSurfaceContainerHigh = Color(0xFF2E2A23)      // Container High (#2E2A23)
val OrganicDarkSurfaceContainerHighest = Color(0xFF38342D)   // Container Highest (#38342D)
val OrganicDarkOnSurface = Color(0xFFE8E2D9)                 // On Surface (#E8E2D9)
val OrganicDarkSurfaceVariant = Color(0xFF24382A)            // Surface Variant (#24382A)
val OrganicDarkOnSurfaceVariant = Color(0xFFC7D2C7)          // On Surface Variant (#C7D2C7)

val OrganicDarkOutline = Color(0xFF8B938B)                   // Outline (#8B938B)
val OrganicDarkOutlineVariant = Color(0xFF3D453E)            // Outline Variant (#3D453E)
val OrganicDarkInverseSurface = Color(0xFFE8E2D9)            // Inverse Surface (#E8E2D9)
val OrganicDarkInverseOnSurface = Color(0xFF33302A)         // Inverse On Surface (#33302A)
val OrganicDarkInversePrimary = Color(0xFF144227)           // Inverse Primary (#144227)

// Backward Compatibility Dark Aliases
val DarkPageBackground = OrganicDarkBackground
val DarkCardBackground = OrganicDarkSurfaceContainerLowest
val DarkHairlineBorder = OrganicDarkOutlineVariant
val DarkTextPrimary = OrganicDarkOnBackground
val DarkTextSecondary = OrganicDarkOnSurfaceVariant

val DarkAccentBlue = OrganicDarkPrimary          // Mapped to Soft Mint (#A1D2AD)
val DarkColorSuccess = Color(0xFF34D399)        // Emerald dark (#34D399)
val DarkColorWarning = Color(0xFFFBBF24)        // Amber dark (#FBBF24)
val DarkColorDanger = Color(0xFFFFB4AB)         // Red dark (#FFB4AB)

// Tonal Container Colors - Dark
val PrimaryContainerDark = OrganicDarkPrimaryContainer
val OnPrimaryContainerDark = OrganicDarkOnPrimaryContainer

val EmeraldContainerDark = Color(0xFF064E3B)
val OnEmeraldContainerDark = Color(0xFFA7F3D0)

val AmberContainerDark = Color(0xFF78350F)
val OnAmberContainerDark = Color(0xFFFDE68A)

val RedContainerDark = Color(0xFF93000B)
val OnRedContainerDark = Color(0xFFFFDAD6)

// Semantic BashaCare Custom Colors Local Architecture
@Immutable
data class BashaCareColors(
    val statusVerifiedContainer: Color,
    val statusVerifiedText: Color,
    val statusPendingContainer: Color,
    val statusPendingText: Color,
    val statusUrgentContainer: Color,
    val statusUrgentText: Color,
    val statusInfoContainer: Color,
    val statusInfoText: Color,
    val statusOfflineContainer: Color,
    val statusOfflineText: Color,
    val bKashBrand: Color,
    val elevatedSurface: Color,
    val border: Color
)

val LightBashaCareColors = BashaCareColors(
    statusVerifiedContainer = EmeraldContainerLight,
    statusVerifiedText = ColorSuccess,
    statusPendingContainer = AmberContainerLight,
    statusPendingText = ColorWarning,
    statusUrgentContainer = RedContainerLight,
    statusUrgentText = ColorDanger,
    statusInfoContainer = OrganicLightOnPrimaryContainer, // #E8F5EB Light Mint Container
    statusInfoText = OrganicLightPrimary,                 // #144227 Forest Green Text (11.4:1 Contrast)
    statusOfflineContainer = Color(0xFFFEF3C7),
    statusOfflineText = Color(0xFF92400E),
    bKashBrand = BkashBrandColor,
    elevatedSurface = Color(0xFFF9F3EA),
    border = OrganicLightOutlineVariant
)

val DarkBashaCareColors = BashaCareColors(
    statusVerifiedContainer = EmeraldContainerDark,
    statusVerifiedText = DarkColorSuccess,
    statusPendingContainer = AmberContainerDark,
    statusPendingText = DarkColorWarning,
    statusUrgentContainer = RedContainerDark,
    statusUrgentText = DarkColorDanger,
    statusInfoContainer = OrganicDarkPrimaryContainer,
    statusInfoText = OrganicDarkOnPrimaryContainer,
    statusOfflineContainer = Color(0xFF78350F),
    statusOfflineText = Color(0xFFFDE68A),
    bKashBrand = BkashBrandColor,
    elevatedSurface = Color(0xFF1E1B16),
    border = OrganicDarkOutlineVariant
)

val LocalBashaCareColors = staticCompositionLocalOf { LightBashaCareColors }

// Status Pill Colors (Senior High-Contrast System)
val StatusOpenContainer = OrganicLightPrimaryContainer
val StatusOpenText = OrganicLightOnPrimaryContainer

val StatusPendingContainer = AmberContainerLight
val StatusPendingText = ColorWarning

val StatusInProgressContainer = OrganicLightPrimaryContainer
val StatusInProgressText = OrganicLightOnPrimaryContainer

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
