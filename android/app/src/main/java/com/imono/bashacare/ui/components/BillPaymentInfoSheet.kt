package com.imono.bashacare.ui.components

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Payment
import androidx.compose.material.icons.filled.Receipt
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.model.Building
import com.imono.bashacare.data.model.ServiceBill
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.theme.ColorSuccess
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.theme.StatusCompletedContainer
import com.imono.bashacare.ui.theme.StatusCompletedText
import com.imono.bashacare.ui.theme.StatusPendingContainer
import com.imono.bashacare.ui.theme.StatusPendingText
import com.imono.bashacare.util.FormatUtils

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BillPaymentInfoSheet(
    bill: ServiceBill?,
    building: Building?,
    flatId: String,
    onDismiss: () -> Unit,
    onPayWithBkash: (() -> Unit)? = null,
    onSubmitTrxId: (() -> Unit)? = null,
    onOpenReceipt: (() -> Unit)? = null,
    isPayingBkash: Boolean = false
) {
    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
    val isBn = lang == Language.BN
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    val isPaid = bill?.status == "verified" || bill?.status == "paid"
    val isPending = bill?.status == "submitted"
    val amount = bill?.totalDue ?: 1500.0

    val paymentNumber = building?.managerPhone?.ifBlank { "01700000000" } ?: "01700000000"

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.Payment,
                        contentDescription = null,
                        tint = PrimaryBlue,
                        modifier = Modifier.size(28.dp)
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Text(
                        text = if (isBn) "বিল ও পেমেন্ট নির্দেশিকা" else "Bill & Payment Options",
                        style = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )
                }

                AssistChip(
                    onClick = {},
                    label = {
                        Text(
                            text = when {
                                isPaid -> if (isBn) "পরিশোধিত" else "Paid"
                                isPending -> if (isBn) "যাচাই অপেক্ষমাণ" else "Submitted"
                                else -> if (isBn) "বকেয়া" else "Unpaid"
                            },
                            style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        )
                    },
                    colors = AssistChipDefaults.assistChipColors(
                        containerColor = if (isPaid) StatusCompletedContainer else StatusPendingContainer,
                        labelColor = if (isPaid) StatusCompletedText else StatusPendingText
                    )
                )
            }

            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

            // Bill Summary
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = if (isBn) "ফ্ল্যাট $flatId • সার্ভিস চার্জ (${bill?.monthKey.orEmpty()})" else "Flat $flatId • Service Charge (${bill?.monthKey.orEmpty()})",
                        style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = FormatUtils.formatTaka(amount, lang),
                        style = TextStyle(fontSize = 28.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurface)
                    )
                }
            }

            if (!isPaid && onPayWithBkash != null) {
                BashaCareBkashButton(
                    amountText = FormatUtils.formatTaka(amount, lang),
                    onClick = {
                        onPayWithBkash()
                    },
                    isLoading = isPayingBkash,
                    isSandbox = true
                )

                Text(
                    text = if (isBn) "স্যান্ডবক্স পেমেন্ট — কোনো বাস্তব অর্থ কাটা যাবে না।" else "Sandbox Payment — No real money will be charged.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            if (!isPaid && onSubmitTrxId != null) {
                Button(
                    onClick = onSubmitTrxId,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 52.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = ColorSuccess)
                ) {
                    Icon(Icons.Default.Edit, contentDescription = null, tint = Color.White, modifier = Modifier.size(20.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (isBn) "ম্যানুয়াল TrxID জমা দিন (নগদ/রকেট/ব্যাংক/ক্যাশ)" else "Submit Manual TrxID (Nagad/Rocket/Bank/Cash)",
                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    )
                }
            }

            if (isPaid && onOpenReceipt != null) {
                Button(
                    onClick = onOpenReceipt,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 52.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = ColorSuccess)
                ) {
                    Icon(Icons.Default.Receipt, contentDescription = null, tint = Color.White, modifier = Modifier.size(20.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (isBn) "যাচাইকৃত পেমেন্ট রসিদ দেখুন" else "View Verified Payment Receipt",
                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    )
                }
            }

            // Payment Instructions
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Info, contentDescription = null, tint = PrimaryBlue, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (isBn) "বিকল্প পেমেন্ট নির্দেশিকা" else "Alternative Payment Instructions",
                            style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                        )
                    }

                    Text(
                        text = if (isBn)
                            "বিকাশ / নগদ পেমেন্ট পাঠান $paymentNumber নম্বরে অথবা কেয়ারটেকার অফিসে সরাসরি জমা দিন।"
                        else
                            "Send bKash / Nagad payment to $paymentNumber or pay directly to the caretaker office.",
                        style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    )
                }
            }

            // Copy Payment Number Button
            Button(
                onClick = {
                    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    clipboard.setPrimaryClip(ClipData.newPlainText("bKash Number", paymentNumber))
                    Toast.makeText(context, if (isBn) "পেমেন্ট নম্বর কপি করা হয়েছে!" else "Payment number copied!", Toast.LENGTH_SHORT).show()
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 52.dp),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
            ) {
                Icon(Icons.Default.ContentCopy, contentDescription = null, tint = Color.White, modifier = Modifier.size(20.dp))
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = if (isBn) "পেমেন্ট নম্বর কপি করুন ($paymentNumber)" else "Copy Payment Number ($paymentNumber)",
                    style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White)
                )
            }

            // Close Button
            OutlinedButton(
                onClick = onDismiss,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 52.dp),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(
                    text = if (isBn) "বন্ধ করুন" else "Close",
                    style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold)
                )
            }
        }
    }
}
