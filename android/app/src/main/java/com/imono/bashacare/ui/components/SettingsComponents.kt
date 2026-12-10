package com.imono.bashacare.ui.components

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.widget.Toast
import com.imono.bashacare.util.PhoneValidation
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.local.MistriBookStore
import com.imono.bashacare.data.local.SavedMistri
import com.imono.bashacare.data.model.Membership
import com.imono.bashacare.data.model.User
import com.imono.bashacare.data.model.getAssignedFlats
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.ColorDanger
import com.imono.bashacare.ui.theme.ColorSuccess
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.util.FormatUtils

@Composable
fun SettingSectionHeader(title: String) {
    Text(
        text = title.uppercase(),
        style = TextStyle(
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            letterSpacing = 0.8.sp,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        ),
        modifier = Modifier.padding(start = 8.dp, bottom = 6.dp)
    )
}

@Composable
fun SettingGroupCard(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.8f)),
        shadowElevation = 0.dp,
        modifier = modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(vertical = 4.dp),
            content = content
        )
    }
}

@Composable
fun SettingDivider() {
    HorizontalDivider(
        thickness = 0.5.dp,
        color = MaterialTheme.colorScheme.outline.copy(alpha = 0.4f),
        modifier = Modifier.padding(start = 56.dp)
    )
}

@Composable
fun SettingRowItem(
    title: String,
    subtitle: String? = null,
    icon: ImageVector,
    iconTint: Color = PrimaryBlue,
    onClick: (() -> Unit)? = null,
    trailing: (@Composable () -> Unit)? = null
) {
    val clickableModifier = if (onClick != null) {
        Modifier.clickable { onClick() }
    } else Modifier

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .then(clickableModifier)
            .heightIn(min = 56.dp)
            .padding(horizontal = 14.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.weight(1f)
        ) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .background(iconTint.copy(alpha = 0.12f), RoundedCornerShape(8.dp)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = iconTint,
                    modifier = Modifier.size(18.dp)
                )
            }

            Spacer(modifier = Modifier.width(12.dp))

            Column {
                Text(
                    text = title,
                    style = TextStyle(
                        fontSize = 15.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurface
                    ),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                if (!subtitle.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = subtitle,
                        style = TextStyle(
                            fontSize = 12.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        ),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }

        if (trailing != null) {
            Spacer(modifier = Modifier.width(8.dp))
            trailing()
        }
    }
}

@Composable
fun SegmentedPillOption(
    text: String,
    isSelected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(8.dp),
        color = if (isSelected) PrimaryBlue else Color.Transparent,
        border = if (isSelected) null else BorderStroke(0.5.dp, MaterialTheme.colorScheme.outline),
        modifier = modifier.heightIn(min = 36.dp)
    ) {
        Box(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = text,
                style = TextStyle(
                    fontSize = 13.sp,
                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                    color = if (isSelected) Color.White else MaterialTheme.colorScheme.onSurface
                )
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EditProfileSheet(
    user: User?,
    membership: Membership?,
    viewModel: MainViewModel,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    var fullNameInput by remember(user) { mutableStateOf(user?.fullName.orEmpty()) }
    var phoneInput by remember(user) { mutableStateOf(user?.phone.orEmpty()) }
    var localError by remember { mutableStateOf<String?>(null) }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    val assignedFlats = remember(membership) { getAssignedFlats(membership) }
    val flatsDisplay = if (assignedFlats.isNotEmpty()) assignedFlats.joinToString(", ") else membership?.flatId.orEmpty()
    val roleDisplay = when {
        membership?.isAdminRole() == true -> if (lang == Language.EN) "Admin" else "অ্যাডমিন"
        membership?.isPureManagerRole() == true -> if (lang == Language.EN) "Manager" else "ম্যানেজার"
        membership?.isOwnerRole() == true -> Strings.roleOwner(lang)
        else -> Strings.roleTenant(lang)
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp)
                .imePadding(),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = if (lang == Language.EN) "Edit Personal Profile" else "প্রোফাইল সম্পাদন করুন",
                style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )

            // Read-Only Locked Role & Flat Pills
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = PrimaryBlue.copy(alpha = 0.12f),
                    border = BorderStroke(1.dp, PrimaryBlue.copy(alpha = 0.3f))
                ) {
                    Text(
                        text = "${if (lang == Language.EN) "Role: " else "ভূমিকা: "}$roleDisplay",
                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue),
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                    )
                }

                if (flatsDisplay.isNotBlank()) {
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Text(
                            text = "${if (lang == Language.EN) "Flat: " else "ফ্ল্যাট: "}${FormatUtils.toLocaleDigits(flatsDisplay, lang)}",
                            style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant),
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                        )
                    }
                }
            }

            OutlinedTextField(
                value = fullNameInput,
                onValueChange = {
                    fullNameInput = it
                    localError = null
                },
                label = { Text(Strings.fullName(lang)) },
                leadingIcon = { Icon(Icons.Default.Person, contentDescription = null) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            OutlinedTextField(
                value = phoneInput,
                onValueChange = {
                    phoneInput = PhoneValidation.normalizeInput(it)
                    localError = null
                },
                label = { Text(Strings.phone(lang)) },
                placeholder = { Text("017XXXXXXXX") },
                leadingIcon = { Icon(Icons.Default.Phone, contentDescription = null) },
                isError = phoneInput.isNotEmpty() && !PhoneValidation.isValidBdMobile(phoneInput),
                supportingText = {
                    if (phoneInput.isNotEmpty() && !PhoneValidation.isValidBdMobile(phoneInput)) {
                        Text(Strings.invalidBdMobile(lang))
                    }
                },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            (localError ?: errorState)?.let { err ->
                Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.SemiBold))
            }

            Spacer(modifier = Modifier.height(4.dp))

            Button(
                onClick = {
                    val cleanName = fullNameInput.trim()
                    val cleanPhone = phoneInput.trim()
                    if (cleanName.isEmpty()) {
                        localError = if (lang == Language.EN) "Full name cannot be empty." else "নাম খালি রাখা যাবে না।"
                        return@Button
                    }
                    if (!PhoneValidation.isValidOptionalBdMobile(cleanPhone)) {
                        localError = Strings.invalidBdMobile(lang)
                        return@Button
                    }
                    val normalizedPhone = if (cleanPhone.isNotEmpty()) PhoneValidation.normalizeInput(cleanPhone) else ""
                    viewModel.updateUserProfile(cleanName, normalizedPhone) {
                        Toast.makeText(context, if (lang == Language.EN) "Profile updated!" else "প্রোফাইল আপডেট হয়েছে!", Toast.LENGTH_SHORT).show()
                        onDismiss()
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                shape = RoundedCornerShape(12.dp),
                enabled = actionState == null,
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
            ) {
                if (actionState != null) {
                    CircularProgressIndicator(color = Color.White, modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
                } else {
                    Text(if (lang == Language.EN) "Save Changes" else "পরিবর্তন সংরক্ষণ করুন", style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White))
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SwitchBuildingSheet(
    user: User?,
    currentBuildingId: String,
    viewModel: MainViewModel,
    onDismiss: () -> Unit
) {
    val lang = AppLanguageState.currentLanguage
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    val approvedMemberships = remember(user) {
        user?.memberships?.entries?.filter { it.value.status == "approved" }?.map { it.value } ?: emptyList()
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp)
        ) {
            Text(
                text = if (lang == Language.EN) "Switch Active Apartment" else "অ্যাপার্টমেন্ট পরিবর্তন করুন",
                style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )

            Spacer(modifier = Modifier.height(14.dp))

            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                approvedMemberships.forEach { m ->
                    val isSelected = m.buildingId == currentBuildingId
                    val flats = getAssignedFlats(m).joinToString(", ")
                    Surface(
                        onClick = {
                            viewModel.setActiveBuilding(m.buildingId)
                            onDismiss()
                        },
                        shape = RoundedCornerShape(12.dp),
                        color = if (isSelected) PrimaryBlue.copy(alpha = 0.12f) else MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.outline),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = m.buildingName.ifBlank { m.buildingId },
                                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                )
                                if (flats.isNotBlank()) {
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        text = "Flat ${FormatUtils.toLocaleDigits(flats, lang)} • ${m.role}",
                                        style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    )
                                }
                            }

                            if (isSelected) {
                                Surface(
                                    shape = CircleShape,
                                    color = ColorSuccess
                                ) {
                                    Text(
                                        text = if (lang == Language.EN) "Active" else "সক্রিয়",
                                        style = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color.White),
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MistriBookSheet(
    buildingId: String,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    var mistris by remember(buildingId) {
        mutableStateOf(MistriBookStore.getSavedMistris(context, buildingId))
    }

    fun dialPhone(phoneNumber: String) {
        val clean = phoneNumber.filter { it.isDigit() || it == '+' }
        if (clean.isNotBlank()) {
            try {
                val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$clean"))
                context.startActivity(intent)
            } catch (_: Exception) {}
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp)
        ) {
            Text(
                text = if (lang == Language.EN) "Saved Technician Directory" else "সংরক্ষিত মিস্ত্রি তালিকা",
                style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )

            Spacer(modifier = Modifier.height(14.dp))

            if (mistris.isEmpty()) {
                Text(
                    text = if (lang == Language.EN) "No saved mistris yet. Log repairs to automatically save vendor contacts." else "কোনো মিস্ত্রি সংরক্ষিত নেই। কাজের বিবরণ সংরক্ষণের সময় পরিচিতি স্বয়ংক্রিয়ভাবে সেভ হবে।",
                    style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                )
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.heightIn(max = 380.dp)
                ) {
                    items(
                        items = mistris,
                        key = { it.phone },
                        contentType = { "mistri_item" }
                    ) { m ->
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = m.name,
                                        style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        text = "${FormatUtils.toLocaleDigits(m.phone, lang)} • ${m.category}",
                                        style = TextStyle(fontSize = 13.sp, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    )
                                }

                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Button(
                                        onClick = { dialPhone(m.phone) },
                                        modifier = Modifier.heightIn(min = 40.dp),
                                        shape = RoundedCornerShape(8.dp),
                                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                                    ) {
                                        Icon(Icons.Default.Call, contentDescription = null, modifier = Modifier.size(16.dp), tint = Color.White)
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(if (lang == Language.EN) "Call" else "কল", style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Color.White))
                                    }

                                    IconButton(
                                        onClick = {
                                            MistriBookStore.removeMistri(context, buildingId, m.phone)
                                            mistris = MistriBookStore.getSavedMistris(context, buildingId)
                                        }
                                    ) {
                                        Icon(Icons.Default.Delete, contentDescription = "Remove", tint = ColorDanger, modifier = Modifier.size(20.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ChangePasswordDialog(
    viewModel: MainViewModel,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage

    var currentPass by remember { mutableStateOf("") }
    var newPass by remember { mutableStateOf("") }
    var confirmPass by remember { mutableStateOf("") }
    var localError by remember { mutableStateOf<String?>(null) }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = if (lang == Language.EN) "Change Password" else "পাসওয়ার্ড পরিবর্তন করুন",
                style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )
        },
        text = {
            Column(
                modifier = Modifier.imePadding(),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedTextField(
                    value = currentPass,
                    onValueChange = {
                        currentPass = it
                        localError = null
                    },
                    label = { Text(if (lang == Language.EN) "Current Password" else "বর্তমান পাসওয়ার্ড") },
                    leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = newPass,
                    onValueChange = {
                        newPass = it
                        localError = null
                    },
                    label = { Text(if (lang == Language.EN) "New Password (min 8 chars)" else "নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)") },
                    leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = confirmPass,
                    onValueChange = {
                        confirmPass = it
                        localError = null
                    },
                    label = { Text(if (lang == Language.EN) "Confirm New Password" else "পাসওয়ার্ড নিশ্চিত করুন") },
                    leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                (localError ?: errorState)?.let { err ->
                    Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.SemiBold))
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    if (currentPass.isEmpty()) {
                        localError = if (lang == Language.EN) "Current password is required." else "বর্তমান পাসওয়ার্ড দিন।"
                        return@Button
                    }
                    if (newPass.length < 8) {
                        localError = if (lang == Language.EN) "New password must be at least 8 characters." else "নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।"
                        return@Button
                    }
                    if (newPass != confirmPass) {
                        localError = if (lang == Language.EN) "New passwords do not match." else "পাসওয়ার্ড দুটি মিলছে না।"
                        return@Button
                    }
                    viewModel.changePassword(currentPass, newPass) {
                        Toast.makeText(context, if (lang == Language.EN) "Password changed successfully!" else "পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে!", Toast.LENGTH_SHORT).show()
                        onDismiss()
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 52.dp),
                shape = RoundedCornerShape(10.dp),
                enabled = actionState == null,
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
            ) {
                if (actionState != null) {
                    CircularProgressIndicator(color = Color.White, modifier = Modifier.size(22.dp), strokeWidth = 2.dp)
                } else {
                    Text(if (lang == Language.EN) "Update Password" else "পাসওয়ার্ড পরিবর্তন করুন", style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White))
                }
            }
        },
        dismissButton = {
            OutlinedButton(
                onClick = onDismiss,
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
