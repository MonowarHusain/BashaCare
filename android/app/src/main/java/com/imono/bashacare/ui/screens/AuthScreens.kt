package com.imono.bashacare.ui.screens

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.content.IntentCompat
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Status
import com.imono.bashacare.util.PhoneValidation
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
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
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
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
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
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
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.auth.GoogleAuthProvider
import com.imono.bashacare.ui.components.IMonoAttribution
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.BashaCareTheme
import com.imono.bashacare.ui.theme.CardBorderColor
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.viewmodel.MainViewModel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.regex.Pattern

enum class LoginViewMode {
    PHONE_PASSWORD,
    EMAIL_PASSWORD,
    OTP_ACTIVATE,
    OTP_FORGOT_PASSWORD,
    OTP_EMERGENCY
}

@Composable
fun LoginScreen(
    viewModel: MainViewModel,
    onNavigateToRegister: () -> Unit,
    onLoginSuccess: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val lang = AppLanguageState.currentLanguage

    var viewMode by rememberSaveable { mutableStateOf(LoginViewMode.PHONE_PASSWORD) }

    // Phone + Password State
    var phoneInput by rememberSaveable { mutableStateOf("") }
    var passwordInput by remember { mutableStateOf("") }
    var passwordVisible by remember { mutableStateOf(false) }

    // Email/Username State
    var emailOrUsername by remember { mutableStateOf("") }
    var emailPassword by remember { mutableStateOf("") }
    var emailPasswordVisible by remember { mutableStateOf(false) }

    // OTP Flow State
    var otpCode by remember { mutableStateOf("") }
    var newPasswordInput by remember { mutableStateOf("") }
    var newPasswordVisible by remember { mutableStateOf(false) }
    var otpStep by rememberSaveable { mutableIntStateOf(1) } // 1 = Input Phone, 2 = Verify Code
    var resendCooldown by remember { mutableIntStateOf(0) }
    var localSmsError by remember { mutableStateOf<String?>(null) }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    fun resetToMode(mode: LoginViewMode) {
        viewMode = mode
        otpStep = 1
        otpCode = ""
        newPasswordInput = ""
        localSmsError = null
    }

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

    // Start SMS User Consent Listener + BroadcastReceiver when entering Step 2 in any OTP mode
    DisposableEffect(otpStep, viewMode) {
        val isOtpStep2 = otpStep == 2 && viewMode in listOf(
            LoginViewMode.OTP_ACTIVATE,
            LoginViewMode.OTP_FORGOT_PASSWORD,
            LoginViewMode.OTP_EMERGENCY
        )
        if (!isOtpStep2) {
            onDispose { }
        } else {
            val receiver = object : BroadcastReceiver() {
                override fun onReceive(ctx: Context?, intent: Intent?) {
                    if (intent?.action != SmsRetriever.SMS_RETRIEVED_ACTION) return
                    val extras = intent.extras ?: return
                    val smsStatus = IntentCompat.getParcelableExtra(
                        Intent().apply { putExtras(extras) },
                        SmsRetriever.EXTRA_STATUS,
                        Status::class.java
                    ) ?: return
                    if (smsStatus.statusCode == CommonStatusCodes.SUCCESS) {
                        val consentIntent = IntentCompat.getParcelableExtra(
                            intent,
                            SmsRetriever.EXTRA_CONSENT_INTENT,
                            Intent::class.java
                        ) ?: return
                        try {
                            smsConsentLauncher.launch(consentIntent)
                        } catch (_: Exception) {
                            // Safe catch if consent activity cannot be launched
                        }
                    }
                }
            }

            try {
                ContextCompat.registerReceiver(
                    context,
                    receiver,
                    IntentFilter(SmsRetriever.SMS_RETRIEVED_ACTION),
                    SmsRetriever.SEND_PERMISSION,
                    null,
                    ContextCompat.RECEIVER_EXPORTED
                )
                SmsRetriever.getClient(context).startSmsUserConsent(null)
            } catch (_: Exception) {
                // Safe catch for devices without Play Services
            }

            onDispose {
                try {
                    context.unregisterReceiver(receiver)
                } catch (_: Exception) {}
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
            .padding(horizontal = 20.dp, vertical = 16.dp)
            .verticalScroll(rememberScrollState())
            .imePadding(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        // COMPACT HEADER
        Icon(
            Icons.Default.Apartment,
            contentDescription = "Logo",
            modifier = Modifier.size(48.dp),
            tint = MaterialTheme.colorScheme.primary
        )
        Spacer(modifier = Modifier.height(10.dp))
        Text(
            text = Strings.appTitle(lang),
            style = MaterialTheme.typography.headlineMedium,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.primary
        )
        Text(
            text = Strings.appSubtitle(lang),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(modifier = Modifier.height(20.dp))

        // MAIN SIGN-IN CARD
        Card(
            modifier = Modifier.fillMaxWidth(),
            elevation = CardDefaults.cardElevation(defaultElevation = 0.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outlineVariant),
            shape = RoundedCornerShape(16.dp)
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                if (viewMode == LoginViewMode.PHONE_PASSWORD || viewMode == LoginViewMode.EMAIL_PASSWORD) {
                    // SEGMENTED PILL TOGGLE (Mobile | Email)
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(24.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(4.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            val isMobileSelected = viewMode == LoginViewMode.PHONE_PASSWORD
                            Surface(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(40.dp)
                                    .clickable { resetToMode(LoginViewMode.PHONE_PASSWORD) },
                                shape = RoundedCornerShape(20.dp),
                                color = if (isMobileSelected) PrimaryBlue else Color.Transparent
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.Center
                                ) {
                                    Icon(
                                        Icons.Default.Phone,
                                        contentDescription = null,
                                        modifier = Modifier.size(18.dp),
                                        tint = if (isMobileSelected) Color.White else MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = Strings.mobileTab(lang),
                                        style = TextStyle(
                                            fontSize = 14.sp,
                                            fontWeight = if (isMobileSelected) FontWeight.Bold else FontWeight.Medium,
                                            color = if (isMobileSelected) Color.White else MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    )
                                }
                            }

                            val isEmailSelected = viewMode == LoginViewMode.EMAIL_PASSWORD
                            Surface(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(40.dp)
                                    .clickable { resetToMode(LoginViewMode.EMAIL_PASSWORD) },
                                shape = RoundedCornerShape(20.dp),
                                color = if (isEmailSelected) PrimaryBlue else Color.Transparent
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.Center
                                ) {
                                    Icon(
                                        Icons.Default.Person,
                                        contentDescription = null,
                                        modifier = Modifier.size(18.dp),
                                        tint = if (isEmailSelected) Color.White else MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = Strings.emailTab(lang),
                                        style = TextStyle(
                                            fontSize = 14.sp,
                                            fontWeight = if (isEmailSelected) FontWeight.Bold else FontWeight.Medium,
                                            color = if (isEmailSelected) Color.White else MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    )
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(16.dp))

                    if (viewMode == LoginViewMode.PHONE_PASSWORD) {
                        // MOBILE + PASSWORD MODE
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
                            textStyle = TextStyle(
                                fontSize = 16.sp,
                                fontFamily = FontFamily.Monospace,
                                fontFeatureSettings = "tnum"
                            ),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)
                        )

                        Spacer(modifier = Modifier.height(12.dp))

                        OutlinedTextField(
                            value = passwordInput,
                            onValueChange = {
                                passwordInput = it
                                localSmsError = null
                            },
                            label = { Text(Strings.password(lang)) },
                            leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                            trailingIcon = {
                                IconButton(onClick = { passwordVisible = !passwordVisible }) {
                                    Icon(
                                        imageVector = if (passwordVisible) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                        contentDescription = if (passwordVisible) Strings.hidePasswordText(lang) else Strings.showPasswordText(lang),
                                        tint = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            },
                            visualTransformation = if (passwordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)
                        )

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.End
                        ) {
                            TextButton(
                                onClick = { resetToMode(LoginViewMode.OTP_FORGOT_PASSWORD) },
                                modifier = Modifier.heightIn(min = 44.dp)
                            ) {
                                Text(
                                    text = Strings.forgotPasswordOption(lang),
                                    style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Medium, color = PrimaryBlue)
                                )
                            }
                        }

                        (localSmsError ?: errorState)?.let { err ->
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = err,
                                color = MaterialTheme.colorScheme.error,
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold),
                                modifier = Modifier.align(Alignment.Start)
                            )
                        }

                        Spacer(modifier = Modifier.height(14.dp))

                        Button(
                            onClick = {
                                val cleanPhone = PhoneValidation.normalizeInput(phoneInput)
                                if (!PhoneValidation.isValidBdMobile(cleanPhone)) {
                                    localSmsError = Strings.invalidBdMobile(lang)
                                } else if (passwordInput.isBlank()) {
                                    localSmsError = Strings.formatSmsError("PASSWORD_REQUIRED", lang)
                                } else {
                                    localSmsError = null
                                    viewModel.signInWithPhoneAndPassword(
                                        phone11 = cleanPhone,
                                        password = passwordInput,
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
                                    text = Strings.login(lang),
                                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                )
                            }
                        }
                    } else {
                        // EMAIL + PASSWORD MODE
                        OutlinedTextField(
                            value = emailOrUsername,
                            onValueChange = { emailOrUsername = it },
                            label = { Text(Strings.emailOrUsername(lang)) },
                            leadingIcon = { Icon(Icons.Default.Person, contentDescription = null) },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                        OutlinedTextField(
                            value = emailPassword,
                            onValueChange = { emailPassword = it },
                            label = { Text(Strings.password(lang)) },
                            leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                            trailingIcon = {
                                IconButton(onClick = { emailPasswordVisible = !emailPasswordVisible }) {
                                    Icon(
                                        imageVector = if (emailPasswordVisible) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                        contentDescription = if (emailPasswordVisible) Strings.hidePasswordText(lang) else Strings.showPasswordText(lang),
                                        tint = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            },
                            visualTransformation = if (emailPasswordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)
                        )

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.End
                        ) {
                            TextButton(
                                onClick = {
                                    if (emailOrUsername.trim().isEmpty()) {
                                        Toast.makeText(context, if (lang == Language.BN) "প্রথমে আপনার ইমেইল বা ইউজারনেম লিখুন।" else "Please enter your Email or Username first.", Toast.LENGTH_SHORT).show()
                                    } else {
                                        viewModel.sendPasswordReset(emailOrUsername) {
                                            Toast.makeText(context, if (lang == Language.BN) "পাসওয়ার্ড রিসেট লিঙ্ক পাঠানো হয়েছে!" else "Password reset link sent!", Toast.LENGTH_LONG).show()
                                        }
                                    }
                                },
                                modifier = Modifier.heightIn(min = 44.dp)
                            ) {
                                Text(Strings.forgotPassword(lang), style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Medium, color = PrimaryBlue))
                            }
                        }

                        errorState?.let { err ->
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = err,
                                color = MaterialTheme.colorScheme.error,
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold),
                                modifier = Modifier.align(Alignment.Start)
                            )
                        }

                        Spacer(modifier = Modifier.height(14.dp))

                        Button(
                            onClick = {
                                viewModel.login(emailOrUsername, emailPassword) {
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

                        Spacer(modifier = Modifier.height(10.dp))

                        OutlinedButton(
                            onClick = { handleGoogleSignIn() },
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 48.dp),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Text(Strings.continueWithGoogle(lang), style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold))
                        }
                    }

                    // SINGLE FALLBACK OPTION AT CARD FOOTER
                    HorizontalDivider(
                        modifier = Modifier.padding(vertical = 12.dp),
                        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)
                    )

                    TextButton(
                        onClick = { resetToMode(LoginViewMode.OTP_EMERGENCY) },
                        modifier = Modifier.heightIn(min = 48.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Sms, contentDescription = null, modifier = Modifier.size(18.dp), tint = MaterialTheme.colorScheme.secondary)
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = Strings.loginWithSmsOtp(lang),
                                style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.secondary)
                            )
                        }
                    }
                } else {
                    // FOCUSED SUB-FLOW CARDS (Activation, Password Reset, Emergency OTP)
                    val purpose = when (viewMode) {
                        LoginViewMode.OTP_ACTIVATE -> "activate"
                        LoginViewMode.OTP_FORGOT_PASSWORD -> "reset_password"
                        else -> "emergency_login"
                    }

                    val flowTitle = when (viewMode) {
                        LoginViewMode.OTP_ACTIVATE -> Strings.activateYourAccountTitle(lang)
                        LoginViewMode.OTP_FORGOT_PASSWORD -> Strings.resetPasswordTitle(lang)
                        else -> Strings.loginWithSmsOtpTitle(lang)
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = flowTitle,
                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary),
                            modifier = Modifier.weight(1f)
                        )

                        TextButton(
                            onClick = { resetToMode(LoginViewMode.PHONE_PASSWORD) },
                            modifier = Modifier.heightIn(min = 44.dp)
                        ) {
                            Text(
                                text = Strings.backToSignIn(lang),
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    if (otpStep == 1) {
                        // Step 1: Input Phone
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
                            textStyle = TextStyle(
                                fontSize = 16.sp,
                                fontFamily = FontFamily.Monospace,
                                fontFeatureSettings = "tnum"
                            ),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)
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

                        val sendBtnText = when (viewMode) {
                            LoginViewMode.OTP_ACTIVATE -> Strings.sendActivationCodeBtn(lang)
                            LoginViewMode.OTP_FORGOT_PASSWORD -> Strings.sendResetCodeBtn(lang)
                            else -> Strings.sendEmergencyCodeBtn(lang)
                        }

                        Button(
                            onClick = {
                                val cleanPhone = PhoneValidation.normalizeInput(phoneInput)
                                if (!PhoneValidation.isValidBdMobile(cleanPhone)) {
                                    localSmsError = Strings.invalidBdMobile(lang)
                                } else {
                                    localSmsError = null
                                    viewModel.sendSmsOtp(
                                        phone11 = cleanPhone,
                                        purpose = purpose,
                                        onSuccess = {
                                            otpStep = 2
                                            resendCooldown = 60
                                        },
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
                                    text = sendBtnText,
                                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                )
                            }
                        }

                        if (viewMode == LoginViewMode.OTP_FORGOT_PASSWORD) {
                            Spacer(modifier = Modifier.height(8.dp))
                            TextButton(onClick = { resetToMode(LoginViewMode.EMAIL_PASSWORD) }) {
                                Text(
                                    text = Strings.resetViaEmailLink(lang),
                                    style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                )
                            }
                        }
                    } else {
                        // Step 2: Input OTP (+ New Password for Activate / Reset)
                        Text(
                            text = if (lang == Language.BN) "$phoneInput নম্বরে কোড পাঠানো হয়েছে" else "Code sent to $phoneInput",
                            style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant),
                            modifier = Modifier.align(Alignment.Start)
                        )

                        Spacer(modifier = Modifier.height(12.dp))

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
                            modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)
                        )

                        if (viewMode == LoginViewMode.OTP_ACTIVATE || viewMode == LoginViewMode.OTP_FORGOT_PASSWORD) {
                            Spacer(modifier = Modifier.height(12.dp))

                            val passLabel = if (viewMode == LoginViewMode.OTP_ACTIVATE) Strings.createPasswordLabel(lang) else Strings.newPasswordLabel(lang)

                            OutlinedTextField(
                                value = newPasswordInput,
                                onValueChange = {
                                    newPasswordInput = it
                                    localSmsError = null
                                },
                                label = { Text(passLabel) },
                                leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                                trailingIcon = {
                                    IconButton(onClick = { newPasswordVisible = !newPasswordVisible }) {
                                        Icon(
                                            imageVector = if (newPasswordVisible) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                            contentDescription = if (newPasswordVisible) Strings.hidePasswordText(lang) else Strings.showPasswordText(lang),
                                            tint = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                },
                                visualTransformation = if (newPasswordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)
                            )
                        }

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

                        val verifyBtnText = when (viewMode) {
                            LoginViewMode.OTP_ACTIVATE -> Strings.activateAndSignInBtn(lang)
                            LoginViewMode.OTP_FORGOT_PASSWORD -> Strings.resetAndSignInBtn(lang)
                            else -> Strings.emergencySignInBtn(lang)
                        }

                        Button(
                            onClick = {
                                val cleanPhone = PhoneValidation.normalizeInput(phoneInput)
                                if (otpCode.length != 6) {
                                    localSmsError = if (lang == Language.BN) "৬-ডিজিটের কোড দিন।" else "Enter 6-digit code."
                                } else if ((viewMode == LoginViewMode.OTP_ACTIVATE || viewMode == LoginViewMode.OTP_FORGOT_PASSWORD) && newPasswordInput.length < 6) {
                                    localSmsError = Strings.formatSmsError("WEAK_PASSWORD", lang)
                                } else {
                                    localSmsError = null
                                    viewModel.verifySmsOtp(
                                        phone11 = cleanPhone,
                                        otp6 = otpCode,
                                        purpose = purpose,
                                        newPassword = newPasswordInput.takeIf { it.isNotBlank() },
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
                                    text = verifyBtnText,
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
                            TextButton(onClick = { resetToMode(LoginViewMode.PHONE_PASSWORD) }) {
                                Text(if (lang == Language.BN) "← নম্বর পরিবর্তন" else "← Change Number")
                            }

                            TextButton(
                                onClick = {
                                    if (resendCooldown == 0 && actionState == null) {
                                        localSmsError = null
                                        val cleanPhone = PhoneValidation.normalizeInput(phoneInput)
                                        viewModel.sendSmsOtp(
                                            phone11 = cleanPhone,
                                            purpose = purpose,
                                            onSuccess = { resendCooldown = 60 },
                                            onError = { err -> localSmsError = err }
                                        )
                                    }
                                },
                                enabled = resendCooldown == 0 && actionState == null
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
                }
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        // CONSOLIDATED INLINE PROMPT BELOW CARD
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center,
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(
                text = Strings.firstTimeHere(lang),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(modifier = Modifier.width(4.dp))
            TextButton(
                onClick = { resetToMode(LoginViewMode.OTP_ACTIVATE) },
                modifier = Modifier.heightIn(min = 48.dp)
            ) {
                Text(
                    text = Strings.activateAccount(lang),
                    style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue)
                )
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        // CENTRERED BRAND ATTRIBUTION PILL
        IMonoAttribution(lang = lang)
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
                    modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)
                )
                Spacer(modifier = Modifier.height(12.dp))
                OutlinedTextField(
                    value = username,
                    onValueChange = { username = it.trim().lowercase() },
                    label = { Text(Strings.username(), style = MaterialTheme.typography.bodyLarge) },
                    leadingIcon = { Icon(Icons.Default.Person, contentDescription = null) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)
                )
                Spacer(modifier = Modifier.height(12.dp))
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text(Strings.email(), style = MaterialTheme.typography.bodyLarge) },
                    leadingIcon = { Icon(Icons.Default.Email, contentDescription = null) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)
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
                    textStyle = TextStyle(
                        fontFamily = FontFamily.Monospace,
                        fontFeatureSettings = "tnum"
                    ),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)
                )
                Spacer(modifier = Modifier.height(12.dp))
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = { Text(Strings.password(), style = MaterialTheme.typography.bodyLarge) },
                    leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null) },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)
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

@Preview(name = "LoginScreen Light", showBackground = true)
@Preview(name = "LoginScreen Dark", uiMode = android.content.res.Configuration.UI_MODE_NIGHT_YES, showBackground = true)
@Composable
fun LoginScreenPreview() {
    BashaCareTheme {
        Surface {
            LoginScreen(
                viewModel = androidx.lifecycle.viewmodel.compose.viewModel(),
                onNavigateToRegister = {},
                onLoginSuccess = {}
            )
        }
    }
}
