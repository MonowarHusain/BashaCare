package com.imono.bashacare.ui.screens

import android.widget.Toast
import com.imono.bashacare.util.PhoneValidation
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Apartment
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.model.getAssignedFlats
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.ColorDanger
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.viewmodel.MainViewModel

@Composable
fun CompleteProfileScreen(
    viewModel: MainViewModel,
    onProfileCompleted: () -> Unit
) {
    // Prevent back-navigation into the app until password & profile are completed
    BackHandler(enabled = true) { }

    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
    val userDoc by viewModel.userDoc.collectAsState()
    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    val bId = viewModel.resolveActiveBuildingId(userDoc)
    val membership = userDoc?.memberships?.get(bId)
    val assignedFlats = getAssignedFlats(membership)
    val flatsDisplay = if (assignedFlats.isNotEmpty()) assignedFlats.joinToString(", ") else membership?.flatId.orEmpty()
    val buildingDisplay = membership?.buildingName?.ifBlank { bId } ?: "BashaCare"
    val roleDisplay = when {
        membership?.isAdminRole() == true -> if (lang == Language.EN) "Admin" else "অ্যাডমিন"
        membership?.isPureManagerRole() == true -> if (lang == Language.EN) "Manager" else "ম্যানেজার"
        membership?.isOwnerRole() == true -> Strings.roleOwner(lang)
        else -> Strings.roleTenant(lang)
    }

    var fullName by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var newPassword by remember { mutableStateOf("") }
    var confirmPassword by remember { mutableStateOf("") }
    var prefilled by remember { mutableStateOf(false) }
    var localError by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(userDoc) {
        val u = userDoc
        if (u != null && !prefilled) {
            fullName = u.fullName
            phone = u.phone
            prefilled = true
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(20.dp)
            .verticalScroll(rememberScrollState())
            .imePadding(),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(modifier = Modifier.height(12.dp))

        Icon(
            imageVector = Icons.Default.Key,
            contentDescription = null,
            tint = PrimaryBlue,
            modifier = Modifier.size(56.dp)
        )
        Spacer(modifier = Modifier.height(10.dp))

        Text(
            text = if (lang == Language.EN) "Set Password & Profile" else "পাসওয়ার্ড ও প্রোফাইল সেট করুন",
            style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onBackground
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = if (lang == Language.EN)
                "For security, set your own password and confirm your contact info before entering."
            else
                "নিরাপত্তার জন্য প্রথমবার লগইনে নতুন পাসওয়ার্ড এবং আপনার তথ্য নিশ্চিত করুন।",
            style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        )

        Spacer(modifier = Modifier.height(16.dp))

        // Read-only Building • Role • Flat(s) pill
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(12.dp),
            color = PrimaryBlue.copy(alpha = 0.1f),
            border = BorderStroke(1.dp, PrimaryBlue.copy(alpha = 0.4f))
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Default.Apartment,
                    contentDescription = null,
                    tint = PrimaryBlue,
                    modifier = Modifier.size(22.dp)
                )
                Spacer(modifier = Modifier.width(10.dp))
                Column {
                    Text(
                        text = if (lang == Language.EN) "FIXED ASSIGNMENT" else "নির্ধারিত পদবি ও ফ্ল্যাট",
                        style = TextStyle(
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = PrimaryBlue
                        )
                    )
                    Text(
                        text = buildString {
                            append(buildingDisplay)
                            append(" • ")
                            append(roleDisplay)
                            if (flatsDisplay.isNotBlank()) {
                                append(" • ")
                                append(if (assignedFlats.size > 1) "Flats $flatsDisplay" else "Flat $flatsDisplay")
                            }
                        },
                        style = TextStyle(
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        Card(
            modifier = Modifier.fillMaxWidth(),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
            shape = RoundedCornerShape(16.dp)
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                OutlinedTextField(
                    value = fullName,
                    onValueChange = {
                        fullName = it
                        localError = null
                    },
                    label = { Text(Strings.fullName(lang)) },
                    leadingIcon = { Icon(Icons.Default.Person, contentDescription = null) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = phone,
                    onValueChange = {
                        phone = PhoneValidation.normalizeInput(it)
                        localError = null
                    },
                    label = { Text(Strings.phone(lang)) },
                    placeholder = { Text("017XXXXXXXX") },
                    leadingIcon = { Icon(Icons.Default.Phone, contentDescription = null) },
                    isError = !PhoneValidation.isValidOptionalBdMobile(phone) || (localError != null && !PhoneValidation.isValidBdMobile(phone)),
                    supportingText = {
                        if (phone.isNotEmpty() && !PhoneValidation.isValidBdMobile(phone)) {
                            Text(Strings.invalidBdMobile(lang))
                        }
                    },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = newPassword,
                    onValueChange = {
                        newPassword = it
                        localError = null
                    },
                    label = {
                        Text(
                            if (lang == Language.EN) "New Password (min 8 chars)"
                            else "নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)"
                        )
                    },
                    leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = confirmPassword,
                    onValueChange = {
                        confirmPassword = it
                        localError = null
                    },
                    label = {
                        Text(
                            if (lang == Language.EN) "Confirm New Password"
                            else "পাসওয়ার্ড নিশ্চিত করুন"
                        )
                    },
                    leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                (localError ?: errorState)?.let { err ->
                    Text(
                        text = err,
                        color = ColorDanger,
                        style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Medium)
                    )
                }

                Spacer(modifier = Modifier.height(4.dp))

                Button(
                    onClick = {
                        val cleanName = fullName.trim()
                        val cleanPhone = phone.trim()
                        when {
                            cleanName.isEmpty() -> {
                                localError = if (lang == Language.EN) "Full name is required." else "পুরো নাম লিখুন।"
                            }
                            !PhoneValidation.isValidBdMobile(cleanPhone) -> {
                                localError = Strings.invalidBdMobile(lang)
                            }
                            newPassword.length < 8 -> {
                                localError = if (lang == Language.EN)
                                    "New password must be at least 8 characters."
                                else
                                    "নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।"
                            }
                            newPassword != confirmPassword -> {
                                localError = if (lang == Language.EN)
                                    "Passwords do not match."
                                else
                                    "পাসওয়ার্ড দুটি মিলছে না।"
                            }
                            else -> {
                                localError = null
                                viewModel.completeFirstLoginProfile(
                                    fullName = cleanName,
                                    phone = PhoneValidation.normalizeInput(cleanPhone),
                                    newPassword = newPassword
                                ) {
                                    Toast.makeText(
                                        context,
                                        if (lang == Language.EN) "Profile saved!" else "প্রোফাইল সংরক্ষিত হয়েছে!",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                    onProfileCompleted()
                                }
                            }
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
                        CircularProgressIndicator(
                            color = Color.White,
                            modifier = Modifier.size(24.dp),
                            strokeWidth = 2.dp
                        )
                    } else {
                        Text(
                            text = if (lang == Language.EN) "Save & Continue" else "সংরক্ষণ করে প্রবেশ করুন",
                            style = TextStyle(
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        )
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(14.dp))
        TextButton(onClick = { viewModel.signOut() }) {
            Text(Strings.signOut(lang), color = ColorDanger)
        }
    }
}

@androidx.compose.ui.tooling.preview.Preview(name = "Light", showBackground = true)
@androidx.compose.ui.tooling.preview.Preview(name = "Dark", uiMode = android.content.res.Configuration.UI_MODE_NIGHT_YES, showBackground = true)
@Composable
fun CompleteProfileScreenPreview() {
    com.imono.bashacare.ui.theme.BashaCareTheme {
        Surface(modifier = Modifier.fillMaxSize()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text("Complete Profile Screen Preview", style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold))
            }
        }
    }
}
