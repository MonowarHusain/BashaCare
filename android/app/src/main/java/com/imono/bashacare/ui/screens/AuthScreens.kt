package com.imono.bashacare.ui.screens

import android.app.Activity
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.imono.bashacare.util.PhoneValidation
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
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
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Sms
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.auth.GoogleAuthProvider
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.CardBorderColor
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.viewmodel.MainViewModel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.regex.Pattern

@Composable
fun LoginScreen(
    viewModel: MainViewModel,
    onNavigateToRegister: () -> Unit,
    onLoginSuccess: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val lang = AppLanguageState.currentLanguage

    var selectedTabIndex by remember { mutableIntStateOf(0) } // 0 = Mobile OTP, 1 = Email/Username

    // Tab 0: Mobile OTP State
    var phoneInput by remember { mutableStateOf("") }
    var otpCode by remember { mutableStateOf("") }
    var otpStep by remember { mutableIntStateOf(1) } // 1 = Input Phone, 2 = Verify OTP
    var resendCooldown by remember { mutableIntStateOf(0) }
    var localSmsError by remember { mutableStateOf<String?>(null) }

    // Tab 1: Email/Username State
    var emailOrUsername by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    // 60-Second Resend Cooldown Timer
    LaunchedEffect(resendCooldown) {
        if (resendCooldown > 0) {
            delay(1000L)
            resendCooldown -= 1
        }
    }

    // 1-Tap SMS User Consent Autofill Launcher
    val smsConsentLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            val message = result.data?.getStringExtra(SmsRetriever.EXTRA_SMS_MESSAGE)
            if (!message.isNullOrBlank()) {
                val pattern = Pattern.compile("\\b\\d{6}\\b")
                val matcher = pattern.matcher(message)
                if (matcher.find()) {
                    val extractedOtp = matcher.group(0)
                    if (!extractedOtp.isNullOrBlank()) {
                        otpCode = extractedOtp
                        Toast.makeText(context, if (lang == Language.BN) "কোড অটোফিল করা হয়েছে!" else "OTP Autofilled!", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        }
    }

    // Start SMS User Consent Listener when entering Step 2
    LaunchedEffect(otpStep) {
        if (otpStep == 2) {
            try {
                val task = SmsRetriever.getClient(context).startSmsUserConsent(null)
                task.addOnSuccessListener {
                    // SMS User Consent Listener active
                }
            } catch (_: Exception) {
                // Safe catch for devices without Play Services
            }
        }
    }

    fun handleGoogleSignIn() {
        scope.launch {
            try {
                val resId = context.resources.getIdentifier("default_web_client_id", "string", context.packageName)
                val webClientId = if (resId != 0) context.getString(resId) else "294405132103-sdqg9q7oa6gdq7q5k6r2kvabhg5snnm6.apps.googleusercontent.com"
                if (webClientId.isEmpty()) {
                    Toast.makeText(context, "Google Sign-In configuration error: default_web_client_id missing.", Toast.LENGTH_LONG).show()
                    return@launch
                }

                val credentialManager = CredentialManager.create(context)
                val googleIdOption = GetGoogleIdOption.Builder()
                    .setFilterByAuthorizedAccounts(false)
                    .setServerClientId(webClientId)
                    .build()

                val request = GetCredentialRequest.Builder()
                    .addCredentialOption(googleIdOption)
                    .build()

                val result = credentialManager.getCredential(context = context, request = request)
                val credential = result.credential
                if (credential is CustomCredential && credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                    val googleIdTokenCredential = GoogleIdTokenCredential.createFrom(credential.data)
                    val firebaseCredential = GoogleAuthProvider.getCredential(googleIdTokenCredential.idToken, null)
                    viewModel.signInWithCredential(firebaseCredential) {
                        onLoginSuccess()
                    }
                }
            } catch (_: GetCredentialCancellationException) {
            } catch (e: Exception) {
                val msg = e.message ?: ""
                if (!msg.contains("cancel", ignoreCase = true) && !msg.contains("Canceled", ignoreCase = true)) {
                    e.printStackTrace()
                    Toast.makeText(context, e.message ?: "Google Sign-In failed", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(24.dp)
            .verticalScroll(rememberScrollState())
            .imePadding(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Icon(
            Icons.Default.Apartment,
            contentDescription = "Logo",
            modifier = Modifier.size(80.dp),
            tint = MaterialTheme.colorScheme.primary
        )
        Spacer(modifier = Modifier.height(16.dp))
        Text(
            text = Strings.appTitle(lang),
            style = MaterialTheme.typography.headlineLarge,
            color = MaterialTheme.colorScheme.primary
        )
        Text(
            text = Strings.appSubtitle(lang),
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(modifier = Modifier.height(28.dp))

        // Login Mode Segmented Tab Bar
        TabRow(
            selectedTabIndex = selectedTabIndex,
            containerColor = MaterialTheme.colorScheme.surface,
            modifier = Modifier.fillMaxWidth()
        ) {
            Tab(
                selected = selectedTabIndex == 0,
                onClick = { selectedTabIndex = 0; localSmsError = null },
                text = { Text(if (lang == Language.BN) "মোবাইল ওটিপি" else "Mobile OTP", style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold)) },
                icon = { Icon(Icons.Default.Sms, contentDescription = null, modifier = Modifier.size(20.dp)) }
            )
            Tab(
                selected = selectedTabIndex == 1,
                onClick = { selectedTabIndex = 1; localSmsError = null },
                text = { Text(if (lang == Language.BN) "ইমেইল / পাসওয়ার্ড" else "Email / Password", style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold)) },
                icon = { Icon(Icons.Default.Person, contentDescription = null, modifier = Modifier.size(20.dp)) }
            )
        }

        Spacer(modifier = Modifier.height(20.dp))

        Card(
            modifier = Modifier.fillMaxWidth(),
            elevation = CardDefaults.cardElevation(defaultElevation = 0.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outlineVariant)
        ) {
            Column(
                modifier = Modifier.padding(20.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                if (selectedTabIndex == 0) {
                    // TAB 0: Mobile OTP (Zend SMS) Login
                    if (otpStep == 1) {
                        // Step 1: Input Mobile Number
                        Text(
                            text = if (lang == Language.BN) "আপনার ১১-ডিজিট মোবাইল নম্বর লিখুন" else "Enter your 11-digit mobile number",
                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface),
                            modifier = Modifier.align(Alignment.Start)
                        )
                        Spacer(modifier = Modifier.height(10.dp))

                        OutlinedTextField(
                            value = phoneInput,
                            onValueChange = {
                                phoneInput = PhoneValidation.normalizeInput(it)
                                localSmsError = null
                            },
                            label = { Text(Strings.phone(lang)) },
                            placeholder = { Text("017XXXXXXXX") },
                            leadingIcon = { Icon(Icons.Default.Phone, contentDescription = null) },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )

                        (localSmsError ?: errorState)?.let { err ->
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                text = err,
                                color = MaterialTheme.colorScheme.error,
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold),
                                modifier = Modifier.align(Alignment.Start)
                            )
                        }

                        Spacer(modifier = Modifier.height(18.dp))

                        Button(
                            onClick = {
                                val cleanPhone = PhoneValidation.normalizeInput(phoneInput)
                                if (!PhoneValidation.isValidBdMobile(cleanPhone)) {
                                    localSmsError = Strings.invalidBdMobile(lang)
                                } else {
                                    localSmsError = null
                                    viewModel.sendSmsOtp(
                                        phone11 = cleanPhone,
                                        onSuccess = {
                                            otpStep = 2
                                            resendCooldown = 60
                                        },
                                        onError = { err ->
                                            localSmsError = err
                                        }
                                    )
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
                                CircularProgressIndicator(color = Color.White, modifier = Modifier.size(24.dp))
                            } else {
                                Text(
                                    text = if (lang == Language.BN) "এসএমএস কোড পাঠান" else "Send SMS Code",
                                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                )
                            }
                        }
                    } else {
                        // Step 2: Input 6-Digit OTP & Verify
                        Text(
                            text = if (lang == Language.BN) "৬-ডিজিটের এসএমএস কোড লিখুন" else "Enter 6-digit SMS verification code",
                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface),
                            modifier = Modifier.align(Alignment.Start)
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = if (lang == Language.BN) "$phoneInput নম্বরে কোড পাঠানো হয়েছে" else "Code sent to $phoneInput",
                            style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant),
                            modifier = Modifier.align(Alignment.Start)
                        )

                        Spacer(modifier = Modifier.height(14.dp))

                        OutlinedTextField(
                            value = otpCode,
                            onValueChange = {
                                if (it.length <= 6) {
                                    otpCode = it.filter { c -> c.isDigit() }
                                    localSmsError = null
                                }
                            },
                            label = { Text(if (lang == Language.BN) "৬-ডিজিট কোড" else "6-Digit Code") },
                            leadingIcon = { Icon(Icons.Default.Sms, contentDescription = null) },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            textStyle = TextStyle(
                                fontSize = 24.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                                fontFeatureSettings = "tnum"
                            ),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )

                        (localSmsError ?: errorState)?.let { err ->
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                text = err,
                                color = MaterialTheme.colorScheme.error,
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold),
                                modifier = Modifier.align(Alignment.Start)
                            )
                        }

                        Spacer(modifier = Modifier.height(18.dp))

                        Button(
                            onClick = {
                                if (otpCode.length != 6) {
                                    localSmsError = if (lang == Language.BN) "৬-ডিজিটের কোড দিন।" else "Enter 6-digit code."
                                } else {
                                    localSmsError = null
                                    viewModel.verifySmsOtp(
                                        phone11 = phoneInput,
                                        otp6 = otpCode,
                                        onSuccess = { onLoginSuccess() },
                                        onError = { err -> localSmsError = err }
                                    )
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
                                CircularProgressIndicator(color = Color.White, modifier = Modifier.size(24.dp))
                            } else {
                                Text(
                                    text = if (lang == Language.BN) "যাচাই করুন ও প্রবেশ করুন" else "Verify & Sign In",
                                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(10.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            TextButton(onClick = { otpStep = 1; otpCode = ""; localSmsError = null }) {
                                Text(if (lang == Language.BN) "← নম্বর পরিবর্তন" else "← Change Number")
                            }

                            TextButton(
                                onClick = {
                                    if (resendCooldown == 0) {
                                        localSmsError = null
                                        viewModel.sendSmsOtp(
                                            phone11 = phoneInput,
                                            onSuccess = { resendCooldown = 60 },
                                            onError = { err -> localSmsError = err }
                                        )
                                    }
                                },
                                enabled = resendCooldown == 0
                            ) {
                                Text(
                                    text = if (resendCooldown > 0)
                                        (if (lang == Language.BN) "পুনরায় কোড পাঠান (${resendCooldown}সে)" else "Resend Code (${resendCooldown}s)")
                                    else
                                        (if (lang == Language.BN) "পুনরায় কোড পাঠান" else "Resend Code")
                                )
                            }
                        }
                    }
                } else {
                    // TAB 1: Email / Username & Password Login
                    OutlinedTextField(
                        value = emailOrUsername,
                        onValueChange = { emailOrUsername = it },
                        label = { Text(Strings.emailOrUsername(lang)) },
                        leadingIcon = { Icon(Icons.Default.Person, contentDescription = null) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(14.dp))
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = { Text(Strings.password(lang)) },
                        leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                        visualTransformation = PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(8.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.End
                    ) {
                        TextButton(onClick = {
                            if (emailOrUsername.trim().isEmpty()) {
                                Toast.makeText(context, if (lang == Language.BN) "প্রথমে আপনার ইমেইল বা ইউজারনেম লিখুন।" else "Please enter your Email or Username first.", Toast.LENGTH_SHORT).show()
                            } else {
                                viewModel.sendPasswordReset(emailOrUsername) {
                                    Toast.makeText(context, if (lang == Language.BN) "পাসওয়ার্ড রিসেট লিঙ্ক পাঠানো হয়েছে!" else "Password reset link sent!", Toast.LENGTH_LONG).show()
                                }
                            }
                        }) {
                            Text(Strings.forgotPassword(lang), style = MaterialTheme.typography.labelLarge)
                        }
                    }

                    errorState?.let { err ->
                        Text(
                            text = err,
                            color = MaterialTheme.colorScheme.error,
                            style = MaterialTheme.typography.bodyMedium,
                            modifier = Modifier.padding(vertical = 4.dp)
                        )
                    }

                    Spacer(modifier = Modifier.height(16.dp))

                    Button(
                        onClick = {
                            viewModel.login(emailOrUsername, password) {
                                onLoginSuccess()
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
                            CircularProgressIndicator(color = Color.White, modifier = Modifier.size(24.dp))
                        } else {
                            Text(Strings.login(lang), style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White))
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    OutlinedButton(
                        onClick = { handleGoogleSignIn() },
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 52.dp),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text(Strings.continueWithGoogle(lang), style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold))
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(24.dp))
        TextButton(onClick = onNavigateToRegister) {
            Text(Strings.dontHaveAccount(lang), style = MaterialTheme.typography.labelLarge)
        }

        Spacer(modifier = Modifier.height(16.dp))
        com.imono.bashacare.ui.components.IMonoAttribution(lang = lang)
    }
}

@Composable
fun RegisterScreen(
    viewModel: MainViewModel,
    onNavigateToLogin: () -> Unit,
    onRegisterSuccess: () -> Unit
) {
    var fullName by remember { mutableStateOf("") }
    var username by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var phoneError by remember { mutableStateOf<String?>(null) }
    var password by remember { mutableStateOf("") }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(24.dp)
            .verticalScroll(rememberScrollState())
            .imePadding(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            text = Strings.register(),
            style = MaterialTheme.typography.headlineMedium,
            color = MaterialTheme.colorScheme.primary
        )
        Spacer(modifier = Modifier.height(24.dp))

        Card(
            modifier = Modifier.fillMaxWidth(),
            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            border = BorderStroke(1.dp, CardBorderColor)
        ) {
            Column(
                modifier = Modifier.padding(20.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                OutlinedTextField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    label = { Text(Strings.fullName(), style = MaterialTheme.typography.bodyLarge) },
                    leadingIcon = { Icon(Icons.Default.Person, contentDescription = null) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(12.dp))
                OutlinedTextField(
                    value = username,
                    onValueChange = { username = it.trim().lowercase() },
                    label = { Text(Strings.username(), style = MaterialTheme.typography.bodyLarge) },
                    leadingIcon = { Icon(Icons.Default.Person, contentDescription = null) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(12.dp))
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text(Strings.email(), style = MaterialTheme.typography.bodyLarge) },
                    leadingIcon = { Icon(Icons.Default.Email, contentDescription = null) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(12.dp))
                OutlinedTextField(
                    value = phone,
                    onValueChange = {
                        phone = PhoneValidation.normalizeInput(it)
                        phoneError = null
                    },
                    label = { Text(Strings.phone(), style = MaterialTheme.typography.bodyLarge) },
                    placeholder = { Text("017XXXXXXXX") },
                    leadingIcon = { Icon(Icons.Default.Phone, contentDescription = null) },
                    isError = phoneError != null,
                    supportingText = phoneError?.let { err -> { Text(err) } },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(12.dp))
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = { Text(Strings.password(), style = MaterialTheme.typography.bodyLarge) },
                    leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                errorState?.let { err ->
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = err,
                        color = MaterialTheme.colorScheme.error,
                        style = MaterialTheme.typography.bodyMedium
                    )
                }

                Spacer(modifier = Modifier.height(20.dp))

                Button(
                    onClick = {
                        if (!PhoneValidation.isValidBdMobile(phone)) {
                            phoneError = Strings.invalidBdMobile()
                            return@Button
                        }
                        viewModel.register(
                            fullName,
                            username.trim().lowercase(),
                            email,
                            PhoneValidation.normalizeInput(phone),
                            password
                        ) {
                            onRegisterSuccess()
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(56.dp),
                    shape = RoundedCornerShape(12.dp),
                    enabled = actionState == null
                ) {
                    if (actionState != null) {
                        CircularProgressIndicator(
                            color = MaterialTheme.colorScheme.onPrimary,
                            modifier = Modifier.size(28.dp)
                        )
                    } else {
                        Text(Strings.register(), style = MaterialTheme.typography.titleMedium)
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(24.dp))
        TextButton(onClick = onNavigateToLogin) {
            Text(Strings.alreadyHaveAccount(), style = MaterialTheme.typography.labelLarge)
        }
    }
}

@Composable
fun VerifyEmailScreen(
    viewModel: MainViewModel,
    onVerified: () -> Unit
) {
    val userState by viewModel.firebaseUser.collectAsState()
    val context = LocalContext.current
    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(24.dp)
            .verticalScroll(rememberScrollState())
            .imePadding(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Icon(
            Icons.Default.Email,
            contentDescription = null,
            modifier = Modifier.size(80.dp),
            tint = MaterialTheme.colorScheme.primary
        )
        Spacer(modifier = Modifier.height(24.dp))
        Text(
            text = Strings.verifyEmailTitle(),
            style = MaterialTheme.typography.headlineMedium
        )
        Spacer(modifier = Modifier.height(12.dp))
        Text(
            text = Strings.verifyEmailBody(userState?.email ?: ""),
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(modifier = Modifier.height(32.dp))

        errorState?.let { err ->
            Text(
                text = err,
                color = MaterialTheme.colorScheme.error,
                style = MaterialTheme.typography.bodyMedium
            )
            Spacer(modifier = Modifier.height(16.dp))
        }

        Button(
            onClick = {
                viewModel.checkEmailVerification { isVerified ->
                    if (isVerified) {
                        onVerified()
                    } else {
                        Toast.makeText(context, "Email is not verified yet. Please check your inbox.", Toast.LENGTH_SHORT).show()
                    }
                }
            },
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp),
            shape = RoundedCornerShape(12.dp),
            enabled = actionState == null
        ) {
            if (actionState != null) {
                CircularProgressIndicator(color = MaterialTheme.colorScheme.onPrimary, modifier = Modifier.size(28.dp))
            } else {
                Text(Strings.iHaveVerified(), style = MaterialTheme.typography.titleMedium)
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        OutlinedButton(
            onClick = {
                viewModel.resendVerificationEmail {
                    Toast.makeText(context, "Verification email resent!", Toast.LENGTH_SHORT).show()
                }
            },
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp),
            shape = RoundedCornerShape(12.dp)
        ) {
            Text(Strings.resendEmail(), style = MaterialTheme.typography.titleMedium)
        }

        Spacer(modifier = Modifier.height(16.dp))

        TextButton(onClick = { viewModel.signOut() }) {
            Text(Strings.signOut(), style = MaterialTheme.typography.labelLarge)
        }
    }
}
