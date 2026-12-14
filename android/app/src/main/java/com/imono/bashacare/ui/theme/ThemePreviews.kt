package com.imono.bashacare.ui.theme

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CloudUpload
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Organic Expressive v2.0 Design System Preview Showcase Component
 */
@Composable
fun OrganicExpressiveDesignSystemShowcase(
    isBengali: Boolean = false
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = MaterialTheme.colorScheme.background
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Section 1: Header & Typography Showcase
            Text(
                text = if (isBengali) "বাসাকেয়ার ডিজাইন সিস্টেম v২.০" else "BashaCare Organic Expressive v2.0",
                style = if (isBengali) BanglaHeadline else MaterialTheme.typography.displayMedium,
                color = MaterialTheme.colorScheme.onBackground
            )

            Text(
                text = if (isBengali) "সিনিয়র নাগরিকদের জন্য সুবিধাজনক ইন্টারফেস" else "Senior-friendly high contrast native theme",
                style = if (isBengali) BanglaBody else MaterialTheme.typography.bodyLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            // Section 2: Standard Card (20dp) with Service Bill Summary
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outlineVariant),
                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (isBengali) "চলতি মাসের বকেয়া" else "Monthly Service Bill",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Surface(
                            shape = RoundedCornerShape(9999.dp),
                            color = Color(0xFFFFFBEB),
                            border = BorderStroke(1.dp, Color(0xFFB45309))
                        ) {
                            Text(
                                text = if (isBengali) "বকেয়া ৫ দিন" else "DUE IN 5 DAYS",
                                style = MaterialTheme.typography.labelSmall,
                                color = Color(0xFFB45309),
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    Text(
                        text = if (isBengali) "৳ ৪,৫৫০" else "৳ 4,550",
                        style = TabularTakaAmount,
                        color = MaterialTheme.colorScheme.primary
                    )

                    Spacer(modifier = Modifier.height(16.dp))

                    Button(
                        onClick = {},
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(60.dp),
                        shape = RoundedCornerShape(9999.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = BkashBrandColor,
                            contentColor = Color.White
                        )
                    ) {
                        Text(
                            text = if (isBengali) "বিকাশ দিয়ে বিল পরিশোধ করুন" else "Pay Bill via bKash",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }

            // Section 3: Sync & Offline Status Indicator
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = Color(0xFFECFDF5),
                    border = BorderStroke(1.dp, Color(0xFF047857))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.CheckCircle, contentDescription = null, tint = Color(0xFF047857), modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (isBengali) "সংরক্ষিত" else "Saved & Synced",
                            style = MaterialTheme.typography.labelSmall,
                            color = Color(0xFF047857)
                        )
                    }
                }

                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = Color(0xFFFEF3C7),
                    border = BorderStroke(1.dp, Color(0xFF92400E))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.CloudUpload, contentDescription = null, tint = Color(0xFF92400E), modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (isBengali) "অফলাইন সিঙ্ক অপেক্ষা" else "Pending Offline Sync (1)",
                            style = MaterialTheme.typography.labelSmall,
                            color = Color(0xFF92400E)
                        )
                    }
                }
            }
        }
    }
}

// Preview 1: English Light Mode
@Preview(name = "English Light", showBackground = true)
@Composable
fun OrganicExpressiveThemePreview_EnglishLight() {
    BashaCareTheme(darkTheme = false, easyMode = false) {
        OrganicExpressiveDesignSystemShowcase(isBengali = false)
    }
}

// Preview 2: English Dark Mode
@Preview(name = "English Dark", showBackground = true)
@Composable
fun OrganicExpressiveThemePreview_EnglishDark() {
    BashaCareTheme(darkTheme = true, easyMode = false) {
        OrganicExpressiveDesignSystemShowcase(isBengali = false)
    }
}

// Preview 3: Bengali Light Mode
@Preview(name = "Bengali Light", showBackground = true)
@Composable
fun OrganicExpressiveThemePreview_BengaliLight() {
    BashaCareTheme(darkTheme = false, easyMode = false) {
        OrganicExpressiveDesignSystemShowcase(isBengali = true)
    }
}

// Preview 4: Bengali Dark Mode
@Preview(name = "Bengali Dark", showBackground = true)
@Composable
fun OrganicExpressiveThemePreview_BengaliDark() {
    BashaCareTheme(darkTheme = true, easyMode = false) {
        OrganicExpressiveDesignSystemShowcase(isBengali = true)
    }
}

// Preview 5: Easy View Senior Mode (Light)
@Preview(name = "Easy View Senior Light", showBackground = true)
@Composable
fun OrganicExpressiveThemePreview_EasyViewLight() {
    BashaCareTheme(darkTheme = false, easyMode = true) {
        OrganicExpressiveDesignSystemShowcase(isBengali = false)
    }
}

// Preview 6: Easy View Senior Mode (Dark)
@Preview(name = "Easy View Senior Dark", showBackground = true)
@Composable
fun OrganicExpressiveThemePreview_EasyViewDark() {
    BashaCareTheme(darkTheme = true, easyMode = true) {
        OrganicExpressiveDesignSystemShowcase(isBengali = true)
    }
}
