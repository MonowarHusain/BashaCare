package com.imono.bashacare.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.util.PhoneValidation

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LogDieselSheet(
    monthKey: String,
    lang: Language,
    onDismiss: () -> Unit,
    onSubmit: (liters: Double, cost: Double, hrs: Double, vendor: String, notes: String) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val isBn = lang == Language.BN

    var litersStr by remember { mutableStateOf("") }
    var costStr by remember { mutableStateOf("") }
    var hrsStr by remember { mutableStateOf("") }
    var vendorStr by remember { mutableStateOf("") }
    val notesStr by remember { mutableStateOf("") }

    val litersVal = litersStr.toDoubleOrNull() ?: 0.0
    val costVal = costStr.toDoubleOrNull() ?: 0.0
    val hrsVal = hrsStr.toDoubleOrNull() ?: 0.0

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Text(
                text = if (isBn) "ডিজেল রিফিল রেজিস্টার" else "Log Generator Diesel Refill",
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold)
            )

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = litersStr,
                    onValueChange = { litersStr = it },
                    label = { Text(if (isBn) "ডিজেল (লিটার)" else "Liters (L)") },
                    modifier = Modifier.weight(1f),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                )
                OutlinedTextField(
                    value = costStr,
                    onValueChange = { costStr = it },
                    label = { Text(if (isBn) "মোট খরচ (৳)" else "Total Cost (৳)") },
                    modifier = Modifier.weight(1f),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                )
            }

            OutlinedTextField(
                value = hrsStr,
                onValueChange = { hrsStr = it },
                label = { Text(if (isBn) "জেনারেটর আওয়ার-মিটার রিডিং" else "Generator Hour-Meter Reading") },
                modifier = Modifier.fillMaxWidth(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
            )

            OutlinedTextField(
                value = vendorStr,
                onValueChange = { vendorStr = it },
                label = { Text(if (isBn) "পাম্প বা ভেন্ডারের নাম" else "Pump / Vendor Name") },
                modifier = Modifier.fillMaxWidth()
            )

            Button(
                onClick = {
                    if (litersVal > 0 && costVal > 0) {
                        onSubmit(litersVal, costVal, hrsVal, vendorStr.trim(), notesStr.trim())
                    }
                },
                enabled = litersVal > 0 && costVal > 0,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(
                    text = if (isBn) "ডিজেল এন্ট্রি ড্যাশবোর্ডে যোগ করুন" else "Save Diesel Entry",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LogExpenseSheet(
    monthKey: String,
    lang: Language,
    onDismiss: () -> Unit,
    onSubmit: (type: String, title: String, role: String, amount: Double, vendor: String, notes: String) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val isBn = lang == Language.BN

    var selectedType by remember { mutableStateOf("payroll") }
    var titleStr by remember { mutableStateOf("") }
    var roleStr by remember { mutableStateOf("") }
    var amountStr by remember { mutableStateOf("") }
    val vendorStr by remember { mutableStateOf("") }
    val notesStr by remember { mutableStateOf("") }

    val amountVal = amountStr.toDoubleOrNull() ?: 0.0

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Text(
                text = if (isBn) "খরচ রেজিস্টার করুন" else "Log Building Expense",
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold)
            )

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                val types = listOf(
                    "payroll" to if (isBn) "স্টাফ বেতন" else "Salary",
                    "lift_amc" to if (isBn) "লিফট AMC" else "Lift AMC",
                    "utility" to if (isBn) "ইউটিলিটি" else "Utility",
                    "other" to if (isBn) "অন্যান্য" else "Other"
                )
                types.forEach { (tKey, label) ->
                    val isSel = selectedType == tKey
                    FilterChip(
                        selected = isSel,
                        onClick = { selectedType = tKey },
                        label = { Text(label) }
                    )
                }
            }

            OutlinedTextField(
                value = titleStr,
                onValueChange = { titleStr = it },
                label = { Text(if (isBn) "খরচের নাম / বিষয়" else "Expense Title") },
                placeholder = { Text(if (isBn) "যেমন: সিকিউরিটি গার্ড বেতন" else "e.g. Night Guard Salary") },
                modifier = Modifier.fillMaxWidth()
            )

            if (selectedType == "payroll") {
                OutlinedTextField(
                    value = roleStr,
                    onValueChange = { roleStr = it },
                    label = { Text(if (isBn) "স্টাফ পদবী" else "Staff Role") },
                    placeholder = { Text(if (isBn) "যেমন: গার্ড / কেয়ারটেকার" else "e.g. Caretaker") },
                    modifier = Modifier.fillMaxWidth()
                )
            }

            OutlinedTextField(
                value = amountStr,
                onValueChange = { amountStr = it },
                label = { Text(if (isBn) "পরিমাণ (৳)" else "Amount (৳)") },
                modifier = Modifier.fillMaxWidth(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
            )

            Button(
                onClick = {
                    if (titleStr.trim().isNotEmpty() && amountVal > 0) {
                        onSubmit(selectedType, titleStr.trim(), roleStr.trim(), amountVal, vendorStr.trim(), notesStr.trim())
                    }
                },
                enabled = titleStr.trim().isNotEmpty() && amountVal > 0,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(
                    text = if (isBn) "খরচ সংরক্ষণ করুন" else "Save Expense Entry",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddScheduleSheet(
    lang: Language,
    onDismiss: () -> Unit,
    onSubmit: (title: String, category: String, intervalMonths: Int, vendorName: String, vendorPhone: String, notes: String) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val isBn = lang == Language.BN

    var titleStr by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf("Water Tank") }
    var intervalStr by remember { mutableStateOf("6") }
    var vendorNameStr by remember { mutableStateOf("") }
    var vendorPhoneStr by remember { mutableStateOf("") }
    val notesStr by remember { mutableStateOf("") }

    val categories = listOf("Water Tank", "Lift", "Generator", "Fire Extinguisher", "Civil")

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Text(
                text = if (isBn) "নতুন রক্ষণাবেক্ষণ সূচি" else "New Maintenance Schedule",
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold)
            )

            OutlinedTextField(
                value = titleStr,
                onValueChange = { titleStr = it },
                label = { Text(if (isBn) "কাজ বা বিষয়ের নাম" else "Schedule Title") },
                placeholder = { Text(if (isBn) "যেমন: ছাদের ওয়াটার ট্যাংক ওয়াশ" else "e.g. Overhead Tank Cleaning") },
                modifier = Modifier.fillMaxWidth()
            )

            Text(if (isBn) "ক্যাটাগরি:" else "Category:", style = MaterialTheme.typography.labelMedium)
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                items(categories, key = { it }) { cat ->
                    val isSel = selectedCategory == cat
                    FilterChip(
                        selected = isSel,
                        onClick = { selectedCategory = cat },
                        label = { Text(cat) }
                    )
                }
            }

            OutlinedTextField(
                value = intervalStr,
                onValueChange = { intervalStr = it },
                label = { Text(if (isBn) "কতো মাস পর পর? (Interval in Months)" else "Interval (Months)") },
                modifier = Modifier.fillMaxWidth(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
            )

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = vendorNameStr,
                    onValueChange = { vendorNameStr = it },
                    label = { Text(if (isBn) "ভেন্ডারের নাম" else "Vendor Name") },
                    modifier = Modifier.weight(1f)
                )
                OutlinedTextField(
                    value = vendorPhoneStr,
                    onValueChange = { vendorPhoneStr = PhoneValidation.normalizeInput(it) },
                    label = { Text(if (isBn) "ফোন নম্বর" else "Vendor Phone") },
                    placeholder = { Text("017XXXXXXXX") },
                    isError = vendorPhoneStr.isNotEmpty() && !PhoneValidation.isValidBdMobile(vendorPhoneStr),
                    supportingText = {
                        if (vendorPhoneStr.isNotEmpty() && !PhoneValidation.isValidBdMobile(vendorPhoneStr)) {
                            Text(Strings.invalidBdMobile(lang))
                        }
                    },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    modifier = Modifier.weight(1f)
                )
            }

            Button(
                onClick = {
                    val interval = intervalStr.toIntOrNull() ?: 1
                    if (titleStr.trim().isNotEmpty() && PhoneValidation.isValidOptionalBdMobile(vendorPhoneStr)) {
                        val normalizedVendorPhone = if (vendorPhoneStr.isNotBlank()) PhoneValidation.normalizeInput(vendorPhoneStr) else ""
                        onSubmit(titleStr.trim(), selectedCategory, interval, vendorNameStr.trim(), normalizedVendorPhone, notesStr.trim())
                    }
                },
                enabled = titleStr.trim().isNotEmpty() && PhoneValidation.isValidOptionalBdMobile(vendorPhoneStr),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(
                    text = if (isBn) "সূচি সংরক্ষণ করুন" else "Save Schedule",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                )
            }
        }
    }
}
