package com.imono.bashacare.ui.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.imono.bashacare.data.model.ServiceBill
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.util.DomainMath
import com.imono.bashacare.util.FormatUtils

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GenerateBillsSheet(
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

    val regularTotal = DomainMath.calculateServiceBillTotal(
        baseCharge = baseVal,
        wasaShare = wasaVal,
        generatorShare = genVal,
        otherCharge = otherVal,
        isVacant = false,
        vacantDiscountPercent = discVal
    )
    val vacantTotal = DomainMath.calculateServiceBillTotal(
        baseCharge = baseVal,
        wasaShare = wasaVal,
        generatorShare = genVal,
        otherCharge = otherVal,
        isVacant = true,
        vacantDiscountPercent = discVal
    )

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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SubmitTrxIdSheet(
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RecordCashPaidSheet(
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
