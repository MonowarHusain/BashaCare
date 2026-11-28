package com.imono.bashacare.ui.screens

import android.content.Intent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Receipt
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.viewmodel.MainViewModel
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun ReceiptScreen(
    ticketId: String,
    viewModel: MainViewModel
) {
    val context = LocalContext.current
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

    val formattedDate = remember(ticket.completedAt) {
        if (ticket.completedAt != null) dateFormat.format(Date(ticket.completedAt)) else dateFormat.format(Date(ticket.createdAt))
    }

    fun shareReceiptText() {
        val isBn = AppLanguageState.currentLanguage == Language.BN
        val receiptText = if (isBn) {
            """
            ===== ${Strings.receiptTitle(Language.BN)} =====
            অ্যাপার্টমেন্ট: ${activeBuilding?.name ?: ""}
            ফ্ল্যাট: ${ticket.flatId}
            টিকেট আইডি: ${ticket.id}
            সমস্যার নাম: ${ticket.title}
            ক্যাটাগরি: ${ticket.category}
            ভেন্ডার/মিস্ত্রি: ${ticket.vendorName} (${ticket.vendorPhone})
            -------------------------------------
            যন্ত্রাংশ খরচ: ৳ ${ticket.partsCost}
            মজুরি (Labor): ৳ ${ticket.laborCost}
            পেটি ক্যাশ খরচ: ৳ ${ticket.pettyCashCost}
            -------------------------------------
            মোট পরিশোধিত বিল: ৳ ${ticket.totalCost}
            অর্থের উৎস: ${ticket.paidFrom}
            যার খরচে: ${ticket.chargedTo}
            তারিখ: $formattedDate
            স্ট্যাটাস: সম্পন্ন ও সার্টিফাইড (Locked)
            =====================================
            বাসাকেয়ার (BashaCare) অ্যাপ থেকে সংগৃহীত।
            """.trimIndent()
        } else {
            """
            ===== ${Strings.receiptTitle(Language.EN)} =====
            Apartment: ${activeBuilding?.name ?: ""}
            Flat: ${ticket.flatId}
            Ticket ID: ${ticket.id}
            Issue: ${ticket.title}
            Category: ${ticket.category}
            Vendor/Technician: ${ticket.vendorName} (${ticket.vendorPhone})
            -------------------------------------
            Parts Cost: ৳ ${ticket.partsCost}
            Labor Cost (Mozuri): ৳ ${ticket.laborCost}
            Petty Cash Cost: ৳ ${ticket.pettyCashCost}
            -------------------------------------
            TOTAL AMOUNT PAID: ৳ ${ticket.totalCost}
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
        context.startActivity(shareIntent)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(20.dp)
            .verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(modifier = Modifier.height(16.dp))

        Card(
            modifier = Modifier.fillMaxWidth(),
            elevation = CardDefaults.cardElevation(defaultElevation = 6.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.padding(24.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = Strings.receiptTitle(),
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Text(
                            text = activeBuilding?.name ?: "Building",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                    Icon(
                        Icons.Default.Receipt,
                        contentDescription = null,
                        modifier = Modifier.size(40.dp),
                        tint = MaterialTheme.colorScheme.primary
                    )
                }

                Spacer(modifier = Modifier.height(16.dp))
                HorizontalDivider()
                Spacer(modifier = Modifier.height(16.dp))

                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(text = "Flat Number:", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(text = ticket.flatId, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Bold)
                }

                Spacer(modifier = Modifier.height(8.dp))
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(text = "Ticket ID:", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(text = ticket.id.take(8), style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Bold)
                }

                Spacer(modifier = Modifier.height(8.dp))
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(text = "Issue Title:", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(text = ticket.title, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Bold)
                }

                Spacer(modifier = Modifier.height(8.dp))
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(text = "Vendor:", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(text = "${ticket.vendorName} (${ticket.vendorPhone})", style = MaterialTheme.typography.bodyMedium)
                }

                Spacer(modifier = Modifier.height(16.dp))
                HorizontalDivider()
                Spacer(modifier = Modifier.height(16.dp))

                Text(text = "Itemized Expense Breakdown", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                Spacer(modifier = Modifier.height(8.dp))

                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(text = Strings.partsCost())
                    Text(text = "৳ ${ticket.partsCost}")
                }
                Spacer(modifier = Modifier.height(4.dp))
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(text = Strings.laborCost())
                    Text(text = "৳ ${ticket.laborCost}")
                }
                Spacer(modifier = Modifier.height(4.dp))
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(text = Strings.pettyCashCost())
                    Text(text = "৳ ${ticket.pettyCashCost}")
                }

                Spacer(modifier = Modifier.height(12.dp))
                HorizontalDivider()
                Spacer(modifier = Modifier.height(12.dp))

                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(text = Strings.totalCost(), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
                    Text(
                        text = "৳ ${ticket.totalCost}",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.ExtraBold,
                        color = MaterialTheme.colorScheme.primary
                    )
                }

                Spacer(modifier = Modifier.height(16.dp))
                HorizontalDivider()
                Spacer(modifier = Modifier.height(16.dp))

                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(text = Strings.paidFrom(), style = MaterialTheme.typography.bodySmall)
                    Text(text = ticket.paidFrom, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Bold)
                }
                Spacer(modifier = Modifier.height(4.dp))
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(text = Strings.chargedTo(), style = MaterialTheme.typography.bodySmall)
                    Text(text = ticket.chargedTo, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Bold)
                }
                Spacer(modifier = Modifier.height(4.dp))
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(text = "Date:", style = MaterialTheme.typography.bodySmall)
                    Text(text = formattedDate, style = MaterialTheme.typography.bodySmall)
                }

                Spacer(modifier = Modifier.height(16.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.CheckCircle, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(text = "Verified & Paid", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.primary)
                }
            }
        }

        Spacer(modifier = Modifier.height(24.dp))

        Button(
            onClick = { shareReceiptText() },
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
        ) {
            Icon(Icons.Default.Share, contentDescription = null)
            Spacer(modifier = Modifier.width(8.dp))
            Text(Strings.shareReceipt())
        }
    }
}
