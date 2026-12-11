package com.imono.bashacare.ui.screens

import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.GroupAdd
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.model.Membership
import com.imono.bashacare.ui.components.BashaCareCard
import com.imono.bashacare.ui.components.BashaCarePrimaryButton
import com.imono.bashacare.ui.components.BashaCareStatusBadge
import com.imono.bashacare.ui.components.SubScreenTopBar
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.theme.ColorDanger
import com.imono.bashacare.ui.theme.ColorSuccess
import com.imono.bashacare.ui.theme.LocalBashaCareColors
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.util.FormatUtils
import com.imono.bashacare.util.PhoneValidation

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ResidentsDirectoryScreen(
    viewModel: MainViewModel,
    onBack: () -> Unit
) {
    BackHandler { onBack() }

    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
    val isBn = lang == Language.BN
    val bashaColors = LocalBashaCareColors.current

    val members by viewModel.buildingMembers.collectAsState()
    val userDoc by viewModel.userDoc.collectAsState()

    var searchQuery by remember { mutableStateOf("") }
    var showAddModal by remember { mutableStateOf(false) }

    // Form state for adding member
    var addName by remember { mutableStateOf("") }
    var addPhone by remember { mutableStateOf("") }
    var addEmail by remember { mutableStateOf("") }
    var addFlat by remember { mutableStateOf("") }
    var addRole by remember { mutableStateOf("tenant") }
    var isSubmitting by remember { mutableStateOf(false) }
    var localError by remember { mutableStateOf<String?>(null) }

    // Edit/Remove targets
    var roleEditTarget by remember { mutableStateOf<Membership?>(null) }
    var removeTarget by remember { mutableStateOf<Membership?>(null) }

    LaunchedEffect(Unit) {
        viewModel.loadBuildingMemberships()
    }

    val filteredMembers = remember(members, searchQuery) {
        if (searchQuery.isBlank()) members
        else members.filter {
            it.flatId.contains(searchQuery, ignoreCase = true) ||
                    it.role.contains(searchQuery, ignoreCase = true)
        }
    }

    Scaffold(
        topBar = {
            SubScreenTopBar(
                title = if (isBn) "সদস্য ও ফ্ল্যাট ডিরেক্টরি" else "Residents & Flats Directory",
                onBackClick = onBack,
                isLoading = isSubmitting
            )
        },
        containerColor = MaterialTheme.colorScheme.background
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Header Action Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = { Text(if (isBn) "ফ্ল্যাট বা পদবি খুঁজুন..." else "Search flat or role...") },
                    singleLine = true,
                    modifier = Modifier.weight(1f)
                )

                Spacer(modifier = Modifier.width(12.dp))

                BashaCarePrimaryButton(
                    text = if (isBn) "+ সদস্য যুক্ত করুন" else "+ Add Resident",
                    onClick = { showAddModal = true },
                    icon = Icons.Default.GroupAdd,
                    modifier = Modifier.width(160.dp)
                )
            }

            if (filteredMembers.isEmpty()) {
                BashaCareCard {
                    Text(
                        text = if (isBn) "কোনো সদস্য পাওয়া যায়নি" else "No building members found",
                        style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurfaceVariant),
                        modifier = Modifier.padding(16.dp)
                    )
                }
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    items(filteredMembers, key = { it.buildingId + "_" + it.flatId }) { member ->
                        BashaCareCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Surface(
                                        shape = RoundedCornerShape(8.dp),
                                        color = PrimaryBlue.copy(alpha = 0.12f)
                                    ) {
                                        Text(
                                            text = if (member.flatId.isNotBlank()) "Flat ${member.flatId}" else "Building Staff",
                                            style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue),
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                        )
                                    }

                                    Spacer(modifier = Modifier.width(10.dp))

                                    Column {
                                        Text(
                                            text = "Role: ${member.role.replaceFirstChar { it.uppercase() }}",
                                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                        )
                                        Text(
                                            text = "Status: ${member.status.replaceFirstChar { it.uppercase() }}",
                                            style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        )
                                    }
                                }

                                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    IconButton(onClick = { roleEditTarget = member }) {
                                        Icon(Icons.Default.Edit, contentDescription = "Edit Role", tint = PrimaryBlue)
                                    }
                                    IconButton(onClick = { removeTarget = member }) {
                                        Icon(Icons.Default.Delete, contentDescription = "Remove", tint = ColorDanger)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Modal: Add / Invite Resident
    if (showAddModal) {
        AlertDialog(
            onDismissRequest = { if (!isSubmitting) showAddModal = false },
            title = {
                Text(
                    text = if (isBn) "নতুন সদস্য যুক্ত করুন" else "Add / Invite Resident",
                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold)
                )
            },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedTextField(
                        value = addName,
                        onValueChange = { addName = it; localError = null },
                        label = { Text(if (isBn) "পুরো নাম" else "Full Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = addPhone,
                        onValueChange = { addPhone = PhoneValidation.normalizeInput(it); localError = null },
                        label = { Text(if (isBn) "১১-ডিজিট মোবাইল নম্বর" else "11-Digit BD Mobile") },
                        placeholder = { Text("017XXXXXXXX") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = addEmail,
                        onValueChange = { addEmail = it; localError = null },
                        label = { Text(if (isBn) "ইমেইল (ঐচ্ছিক)" else "Email (Optional)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = addFlat,
                        onValueChange = { addFlat = it; localError = null },
                        label = { Text(if (isBn) "ফ্ল্যাট নম্বর (যেমন: 4A)" else "Flat Number (e.g. 4A)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    Text(
                        text = if (isBn) "পদবি নির্বাচন করুন:" else "Select Role:",
                        style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )

                    val roles = listOf("tenant" to "Tenant", "owner" to "Owner", "manager" to "Manager", "admin" to "Admin")
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        for ((roleKey, roleLabel) in roles) {
                            val isSel = addRole == roleKey
                            Surface(
                                onClick = { addRole = roleKey },
                                shape = RoundedCornerShape(8.dp),
                                color = if (isSel) PrimaryBlue else MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, if (isSel) PrimaryBlue else MaterialTheme.colorScheme.outline)
                            ) {
                                Text(
                                    text = roleLabel,
                                    style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = if (isSel) Color.White else MaterialTheme.colorScheme.onSurface),
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                )
                            }
                        }
                    }

                    localError?.let { err ->
                        Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold))
                    }
                }
            },
            confirmButton = {
                BashaCarePrimaryButton(
                    text = if (isBn) "সদস্য যুক্ত করুন" else "Add Resident",
                    isLoading = isSubmitting,
                    onClick = {
                        val cleanName = addName.trim()
                        val cleanPhone = addPhone.trim()
                        val cleanEmail = addEmail.trim()
                        val cleanFlat = addFlat.trim()

                        when {
                            cleanName.isBlank() -> localError = if (isBn) "পুরো নাম দিন।" else "Full Name is required."
                            !PhoneValidation.isValidBdMobile(cleanPhone) && cleanEmail.isBlank() -> localError = if (isBn) "সঠিক ১১-ডিজিট নম্বর দিন।" else "Valid 11-digit BD mobile is required."
                            else -> {
                                isSubmitting = true
                                viewModel.inviteOrAddMemberByAdmin(
                                    fullName = cleanName,
                                    phone11 = cleanPhone,
                                    email = cleanEmail,
                                    flatNumber = cleanFlat,
                                    role = addRole,
                                    onSuccess = {
                                        isSubmitting = false
                                        showAddModal = false
                                        addName = ""
                                        addPhone = ""
                                        addEmail = ""
                                        addFlat = ""
                                        Toast.makeText(context, if (isBn) "সদস্য যুক্ত হয়েছে!" else "Resident added!", Toast.LENGTH_SHORT).show()
                                    },
                                    onError = { err ->
                                        isSubmitting = false
                                        localError = err
                                    }
                                )
                            }
                        }
                    }
                )
            },
            dismissButton = {
                OutlinedButton(
                    onClick = { showAddModal = false },
                    enabled = !isSubmitting
                ) {
                    Text(if (isBn) "বাতিল" else "Cancel")
                }
            },
            containerColor = MaterialTheme.colorScheme.surface
        )
    }
}

@Composable
fun BuildingSettingsScreen(
    viewModel: MainViewModel,
    onBack: () -> Unit
) {
    BackHandler { onBack() }

    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
    val isBn = lang == Language.BN

    val building by viewModel.activeBuilding.collectAsState()

    var monthlyCharge by remember { mutableStateOf(building?.monthlyServiceCharge?.toInt()?.toString() ?: "1500") }
    var dueDay by remember { mutableStateOf(building?.paymentDueDay?.toString() ?: "10") }
    var bkashNo by remember { mutableStateOf(building?.bkashNumber ?: "") }
    var instructions by remember { mutableStateOf(building?.paymentInstructions ?: "") }
    var noticeText by remember { mutableStateOf(building?.activeNotice ?: "") }

    var isSaving by remember { mutableStateOf(false) }
    var saveSuccessBanner by remember { mutableStateOf(false) }
    var localError by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(building) {
        building?.let { b ->
            monthlyCharge = b.monthlyServiceCharge.toInt().toString()
            dueDay = b.paymentDueDay.toString()
            bkashNo = b.bkashNumber
            instructions = b.paymentInstructions
        }
    }

    Scaffold(
        topBar = {
            SubScreenTopBar(
                title = if (isBn) "ভবন ও পেমেন্ট সেটিংস" else "Building & Payment Settings",
                onBackClick = onBack,
                isLoading = isSaving
            )
        },
        containerColor = MaterialTheme.colorScheme.background
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(16.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            if (saveSuccessBanner) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    color = ColorSuccess.copy(alpha = 0.14f),
                    border = BorderStroke(1.dp, ColorSuccess)
                ) {
                    Text(
                        text = if (isBn) "ভবন সেটিংস সফলভাবে সংরক্ষিত হয়েছে!" else "Building settings saved successfully!",
                        style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = ColorSuccess),
                        modifier = Modifier.padding(14.dp)
                    )
                }
            }

            BashaCareCard {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = if (isBn) "মাসিক সার্ভিস চার্জ ও পেমেন্ট সময়সীমা" else "Monthly Service Charge & Due Date",
                        style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )

                    OutlinedTextField(
                        value = monthlyCharge,
                        onValueChange = { monthlyCharge = it; saveSuccessBanner = false; localError = null },
                        label = { Text(if (isBn) "মাসিক সার্ভিস চার্জ (৳)" else "Monthly Service Charge (৳)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = dueDay,
                        onValueChange = { dueDay = it; saveSuccessBanner = false; localError = null },
                        label = { Text(if (isBn) "পেমেন্ট শেষ তারিখ (প্রতি মাসের দিন)" else "Payment Due Day of Month (e.g. 10)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }

            BashaCareCard {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = if (isBn) "বিকাশ / ব্যাংক নম্বর ও পেমেন্ট নির্দেশিকা" else "bKash / Bank Number & Instructions",
                        style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )

                    OutlinedTextField(
                        value = bkashNo,
                        onValueChange = { bkashNo = PhoneValidation.normalizeInput(it); saveSuccessBanner = false; localError = null },
                        label = { Text(if (isBn) "বিকাশ / মার্চেন্ট নম্বর" else "bKash / Merchant Number") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = instructions,
                        onValueChange = { instructions = it; saveSuccessBanner = false; localError = null },
                        label = { Text(if (isBn) "পেমেন্ট নির্দেশিকা কপি" else "Payment Instructions Copy") },
                        minLines = 3,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }

            BashaCareCard {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = if (isBn) "ভবন নোটিশ ও ঘোষণা" else "Building Announcement / Notice",
                        style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    )

                    OutlinedTextField(
                        value = noticeText,
                        onValueChange = { noticeText = it; saveSuccessBanner = false; localError = null },
                        label = { Text(if (isBn) "হোমে প্রদর্শিত নোটিশ" else "Notice Displayed on Home") },
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth()
                    )

                    if (noticeText.isNotBlank()) {
                        OutlinedButton(
                            onClick = { noticeText = "" },
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Text(if (isBn) "নোটিশ মুছে ফেলুন" else "Clear Notice")
                        }
                    }
                }
            }

            localError?.let { err ->
                Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold))
            }

            BashaCarePrimaryButton(
                text = if (isBn) "সেটিংস সংরক্ষণ করুন" else "Save Building Settings",
                icon = Icons.Default.Save,
                isLoading = isSaving,
                onClick = {
                    val chargeVal = monthlyCharge.toDoubleOrNull() ?: 1500.0
                    val dueDayVal = dueDay.toIntOrNull() ?: 10

                    isSaving = true
                    viewModel.saveBuildingSettingsAndNotice(
                        monthlyCharge = chargeVal,
                        dueDay = dueDayVal,
                        bkashNumber = bkashNo,
                        paymentInstructions = instructions,
                        activeNotice = noticeText
                    )
                    isSaving = false
                    saveSuccessBanner = true
                    Toast.makeText(context, if (isBn) "সেটিংস সংরক্ষিত হয়েছে!" else "Settings Saved!", Toast.LENGTH_SHORT).show()
                }
            )
        }
    }
}

@androidx.compose.ui.tooling.preview.Preview(name = "Light", showBackground = true)
@androidx.compose.ui.tooling.preview.Preview(name = "Dark", uiMode = android.content.res.Configuration.UI_MODE_NIGHT_YES, showBackground = true)
@Composable
fun ResidentsDirectoryScreenPreview() {
    com.imono.bashacare.ui.theme.BashaCareTheme {
        Surface(modifier = Modifier.fillMaxSize()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text("Residents Directory Screen Preview", style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold))
            }
        }
    }
}

@androidx.compose.ui.tooling.preview.Preview(name = "Light", showBackground = true)
@androidx.compose.ui.tooling.preview.Preview(name = "Dark", uiMode = android.content.res.Configuration.UI_MODE_NIGHT_YES, showBackground = true)
@Composable
fun BuildingSettingsScreenPreview() {
    com.imono.bashacare.ui.theme.BashaCareTheme {
        Surface(modifier = Modifier.fillMaxSize()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text("Building Settings Screen Preview", style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold))
            }
        }
    }
}
