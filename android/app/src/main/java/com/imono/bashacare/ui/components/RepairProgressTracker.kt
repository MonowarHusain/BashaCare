package com.imono.bashacare.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.theme.ColorDanger
import com.imono.bashacare.ui.theme.ColorSuccess
import com.imono.bashacare.ui.theme.ColorWarning

@Composable
fun RepairProgressTracker(
    status: String,
    isLocked: Boolean,
    isEmergencyOverride: Boolean = false,
    lang: Language = AppLanguageState.currentLanguage,
    modifier: Modifier = Modifier
) {
    val stepNames = if (lang == Language.EN) {
        listOf("Reported", "Approved", "Working", "Locked")
    } else {
        listOf("রিপোর্ট", "অনুমোদিত", "চলমান", "লকড")
    }

    val primaryAccent = MaterialTheme.colorScheme.primary

    val (currentStepIndex, captionText, statusColor) = when {
        isLocked || status == "completed" -> Triple(
            3,
            if (lang == Language.EN) "Verified & permanently locked" else "যাচাইকৃত ও স্থায়ীভাবে লক করা",
            ColorSuccess
        )
        status == "awaiting_verification" -> Triple(
            3,
            if (lang == Language.EN) "Ready for 4-digit OTP lock" else "৪-সংখ্যার ওটিপি লকের জন্য প্রস্তুত",
            primaryAccent
        )
        status == "in_progress" -> Triple(
            2,
            if (lang == Language.EN) "Technician working on repair" else "মিস্ত্রি কাজ করছেন",
            primaryAccent
        )
        status == "awaiting_approval" -> Triple(
            1,
            if (lang == Language.EN) "Waiting for owner approval" else "মালিকের অনুমোদনের অপেক্ষায়",
            ColorWarning
        )
        status == "rejected" -> Triple(
            1,
            if (lang == Language.EN) "Rejected request" else "আবেদন নাকচ করা হয়েছে",
            ColorDanger
        )
        else -> { // "open"
            if (isEmergencyOverride) {
                Triple(
                    2,
                    if (lang == Language.EN) "Emergency override — technician assigned" else "জরুরি অবস্থা — কাজ চলমান",
                    ColorWarning
                )
            } else {
                Triple(
                    0,
                    if (lang == Language.EN) "Submitted — waiting for manager" else "জমা হয়েছে — ম্যানেজারের অপেক্ষায়",
                    primaryAccent
                )
            }
        }
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // 4 Horizontal Node Row
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            stepNames.forEachIndexed { index, stepName ->
                val isCompleted = (isLocked || status == "completed") || (index < currentStepIndex && status != "rejected")
                val isCurrent = index == currentStepIndex
                val isRejectedStep = status == "rejected" && index == 1

                val nodeColor = when {
                    isRejectedStep -> ColorDanger
                    isCompleted -> ColorSuccess
                    isCurrent -> statusColor
                    else -> MaterialTheme.colorScheme.outline.copy(alpha = 0.5f)
                }

                // Step Column
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.weight(1f)
                ) {
                    Box(
                        modifier = Modifier
                            .size(24.dp)
                            .background(
                                color = if (isCompleted || isCurrent || isRejectedStep) nodeColor else Color.Transparent,
                                shape = CircleShape
                            )
                            .border(
                                width = 2.dp,
                                color = nodeColor,
                                shape = CircleShape
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        if (isRejectedStep) {
                            Icon(
                                imageVector = Icons.Default.Close,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(14.dp)
                            )
                        } else if (isCompleted) {
                            Icon(
                                imageVector = Icons.Default.Check,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(14.dp)
                            )
                        } else {
                            Text(
                                text = "${index + 1}",
                                style = TextStyle(
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (isCurrent) Color.White else MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(4.dp))

                    Text(
                        text = stepName,
                        style = TextStyle(
                            fontSize = 11.sp,
                            fontWeight = if (isCurrent || isCompleted) FontWeight.Bold else FontWeight.Normal,
                            color = if (isCurrent || isCompleted) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant
                        ),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        textAlign = TextAlign.Center
                    )
                }

                // Connecting Line between nodes
                if (index < stepNames.size - 1) {
                    val isLineActive = (isLocked || status == "completed") || (index < currentStepIndex && status != "rejected")
                    Box(
                        modifier = Modifier
                            .weight(0.8f)
                            .height(2.dp)
                            .padding(bottom = 14.dp)
                            .background(
                                if (isLineActive) ColorSuccess else MaterialTheme.colorScheme.outline.copy(alpha = 0.3f)
                            )
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(6.dp))

        // Bottom Tinted Status Caption Pill
        Surface(
            shape = RoundedCornerShape(9999.dp),
            color = statusColor.copy(alpha = 0.14f),
            border = androidx.compose.foundation.BorderStroke(1.dp, statusColor.copy(alpha = 0.35f)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(
                text = captionText,
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                color = statusColor,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
