package com.imono.bashacare.ui.theme

import android.app.Activity
import android.content.Context
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Density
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

private val appleHealthLightColorScheme = lightColorScheme(
    primary = PrimaryBlue,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFE5F1FF),
    onPrimaryContainer = PrimaryBlue,
    secondary = LightTextSecondary,
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFF1F1F4),
    onSecondaryContainer = LightTextPrimary,
    tertiary = ColorWarning,
    onTertiary = Color.White,
    tertiaryContainer = Color(0xFFFFF3E0),
    onTertiaryContainer = ColorWarning,
    background = LightPageBackground,
    onBackground = LightTextPrimary,
    surface = LightCardBackground,
    onSurface = LightTextPrimary,
    surfaceVariant = LightPageBackground,
    onSurfaceVariant = LightTextSecondary,
    outline = LightHairlineBorder,
    error = ColorDanger,
    onError = Color.White
)

private val appleHealthDarkColorScheme = darkColorScheme(
    primary = DarkAccentBlue,
    onPrimary = Color.White,
    primaryContainer = Color(0xFF003875),
    onPrimaryContainer = Color(0xFFE5F1FF),
    secondary = DarkTextSecondary,
    onSecondary = Color.White,
    secondaryContainer = Color(0xFF2C2C2E),
    onSecondaryContainer = DarkTextPrimary,
    tertiary = ColorWarning,
    onTertiary = Color.White,
    tertiaryContainer = Color(0xFF4D2C00),
    onTertiaryContainer = Color(0xFFFFF3E0),
    background = DarkPageBackground,
    onBackground = DarkTextPrimary,
    surface = DarkCardBackground,
    onSurface = DarkTextPrimary,
    surfaceVariant = DarkPageBackground,
    onSurfaceVariant = DarkTextSecondary,
    outline = DarkHairlineBorder,
    error = ColorDanger,
    onError = Color.White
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

    val colorScheme = if (darkTheme) appleHealthDarkColorScheme else appleHealthLightColorScheme

    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                val statusBarColor = if (darkTheme) 0xFF000000.toInt() else 0xFFF2F2F7.toInt()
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

