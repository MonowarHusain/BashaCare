package com.imono.bashacare.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.LocalGasStation
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SecondaryTabRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.model.BuildingExpense
import com.imono.bashacare.data.model.MaintenanceSchedule
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.util.FormatUtils
import com.imono.bashacare.util.rememberSpeechHelper
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OperationsScreen(
    viewModel: MainViewModel,
    lang: Language,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val haptic = LocalHapticFeedback.current
    val speechHelper = rememberSpeechHelper(lang)

    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val activeRole by viewModel.activeRole.collectAsState()
    val buildingExpenses by viewModel.buildingExpenses.collectAsState()
    val maintenanceSchedules by viewModel.maintenanceSchedules.collectAsState()

    val buildingName = activeBuilding?.name ?: "BashaCare Building"
    val isBn = lang == Language.BN
    val isTenant = activeRole == "tenant"
    val isManagerOrAdmin = activeRole == "admin" || activeRole == "manager"

    // Default months list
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

    // Segmented Tab State: 0 -> Diesel, 1 -> Payroll, 2 -> Schedules
    var selectedTab by remember(isTenant) { mutableIntStateOf(if (isTenant) 2 else 0) }

    var showLogDieselSheet by remember { mutableStateOf(false) }
    var showLogExpenseSheet by remember { mutableStateOf(false) }
    var showAddScheduleSheet by remember { mutableStateOf(false) }
    var scheduleToConfirmNotice by remember { mutableStateOf<MaintenanceSchedule?>(null) }
    var scheduleToConfirmComplete by remember { mutableStateOf<MaintenanceSchedule?>(null) }
    var showCopyPayrollDialog by remember { mutableStateOf(false) }

    val dieselExpenses = remember(buildingExpenses) {
        buildingExpenses.filter { it.type == "diesel" }.sortedByDescending { it.date }
    }

    val monthExpenses = remember(buildingExpenses, selectedMonth) {
        buildingExpenses.filter { it.monthKey == selectedMonth && it.type != "diesel" }
    }

    val schedulesList = remember(maintenanceSchedules) {
        if (maintenanceSchedules.isEmpty()) {
            listOf(
                MaintenanceSchedule(id = "default_water_tank", title = "Water Tank Cleaning & Chlorination", category = "Water Tank", intervalMonths = 6, nextDueAt = System.currentTimeMillis() + (10L * 24 * 3600 * 1000)),
                MaintenanceSchedule(id = "default_lift", title = "Monthly Lift AMC Servicing", category = "Lift", intervalMonths = 1, nextDueAt = System.currentTimeMillis() + (4L * 24 * 3600 * 1000)),
                MaintenanceSchedule(id = "default_gen", title = "Generator Engine Oil & Filter Change", category = "Generator", intervalMonths = 3, nextDueAt = System.currentTimeMillis() + (25L * 24 * 3600 * 1000)),
                MaintenanceSchedule(id = "default_fire", title = "Fire Extinguisher Pressure Inspection", category = "Fire Extinguisher", intervalMonths = 12, nextDueAt = System.currentTimeMillis() - (2L * 24 * 3600 * 1000))
            )
        } else {
            maintenanceSchedules.sortedBy { it.nextDueAt }
        }
    }

    Surface(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding(),
        color = MaterialTheme.colorScheme.background
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Top Bar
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
                            text = if (isBn) "ভবন পরিচালনা ও খরচ" else "Building Operations",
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

            // Segmented Top Tabs
            if (!isTenant) {
                SecondaryTabRow(
                    selectedTabIndex = selectedTab,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Tab(
                        selected = selectedTab == 0,
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            selectedTab = 0
                        },
                        text = { Text(if (isBn) "ডিজেল লগ" else "Diesel Log") }
                    )
                    Tab(
                        selected = selectedTab == 1,
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            selectedTab = 1
                        },
                        text = { Text(if (isBn) "বেতন ও খরচ" else "Payroll & Fixed") }
                    )
                    Tab(
                        selected = selectedTab == 2,
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            selectedTab = 2
                        },
                        text = { Text(if (isBn) "রক্ষণাবেক্ষণ" else "Schedules") }
                    )
                }
            }

            // LazyColumn Content
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                if (selectedTab == 0 && !isTenant) {
                    // --- TAB 1: GENERATOR DIESEL LOG ---
                    val totalSpend = dieselExpenses.sumOf { it.amount }
                    val totalLiters = dieselExpenses.sumOf { it.dieselLiters }
                    val avgPricePerLiter = if (totalLiters > 0) totalSpend / totalLiters else 0.0

                    val validBurn = dieselExpenses.filter { it.dieselLiters > 0 && it.generatorHours > 0 }
                    val burnRateLhr = if (validBurn.isNotEmpty()) {
                        val totalLit = validBurn.sumOf { it.dieselLiters }
                        val totalHrs = validBurn.sumOf { it.generatorHours }
                        if (totalHrs > 0) totalLit / totalHrs else 0.0
                    } else 0.0

                    item(key = "diesel_kpi") {
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(16.dp),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.LocalGasStation, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = if (isBn) "জেনারেটর ডিজেল সামারি" else "Generator Diesel Summary",
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                                    )
                                }
                                Spacer(modifier = Modifier.height(12.dp))

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    OperationsKpiStatBox(
                                        modifier = Modifier.weight(1f),
                                        title = if (isBn) "মোট খরচ (৳)" else "Total Spend",
                                        value = FormatUtils.formatTaka(totalSpend, lang),
                                        color = MaterialTheme.colorScheme.primary
                                    )
                                    OperationsKpiStatBox(
                                        modifier = Modifier.weight(1f),
                                        title = if (isBn) "মোট ডিজেল (L)" else "Total Liters",
                                        value = FormatUtils.toLocaleDigits("${totalLiters.toInt()} L", lang),
                                        color = MaterialTheme.colorScheme.secondary
                                    )
                                }
                                Spacer(modifier = Modifier.height(8.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    OperationsKpiStatBox(
                                        modifier = Modifier.weight(1f),
                                        title = if (isBn) "গড় মূল্য (৳/L)" else "Avg Price",
                                        value = FormatUtils.formatTaka(avgPricePerLiter, lang),
                                        color = MaterialTheme.colorScheme.tertiary
                                    )
                                    OperationsKpiStatBox(
                                        modifier = Modifier.weight(1f),
                                        title = if (isBn) "গড় বার্ন রেট" else "Avg Burn Rate",
                                        value = if (burnRateLhr > 0) FormatUtils.toLocaleDigits(String.format(Locale.US, "%.1f L/hr", burnRateLhr), lang) else "N/A",
                                        color = MaterialTheme.colorScheme.error
                                    )
                                }

                                if (isManagerOrAdmin) {
                                    Spacer(modifier = Modifier.height(16.dp))
                                    Button(
                                        onClick = {
                                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                            showLogDieselSheet = true
                                        },
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(56.dp),
                                        shape = RoundedCornerShape(12.dp)
                                    ) {
                                        Icon(Icons.Default.Add, contentDescription = null)
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Text(
                                            text = if (isBn) "+ ডিজেল রিফিল এন্ট্রি দিন" else "+ Log Diesel Refill",
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    if (dieselExpenses.isEmpty()) {
                        item(key = "empty_diesel") {
                            Text(
                                text = if (isBn) "কোনো ডিজেল ক্রয়ের রেকর্ড পাওয়া যায়নি।" else "No diesel refill records found.",
                                modifier = Modifier.padding(24.dp),
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    } else {
                        items(dieselExpenses, key = { it.id }) { item ->
                            DieselLogCard(item = item, lang = lang)
                        }
                    }
                } else if (selectedTab == 1 && !isTenant) {
                    // --- TAB 2: STAFF PAYROLL & FIXED OVERHEADS ---
                    item(key = "month_filter_payroll") {
                        Column(modifier = Modifier.padding(horizontal = 16.dp)) {
                            Text(
                                text = if (isBn) "মাস নির্বাচন করুন:" else "Select Month:",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                items(monthKeys, key = { it }) { mKey ->
                                    val isSelected = mKey == selectedMonth
                                    FilterChip(
                                        selected = isSelected,
                                        onClick = { selectedMonth = mKey },
                                        label = { Text(FormatUtils.toLocaleDigits(mKey, lang)) }
                                    )
                                }
                            }
                        }
                    }

                    val staffSalaryTotal = monthExpenses.filter { it.type == "payroll" }.sumOf { it.amount }
                    val liftAmcTotal = monthExpenses.filter { it.type == "lift_amc" }.sumOf { it.amount }
                    val utilityTotal = monthExpenses.filter { it.type == "utility" }.sumOf { it.amount }
                    val totalFixed = monthExpenses.sumOf { it.amount }

                    item(key = "payroll_summary") {
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Text(
                                    text = if (isBn) "ফিক্সড খরচ ও স্টাফ বেতন (${FormatUtils.toLocaleDigits(selectedMonth, lang)})"
                                    else "Staff Payroll & Fixed Costs (${FormatUtils.toLocaleDigits(selectedMonth, lang)})",
                                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                                )
                                Spacer(modifier = Modifier.height(8.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(if (isBn) "স্টাফ বেতন:" else "Salaries:", style = MaterialTheme.typography.bodyMedium)
                                    Text(FormatUtils.formatTaka(staffSalaryTotal, lang), fontWeight = FontWeight.Bold)
                                }
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(if (isBn) "লিফট এএমসি (Lift AMC):" else "Lift AMC:", style = MaterialTheme.typography.bodyMedium)
                                    Text(FormatUtils.formatTaka(liftAmcTotal, lang), fontWeight = FontWeight.Bold)
                                }
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(if (isBn) "ইউটিলিটি ও সাধারণ:" else "Utilities:", style = MaterialTheme.typography.bodyMedium)
                                    Text(FormatUtils.formatTaka(utilityTotal, lang), fontWeight = FontWeight.Bold)
                                }
                                Spacer(modifier = Modifier.height(8.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(if (isBn) "সর্বমোট ফিক্সড খরচ:" else "Total Fixed Expenses:", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                                    Text(FormatUtils.formatTaka(totalFixed, lang), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = MaterialTheme.colorScheme.primary)
                                }

                                if (isManagerOrAdmin) {
                                    Spacer(modifier = Modifier.height(14.dp))
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Button(
                                            onClick = { showLogExpenseSheet = true },
                                            modifier = Modifier
                                                .weight(1f)
                                                .height(48.dp),
                                            shape = RoundedCornerShape(8.dp)
                                        ) {
                                            Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                                            Spacer(modifier = Modifier.width(4.dp))
                                            Text(if (isBn) "+ খরচ লিখুন" else "+ Log Expense")
                                        }

                                        OutlinedButton(
                                            onClick = { showCopyPayrollDialog = true },
                                            modifier = Modifier
                                                .weight(1f)
                                                .height(48.dp),
                                            shape = RoundedCornerShape(8.dp)
                                        ) {
                                            Icon(Icons.Default.ContentCopy, contentDescription = null, modifier = Modifier.size(16.dp))
                                            Spacer(modifier = Modifier.width(4.dp))
                                            Text(if (isBn) "পূর্বের মাস কপি" else "Copy Prev Month", fontSize = 11.sp)
                                        }
                                    }
                                }
                            }
                        }
                    }

                    if (monthExpenses.isEmpty()) {
                        item(key = "empty_payroll") {
                            Text(
                                text = if (isBn) "এই মাসের কোনো বেতন বা খরচের এন্ট্রি পাওয়া যায়নি।" else "No payroll or expense entries found for this month.",
                                modifier = Modifier.padding(24.dp),
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    } else {
                        items(monthExpenses, key = { it.id }) { item ->
                            ExpenseItemCard(item = item, lang = lang)
                        }
                    }
                } else {
                    // --- TAB 3: PREVENTIVE MAINTENANCE SCHEDULES (ALL ROLES) ---
                    if (isManagerOrAdmin) {
                        item(key = "add_schedule_btn") {
                            PaddingBox {
                                Button(
                                    onClick = { showAddScheduleSheet = true },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(56.dp),
                                    shape = RoundedCornerShape(12.dp)
                                ) {
                                    Icon(Icons.Default.Add, contentDescription = null)
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = if (isBn) "+ নতুন রক্ষণাবেক্ষণ সূচি যোগ করুন" else "+ Add Maintenance Schedule",
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                                    )
                                }
                            }
                        }
                    }

                    items(schedulesList, key = { it.id }) { schedule ->
                        ScheduleItemCard(
                            schedule = schedule,
                            lang = lang,
                            isManagerOrAdmin = isManagerOrAdmin,
                            onListen = {
                                val text = if (isBn) {
                                    "${schedule.title}, ক্যাটাগরি ${schedule.category}। ব্যবধান ${FormatUtils.toLocaleDigits(schedule.intervalMonths.toString(), lang)} মাস। পরবর্তী তারিখ: ${FormatUtils.toLocaleDigits(SimpleDateFormat("dd MMM yyyy", Locale.US).format(Date(schedule.nextDueAt)), lang)}।"
                                } else {
                                    "${schedule.title}, category ${schedule.category}. Every ${schedule.intervalMonths} months. Next due: ${SimpleDateFormat("dd MMM yyyy", Locale.US).format(Date(schedule.nextDueAt))}."
                                }
                                speechHelper.speak(schedule.id, text)
                            },
                            onCallVendor = { phone ->
                                try {
                                    val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phone"))
                                    context.startActivity(intent)
                                } catch (_: Exception) {}
                            },
                            onMarkCompleted = {
                                scheduleToConfirmComplete = schedule
                            },
                            onPostNotice = {
                                scheduleToConfirmNotice = schedule
                            }
                        )
                    }
                }

                item(key = "space") {
                    Spacer(modifier = Modifier.height(32.dp))
                }
            }
        }
    }

    // Sheet 1: Log Diesel Refill Sheet
    if (showLogDieselSheet) {
        LogDieselSheet(
            monthKey = selectedMonth,
            lang = lang,
            onDismiss = { showLogDieselSheet = false },
            onSubmit = { liters, cost, hrs, vendor, notes ->
                viewModel.logBuildingExpense(
                    monthKey = selectedMonth,
                    type = "diesel",
                    title = "Generator Diesel Refill (${liters.toInt()} L)",
                    amount = cost,
                    date = System.currentTimeMillis(),
                    dieselLiters = liters,
                    generatorHours = hrs,
                    pumpOrVendor = vendor,
                    notes = notes
                ) { success, err ->
                    showLogDieselSheet = false
                    if (success) {
                        Toast.makeText(context, if (isBn) "ডিজেল এন্ট্রি সংরক্ষিত হয়েছে!" else "Diesel log saved successfully!", Toast.LENGTH_SHORT).show()
                    } else {
                        Toast.makeText(context, err ?: "Failed to log diesel", Toast.LENGTH_LONG).show()
                    }
                }
            }
        )
    }

    // Sheet 2: Log General Expense Sheet
    if (showLogExpenseSheet) {
        LogExpenseSheet(
            monthKey = selectedMonth,
            lang = lang,
            onDismiss = { showLogExpenseSheet = false },
            onSubmit = { type, title, role, amount, vendor, notes ->
                viewModel.logBuildingExpense(
                    monthKey = selectedMonth,
                    type = type,
                    title = title,
                    amount = amount,
                    date = System.currentTimeMillis(),
                    staffRole = role,
                    pumpOrVendor = vendor,
                    notes = notes
                ) { success, err ->
                    showLogExpenseSheet = false
                    if (success) {
                        Toast.makeText(context, if (isBn) "খরচের এন্ট্রি সংরক্ষিত হয়েছে!" else "Expense logged successfully!", Toast.LENGTH_SHORT).show()
                    } else {
                        Toast.makeText(context, err ?: "Failed to log expense", Toast.LENGTH_LONG).show()
                    }
                }
            }
        )
    }

    // Sheet 3: Add Maintenance Schedule Sheet
    if (showAddScheduleSheet) {
        AddScheduleSheet(
            lang = lang,
            onDismiss = { showAddScheduleSheet = false },
            onSubmit = { title, category, intervalMonths, vendorName, vendorPhone, notes ->
                val nextDue = System.currentTimeMillis() + (intervalMonths.toLong() * 30 * 24 * 3600 * 1000)
                val newSchedule = MaintenanceSchedule(
                    title = title,
                    category = category,
                    intervalMonths = intervalMonths,
                    nextDueAt = nextDue,
                    vendorName = vendorName,
                    vendorPhone = vendorPhone,
                    notes = notes
                )
                viewModel.upsertMaintenanceSchedule(newSchedule) { success, err ->
                    showAddScheduleSheet = false
                    if (success) {
                        Toast.makeText(context, if (isBn) "রক্ষণাবেক্ষণ সূচি সংরক্ষিত হয়েছে!" else "Schedule created successfully!", Toast.LENGTH_SHORT).show()
                    } else {
                        Toast.makeText(context, err ?: "Failed to create schedule", Toast.LENGTH_LONG).show()
                    }
                }
            }
        )
    }

    // Dialog 1: Confirm Urgent Notice
    scheduleToConfirmNotice?.let { schedule ->
        AlertDialog(
            onDismissRequest = { scheduleToConfirmNotice = null },
            title = { Text(if (isBn) "জরুরি নোটিশ প্রকাশ করুন" else "Post Urgent Notice") },
            text = {
                Text(
                    if (isBn) "'${schedule.title}' এর জন্য অবিলম্বে ভবনের নোটিশ বোর্ডে একটি জরুরি বিজ্ঞপ্তি দেওয়া হবে। আপনি কি নিশ্চিত?"
                    else "This will immediately publish an urgent notice for '${schedule.title}' to the building notice board. Proceed?"
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        val s = schedule
                        scheduleToConfirmNotice = null
                        viewModel.postMaintenanceNotice(s) { success, err ->
                            if (success) {
                                Toast.makeText(context, if (isBn) "জরুরি নোটিশ পোস্ট করা হয়েছে!" else "Urgent notice posted!", Toast.LENGTH_SHORT).show()
                            } else {
                                Toast.makeText(context, err ?: "Failed to post notice", Toast.LENGTH_LONG).show()
                            }
                        }
                    }
                ) {
                    Text(if (isBn) "নোটিশ দিন" else "Post Notice")
                }
            },
            dismissButton = {
                TextButton(onClick = { scheduleToConfirmNotice = null }) {
                    Text(if (isBn) "বাতিল" else "Cancel")
                }
            }
        )
    }

    // Dialog 2: Confirm Mark Completed
    scheduleToConfirmComplete?.let { schedule ->
        AlertDialog(
            onDismissRequest = { scheduleToConfirmComplete = null },
            title = { Text(if (isBn) "সম্পন্ন চিহ্নিত করুন" else "Mark Schedule Completed") },
            text = {
                Text(
                    if (isBn) "'${schedule.title}' আজ সম্পন্ন হিসেবে রেকর্ড করা হবে এবং পরবর্তী তারিখ ${schedule.intervalMonths} মাস বাড়িয়ে আপডেট করা হবে।"
                    else "This will record '${schedule.title}' as completed today and automatically advance the next due date by ${schedule.intervalMonths} month(s)."
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        val s = schedule
                        scheduleToConfirmComplete = null
                        viewModel.markScheduleCompleted(s) { success, err ->
                            if (success) {
                                Toast.makeText(context, if (isBn) "রক্ষণাবেক্ষণ আপডেট সম্পন্ন হয়েছে!" else "Schedule marked as completed!", Toast.LENGTH_SHORT).show()
                            } else {
                                Toast.makeText(context, err ?: "Failed to update schedule", Toast.LENGTH_LONG).show()
                            }
                        }
                    }
                ) {
                    Text(if (isBn) "সম্পন্ন করুন" else "Mark Completed")
                }
            },
            dismissButton = {
                TextButton(onClick = { scheduleToConfirmComplete = null }) {
                    Text(if (isBn) "বাতিল" else "Cancel")
                }
            }
        )
    }

    // Dialog 3: Copy Previous Month's Payroll
    if (showCopyPayrollDialog) {
        val cal = Calendar.getInstance()
        val sdf = SimpleDateFormat("yyyy-MM", Locale.US)
        cal.add(Calendar.MONTH, -1)
        val prevMonthKey = sdf.format(cal.time)

        AlertDialog(
            onDismissRequest = { showCopyPayrollDialog = false },
            title = { Text(if (isBn) "পূর্বের মাসের বেতন ও ফিক্সড খরচ কপি করুন" else "Copy Last Month's Payroll") },
            text = {
                Text(
                    if (isBn) "মাস ${FormatUtils.toLocaleDigits(prevMonthKey, lang)} এর সমস্ত স্টাফ বেতন ও লিফট এএমসি খরচ এই মাসে (${FormatUtils.toLocaleDigits(selectedMonth, lang)}) অনুলিপি করা হবে। আপনি কি নিশ্চিত?"
                    else "All staff salaries and fixed contracts from ${FormatUtils.toLocaleDigits(prevMonthKey, lang)} will be copied to ${FormatUtils.toLocaleDigits(selectedMonth, lang)}. Proceed?"
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showCopyPayrollDialog = false
                        viewModel.copyPreviousMonthPayroll(prevMonthKey, selectedMonth) { success, count, err ->
                            if (success) {
                                Toast.makeText(context, if (isBn) "$count টি খরচের এন্ট্রি অনুলিপি করা হয়েছে!" else "Copied $count expense item(s)!", Toast.LENGTH_SHORT).show()
                            } else {
                                Toast.makeText(context, err ?: "Failed to copy payroll", Toast.LENGTH_LONG).show()
                            }
                        }
                    }
                ) {
                    Text(if (isBn) "কপি করুন" else "Copy Payroll")
                }
            },
            dismissButton = {
                TextButton(onClick = { showCopyPayrollDialog = false }) {
                    Text(if (isBn) "বাতিল" else "Cancel")
                }
            }
        )
    }
}

@Composable
private fun OperationsKpiStatBox(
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
private fun PaddingBox(content: @Composable () -> Unit) {
    Column(modifier = Modifier.padding(horizontal = 16.dp)) {
        content()
    }
}

@Composable
private fun DieselLogCard(item: BuildingExpense, lang: Language) {
    val isBn = lang == Language.BN
    val dateStr = FormatUtils.toLocaleDigits(SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.getDefault()).format(Date(item.date)), lang)

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(dateStr, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(
                    FormatUtils.formatTaka(item.amount, lang),
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.primary
                )
            }

            Spacer(modifier = Modifier.height(6.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = if (isBn) "ডিজেল: ${FormatUtils.toLocaleDigits("${item.dieselLiters.toInt()} Liters", lang)}"
                    else "Diesel: ${FormatUtils.toLocaleDigits("${item.dieselLiters.toInt()} Liters", lang)}",
                    fontWeight = FontWeight.Bold
                )
                if (item.generatorHours > 0) {
                    Text(
                        text = if (isBn) "আওয়ার মিটার: ${FormatUtils.toLocaleDigits("${item.generatorHours} hrs", lang)}"
                        else "Hour-Meter: ${FormatUtils.toLocaleDigits("${item.generatorHours} hrs", lang)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.tertiary
                    )
                }
            }

            if (item.pumpOrVendor.isNotEmpty()) {
                Text(
                    text = if (isBn) "পাম্প/পাম্পের নাম: ${item.pumpOrVendor}" else "Pump/Vendor: ${item.pumpOrVendor}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

@Composable
private fun ExpenseItemCard(item: BuildingExpense, lang: Language) {
    val isBn = lang == Language.BN
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(item.title, style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.Bold))
                if (item.staffRole.isNotEmpty()) {
                    Text(if (isBn) "পদবী: ${item.staffRole}" else "Role: ${item.staffRole}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                if (item.notes.isNotEmpty()) {
                    Text(item.notes, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            Text(
                FormatUtils.formatTaka(item.amount, lang),
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.primary
            )
        }
    }
}

@Composable
private fun ScheduleItemCard(
    schedule: MaintenanceSchedule,
    lang: Language,
    isManagerOrAdmin: Boolean,
    onListen: () -> Unit,
    onCallVendor: (String) -> Unit,
    onMarkCompleted: () -> Unit,
    onPostNotice: () -> Unit
) {
    val isBn = lang == Language.BN
    val now = System.currentTimeMillis()
    val diffDays = ((schedule.nextDueAt - now) / (1000 * 3600 * 24)).toInt()

    val (badgeText, badgeColor) = when {
        diffDays < 0 -> (if (isBn) "বকেয়া (${FormatUtils.toLocaleDigits(Math.abs(diffDays).toString(), lang)} দিন পার)" else "Overdue (${Math.abs(diffDays)}d)") to MaterialTheme.colorScheme.error
        diffDays <= 14 -> (if (isBn) "শীঘ্রই প্রযোজ্য (${FormatUtils.toLocaleDigits(diffDays.toString(), lang)} দিন বাকি)" else "Due Soon (${diffDays}d)") to MaterialTheme.colorScheme.tertiary
        else -> (if (isBn) "অন ট্র্যাক" else "On Track") to MaterialTheme.colorScheme.primary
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
                Surface(
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    shape = RoundedCornerShape(6.dp)
                ) {
                    Text(
                        text = schedule.category,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold)
                    )
                }

                Surface(
                    color = badgeColor.copy(alpha = 0.12f),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Text(
                        text = badgeText,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                        color = badgeColor
                    )
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            Text(schedule.title, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))

            Spacer(modifier = Modifier.height(4.dp))

            val nextDueStr = if (schedule.nextDueAt > 0) SimpleDateFormat("dd MMM yyyy", Locale.US).format(Date(schedule.nextDueAt)) else "N/A"
            Text(
                text = if (isBn) "পরবর্তী তারিখ: ${FormatUtils.toLocaleDigits(nextDueStr, lang)} (প্রতি ${FormatUtils.toLocaleDigits(schedule.intervalMonths.toString(), lang)} মাস পর পর)"
                else "Next Due: ${FormatUtils.toLocaleDigits(nextDueStr, lang)} (Every ${schedule.intervalMonths} mo)",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            if (schedule.vendorName.isNotEmpty()) {
                Spacer(modifier = Modifier.height(6.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.clickable(enabled = schedule.vendorPhone.isNotEmpty()) { onCallVendor(schedule.vendorPhone) }
                ) {
                    Icon(Icons.Default.Phone, contentDescription = null, modifier = Modifier.size(14.dp), tint = MaterialTheme.colorScheme.primary)
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = "${schedule.vendorName} (${FormatUtils.toLocaleDigits(schedule.vendorPhone, lang)})",
                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedButton(
                    onClick = onListen,
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Icon(Icons.Default.VolumeUp, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(if (isBn) "🔊 শুনুন" else "🔊 Listen", fontSize = 12.sp)
                }

                Spacer(modifier = Modifier.weight(1f))

                if (isManagerOrAdmin) {
                    IconButton(onClick = onPostNotice) {
                        Icon(Icons.Default.NotificationsActive, contentDescription = "Urgent Notice", tint = MaterialTheme.colorScheme.error)
                    }

                    Button(
                        onClick = onMarkCompleted,
                        shape = RoundedCornerShape(8.dp)
                    ) {
                        Icon(Icons.Default.CheckCircle, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(if (isBn) "সম্পন্ন" else "Complete")
                    }
                }
            }
        }
    }
}

// Leaf-State Bottom Sheet: Log Diesel Refill
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LogDieselSheet(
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
    var notesStr by remember { mutableStateOf("") }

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

// Leaf-State Bottom Sheet: Log General Expense
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LogExpenseSheet(
    monthKey: String,
    lang: Language,
    onDismiss: () -> Unit,
    onSubmit: (type: String, title: String, role: String, amount: Double, vendor: String, notes: String) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val isBn = lang == Language.BN

    var selectedType by remember { mutableStateOf("payroll") } // "payroll", "lift_amc", "utility", "other"
    var titleStr by remember { mutableStateOf("") }
    var roleStr by remember { mutableStateOf("") }
    var amountStr by remember { mutableStateOf("") }
    var vendorStr by remember { mutableStateOf("") }
    var notesStr by remember { mutableStateOf("") }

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

// Leaf-State Bottom Sheet: Add Maintenance Schedule
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AddScheduleSheet(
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
    var notesStr by remember { mutableStateOf("") }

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
                    onValueChange = { vendorPhoneStr = it },
                    label = { Text(if (isBn) "ফোন নম্বর" else "Vendor Phone") },
                    modifier = Modifier.weight(1f),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone)
                )
            }

            Button(
                onClick = {
                    val interval = intervalStr.toIntOrNull() ?: 1
                    if (titleStr.trim().isNotEmpty()) {
                        onSubmit(titleStr.trim(), selectedCategory, interval, vendorNameStr.trim(), vendorPhoneStr.trim(), notesStr.trim())
                    }
                },
                enabled = titleStr.trim().isNotEmpty(),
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
