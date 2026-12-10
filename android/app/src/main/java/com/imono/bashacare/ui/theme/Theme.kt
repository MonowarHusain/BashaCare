package com.imono.bashacare.ui.theme

import android.app.Activity
import android.content.Context
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat

val LocalEasyMode = compositionLocalOf { false }

enum class FontScaleOption(val scale: Float, val labelEn: String, val labelBn: String) {
    NORMAL(1.0f, "Normal", "সাধারণ"),
    LARGE(1.15f, "Large", "বড়"),
    EXTRA_LARGE(1.3f, "Extra Large", "অনেক বড়")
}

object AppThemeState {
    var isDarkMode by mutableStateOf(false)
    var fontScaleOption by mutableStateOf(FontScaleOption.LARGE)

    private const val PREFS_NAME = "bashacare_mac_prefs"
    private const val KEY_DARK_MODE = "dark_mode"
    private const val KEY_FONT_SCALE = "font_scale"

    fun init(context: Context) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        isDarkMode = prefs.getBoolean(KEY_DARK_MODE, false)
        val scaleStr = prefs.getString(KEY_FONT_SCALE, FontScaleOption.LARGE.name) ?: FontScaleOption.LARGE.name
        fontScaleOption = try {
            FontScaleOption.valueOf(scaleStr)
        } catch (_: Exception) {
            FontScaleOption.LARGE
        }
    }

    fun setDarkTheme(context: Context, dark: Boolean) {
        isDarkMode = dark
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putBoolean(KEY_DARK_MODE, dark).apply()
    }

    fun setFontScale(context: Context, option: FontScaleOption) {
        fontScaleOption = option
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_FONT_SCALE, option.name).apply()
    }
}

// BashaCare Senior-Friendly Theme Defaults
object BashaCareThemeDefaults {
    val BorderWidth = 1.5.dp
    val FlatShadowElevation = 0.dp
    val MinimumTouchTargetSize = 56.dp
}

// Senior-Friendly High-Contrast Light Color Scheme
private val bashacareLightColorScheme = lightColorScheme(
    primary = PrimaryBlue,                           // #0066CC Primary Action
    onPrimary = Color.White,
    primaryContainer = PrimaryContainerLight,        // #EFF6FF Soft Blue Container
    onPrimaryContainer = OnPrimaryContainerLight,    // #111827 Primary Text on container
    secondary = LightTextSecondary,                  // #374151 Secondary Text
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFE2E8F0),
    onSecondaryContainer = LightTextPrimary,
    tertiary = ColorWarning,                         // #B45309 Pending / Due Amber
    onTertiary = Color.White,
    tertiaryContainer = AmberContainerLight,         // #FFFBEB Soft Amber Container
    onTertiaryContainer = ColorWarning,              // #B45309
    background = LightPageBackground,                // #FBFBFD Canvas
    onBackground = LightTextPrimary,                 // #111827 Primary Text
    surface = LightCardBackground,                   // #FFFFFF Card Surface
    onSurface = LightTextPrimary,                    // #111827 Primary Text
    surfaceVariant = LightPageBackground,            // #FBFBFD Canvas Surface Variant
    onSurfaceVariant = LightTextSecondary,           // #374151 Secondary Text
    outline = LightHairlineBorder,                   // #CBD5E1 Border (1.5.dp)
    outlineVariant = LightHairlineBorder,            // #CBD5E1 Border
    error = ColorDanger,                             // #B91C1C Urgent / Error
    onError = Color.White,
    errorContainer = RedContainerLight,              // #FEF2F2 Soft Red Container
    onErrorContainer = ColorDanger
)

// Safe Senior OLED-Safe Dark Color Scheme
private val bashacareDarkColorScheme = darkColorScheme(
    primary = DarkAccentBlue,                        // #3B82F6
    onPrimary = Color.White,
    primaryContainer = PrimaryContainerDark,        // #1E293B
    onPrimaryContainer = OnPrimaryContainerDark,    // #F9FAFB
    secondary = DarkTextSecondary,                  // #D1D5DB
    onSecondary = Color.White,
    secondaryContainer = Color(0xFF1F232B),
    onSecondaryContainer = DarkTextPrimary,
    tertiary = DarkColorWarning,                    // #FBBF24
    onTertiary = Color.Black,
    tertiaryContainer = AmberContainerDark,         // #451A03
    onTertiaryContainer = OnAmberContainerDark,     // #FBBF24
    background = DarkPageBackground,                // #0B0B0D OLED Canvas
    onBackground = DarkTextPrimary,                 // #F9FAFB
    surface = DarkCardBackground,                   // #16181D Card Surface
    onSurface = DarkTextPrimary,                    // #F9FAFB
    surfaceVariant = DarkPageBackground,            // #0B0B0D
    onSurfaceVariant = DarkTextSecondary,           // #D1D5DB
    outline = DarkHairlineBorder,                   // #2E3440 Border
    outlineVariant = DarkHairlineBorder,            // #2E3440
    error = DarkColorDanger,                        // #F87171
    onError = Color.White,
    errorContainer = RedContainerDark,              // #450A0A
    onErrorContainer = OnRedContainerDark           // #F87171
)

@Composable
fun BashaCareTheme(
    darkTheme: Boolean = AppThemeState.isDarkMode,
    textScaleLevel: Float = 1.0f,
    easyMode: Boolean = false,
    content: @Composable () -> Unit
) {
    val currentDensity = LocalDensity.current
    val customDensity = Density(
        density = currentDensity.density,
        fontScale = (currentDensity.fontScale * textScaleLevel).coerceAtMost(1.8f)
    )

    val colorScheme = if (darkTheme) bashacareDarkColorScheme else bashacareLightColorScheme
    val customColors = if (darkTheme) {
        BashaCareColors(
            statusVerifiedContainer = EmeraldContainerDark,
            statusVerifiedText = DarkColorSuccess,
            statusPendingContainer = AmberContainerDark,
            statusPendingText = DarkColorWarning,
            statusUrgentContainer = RedContainerDark,
            statusUrgentText = DarkColorDanger,
            elevatedSurface = Color(0xFF1F232B),
            border = DarkHairlineBorder
        )
    } else {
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

    val view = LocalView.current
    if (!view.isInEditMode) {
        LaunchedEffect(darkTheme) {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                val statusBarColor = if (darkTheme) 0xFF0B0B0D.toInt() else 0xFFFBFBFD.toInt()
                window.statusBarColor = statusBarColor
                WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = !darkTheme
            }
        }
    }

    CompositionLocalProvider(
        LocalDensity provides customDensity,
        LocalEasyMode provides easyMode,
        LocalBashaCareColors provides customColors
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = Typography,
            content = content
        )
    }
}
