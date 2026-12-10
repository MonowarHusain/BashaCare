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

// Safe Dark Color Scheme
private val bashacareDarkColorScheme = darkColorScheme(
    primary = DarkAccentBlue,
    onPrimary = Color.Black,
    primaryContainer = Color(0xFF0369A1),
    onPrimaryContainer = Color(0xFFF0F9FF),
    secondary = DarkTextSecondary,
    onSecondary = Color.Black,
    secondaryContainer = Color(0xFF334155),
    onSecondaryContainer = DarkTextPrimary,
    tertiary = DarkColorWarning,
    onTertiary = Color.Black,
    tertiaryContainer = Color(0xFF78350F),
    onTertiaryContainer = Color(0xFFFEF3C7),
    background = DarkPageBackground,
    onBackground = DarkTextPrimary,
    surface = DarkCardBackground,
    onSurface = DarkTextPrimary,
    surfaceVariant = DarkPageBackground,
    onSurfaceVariant = DarkTextSecondary,
    outline = DarkHairlineBorder,
    outlineVariant = DarkHairlineBorder,
    error = DarkColorDanger,
    onError = Color.Black,
    errorContainer = Color(0xFF7F1D1D),
    onErrorContainer = Color(0xFFFEE2E2)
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

    val view = LocalView.current
    if (!view.isInEditMode) {
        LaunchedEffect(darkTheme) {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                val statusBarColor = if (darkTheme) 0xFF0F172A.toInt() else 0xFFFBFBFD.toInt()
                window.statusBarColor = statusBarColor
                WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = !darkTheme
            }
        }
    }

    CompositionLocalProvider(
        LocalDensity provides customDensity,
        LocalEasyMode provides easyMode
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = Typography,
            content = content
        )
    }
}
