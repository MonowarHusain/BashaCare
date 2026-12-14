package com.imono.bashacare.ui.theme

import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.CornerBasedShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Shapes
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.unit.dp

/**
 * Organic Expressive v2.0 Component Shapes & Geometry Architecture
 */
@Immutable
data class BashaCareShapes(
    val iconContainer: CornerBasedShape = RoundedCornerShape(12.dp),
    val button: CornerBasedShape = RoundedCornerShape(16.dp),
    val cardStandard: CornerBasedShape = RoundedCornerShape(20.dp),
    val cardLarge: CornerBasedShape = RoundedCornerShape(24.dp),
    val chipFull: CornerBasedShape = CircleShape,
    val paymentPill: CornerBasedShape = CircleShape
)

val Shapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),         // Icon Container (12dp)
    medium = RoundedCornerShape(16.dp),        // Standard Button (16dp)
    large = RoundedCornerShape(20.dp),         // Standard Card (20dp)
    extraLarge = RoundedCornerShape(24.dp)     // Large Feature Card (24dp)
)

val LocalBashaCareShapes = staticCompositionLocalOf { BashaCareShapes() }
