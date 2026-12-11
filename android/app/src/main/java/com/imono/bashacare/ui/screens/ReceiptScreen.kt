package com.imono.bashacare.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Receipt
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.ui.components.RepairProgressTracker
import com.imono.bashacare.ui.components.SubScreenTopBar
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.util.FormatUtils
import com.imono.bashacare.util.formatTaka
import com.imono.bashacare.util.rememberSpeechHelper
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun ReceiptScreen(
    ticketId: String,
    viewModel: MainViewModel,
    onBackClick: () -> Unit
) {
    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
    val speechHelper = rememberSpeechHelper(lang)
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val tickets by viewModel.buildingTickets.collectAsState()
    val ticket = remember(tickets, ticketId) { tickets.find { it.id == ticketId } }

    val dateFormat = remember { SimpleDateFormat("yyyy-MM-dd, hh:mm a", Locale.getDefault()) }

    if (ticket == null) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator()
        }
        return
    }

    val formattedDateRaw = remember(ticket.completedAt) {
        if (ticket.completedAt != null) dateFormat.format(Date(ticket.completedAt)) else dateFormat.format(Date(ticket.createdAt))
    }
    val formattedDate = remember(formattedDateRaw, lang) {
        FormatUtils.toLocaleDigits(formattedDateRaw, lang)
    }

    fun dialPhone(phoneNumber: String) {
        if (phoneNumber.isNotBlank()) {
            try {
                val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:${phoneNumber.trim()}"))
                context.startActivity(intent)
            } catch (_: Exception) {}
        }
    }

    val speechId = "receipt_${ticket.id}"
    val isSpeaking = speechHelper.currentlySpeakingId == speechId

    fun speakReceipt() {
        val textToSpeak = if (lang == Language.BN) {
            "ফ্ল্যাট ${FormatUtils.toLocaleDigits(ticket.flatId, lang)} এর রসিদ। সমস্যার নাম: ${ticket.title}। মিস্ত্রি: ${ticket.vendorName}। মোট পরিশোধিত বিল: ${FormatUtils.formatTaka(ticket.totalCost, lang)}। বিল চূড়ান্ত করা হয়েছে।"
        } else {
            "Receipt for flat ${ticket.flatId}. Issue: ${ticket.title}. Vendor: ${ticket.vendorName}. Total amount paid: ${FormatUtils.formatTaka(ticket.totalCost, lang)}. Bill is verified and locked."
        }
        speechHelper.speak(speechId, textToSpeak)
    }

    fun shareReceiptText() {
        val isBn = AppLanguageState.currentLanguage == Language.BN
        val partsFormatted = FormatUtils.formatTaka(ticket.partsCost, lang)
        val laborFormatted = FormatUtils.formatTaka(ticket.laborCost, lang)
        val pettyFormatted = FormatUtils.formatTaka(ticket.pettyCashCost, lang)
        val totalFormatted = FormatUtils.formatTaka(ticket.totalCost, lang)
        val flatDigits = FormatUtils.toLocaleDigits(ticket.flatId, lang)

        val receiptText = if (isBn) {
            """
            ===== ${Strings.receiptTitle(Language.BN)} =====
            অ্যাপার্টমেন্ট: ${activeBuilding?.name ?: ""}
            ফ্ল্যাট: $flatDigits
            টিকেট আইডি: ${ticket.id.take(8)}
            সমস্যার নাম: ${ticket.title}
            ক্যাটাগরি: ${ticket.category}
            ভেন্ডার/মিস্ত্রি: ${ticket.vendorName} (${ticket.vendorPhone})
            -------------------------------------
            যন্ত্রাংশ খরচ: $partsFormatted
            মজুরি (Labor): $laborFormatted
            পেটি ক্যাশ খরচ: $pettyFormatted
            -------------------------------------
            মোট পরিশোধিত বিল: $totalFormatted
            অর্থের উৎস: ${ticket.paidFrom}
            যার খরচে: ${ticket.chargedTo}
            তারিখ: $formattedDate
            স্ট্যাটাস: বিল চূড়ান্ত (লক করা)
            =====================================
            বাসাকেয়ার (BashaCare) অ্যাপ থেকে সংগৃহীত।
            """.trimIndent()
        } else {
            """
            ===== ${Strings.receiptTitle(Language.EN)} =====
            Apartment: ${activeBuilding?.name ?: ""}
            Flat: ${ticket.flatId}
            Ticket ID: ${ticket.id.take(8)}
            Issue: ${ticket.title}
            Category: ${ticket.category}
            Vendor/Technician: ${ticket.vendorName} (${ticket.vendorPhone})
            -------------------------------------
            Parts Cost: $partsFormatted
            Labor Cost (Mozuri): $laborFormatted
            Petty Cash Cost: $pettyFormatted
            -------------------------------------
            TOTAL AMOUNT PAID: $totalFormatted
            Paid From: ${ticket.paidFrom}
            Charged To: ${ticket.chargedTo}
            Date: $formattedDate
            Status: Completed & Locked
            =====================================
            Generated via BashaCare Management App.
            """.trimIndent()
        }

        val sendIntent = Intent().apply {
            action = Intent.ACTION_SEND
            putExtra(Intent.EXTRA_TEXT, receiptText)
            type = "text/plain"
        }
        val shareIntent = Intent.createChooser(sendIntent, Strings.shareReceipt())
        try {
            context.startActivity(shareIntent)
        } catch (_: Exception) {}
    }

    Scaffold(
        topBar = {
            SubScreenTopBar(
                title = Strings.receiptTitle(),
                onBackClick = onBackClick
            )
        },
        containerColor = MaterialTheme.colorScheme.background
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(20.dp)
                .verticalScroll(rememberScrollState())
                .imePadding(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Card(
                modifier = Modifier.fillMaxWidth(),
                elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(modifier = Modifier.padding(24.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = Strings.receiptTitle(),
                                style = MaterialTheme.typography.titleLarge,
                                color = PrimaryBlue
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = activeBuilding?.name ?: "Building",
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        }

                        // Speech Read-Aloud Pill Button
                        OutlinedButton(
                            onClick = { speakReceipt() },
                            modifier = Modifier.heightIn(min = 44.dp),
                            shape = RoundedCornerShape(20.dp),
                            border = BorderStroke(1.dp, PrimaryBlue),
                            colors = ButtonDefaults.outlinedButtonColors(
                                containerColor = if (isSpeaking) PrimaryBlue.copy(alpha = 0.12f) else MaterialTheme.colorScheme.surface,
                                contentColor = PrimaryBlue
                            )
                        ) {
                            Icon(
                                imageVector = if (isSpeaking) Icons.Default.Stop else Icons.AutoMirrored.Filled.VolumeUp,
                                contentDescription = "Listen",
                                tint = PrimaryBlue,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = if (isSpeaking) (if (lang == Language.EN) "Stop" else "থামান") else (if (lang == Language.EN) "Listen" else "শুনুন"),
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                color = PrimaryBlue
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(16.dp))

                    // Visual 4-Step Repair Progress Tracker
                    RepairProgressTracker(
                        status = ticket.status,
                        isLocked = ticket.isLocked,
                        isEmergencyOverride = ticket.isEmergencyOverride,
                        lang = lang
                    )

                    Spacer(modifier = Modifier.height(16.dp))
                    HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                    Spacer(modifier = Modifier.height(16.dp))

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(text = if (lang == Language.EN) "Flat Number:" else "ফ্ল্যাট নম্বর:", style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(text = FormatUtils.toLocaleDigits(ticket.flatId, lang), style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                    }

                    Spacer(modifier = Modifier.height(8.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(text = if (lang == Language.EN) "Ticket ID:" else "টিকেট আইডি:", style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(text = FormatUtils.toLocaleDigits(ticket.id.take(8), lang), style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                    }

                    Spacer(modifier = Modifier.height(8.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(text = if (lang == Language.EN) "Issue Title:" else "সমস্যার নাম:", style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(text = ticket.title, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                    }

                    Spacer(modifier = Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(text = if (lang == Language.EN) "Technician/Vendor:" else "মিস্ত্রি/ভেন্ডার:", style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(text = "${ticket.vendorName} (${FormatUtils.toLocaleDigits(ticket.vendorPhone, lang)})", style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurface)
                            if (ticket.vendorPhone.isNotBlank()) {
                                Spacer(modifier = Modifier.width(6.dp))
                                Button(
                                    onClick = { dialPhone(ticket.vendorPhone) },
                                    modifier = Modifier.heightIn(min = 44.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                                ) {
                                    Icon(Icons.Default.Call, contentDescription = null, modifier = Modifier.size(18.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(Strings.callButton())
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(16.dp))
                    HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                    Spacer(modifier = Modifier.height(16.dp))

                    Text(text = Strings.itemizedExpenseBill(), style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                    Spacer(modifier = Modifier.height(8.dp))

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(text = Strings.partsCost(), style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(text = FormatUtils.formatTaka(ticket.partsCost, lang), style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurface)
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(text = Strings.laborCost(), style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(text = FormatUtils.formatTaka(ticket.laborCost, lang), style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurface)
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(text = Strings.pettyCashCost(), style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(text = FormatUtils.formatTaka(ticket.pettyCashCost, lang), style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurface)
                    }

                    Spacer(modifier = Modifier.height(14.dp))
                    HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                    Spacer(modifier = Modifier.height(14.dp))

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(text = Strings.totalCost(), style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.onSurface)
                        Text(
                            text = FormatUtils.formatTaka(ticket.totalCost, lang),
                            style = MaterialTheme.typography.headlineSmall,
                            color = PrimaryBlue
                        )
                    }

                    Spacer(modifier = Modifier.height(16.dp))
                    HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                    Spacer(modifier = Modifier.height(16.dp))

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(text = Strings.paidFrom(), style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(text = ticket.paidFrom, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(text = Strings.chargedTo(), style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(text = ticket.chargedTo, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(text = if (lang == Language.EN) "Date:" else "তারিখ:", style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(text = formattedDate, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurface)
                    }

                    Spacer(modifier = Modifier.height(18.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.CheckCircle, contentDescription = null, tint = PrimaryBlue, modifier = Modifier.size(28.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(text = Strings.billLockedMessage(), style = MaterialTheme.typography.titleSmall, color = PrimaryBlue)
                    }
                }
            }

            Spacer(modifier = Modifier.height(24.dp))

            Button(
                onClick = { shareReceiptText() },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
            ) {
                Icon(Icons.Default.Share, contentDescription = null, modifier = Modifier.size(24.dp), tint = Color.White)
                Spacer(modifier = Modifier.width(8.dp))
                Text(Strings.shareReceipt(), style = MaterialTheme.typography.titleMedium, color = Color.White)
            }
        }
    }
}
