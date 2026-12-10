package com.imono.bashacare.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.repository.ExistingInviteUser
import com.imono.bashacare.data.repository.InviteResult
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.ColorDanger
import com.imono.bashacare.ui.theme.ColorWarning
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.viewmodel.MainViewModel

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun InviteMemberDialog(
    buildingId: String,
    callerIsAdmin: Boolean,
    viewModel: MainViewModel,
    onDismiss: () -> Unit,
    onSuccess: (String) -> Unit
) {
    val lang = AppLanguageState.currentLanguage
    val haptic = LocalHapticFeedback.current

    var email by remember { mutableStateOf("") }
    var tempName by remember { mutableStateOf("") }
    var selectedRole by remember { mutableStateOf("owner") }
    var flatId by remember { mutableStateOf("") }
    var isSubmitting by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var conflictUser by remember { mutableStateOf<ExistingInviteUser?>(null) }

    val availableRoles = if (callerIsAdmin) {
        listOf("owner", "tenant", "manager", "admin")
    } else {
        listOf("owner", "tenant")
    }

    fun triggerInvite(mergeExisting: Boolean) {
        val cleanEmail = email.trim().lowercase()
        val cleanName = tempName.trim()
        val cleanFlat = flatId.trim().uppercase()
        val requiresFlat = selectedRole == "owner" || selectedRole == "tenant"

        if (cleanEmail.isEmpty() || cleanName.isEmpty()) {
            errorMsg = if (lang == Language.EN) "Email and Name are required." else "ইমেইল এবং নাম আবশ্যক।"
            return
        }
        if (requiresFlat && cleanFlat.isEmpty()) {
            errorMsg = if (lang == Language.EN) "Flat Number is required for Owner/Tenant." else "মালিক/ভাড়াটিয়ার জন্য ফ্ল্যাট নম্বর দিন।"
            return
        }

        val resolvedFlat = cleanFlat.ifEmpty { if (selectedRole == "manager" || selectedRole == "admin") "Office" else "" }
        isSubmitting = true
        errorMsg = null
        if (!mergeExisting) conflictUser = null

        viewModel.inviteMember(
            buildingId = buildingId,
            email = cleanEmail,
            tempName = cleanName,
            role = selectedRole,
            flatId = resolvedFlat,
            mergeExisting = mergeExisting
        ) { result ->
            isSubmitting = false
            when (result) {
                is InviteResult.Invited -> {
                    val msg = if (lang == Language.EN)
                        "Invite email sent to ${result.email} with temporary password"
                    else
                        "${result.email} ঠিকানায় অস্থায়ী পাসওয়ার্ডসহ আমন্ত্রণ পাঠানো হয়েছে"
                    onSuccess(msg)
                }
                is InviteResult.Merged -> {
                    val msg = if (lang == Language.EN)
                        "Flat $resolvedFlat merged and notification email sent"
                    else
                        "ফ্ল্যাট $resolvedFlat যুক্ত করা হয়েছে এবং ইমেইল পাঠানো হয়েছে"
                    onSuccess(msg)
                }
                is InviteResult.Conflict -> {
                    conflictUser = result.existingUser
                }
                is InviteResult.Error -> {
                    errorMsg = result.message
                }
            }
        }
    }

    AlertDialog(
        onDismissRequest = { if (!isSubmitting) onDismiss() },
        title = {
            Text(
                text = if (lang == Language.EN) "Invite Member" else "সদস্য আমন্ত্রণ",
                style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .imePadding(),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedTextField(
                    value = email,
                    onValueChange = {
                        email = it
                        conflictUser = null
                        errorMsg = null
                    },
                    label = { Text(Strings.email(lang)) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = tempName,
                    onValueChange = {
                        tempName = it
                        errorMsg = null
                    },
                    label = {
                        Text(if (lang == Language.EN) "Temporary Name" else "অস্থায়ী নাম")
                    },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                Text(
                    text = if (lang == Language.EN) "Assign Role" else "ভূমিকা নির্বাচন করুন",
                    style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                )

                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    availableRoles.forEach { roleOpt ->
                        val isSelected = selectedRole == roleOpt
                        val roleLabel = when (roleOpt) {
                            "owner" -> Strings.roleOwner(lang)
                            "tenant" -> Strings.roleTenant(lang)
                            "manager" -> Strings.roleManager(lang)
                            else -> if (lang == Language.EN) "Admin" else "অ্যাডমিন"
                        }
                        Surface(
                            onClick = { selectedRole = roleOpt },
                            shape = RoundedCornerShape(10.dp),
                            color = if (isSelected) PrimaryBlue.copy(alpha = 0.14f) else MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.outline),
                            modifier = Modifier.heightIn(min = 42.dp)
                        ) {
                            Box(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = roleLabel,
                                    style = TextStyle(
                                        fontSize = 13.sp,
                                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                        color = if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.onSurface
                                    )
                                )
                            }
                        }
                    }
                }

                OutlinedTextField(
                    value = flatId,
                    onValueChange = {
                        flatId = it
                        errorMsg = null
                    },
                    label = {
                        Text(
                            if (selectedRole == "owner" || selectedRole == "tenant")
                                Strings.flatNumber(lang)
                            else
                                if (lang == Language.EN) "Flat / Office (Optional)" else "ফ্ল্যাট / অফিস (ঐচ্ছিক)"
                        )
                    },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                errorMsg?.let { err ->
                    Text(
                        text = err,
                        color = ColorDanger,
                        style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    )
                }

                conflictUser?.let { existing ->
                    val targetFlat = flatId.trim().uppercase().ifEmpty { "Office" }
                    Card(
                        colors = CardDefaults.cardColors(containerColor = ColorWarning.copy(alpha = 0.12f)),
                        border = BorderStroke(1.dp, ColorWarning),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                text = if (lang == Language.EN) "Email already registered" else "এই ইমেইলটি আগে থেকেই নিবন্ধিত",
                                style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = ColorWarning)
                            )
                            Text(
                                text = "${existing.fullName.ifBlank { existing.email }} (${existing.email})",
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface)
                            )
                            val flatsTxt = if (existing.existingFlatsInBuilding.isNotEmpty())
                                existing.existingFlatsInBuilding.joinToString(", ")
                            else if (lang == Language.EN) "None in this building" else "এই ভবনে কোনো ফ্ল্যাট নেই"
                            Text(
                                text = if (lang == Language.EN) "Current flat(s): $flatsTxt" else "বর্তমান ফ্ল্যাট: $flatsTxt",
                                style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            )

                            Spacer(modifier = Modifier.height(4.dp))
                            Button(
                                onClick = {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    triggerInvite(mergeExisting = true)
                                },
                                enabled = !isSubmitting,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 56.dp),
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = ColorWarning)
                            ) {
                                if (isSubmitting) {
                                    CircularProgressIndicator(color = Color.White, modifier = Modifier.size(22.dp), strokeWidth = 2.dp)
                                } else {
                                    Text(
                                        text = if (lang == Language.EN)
                                            "Merge Flat $targetFlat with Existing Account"
                                        else
                                            "বিদ্যমান অ্যাকাউন্টে ফ্ল্যাট যুক্ত করুন ($targetFlat)",
                                        style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            if (conflictUser == null) {
                Button(
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                        triggerInvite(mergeExisting = false)
                    },
                    enabled = !isSubmitting,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 56.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    if (isSubmitting) {
                        CircularProgressIndicator(color = Color.White, modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
                    } else {
                        Text(
                            text = if (lang == Language.EN) "Send Email Invite" else "ইমেইল আমন্ত্রণ পাঠান",
                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White)
                        )
                    }
                }
            }
        },
        dismissButton = {
            OutlinedButton(
                onClick = onDismiss,
                enabled = !isSubmitting,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 52.dp),
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Text(Strings.cancelButton(lang), style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurface))
            }
        },
        containerColor = MaterialTheme.colorScheme.surface
    )
}

@Composable
fun EstimateOverrideDialog(
    ticket: Ticket,
    viewModel: MainViewModel,
    onDismiss: () -> Unit
) {
    val haptic = LocalHapticFeedback.current
    val lang = AppLanguageState.currentLanguage
    var estimateText by remember { mutableStateOf("") }
    var isEmergency by remember { mutableStateOf(false) }
    var emergencyReason by remember { mutableStateOf("") }
    var validationError by remember { mutableStateOf<String?>(null) }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(Strings.submitEstimateTitle(), style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)) },
        text = {
            Column(modifier = Modifier.imePadding()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(Strings.emergencyOverride(), color = MaterialTheme.colorScheme.onSurface)
                    Switch(checked = isEmergency, onCheckedChange = { isEmergency = it })
                }

                if (isEmergency) {
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = emergencyReason,
                        onValueChange = {
                            emergencyReason = it
                            validationError = null
                        },
                        label = { Text(Strings.emergencyReason()) },
                        modifier = Modifier.fillMaxWidth()
                    )
                } else {
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = estimateText,
                        onValueChange = { estimateText = it },
                        label = { Text(Strings.estimatedCostLabel()) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = Strings.estimateApprovalNote(),
                        style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    )
                }

                (validationError ?: errorState)?.let { err ->
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 14.sp))
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    if (isEmergency && emergencyReason.trim().isEmpty()) {
                        validationError = if (lang == Language.EN) "Specify the reason for emergency work." else "জরুরি কাজের সুনির্দিষ্ট কারণ লিখুন।"
                        return@Button
                    }
                    val est = estimateText.toDoubleOrNull() ?: 0.0
                    viewModel.submitEstimateOrEmergency(ticket.id, est, isEmergency, emergencyReason) {
                        onDismiss()
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                shape = RoundedCornerShape(10.dp),
                enabled = actionState == null,
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
            ) {
                Text(Strings.submitButton(), style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White))
            }
        },
        dismissButton = {
            OutlinedButton(
                onClick = onDismiss,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Text(Strings.cancelButton(), style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurface))
            }
        },
        containerColor = MaterialTheme.colorScheme.surface
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AdminOverrideCloseDialog(
    buildingId: String,
    ticket: Ticket,
    viewModel: MainViewModel,
    onDismiss: () -> Unit,
    onSuccess: () -> Unit
) {
    val haptic = LocalHapticFeedback.current
    val lang = AppLanguageState.currentLanguage
    var selectedReason by remember { mutableStateOf("Resident Unavailable") }
    var customReason by remember { mutableStateOf("") }
    var notes by remember { mutableStateOf("") }
    var isSubmitting by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    val quickReasons = if (lang == Language.EN) {
        listOf("Resident Unavailable", "Resident Left Town", "Emergency Force Closure", "Phone Unreachable", "Custom Reason")
    } else {
        listOf("বাসিন্দা অনুপস্থিত", "বাসিন্দা শহরের বাইরে", "জরুরি ফোর্সে বন্ধ", "ফোন বন্ধ", "অন্যান্য কারণ")
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = if (lang == Language.EN) "Admin Override Close (Resident Unavailable)" else "অ্যাডমিন ওভাররাইড সমাপ্তি (বাসিন্দা অনুপস্থিত)",
                style = TextStyle(fontSize = 17.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .imePadding()
            ) {
                Text(
                    text = if (lang == Language.EN)
                        "Close this ticket without resident OTP. Select reason and record administrative notes."
                    else
                        "বাসিন্দার ওটিপি ছাড়াই টিকেটটি সমাপ্ত করুন। কারণ নির্বাচন করুন এবং নোট যুক্ত করুন।",
                    style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                )

                Spacer(modifier = Modifier.height(12.dp))

                Text(
                    text = if (lang == Language.EN) "Select Reason:" else "সমাপ্তির কারণ:",
                    style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                )

                Spacer(modifier = Modifier.height(6.dp))

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    quickReasons.forEach { reason ->
                        val isSelected = selectedReason == reason
                        Surface(
                            onClick = {
                                selectedReason = reason
                                errorMsg = null
                            },
                            shape = RoundedCornerShape(16.dp),
                            color = if (isSelected) PrimaryBlue.copy(alpha = 0.15f) else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                            border = BorderStroke(1.dp, if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.outlineVariant)
                        ) {
                            Text(
                                text = reason,
                                style = TextStyle(fontSize = 12.sp, fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal, color = if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.onSurface),
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                            )
                        }
                    }
                }

                if (selectedReason.contains("Custom") || selectedReason.contains("অন্যান্য")) {
                    Spacer(modifier = Modifier.height(10.dp))
                    OutlinedTextField(
                        value = customReason,
                        onValueChange = { customReason = it },
                        label = { Text(if (lang == Language.EN) "Custom Reason" else "সুনির্দিষ্ট কারণ") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )
                }

                Spacer(modifier = Modifier.height(10.dp))

                OutlinedTextField(
                    value = notes,
                    onValueChange = { notes = it },
                    label = { Text(if (lang == Language.EN) "Admin Notes / Justification" else "অ্যাডমিন নোট / কারণ ব্যাখ্যা") },
                    modifier = Modifier.fillMaxWidth(),
                    maxLines = 3
                )

                errorMsg?.let { err ->
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold))
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    val finalReason = if (selectedReason.contains("Custom") || selectedReason.contains("অন্যান্য")) {
                        customReason.trim().ifBlank { selectedReason }
                    } else {
                        selectedReason
                    }
                    if (finalReason.isBlank()) {
                        errorMsg = if (lang == Language.EN) "Please specify a reason" else "একটি কারণ উল্লেখ করুন"
                        return@Button
                    }
                    isSubmitting = true
                    viewModel.submitAdminOverrideClose(
                        buildingId = buildingId,
                        ticketId = ticket.id,
                        reason = finalReason,
                        notes = notes,
                        onSuccess = {
                            isSubmitting = false
                            onSuccess()
                        },
                        onError = { err ->
                            isSubmitting = false
                            errorMsg = err
                        }
                    )
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                shape = RoundedCornerShape(10.dp),
                enabled = !isSubmitting,
                colors = ButtonDefaults.buttonColors(containerColor = ColorDanger)
            ) {
                if (isSubmitting) {
                    CircularProgressIndicator(color = Color.White, modifier = Modifier.size(22.dp))
                } else {
                    Text(
                        text = if (lang == Language.EN) "Confirm Admin Override Close" else "অ্যাডমিন ওভাররাইড নিশ্চিত করুন",
                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    )
                }
            }
        },
        dismissButton = {
            OutlinedButton(
                onClick = onDismiss,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Text(Strings.cancelButton(), style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurface))
            }
        },
        containerColor = MaterialTheme.colorScheme.surface
    )
}
