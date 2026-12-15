package com.imono.bashacare.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.model.ServiceBill
import com.imono.bashacare.data.model.getAssignedFlats
import com.imono.bashacare.ui.components.GenerateBillsSheet
import com.imono.bashacare.ui.components.RecordCashPaidSheet
import com.imono.bashacare.ui.components.SubmitTrxIdSheet
import com.imono.bashacare.ui.components.UtilitarianKpiStatBox
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.util.FormatUtils
import com.imono.bashacare.util.ReceiptPdfHelper
import com.imono.bashacare.util.rememberSpeechHelper
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ServiceBillingScreen(
    viewModel: MainViewModel,
    lang: Language,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    val speechHelper = rememberSpeechHelper(lang)

    val userDoc by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val activeRole by viewModel.activeRole.collectAsState()
    val serviceBills by viewModel.serviceBills.collectAsState()

    val buildingId = activeBuilding?.buildingId ?: ""
    val buildingName = activeBuilding?.name ?: "BashaCare Building"

    // Default months list (current and past 5 months)
    val monthKeys = remember {
        val list = mutableListOf<String>()
        val cal = Calendar.getInstance()
        val sdf = SimpleDateFormat("yyyy-MM", Locale.US)
        for (i in 0..5) {
            list.add(sdf.format(cal.time))
            cal.add(Calendar.MONTH, -1)
        }
        list
    }

    var selectedMonth by remember { mutableStateOf(monthKeys.firstOrNull() ?: "2026-12") }
    var selectedStatusFilter by remember { mutableStateOf("all") } // "all", "submitted", "unpaid", "paid"
    var selectedFlatFilter by remember { mutableStateOf<String?>(null) }

    var showGenerateSheet by remember { mutableStateOf(false) }
    var billToSubmitTrx by remember { mutableStateOf<ServiceBill?>(null) }
    var billToVerifyCash by remember { mutableStateOf<ServiceBill?>(null) }
    var verifyingBillId by remember { mutableStateOf<String?>(null) }
    var payingBkashBillId by remember { mutableStateOf<String?>(null) }

    val isManagerOrAdmin = activeRole == "admin" || activeRole == "manager"
    val assignedFlatsUpper = remember(userDoc, buildingId) {
        getAssignedFlats(userDoc?.memberships?.get(buildingId)).map { it.trim().uppercase() }.toSet()
    }
    val isBn = lang == Language.BN

    val lifecycleOwner = androidx.lifecycle.compose.LocalLifecycleOwner.current
    androidx.compose.runtime.DisposableEffect(lifecycleOwner) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_RESUME) {
                val activeBillId = payingBkashBillId
                if (!activeBillId.isNullOrBlank()) {
                    viewModel.verifyBillPayment(billId = activeBillId) { success, err ->
                        payingBkashBillId = null
                        if (success) {
                            Toast.makeText(context, if (isBn) "বিকাশ পেমেন্ট যাচাইকৃত ও সফল হয়েছে!" else "bKash payment verified & settled!", Toast.LENGTH_LONG).show()
                        } else {
                            Toast.makeText(context, if (isBn) "পেমেন্ট নিশ্চিত হয়নি: ${err.orEmpty()}" else "Payment pending/unverified: ${err.orEmpty()}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    // Filter bills for selected month
    val monthBills = remember(serviceBills, selectedMonth) {
        serviceBills.filter { it.monthKey == selectedMonth }
    }

    // Role-safe list filtering
    val displayBills = remember(monthBills, selectedStatusFilter, selectedFlatFilter, isManagerOrAdmin, userDoc, buildingId) {
        var filtered = monthBills
        if (!isManagerOrAdmin) {
            val membership = userDoc?.memberships?.get(buildingId)
            val assigned = getAssignedFlats(membership).map { it.uppercase() }
            filtered = filtered.filter { it.flatNumber.uppercase() in assigned }
            if (selectedFlatFilter != null) {
                filtered = filtered.filter { it.flatNumber.equals(selectedFlatFilter, ignoreCase = true) }
            }
        } else {
            if (selectedStatusFilter != "all") {
                filtered = filtered.filter { it.status == selectedStatusFilter }
            }
        }
        filtered.sortedBy { it.flatNumber }
    }

    // Calculations for Month KPI
    val totalBilled = monthBills.sumOf { it.totalDue }
    val totalCollected = monthBills.filter { it.status == "paid" }.sumOf { it.totalDue }
    val submittedCount = monthBills.count { it.status == "submitted" }
    val unpaidCount = monthBills.count { it.status == "unpaid" }

    Surface(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding(),
        color = MaterialTheme.colorScheme.background
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Header
            item(key = "header") {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    color = MaterialTheme.colorScheme.surface,
                    tonalElevation = 1.dp
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 8.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        IconButton(onClick = onBack) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = if (isBn) "ফিরে যান" else "Back"
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (isBn) "সার্ভিস চার্জ ও বিলিং" else "Service Charge Billing",
                                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = buildingName,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }

            // Month Filter Chips Strip
            item(key = "month_strip") {
                Column(modifier = Modifier.padding(horizontal = 16.dp)) {
                    Text(
                        text = if (isBn) "বিলিং মাস নির্বাচন করুন:" else "Select Billing Month:",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(bottom = 6.dp)
                    )
                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(monthKeys, key = { it }) { mKey ->
                            val isSelected = mKey == selectedMonth
                            FilterChip(
                                selected = isSelected,
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    selectedMonth = mKey
                                },
                                label = {
                                    Text(
                                        text = FormatUtils.toLocaleDigits(mKey, lang),
                                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal
                                    )
                                },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                                    selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer
                                )
                            )
                        }
                    }
                }
            }

            // Admin / Manager Summary KPI Card & Actions
            if (isManagerOrAdmin) {
                item(key = "admin_kpi") {
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp),
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Text(
                                text = if (isBn) "মাসিক হিসাব সারসংক্ষেপ (${FormatUtils.toLocaleDigits(selectedMonth, lang)})"
                                else "Monthly Summary (${FormatUtils.toLocaleDigits(selectedMonth, lang)})",
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Spacer(modifier = Modifier.height(12.dp))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                UtilitarianKpiStatBox(
                                    modifier = Modifier.weight(1f),
                                    label = if (isBn) "মোট বিলকৃত" else "Total Billed",
                                    value = FormatUtils.formatTaka(totalBilled, lang),
                                    valueColor = MaterialTheme.colorScheme.primary
                                )
                                UtilitarianKpiStatBox(
                                    modifier = Modifier.weight(1f),
                                    label = if (isBn) "মোট সংগৃহীত" else "Collected",
                                    value = FormatUtils.formatTaka(totalCollected, lang),
                                    valueColor = MaterialTheme.colorScheme.secondary
                                )
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                UtilitarianKpiStatBox(
                                    modifier = Modifier.weight(1f),
                                    label = if (isBn) "যাচাই বাকী (TrxID)" else "Verify TrxID",
                                    value = FormatUtils.toLocaleDigits(submittedCount.toString(), lang),
                                    valueColor = MaterialTheme.colorScheme.tertiary
                                )
                                UtilitarianKpiStatBox(
                                    modifier = Modifier.weight(1f),
                                    label = if (isBn) "বকেয়া ফ্ল্যাট" else "Unpaid",
                                    value = FormatUtils.toLocaleDigits(unpaidCount.toString(), lang),
                                    valueColor = MaterialTheme.colorScheme.error
                                )
                            }

                            Spacer(modifier = Modifier.height(16.dp))

                            // 56.dp Generate Monthly Bills Button
                            Button(
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    showGenerateSheet = true
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(56.dp),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)
                            ) {
                                Icon(Icons.Default.Add, contentDescription = null)
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = if (isBn) "+ মাসিক সার্ভিস চার্জ বিল তৈরি করুন" else "+ Generate Monthly Bills",
                                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                                )
                            }
                        }
                    }
                }

                // Status Filter Pills
                item(key = "status_filters") {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        val filters = listOf(
                            "all" to if (isBn) "সব (${FormatUtils.toLocaleDigits(monthBills.size.toString(), lang)})" else "All (${monthBills.size})",
                            "submitted" to if (isBn) "যাচাই করুন (${FormatUtils.toLocaleDigits(submittedCount.toString(), lang)})" else "Verify (${submittedCount})",
                            "unpaid" to if (isBn) "বকেয়া (${FormatUtils.toLocaleDigits(unpaidCount.toString(), lang)})" else "Unpaid (${unpaidCount})",
                            "paid" to if (isBn) "পরিশোধিত" else "Paid"
                        )
                        filters.forEach { (key, label) ->
                            val isSelected = selectedStatusFilter == key
                            FilterChip(
                                selected = isSelected,
                                onClick = { selectedStatusFilter = key },
                                label = { Text(label, fontSize = 12.sp) }
                            )
                        }
                    }
                }
            } else {
                // Resident / Tenant Assigned Flat Filter Chip Row (if multi-flat)
                val membership = userDoc?.memberships?.get(buildingId)
                val assignedFlats = getAssignedFlats(membership)
                if (assignedFlats.size > 1) {
                    item(key = "flat_filters") {
                        LazyRow(
                            modifier = Modifier.padding(horizontal = 16.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            item {
                                FilterChip(
                                    selected = selectedFlatFilter == null,
                                    onClick = { selectedFlatFilter = null },
                                    label = { Text(if (isBn) "সব ফ্ল্যাট" else "All Flats") }
                                )
                            }
                            items(assignedFlats, key = { it }) { fNo ->
                                FilterChip(
                                    selected = selectedFlatFilter == fNo,
                                    onClick = { selectedFlatFilter = fNo },
                                    label = { Text(FormatUtils.toLocaleDigits("Flat $fNo", lang)) }
                                )
                            }
                        }
                    }
                }
            }

            // Bills List
            if (displayBills.isEmpty()) {
                item(key = "empty_bills") {
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(32.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Column(
                            modifier = Modifier.padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = if (isBn) "এই মাসের কোনো সার্ভিস চার্জ বিল পাওয়া যায়নি।" else "No service charge bills found for this month.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            } else {
                items(displayBills, key = { it.id }) { bill ->
                    val showBkashButton = bill.status != "paid" &&
                        (!isManagerOrAdmin || bill.flatNumber.trim().uppercase() in assignedFlatsUpper)
                    ServiceBillItemCard(
                        bill = bill,
                        buildingName = buildingName,
                        lang = lang,
                        isManagerOrAdmin = isManagerOrAdmin,
                        isVerifying = verifyingBillId == bill.id,
                        showBkashPayButton = showBkashButton,
                        isPayingBkash = payingBkashBillId == bill.id,
                        onPayWithBkash = {
                            if (payingBkashBillId == null) {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                payingBkashBillId = bill.id
                                viewModel.payBillWithBkash(
                                    billId = bill.id,
                                    onError = { err ->
                                        payingBkashBillId = null
                                        Toast.makeText(context, err, Toast.LENGTH_LONG).show()
                                    },
                                    onCheckoutUrlReady = { checkoutUrl ->
                                        try {
                                            val customTabsIntent = androidx.browser.customtabs.CustomTabsIntent.Builder().build()
                                            customTabsIntent.launchUrl(context, Uri.parse(checkoutUrl))
                                        } catch (_: Exception) {
                                            try {
                                                val browserIntent = Intent(Intent.ACTION_VIEW, Uri.parse(checkoutUrl))
                                                context.startActivity(browserIntent)
                                            } catch (e: Exception) {
                                                payingBkashBillId = null
                                                Toast.makeText(
                                                    context,
                                                    e.localizedMessage ?: "No web browser available to open bKash checkout.",
                                                    Toast.LENGTH_LONG
                                                ).show()
                                            }
                                        }
                                    }
                                )
                            }
                        },
                        onVerifySubmit = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            verifyingBillId = bill.id
                            viewModel.verifyBillPayment(bill.id) { success, err ->
                                verifyingBillId = null
                                if (success) {
                                    Toast.makeText(context, if (isBn) "বিল যাচাই সম্পন্ন ও ইমেইল রসিদ পাঠানো হয়েছে!" else "Bill verified & receipt email sent!", Toast.LENGTH_LONG).show()
                                } else {
                                    Toast.makeText(context, err ?: "Verification failed", Toast.LENGTH_LONG).show()
                                }
                            }
                        },
                        onRecordCash = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            billToVerifyCash = bill
                        },
                        onSubmitTrx = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            billToSubmitTrx = bill
                        },
                        onListen = {
                            val speechText = if (isBn) {
                                "ফ্ল্যাট ${FormatUtils.toLocaleDigits(bill.flatNumber, lang)}, বিল মাস ${FormatUtils.toLocaleDigits(bill.monthKey, lang)}। মূল চার্জ ${FormatUtils.formatTaka(bill.baseCharge, lang)}, ওয়াসা ${FormatUtils.formatTaka(bill.wasaShare, lang)}, জেনারেটর ${FormatUtils.formatTaka(bill.generatorShare, lang)}। সর্বমোট বিল ${FormatUtils.formatTaka(bill.totalDue, lang)}। স্ট্যাটাস: ${if (bill.status == "paid") "পরিশোধিত" else if (bill.status == "submitted") "যাচাইয়ের জন্য জমা দেওয়া হয়েছে" else "বকেয়া"}"
                            } else {
                                "Flat ${bill.flatNumber}, month ${bill.monthKey}. Base charge ${FormatUtils.formatTaka(bill.baseCharge, lang)}, WASA ${FormatUtils.formatTaka(bill.wasaShare, lang)}, generator ${FormatUtils.formatTaka(bill.generatorShare, lang)}. Total due ${FormatUtils.formatTaka(bill.totalDue, lang)}. Status: ${bill.status}."
                            }
                            speechHelper.speak(bill.id, speechText)
                        }
                    )
                }
            }

            item(key = "bottom_space") {
                Spacer(modifier = Modifier.height(32.dp))
            }
        }
    }

    // Sheet 1: Generate Monthly Bills Sheet (Admin / Manager)
    if (showGenerateSheet) {
        val flatsList = remember(userDoc, buildingId) {
            val allFlats = mutableListOf<String>()
            userDoc?.memberships?.values?.filter { it.buildingId == buildingId && it.status == "approved" }?.forEach { m ->
                allFlats.addAll(getAssignedFlats(m))
            }
            allFlats.map { it.uppercase() }.distinct().sorted()
        }

        GenerateBillsSheet(
            flatsList = flatsList.ifEmpty { listOf("1A", "1B", "2A", "2B", "3A", "3B", "4A", "4B", "5A", "5B") },
            monthKey = selectedMonth,
            lang = lang,
            onDismiss = { showGenerateSheet = false },
            onGenerate = { base, wasa, gen, other, vacantDisc, vacantSet ->
                viewModel.generateMonthlyBills(
                    monthKey = selectedMonth,
                    baseCharge = base,
                    wasaShare = wasa,
                    generatorShare = gen,
                    otherCharge = other,
                    vacantDiscountPercent = vacantDisc,
                    flatsWithVacancy = vacantSet,
                    flatsList = flatsList.ifEmpty { listOf("1A", "1B", "2A", "2B", "3A", "3B", "4A", "4B", "5A", "5B") }
                ) { success, err ->
                    showGenerateSheet = false
                    if (success) {
                        Toast.makeText(context, if (isBn) "মাসিক সার্ভিস চার্জ সফলভাবে তৈরি করা হয়েছে!" else "Monthly bills generated successfully!", Toast.LENGTH_SHORT).show()
                    } else {
                        Toast.makeText(context, err ?: "Failed to generate bills", Toast.LENGTH_LONG).show()
                    }
                }
            }
        )
    }

    // Sheet 2: Submit TrxID Sheet (Resident / Tenant / Owner)
    billToSubmitTrx?.let { bill ->
        SubmitTrxIdSheet(
            bill = bill,
            lang = lang,
            onDismiss = { billToSubmitTrx = null },
            onSubmit = { method, trx ->
                viewModel.submitBillTrxId(bill.id, method, trx) { success, err ->
                    billToSubmitTrx = null
                    if (success) {
                        Toast.makeText(context, if (isBn) "TrxID জমা দেওয়া হয়েছে। ম্যানেজারের যাচাইয়ের অপেক্ষায় রয়েছে।" else "TrxID submitted! Waiting for manager verification.", Toast.LENGTH_LONG).show()
                    } else {
                        Toast.makeText(context, err ?: "Submission failed", Toast.LENGTH_LONG).show()
                    }
                }
            }
        )
    }

    // Sheet 3: Record Cash Paid Sheet (Manager / Admin)
    billToVerifyCash?.let { bill ->
        RecordCashPaidSheet(
            bill = bill,
            lang = lang,
            onDismiss = { billToVerifyCash = null },
            onConfirm = { payerName ->
                viewModel.verifyBillPayment(
                    billId = bill.id,
                    paymentMethod = "Cash",
                    trxId = "CASH-${System.currentTimeMillis().toString().takeLast(6)}",
                    payerName = payerName
                ) { success, err ->
                    billToVerifyCash = null
                    if (success) {
                        Toast.makeText(context, if (isBn) "নগদ বিল পরিশোধ রসিদসহ নিশ্চিত করা হয়েছে!" else "Cash payment verified & receipt emailed!", Toast.LENGTH_LONG).show()
                    } else {
                        Toast.makeText(context, err ?: "Failed to record cash payment", Toast.LENGTH_LONG).show()
                    }
                }
            }
        )
    }
}

@Composable
private fun ServiceBillItemCard(
    bill: ServiceBill,
    buildingName: String,
    lang: Language,
    isManagerOrAdmin: Boolean,
    isVerifying: Boolean,
    showBkashPayButton: Boolean,
    isPayingBkash: Boolean,
    onPayWithBkash: () -> Unit,
    onVerifySubmit: () -> Unit,
    onRecordCash: () -> Unit,
    onSubmitTrx: () -> Unit,
    onListen: () -> Unit
) {
    val context = LocalContext.current
    val isBn = lang == Language.BN

    val statusColor = when (bill.status) {
        "paid" -> MaterialTheme.colorScheme.primary
        "submitted" -> MaterialTheme.colorScheme.tertiary
        else -> MaterialTheme.colorScheme.error
    }

    val statusText = when (bill.status) {
        "paid" -> if (isBn) "পরিশোধিত ও যাচাইকৃত" else "Verified & Paid"
        "submitted" -> if (isBn) "যাচাইয়ের অপেক্ষায় (TrxID)" else "TrxID Submitted"
        else -> if (isBn) "বকেয়া বিল" else "Unpaid Bill"
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Surface(
                        color = MaterialTheme.colorScheme.primaryContainer,
                        shape = RoundedCornerShape(6.dp)
                    ) {
                        Text(
                            text = FormatUtils.toLocaleDigits("Flat ${bill.flatNumber}", lang),
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                            style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                            color = MaterialTheme.colorScheme.onPrimaryContainer
                        )
                    }

                    if (bill.isVacant) {
                        Spacer(modifier = Modifier.width(6.dp))
                        Surface(
                            color = MaterialTheme.colorScheme.tertiaryContainer,
                            shape = RoundedCornerShape(6.dp)
                        ) {
                            Text(
                                text = if (isBn) "খালি (${bill.vacantDiscountPercent.toInt()}% ছাড়)" else "Vacant",
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onTertiaryContainer
                            )
                        }
                    }
                }

                Surface(
                    color = statusColor.copy(alpha = 0.12f),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Text(
                        text = statusText,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                        color = statusColor
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Bill Breakdown Summary
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Bottom
            ) {
                Column {
                    Text(
                        text = if (isBn) "মূল: ${FormatUtils.formatTaka(bill.baseCharge, lang)} | ওয়াসা: ${FormatUtils.formatTaka(bill.wasaShare, lang)}"
                        else "Base: ${FormatUtils.formatTaka(bill.baseCharge, lang)} | WASA: ${FormatUtils.formatTaka(bill.wasaShare, lang)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = if (isBn) "জেনারেটর: ${FormatUtils.formatTaka(bill.generatorShare, lang)} | অন্যান্য: ${FormatUtils.formatTaka(bill.otherCharge, lang)}"
                        else "Gen: ${FormatUtils.formatTaka(bill.generatorShare, lang)} | Other: ${FormatUtils.formatTaka(bill.otherCharge, lang)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                Text(
                    text = FormatUtils.formatTaka(bill.totalDue, lang),
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.ExtraBold),
                    color = MaterialTheme.colorScheme.onSurface
                )
            }

            // Payment method & TrxID details
            if (bill.trxId.isNotEmpty() || bill.paymentMethod.isNotEmpty()) {
                Spacer(modifier = Modifier.height(8.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f), RoundedCornerShape(6.dp))
                        .padding(8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "${bill.paymentMethod.ifEmpty { "bKash" }} TrxID: ",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = bill.trxId.ifEmpty { "N/A" },
                        style = MaterialTheme.typography.labelMedium.copy(fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
            }

            if (bill.paidByName.isNotEmpty()) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = if (isBn) "জমা দিয়েছেন: ${bill.paidByName}" else "Paid by: ${bill.paidByName}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            if (showBkashPayButton && bill.status != "paid") {
                Button(
                    onClick = onPayWithBkash,
                    enabled = !isPayingBkash,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(56.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color(0xFFE2136E),
                        contentColor = Color.White
                    )
                ) {
                    if (isPayingBkash) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(20.dp),
                            color = Color.White,
                            strokeWidth = 2.dp
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                    }
                    Text(
                        text = Strings.payWithBkashTest(lang),
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                    )
                }
                Spacer(modifier = Modifier.height(8.dp))
            }

            // Action Buttons
            val docScope = rememberCoroutineScope()
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                // Listen Button
                OutlinedButton(
                    onClick = onListen,
                    shape = RoundedCornerShape(8.dp),
                    contentPadding = ButtonDefaults.ContentPadding
                ) {
                    Icon(Icons.AutoMirrored.Filled.VolumeUp, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(if (isBn) "🔊 শুনুন" else "🔊 Listen", fontSize = 12.sp)
                }

                Spacer(modifier = Modifier.weight(1f))

                if (isManagerOrAdmin) {
                    if (bill.status == "submitted") {
                        Button(
                            onClick = onVerifySubmit,
                            enabled = !isVerifying,
                            modifier = Modifier.height(48.dp),
                            shape = RoundedCornerShape(8.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)
                        ) {
                            if (isVerifying) {
                                CircularProgressIndicator(modifier = Modifier.size(18.dp), color = MaterialTheme.colorScheme.onPrimary, strokeWidth = 2.dp)
                            } else {
                                Icon(Icons.Default.CheckCircle, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(if (isBn) "যাচাই করুন" else "Verify")
                            }
                        }
                    } else if (bill.status == "unpaid") {
                        OutlinedButton(
                            onClick = onRecordCash,
                            modifier = Modifier.height(48.dp),
                            shape = RoundedCornerShape(8.dp)
                        ) {
                            Text(if (isBn) "নগদ জমার রসিদ" else "Record Cash")
                        }
                    }
                } else {
                    if (bill.status != "paid") {
                        Button(
                            onClick = onSubmitTrx,
                            modifier = Modifier
                                .height(56.dp)
                                .weight(1f),
                            shape = RoundedCornerShape(8.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)
                        ) {
                            Text(
                                text = if (bill.status == "submitted") {
                                    if (isBn) "TrxID আপডেট করুন" else "Update TrxID"
                                } else {
                                    Strings.submitTrxIdCta(lang)
                                },
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            // Shared PDF Actions (Authoritative service_bill + paid/verified payment_receipt)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedButton(
                    onClick = {
                        com.imono.bashacare.util.PdfService.executeDocumentAction(
                            context = context,
                            scope = docScope,
                            action = com.imono.bashacare.util.PdfService.Action.PREVIEW,
                            type = "service_bill",
                            buildingId = bill.buildingId,
                            lang = lang,
                            billId = bill.id,
                            fallbackLocalPrint = null
                        )
                    },
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Icon(Icons.Default.Description, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(if (isBn) "বিল PDF" else "Bill PDF")
                }

                if (bill.status == "paid" || bill.status == "verified") {
                    OutlinedButton(
                        onClick = {
                            com.imono.bashacare.util.PdfService.executeDocumentAction(
                                context = context,
                                scope = docScope,
                                action = com.imono.bashacare.util.PdfService.Action.PRINT,
                                type = "payment_receipt",
                                buildingId = bill.buildingId,
                                lang = lang,
                                billId = bill.id,
                                fallbackLocalPrint = { ReceiptPdfHelper.printServiceBillReceipt(context, buildingName, bill, lang) }
                            )
                        },
                        shape = RoundedCornerShape(8.dp)
                    ) {
                        Icon(Icons.Default.Print, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(if (isBn) "রসিদ PDF" else "Receipt")
                    }

                    IconButton(
                        onClick = {
                            com.imono.bashacare.util.PdfService.executeDocumentAction(
                                context = context,
                                scope = docScope,
                                action = com.imono.bashacare.util.PdfService.Action.SHARE,
                                type = "payment_receipt",
                                buildingId = bill.buildingId,
                                lang = lang,
                                billId = bill.id,
                                fallbackLocalPrint = { ReceiptPdfHelper.shareServiceBillReceiptWhatsApp(context, buildingName, bill, lang) }
                            )
                        }
                    ) {
                        Icon(Icons.Default.Share, contentDescription = "Share WhatsApp", tint = MaterialTheme.colorScheme.primary)
                    }
                }
            }
        }
    }
}
