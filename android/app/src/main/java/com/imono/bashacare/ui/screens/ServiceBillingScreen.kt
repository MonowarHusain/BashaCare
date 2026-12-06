package com.imono.bashacare.ui.screens

import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.VolumeUp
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
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.model.ServiceBill
import com.imono.bashacare.data.model.getAssignedFlats
import com.imono.bashacare.ui.i18n.Language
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

    val isManagerOrAdmin = activeRole == "admin" || activeRole == "manager"
    val isBn = lang == Language.BN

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
            .statusBarsPadding(),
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
                                KpiStatBox(
                                    modifier = Modifier.weight(1f),
                                    title = if (isBn) "মোট বিলকৃত" else "Total Billed",
                                    value = FormatUtils.formatTaka(totalBilled, lang),
                                    color = MaterialTheme.colorScheme.primary
                                )
                                KpiStatBox(
                                    modifier = Modifier.weight(1f),
                                    title = if (isBn) "মোট সংগৃহীত" else "Collected",
                                    value = FormatUtils.formatTaka(totalCollected, lang),
                                    color = MaterialTheme.colorScheme.secondary
                                )
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                KpiStatBox(
                                    modifier = Modifier.weight(1f),
                                    title = if (isBn) "যাচাই বাকী (TrxID)" else "Verify TrxID",
                                    value = FormatUtils.toLocaleDigits(submittedCount.toString(), lang),
                                    color = MaterialTheme.colorScheme.tertiary
                                )
                                KpiStatBox(
                                    modifier = Modifier.weight(1f),
                                    title = if (isBn) "বকেয়া ফ্ল্যাট" else "Unpaid",
                                    value = FormatUtils.toLocaleDigits(unpaidCount.toString(), lang),
                                    color = MaterialTheme.colorScheme.error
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
                    ServiceBillItemCard(
                        bill = bill,
                        buildingName = buildingName,
                        lang = lang,
                        isManagerOrAdmin = isManagerOrAdmin,
                        isVerifying = verifyingBillId == bill.id,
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
                val bId = bill.buildingId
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
private fun KpiStatBox(
    modifier: Modifier = Modifier,
    title: String,
    value: String,
    color: androidx.compose.ui.graphics.Color
) {
    Surface(
        modifier = modifier,
        color = color.copy(alpha = 0.08f),
        shape = RoundedCornerShape(8.dp),
        border = BorderStroke(1.dp, color.copy(alpha = 0.2f))
    ) {
        Column(modifier = Modifier.padding(10.dp)) {
            Text(
                text = title,
                style = MaterialTheme.typography.labelSmall,
                color = color
            )
            Text(
                text = value,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                color = color
            )
        }
    }
}

@Composable
private fun ServiceBillItemCard(
    bill: ServiceBill,
    buildingName: String,
    lang: Language,
    isManagerOrAdmin: Boolean,
    isVerifying: Boolean,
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

            // Action Buttons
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
                    Icon(Icons.Default.VolumeUp, contentDescription = null, modifier = Modifier.size(16.dp))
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
                    if (bill.status == "unpaid") {
                        Button(
                            onClick = onSubmitTrx,
                            modifier = Modifier
                                .height(56.dp)
                                .weight(1f),
                            shape = RoundedCornerShape(8.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)
                        ) {
                            Text(
                                text = if (isBn) "পরিশোধ / TrxID জমা দিন" else "Pay / Submit TrxID",
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                            )
                        }
                    }
                }

                if (bill.status == "paid") {
                    OutlinedButton(
                        onClick = { ReceiptPdfHelper.printServiceBillReceipt(context, buildingName, bill, lang) },
                        shape = RoundedCornerShape(8.dp)
                    ) {
                        Icon(Icons.Default.Print, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(if (isBn) "প্রিন্ট / PDF" else "Print")
                    }

                    IconButton(
                        onClick = { ReceiptPdfHelper.shareServiceBillReceiptWhatsApp(context, buildingName, bill, lang) }
                    ) {
                        Icon(Icons.Default.Share, contentDescription = "Share WhatsApp", tint = MaterialTheme.colorScheme.primary)
                    }
                }
            }
        }
    }
}

// Leaf-State Bottom Sheet: Generate Monthly Bills
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun GenerateBillsSheet(
    flatsList: List<String>,
    monthKey: String,
    lang: Language,
    onDismiss: () -> Unit,
    onGenerate: (base: Double, wasa: Double, gen: Double, other: Double, vacantDiscount: Double, vacantSet: Set<String>) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val isBn = lang == Language.BN

    var baseStr by remember { mutableStateOf("4500") }
    var wasaStr by remember { mutableStateOf("500") }
    var genStr by remember { mutableStateOf("300") }
    var otherStr by remember { mutableStateOf("200") }
    var vacantDiscountStr by remember { mutableStateOf("40") }

    val vacantFlats = remember { mutableStateOf(setOf<String>()) }

    val baseVal = baseStr.toDoubleOrNull() ?: 0.0
    val wasaVal = wasaStr.toDoubleOrNull() ?: 0.0
    val genVal = genStr.toDoubleOrNull() ?: 0.0
    val otherVal = otherStr.toDoubleOrNull() ?: 0.0
    val discVal = vacantDiscountStr.toDoubleOrNull() ?: 40.0

    val regularTotal = baseVal + wasaVal + genVal + otherVal
    val vacantBase = maxOf(0.0, baseVal * (1.0 - (discVal / 100.0)))
    val vacantTotal = vacantBase + wasaVal + genVal + otherVal

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState
    ) {
        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item(key = "title") {
                Text(
                    text = if (isBn) "মাসিক সার্ভিস চার্জ বিল প্রস্তুতকরণ (${FormatUtils.toLocaleDigits(monthKey, lang)})"
                    else "Generate Monthly Service Bills (${FormatUtils.toLocaleDigits(monthKey, lang)})",
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold)
                )
            }

            item(key = "inputs") {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = baseStr,
                        onValueChange = { baseStr = it },
                        label = { Text(if (isBn) "মূল চার্জ (৳)" else "Base (৳)") },
                        modifier = Modifier.weight(1f),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                    )
                    OutlinedTextField(
                        value = wasaStr,
                        onValueChange = { wasaStr = it },
                        label = { Text(if (isBn) "ওয়াসা বিল (৳)" else "WASA (৳)") },
                        modifier = Modifier.weight(1f),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                    )
                }
            }

            item(key = "inputs_2") {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = genStr,
                        onValueChange = { genStr = it },
                        label = { Text(if (isBn) "জেনারেটর (৳)" else "Generator (৳)") },
                        modifier = Modifier.weight(1f),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                    )
                    OutlinedTextField(
                        value = otherStr,
                        onValueChange = { otherStr = it },
                        label = { Text(if (isBn) "অন্যান্য (৳)" else "Other (৳)") },
                        modifier = Modifier.weight(1f),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                    )
                }
            }

            item(key = "vacant_discount") {
                OutlinedTextField(
                    value = vacantDiscountStr,
                    onValueChange = { vacantDiscountStr = it },
                    label = { Text(if (isBn) "খালি ফ্ল্যাটের মূল চার্জে ছাড় (%)" else "Vacant Flat Discount (%)") },
                    modifier = Modifier.fillMaxWidth(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                )
            }

            item(key = "preview_card") {
                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.4f)),
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Text(
                            text = if (isBn) "সাধারণ ফ্ল্যাট মোট বিল: ${FormatUtils.formatTaka(regularTotal, lang)}"
                            else "Regular Flat Total: ${FormatUtils.formatTaka(regularTotal, lang)}",
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = if (isBn) "খালি ফ্ল্যাট মোট বিল: ${FormatUtils.formatTaka(vacantTotal, lang)}"
                            else "Vacant Flat Total: ${FormatUtils.formatTaka(vacantTotal, lang)}",
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.tertiary
                        )
                    }
                }
            }

            item(key = "vacant_flats_title") {
                Text(
                    text = if (isBn) "খালি (Vacant) ফ্ল্যাট চিহ্নিত করুন:" else "Mark Vacant Flats:",
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold)
                )
            }

            items(flatsList, key = { it }) { fNo ->
                val isVacant = vacantFlats.value.contains(fNo)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            val current = vacantFlats.value.toMutableSet()
                            if (isVacant) current.remove(fNo) else current.add(fNo)
                            vacantFlats.value = current
                        }
                        .padding(vertical = 4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(FormatUtils.toLocaleDigits("Flat $fNo", lang), fontWeight = FontWeight.Medium)
                    Switch(
                        checked = isVacant,
                        onCheckedChange = { checked ->
                            val current = vacantFlats.value.toMutableSet()
                            if (checked) current.add(fNo) else current.remove(fNo)
                            vacantFlats.value = current
                        }
                    )
                }
            }

            item(key = "submit_btn") {
                Spacer(modifier = Modifier.height(8.dp))
                Button(
                    onClick = {
                        onGenerate(baseVal, wasaVal, genVal, otherVal, discVal, vacantFlats.value)
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(56.dp),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text(
                        text = if (isBn) "${FormatUtils.toLocaleDigits(flatsList.size.toString(), lang)} টি ফ্ল্যাটের জন্য বিল তৈরি করুন"
                        else "Generate Bills for ${flatsList.size} Flats",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                    )
                }
            }
        }
    }
}

// Leaf-State Bottom Sheet: Submit TrxID (Resident / Tenant)
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SubmitTrxIdSheet(
    bill: ServiceBill,
    lang: Language,
    onDismiss: () -> Unit,
    onSubmit: (paymentMethod: String, trxId: String) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val isBn = lang == Language.BN

    var selectedMethod by remember { mutableStateOf("bKash") }
    var trxIdInput by remember { mutableStateOf("") }

    val methods = listOf("bKash", "Nagad", "Rocket", "Bank", "Cash")

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(
                text = if (isBn) "সার্ভিস চার্জ TrxID জমা দিন" else "Submit Service Charge TrxID",
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold)
            )

            Card(
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(FormatUtils.toLocaleDigits("Flat ${bill.flatNumber}", lang), fontWeight = FontWeight.Bold)
                        Text(FormatUtils.toLocaleDigits("Month: ${bill.monthKey}", lang), style = MaterialTheme.typography.bodySmall)
                    }
                    Text(
                        text = FormatUtils.formatTaka(bill.totalDue, lang),
                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }

            Text(if (isBn) "পেমেন্ট মাধ্যম নির্বাচন করুন:" else "Select Payment Method:", style = MaterialTheme.typography.labelMedium)

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                methods.forEach { m ->
                    val isSelected = selectedMethod == m
                    FilterChip(
                        selected = isSelected,
                        onClick = { selectedMethod = m },
                        label = { Text(m, fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal) }
                    )
                }
            }

            OutlinedTextField(
                value = trxIdInput,
                onValueChange = { trxIdInput = it.uppercase() },
                label = { Text(if (isBn) "ট্রানজ্যাকশন আইডি (TrxID)" else "Transaction ID (TrxID)") },
                placeholder = { Text("e.g. 9J8A7K2L") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                textStyle = MaterialTheme.typography.bodyLarge.copy(fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold)
            )

            Button(
                onClick = {
                    if (trxIdInput.trim().isNotEmpty()) {
                        onSubmit(selectedMethod, trxIdInput.trim())
                    }
                },
                enabled = trxIdInput.trim().isNotEmpty(),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(
                    text = if (isBn) "যাচাইয়ের জন্য জমা দিন" else "Submit for Verification",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                )
            }
        }
    }
}

// Leaf-State Bottom Sheet: Record Cash Paid (Manager / Admin)
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun RecordCashPaidSheet(
    bill: ServiceBill,
    lang: Language,
    onDismiss: () -> Unit,
    onConfirm: (payerName: String) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val isBn = lang == Language.BN

    var payerNameInput by remember { mutableStateOf("") }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(
                text = if (isBn) "নগদ মূল্য পরিশোধ রসিদ" else "Record Cash Payment",
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold)
            )

            Card(
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.3f))
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Text(
                        text = FormatUtils.toLocaleDigits("Flat ${bill.flatNumber} • ${bill.monthKey}", lang),
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = if (isBn) "মোট সংগৃহীত টাকা: ${FormatUtils.formatTaka(bill.totalDue, lang)}"
                        else "Total Collected: ${FormatUtils.formatTaka(bill.totalDue, lang)}",
                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }

            OutlinedTextField(
                value = payerNameInput,
                onValueChange = { payerNameInput = it },
                label = { Text(if (isBn) "টাকা প্রদানকারীর নাম" else "Payer Name") },
                placeholder = { Text(if (isBn) "যেমন: মোহাম্মদ করিম" else "e.g. Tanvir Ahmed") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true
            )

            Button(
                onClick = { onConfirm(payerNameInput.trim()) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(
                    text = if (isBn) "নগদ জমার রসিদ নিশ্চিত করুন" else "Confirm & Send Receipt",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                )
            }
        }
    }
}
