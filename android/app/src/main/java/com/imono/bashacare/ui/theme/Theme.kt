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

// Organic Expressive Senior-Friendly High-Contrast Light Color Scheme
private val bashacareLightColorScheme = lightColorScheme(
    primary = OrganicLightPrimary,                   // #144227 Forest Green Primary Action
    onPrimary = OrganicLightOnPrimary,               // #FFFFFF
    primaryContainer = OrganicLightPrimaryContainer, // #2D5A3D Soft Green Container
    onPrimaryContainer = OrganicLightOnPrimaryContainer, // #E8F5EB Primary Text on container
    secondary = OrganicLightSecondary,               // #2E543B Sage Secondary Text / Accent
    onSecondary = OrganicLightOnSecondary,           // #FFFFFF
    secondaryContainer = OrganicLightSecondaryContainer, // #E4EDE5 Soft Sage Container
    onSecondaryContainer = OrganicLightOnSecondaryContainer, // #183623
    tertiary = OrganicLightTertiary,                 // #6E3211 Warm Peach / Brown Accent
    onTertiary = OrganicLightOnTertiary,             // #FFFFFF
    tertiaryContainer = OrganicLightTertiaryContainer, // #FFE4D1 Soft Peach Container
    onTertiaryContainer = OrganicLightOnTertiaryContainer, // #4D2007
    background = OrganicLightBackground,            // #FFF8F0 Warm Ivory Canvas
    onBackground = OrganicLightOnBackground,        // #1E1B16 Primary Text on Canvas
    surface = OrganicLightSurfaceContainerLowest,   // #FFFFFF White Card Surface
    onSurface = OrganicLightOnSurface,              // #1E1B16 Primary Text on Surface
    surfaceVariant = OrganicLightSurfaceVariant,    // #E4EDE5 Surface Variant
    onSurfaceVariant = OrganicLightOnSurfaceVariant, // #3D453E Secondary Text on Surface
    outline = OrganicLightOutline,                   // #6D756D Outline
    outlineVariant = OrganicLightOutlineVariant,     // #C1C9C0 Border Outline Variant
    error = ColorDanger,                             // #B91C1C Urgent / Error
    onError = Color.White,
    errorContainer = RedContainerLight,              // #FFDAD6 Soft Red Container
    onErrorContainer = OnRedContainerLight           // #93000B
)

// Organic Expressive Safe Senior OLED-Safe Dark Color Scheme
private val bashacareDarkColorScheme = darkColorScheme(
    primary = OrganicDarkPrimary,                    // #A1D2AD Soft Mint Primary Action
    onPrimary = OrganicDarkOnPrimary,                // #07381E
    primaryContainer = OrganicDarkPrimaryContainer,  // #244D34 Soft Mint Container
    onPrimaryContainer = OrganicDarkOnPrimaryContainer, // #D6F2DC Primary Text on container
    secondary = OrganicDarkSecondary,                // #B4D6BC Soft Sage Secondary Accent
    onSecondary = OrganicDarkOnSecondary,            // #12301D
    secondaryContainer = OrganicDarkSecondaryContainer, // #24382A
    onSecondaryContainer = OrganicDarkOnSecondaryContainer, // #D3EBDA
    tertiary = OrganicDarkTertiary,                  // #F6C2A1 Soft Peach Accent
    onTertiary = OrganicDarkOnTertiary,              // #4A2007
    tertiaryContainer = OrganicDarkTertiaryContainer, // #4F2B16
    onTertiaryContainer = OrganicDarkOnTertiaryContainer, // #FFE4D1
    background = OrganicDarkBackground,              // #15130E Warm Dark Canvas
    onBackground = OrganicDarkOnBackground,          // #E8E2D9 Primary Text on Canvas
    surface = OrganicDarkSurfaceContainerLowest,     // #100E09 Dark Card Surface
    onSurface = OrganicDarkOnSurface,                // #E8E2D9 Primary Text on Surface
    surfaceVariant = OrganicDarkSurfaceVariant,      // #24382A Surface Variant
    onSurfaceVariant = OrganicDarkOnSurfaceVariant,  // #C7D2C7 Secondary Text on Surface
    outline = OrganicDarkOutline,                     // #8B938B Outline
    outlineVariant = OrganicDarkOutlineVariant,       // #3D453E Border Outline Variant
    error = DarkColorDanger,                          // #FFB4AB Soft Red Error
    onError = Color(0xFF690005),
    errorContainer = RedContainerDark,                // #93000B Dark Red Container
    onErrorContainer = OnRedContainerDark             // #FFDAD6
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
        fontScale = (currentDensity.fontScale * textScaleLevel).coerceAtMost(2.0f)
    )

    val colorScheme = if (darkTheme) bashacareDarkColorScheme else bashacareLightColorScheme
    val customColors = if (darkTheme) DarkBashaCareColors else LightBashaCareColors

    val view = LocalView.current
    if (!view.isInEditMode) {
        LaunchedEffect(darkTheme) {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                val statusBarColor = if (darkTheme) 0xFF15130E.toInt() else 0xFFFFF8F0.toInt()
                window.statusBarColor = statusBarColor
                WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = !darkTheme
            }
        }
    }

    CompositionLocalProvider(
        LocalDensity provides customDensity,
        LocalEasyMode provides easyMode,
        LocalBashaCareColors provides customColors,
        LocalBashaCareSpacing provides BashaCareSpacing(),
        LocalBashaCareShapes provides BashaCareShapes(),
        LocalBashaCareElevation provides BashaCareElevation(),
        LocalBashaCareMotion provides BashaCareMotion(),
        LocalBashaCareAccessibility provides BashaCareAccessibility()
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = Typography,
            shapes = Shapes,
            content = content
        )
    }
}
