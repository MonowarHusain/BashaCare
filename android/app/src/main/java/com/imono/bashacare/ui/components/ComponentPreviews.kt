package com.imono.bashacare.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.imono.bashacare.ui.theme.BashaCareTheme

/**
 * Developer-Only Organic Expressive Reusable Component Showcase
 */
@Composable
fun OrganicExpressiveComponentGalleryShowcase(
    isBengali: Boolean = false
) {
    var textInput by remember { mutableStateOf("") }
    var chipSelected by remember { mutableStateOf(true) }

    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = MaterialTheme.colorScheme.background
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(20.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(
                text = if (isBengali) "উপাদান গ্যালারি (Component Gallery)" else "Organic Expressive Component Gallery",
                style = MaterialTheme.typography.titleLarge
            )

            // 1. Cards Showcase
            BashaCareCard {
                Text(
                    text = if (isBengali) "স্ট্যান্ডার্ড কার্ড (২০dp)" else "Standard Card (20dp Radius)",
                    style = MaterialTheme.typography.titleMedium
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = if (isBengali) "ওয়ার্ম আইভরি ক্যানভাস ও ১.৫dp বর্ডার" else "Warm Ivory Surface & 1.5dp Outline",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            BashaCareFeatureCard {
                Text(
                    text = if (isBengali) "ফিচার কার্ড (২৪dp)" else "Feature Hero Card (24dp Radius)",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onPrimaryContainer
                )
            }

            // 2. Action Buttons Showcase (60dp / 72dp)
            BashaCarePrimaryButton(
                text = if (isBengali) "প্রাথমিক বোতাম (Primary CTA)" else "Primary Action Button (60dp)",
                onClick = {}
            )

            BashaCareSecondaryButton(
                text = if (isBengali) "সেকেন্ডারি বোতাম (Secondary)" else "Secondary Outlined Button (60dp)",
                onClick = {}
            )

            BashaCareBkashButton(
                amountText = if (isBengali) "৳ ৪,৫৫০" else "৳ 4,550",
                onClick = {},
                isSandbox = true
            )

            BashaCareDestructiveButton(
                text = if (isBengali) "বাতিল করুন (Destructive)" else "Delete Request (Destructive)",
                onClick = {}
            )

            // 3. Action Tiles Showcase
            BashaCareActionTile(
                title = if (isBengali) "সমস্যা জানান" else "Report a Problem",
                subtitle = if (isBengali) "আপনার ফ্ল্যাটের মেরামত আবেদন করুন" else "Log repair requests for your apartment",
                icon = Icons.Default.Build,
                onClick = {}
            )

            // 4. Form Controls Showcase
            BashaCareTextField(
                value = textInput,
                onValueChange = { textInput = it },
                label = if (isBengali) "সমস্যার বিবরণ" else "Problem Description",
                placeholder = if (isBengali) "যেমন: বাথরুমের পাইপ লিক হচ্ছে" else "e.g., Water tap leaking in bathroom"
            )

            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                BashaCareChip(
                    selected = chipSelected,
                    onClick = { chipSelected = !chipSelected },
                    label = if (isBengali) "প্লাম্বিং" else "Plumbing"
                )
                BashaCareChip(
                    selected = !chipSelected,
                    onClick = { chipSelected = !chipSelected },
                    label = if (isBengali) "ইলেকট্রিক্যাল" else "Electrical"
                )
            }

            // 5. Semantic Status Badges
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                BashaCareStatusBadge(
                    label = if (isBengali) "পরিশোধিত" else "Paid",
                    statusType = BashaCareStatusType.VERIFIED,
                    icon = Icons.Default.CheckCircle
                )
                BashaCareStatusBadge(
                    label = if (isBengali) "বকেয়া" else "Pending Due",
                    statusType = BashaCareStatusType.PENDING
                )
                BashaCareStatusBadge(
                    label = if (isBengali) "জরুরি" else "Urgent",
                    statusType = BashaCareStatusType.URGENT
                )
            }

            // 6. Repair Progress Stepper
            RepairProgressTracker(
                status = "in_progress",
                isLocked = false
            )

            // 7. Financial Rows
            BashaCareFinancialRow(
                label = if (isBengali) "সার্ভিস চার্জ" else "Monthly Service Charge",
                amountText = if (isBengali) "৳ ৩,৫০০" else "৳ 3,500"
            )
            BashaCareFinancialRow(
                label = if (isBengali) "সর্বমোট বকেয়া" else "Total Amount Due",
                amountText = if (isBengali) "৳ ৪,৫৫০" else "৳ 4,550",
                isTotal = true
            )

            // 8. Sync & Audio Controls
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                BashaCareSyncStatusPill(pendingSyncCount = 0)
                BashaCareAudioButton(isSpeaking = false, onAudioClick = {})
            }
        }
    }
}

// 8 Preview Showcase Configurations
@Preview(name = "Component Gallery EN Light", showBackground = true)
@Composable
fun Preview_Gallery_EnglishLight() {
    BashaCareTheme(darkTheme = false, easyMode = false) {
        OrganicExpressiveComponentGalleryShowcase(isBengali = false)
    }
}

@Preview(name = "Component Gallery EN Dark", showBackground = true)
@Composable
fun Preview_Gallery_EnglishDark() {
    BashaCareTheme(darkTheme = true, easyMode = false) {
        OrganicExpressiveComponentGalleryShowcase(isBengali = false)
    }
}

@Preview(name = "Component Gallery BN Light", showBackground = true)
@Composable
fun Preview_Gallery_BengaliLight() {
    BashaCareTheme(darkTheme = false, easyMode = false) {
        OrganicExpressiveComponentGalleryShowcase(isBengali = true)
    }
}

@Preview(name = "Component Gallery BN Dark", showBackground = true)
@Composable
fun Preview_Gallery_BengaliDark() {
    BashaCareTheme(darkTheme = true, easyMode = false) {
        OrganicExpressiveComponentGalleryShowcase(isBengali = true)
    }
}

@Preview(name = "Component Gallery Easy Senior Light", showBackground = true)
@Composable
fun Preview_Gallery_EasySeniorLight() {
    BashaCareTheme(darkTheme = false, easyMode = true) {
        OrganicExpressiveComponentGalleryShowcase(isBengali = false)
    }
}

@Preview(name = "Component Gallery Easy Senior Dark", showBackground = true)
@Composable
fun Preview_Gallery_EasySeniorDark() {
    BashaCareTheme(darkTheme = true, easyMode = true) {
        OrganicExpressiveComponentGalleryShowcase(isBengali = true)
    }
}
