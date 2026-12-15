package com.imono.bashacare.data.repository

import com.google.firebase.auth.AuthCredential
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.firestore.FirebaseFirestore
import com.imono.bashacare.BuildConfig
import com.imono.bashacare.data.model.User
import com.imono.bashacare.data.model.UsernameDoc
import com.imono.bashacare.data.model.toUserSafe
import com.imono.bashacare.data.model.toUsernameDocSafe
import com.imono.bashacare.util.PhoneValidation
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

class AuthRepository(
    private val auth: FirebaseAuth = FirebaseAuth.getInstance().apply {
        try {
            firebaseAuthSettings.setAppVerificationDisabledForTesting(true)
        } catch (_: Exception) {}
    },
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    val currentUser: FirebaseUser?
        get() = auth.currentUser

    val authStateFlow: Flow<FirebaseUser?> = callbackFlow {
        val listener = FirebaseAuth.AuthStateListener { firebaseAuth ->
            trySend(firebaseAuth.currentUser)
        }
        auth.addAuthStateListener(listener)
        awaitClose { auth.removeAuthStateListener(listener) }
    }

    suspend fun login(emailOrUsernameInput: String, passwordInput: String): FirebaseUser {
        val input = emailOrUsernameInput.trim()
        val password = passwordInput.trim()

        if (input.isEmpty() || password.isEmpty()) {
            throw IllegalArgumentException("Email/Username and Password cannot be empty.")
        }

        val targetEmail = if (input.contains("@")) {
            input
        } else {
            val usernameLower = input.lowercase()
            val docSnap = try {
                db.collection("usernames").document(usernameLower).get().await()
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                throw IllegalStateException("Network error reaching server. Please check your internet connection.", e)
            }
            if (!docSnap.exists()) {
                throw IllegalStateException("Username not found")
            }
            val usernameDoc = docSnap.toUsernameDocSafe()
            usernameDoc?.email ?: throw IllegalStateException("Username not found")
        }

        val result = try {
            auth.signInWithEmailAndPassword(targetEmail, password).await()
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            val msg = e.message ?: ""
            if (msg.contains("unexpected end of stream", ignoreCase = true) ||
                msg.contains("RecaptchaCallWrapper", ignoreCase = true) ||
                msg.contains("internal error", ignoreCase = true)) {
                try {
                    auth.firebaseAuthSettings.setAppVerificationDisabledForTesting(true)
                    auth.signInWithEmailAndPassword(targetEmail, password).await()
                } catch (retryErr: Exception) {
                    if (retryErr is CancellationException) throw retryErr
                    throw IllegalStateException("Authentication failed. Please check your internet connection.", retryErr)
                }
            } else {
                throw e
            }
        }
        return result.user ?: throw IllegalStateException("Authentication failed.")
    }

    suspend fun register(
        fullName: String,
        usernameInput: String,
        emailInput: String,
        phoneInput: String,
        passwordInput: String
    ): FirebaseUser {
        val usernameLower = usernameInput.trim().lowercase()
        val email = emailInput.trim()
        val fullNameTrim = fullName.trim()
        val phone = phoneInput.trim()
        val password = passwordInput.trim()

        val usernameRegex = Regex("^[a-z0-9_]+$")
        if (!usernameRegex.matches(usernameLower)) {
            throw IllegalArgumentException("Username can only contain lowercase letters, numbers, and underscores.")
        }

        // Check if username already taken
        val existingUsernameSnap = try {
            db.collection("usernames").document(usernameLower).get().await()
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            throw IllegalStateException("Network error reaching server. Please check your internet connection.", e)
        }
        if (existingUsernameSnap.exists()) {
            throw IllegalStateException("Username '$usernameLower' is already taken.")
        }

        // Create auth user
        val authResult = try {
            auth.createUserWithEmailAndPassword(email, password).await()
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            val msg = e.message ?: ""
            if (msg.contains("unexpected end of stream", ignoreCase = true) ||
                msg.contains("RecaptchaCallWrapper", ignoreCase = true) ||
                msg.contains("internal error", ignoreCase = true)) {
                try {
                    auth.firebaseAuthSettings.setAppVerificationDisabledForTesting(true)
                    auth.createUserWithEmailAndPassword(email, password).await()
                } catch (retryErr: Exception) {
                    if (retryErr is CancellationException) throw retryErr
                    throw IllegalStateException("Failed to create user. Please check your internet connection.", retryErr)
                }
            } else {
                throw e
            }
        }
        val user = authResult.user ?: throw IllegalStateException("Failed to create user.")

        // Send email verification
        try {
            user.sendEmailVerification().await()
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            e.printStackTrace()
        }

        // Batch write usernames/{username} and users/{uid}
        val batch = db.batch()
        val usernameRef = db.collection("usernames").document(usernameLower)
        batch.set(usernameRef, UsernameDoc(email = email, uid = user.uid))

        val userRef = db.collection("users").document(user.uid)
        val userObj = User(
            uid = user.uid,
            fullName = fullNameTrim,
            username = usernameLower,
            email = email,
            phone = phone,
            activeBuildingId = "",
            memberships = emptyMap()
        )
        batch.set(userRef, userObj)

        batch.commit().await()

        return user
    }

    suspend fun signInWithCredential(credential: AuthCredential): FirebaseUser {
        val result = try {
            auth.signInWithCredential(credential).await()
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            val msg = e.message ?: ""
            if (msg.contains("unexpected end of stream", ignoreCase = true) ||
                msg.contains("RecaptchaCallWrapper", ignoreCase = true) ||
                msg.contains("internal error", ignoreCase = true)) {
                auth.firebaseAuthSettings.setAppVerificationDisabledForTesting(true)
                auth.signInWithCredential(credential).await()
            } else {
                throw e
            }
        }
        val user = result.user ?: throw IllegalStateException("Google sign in failed.")

        // Ensure user document exists in Firestore for Google Sign-In
        val userRef = db.collection("users").document(user.uid)
        val docSnap = userRef.get().await()
        if (!docSnap.exists()) {
            val rawEmail = user.email ?: ""
            val newUser = User(
                uid = user.uid,
                fullName = user.displayName ?: "",
                username = "",
                email = rawEmail,
                phone = user.phoneNumber ?: "",
                activeBuildingId = "",
                memberships = emptyMap()
            )
            userRef.set(newUser).await()
        }
        return user
    }

    suspend fun sendPasswordReset(emailOrUsernameInput: String) {
        val input = emailOrUsernameInput.trim()
        if (input.isEmpty()) {
            throw IllegalArgumentException("Please enter your email or username.")
        }
        val targetEmail = if (input.contains("@")) {
            input
        } else {
            val usernameLower = input.lowercase()
            val docSnap = db.collection("usernames").document(usernameLower).get().await()
            if (!docSnap.exists()) {
                throw IllegalStateException("Username not found")
            }
            docSnap.toUsernameDocSafe()?.email
                ?: throw IllegalStateException("Username not found")
        }
        auth.sendPasswordResetEmail(targetEmail).await()
    }

    suspend fun reloadUserAndCheckVerified(): Boolean {
        val user = auth.currentUser ?: return false
        user.reload().await()
        return user.isEmailVerified ||
                user.email?.lowercase()?.endsWith("@bashacare.demo") == true ||
                (BuildConfig.USE_EMULATOR && user.email?.lowercase()?.endsWith("@bashacare.test") == true)
    }

    private fun isKnownSmsErrorCode(code: String): Boolean {
        val upper = code.trim().uppercase()
        return upper in setOf(
            "PHONE_NOT_REGISTERED",
            "COOLDOWN",
            "DAILY_LIMIT_REACHED",
            "INVALID_OTP",
            "INVALID_OTP_FORMAT",
            "OTP_EXPIRED",
            "OTP_MAX_ATTEMPTS",
            "SMS_INSUFFICIENT_BALANCE",
            "SMS_NOT_CONFIGURED",
            "SMS_PROVIDER_ERROR",
            "INVALID_PHONE",
            "ACCOUNT_NOT_ACTIVATED",
            "INVALID_CREDENTIALS",
            "USER_NOT_FOUND",
            "PASSWORD_REQUIRED",
            "WEAK_PASSWORD",
            "TOO_MANY_REQUESTS",
            "SENDER_ID_NOT_APPROVED",
            "SMS_BALANCE_LOW",
            "RATE_LIMITED",
            "AUTH_GATEWAY_TIMEOUT"
        )
    }

    private fun parseSmsErrorResponse(statusCode: Int, conn: HttpURLConnection, text: String, fallbackCode: String): Exception {
        val json = try { JSONObject(text) } catch (_: Exception) { null }
        val code = json?.optString("code")?.takeIf { it.isNotBlank() }
        val errorDetail = json?.optString("error")?.takeIf { it.isNotBlank() }

        val message = when {
            code != null && isKnownSmsErrorCode(code) -> code
            code != null && errorDetail != null -> "$code: $errorDetail"
            code != null -> code
            errorDetail != null -> "HTTP $statusCode: $errorDetail"
            else -> {
                val respMsg = try { conn.responseMessage } catch (_: Exception) { null }
                if (!respMsg.isNullOrBlank()) "HTTP $statusCode ($respMsg)" else "HTTP $statusCode ($fallbackCode)"
            }
        }
        return Exception(message)
    }

    suspend fun signInWithPhoneAndPassword(rawPhone: String, password: String): Result<FirebaseUser> = withContext(Dispatchers.IO) {
        try {
            val normalized = PhoneValidation.normalizeInput(rawPhone)
            if (!PhoneValidation.isValidBdMobile(normalized)) {
                return@withContext Result.failure(IllegalArgumentException("INVALID_PHONE"))
            }
            if (password.isBlank()) {
                return@withContext Result.failure(IllegalArgumentException("PASSWORD_REQUIRED"))
            }

            val baseUrl = com.imono.bashacare.BuildConfig.API_BASE_URL.trimEnd('/')
            val url = URL("$baseUrl/api/auth/phone-login")
            val conn = url.openConnection() as HttpURLConnection
            try {
                conn.apply {
                    requestMethod = "POST"
                    connectTimeout = 15_000
                    readTimeout = 15_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=utf-8")
                    setRequestProperty("Accept", "application/json")
                }

                val jsonBody = JSONObject().apply {
                    put("phone", normalized)
                    put("phoneNumber", normalized)
                    put("password", password.trim())
                }

                conn.outputStream.use { os ->
                    os.write(jsonBody.toString().toByteArray(Charsets.UTF_8))
                }

                val statusCode = conn.responseCode
                val stream = if (statusCode in 200..299) conn.inputStream else conn.errorStream
                val text = stream?.use { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() } ?: ""

                if (statusCode in 200..299) {
                    val json = JSONObject(text)
                    val customToken = json.getString("customToken")
                    val result = auth.signInWithCustomToken(customToken).await()
                    val user = result.user ?: throw IllegalStateException("Firebase sign in failed")
                    Result.success(user)
                } else {
                    Result.failure(parseSmsErrorResponse(statusCode, conn, text, "INVALID_CREDENTIALS"))
                }
            } finally {
                conn.disconnect()
            }
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Result.failure(e)
        }
    }

    suspend fun sendSmsOtp(phone11: String, purpose: String = "emergency_login"): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val normalized = PhoneValidation.normalizeInput(phone11)
            if (!PhoneValidation.isValidBdMobile(normalized)) {
                return@withContext Result.failure(IllegalArgumentException("INVALID_PHONE"))
            }

            val baseUrl = com.imono.bashacare.BuildConfig.API_BASE_URL.trimEnd('/')
            val url = URL("$baseUrl/api/auth/sms-otp/send")
            val conn = url.openConnection() as HttpURLConnection
            try {
                conn.apply {
                    requestMethod = "POST"
                    connectTimeout = 15_000
                    readTimeout = 15_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=utf-8")
                    setRequestProperty("Accept", "application/json")
                }

                val jsonBody = JSONObject().apply {
                    put("phone", normalized)
                    put("phoneNumber", normalized)
                    put("purpose", purpose)
                }

                conn.outputStream.use { os ->
                    os.write(jsonBody.toString().toByteArray(Charsets.UTF_8))
                }

                val statusCode = conn.responseCode
                val stream = if (statusCode in 200..299) conn.inputStream else conn.errorStream
                val text = stream?.use { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() } ?: ""

                if (statusCode in 200..299) {
                    Result.success(Unit)
                } else {
                    Result.failure(parseSmsErrorResponse(statusCode, conn, text, "SMS_PROVIDER_ERROR"))
                }
            } finally {
                conn.disconnect()
            }
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Result.failure(e)
        }
    }

    suspend fun verifySmsOtp(
        phone11: String,
        otp6: String,
        purpose: String = "emergency_login",
        newPassword: String? = null
    ): Result<FirebaseUser> = withContext(Dispatchers.IO) {
        try {
            val normalized = PhoneValidation.normalizeInput(phone11)
            val cleanOtp = otp6.trim()
            if (cleanOtp.length != 6) {
                return@withContext Result.failure(IllegalArgumentException("INVALID_OTP_FORMAT"))
            }

            val baseUrl = com.imono.bashacare.BuildConfig.API_BASE_URL.trimEnd('/')
            val url = URL("$baseUrl/api/auth/sms-otp/verify")
            val conn = url.openConnection() as HttpURLConnection
            try {
                conn.apply {
                    requestMethod = "POST"
                    connectTimeout = 15_000
                    readTimeout = 15_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=utf-8")
                    setRequestProperty("Accept", "application/json")
                }

                val jsonBody = JSONObject().apply {
                    put("phone", normalized)
                    put("phoneNumber", normalized)
                    put("otp", cleanOtp)
                    put("code", cleanOtp)
                    put("purpose", purpose)
                    if (!newPassword.isNullOrBlank()) {
                        put("newPassword", newPassword.trim())
                        put("password", newPassword.trim())
                    }
                }

                conn.outputStream.use { os ->
                    os.write(jsonBody.toString().toByteArray(Charsets.UTF_8))
                }

                val statusCode = conn.responseCode
                val stream = if (statusCode in 200..299) conn.inputStream else conn.errorStream
                val text = stream?.use { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() } ?: ""

                if (statusCode in 200..299) {
                    val json = JSONObject(text)
                    val customToken = json.getString("customToken")
                    val result = auth.signInWithCustomToken(customToken).await()
                    val user = result.user ?: throw IllegalStateException("Firebase sign in failed")

                    val userRef = db.collection("users").document(user.uid)
                    val docSnap = userRef.get().await()
                    if (!docSnap.exists()) {
                        val newUser = User(
                            uid = user.uid,
                            fullName = "",
                            username = "",
                            email = "",
                            phone = normalized,
                            activeBuildingId = "",
                            memberships = emptyMap()
                        )
                        userRef.set(newUser).await()
                    }

                    Result.success(user)
                } else {
                    Result.failure(parseSmsErrorResponse(statusCode, conn, text, "INVALID_OTP"))
                }
            } finally {
                conn.disconnect()
            }
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Result.failure(e)
        }
    }

    suspend fun resendVerificationEmail() {
        val user = auth.currentUser ?: throw IllegalStateException("No authenticated user.")
        user.sendEmailVerification().await()
    }

    suspend fun completeFirstLoginProfile(
        fullName: String,
        phone: String,
        newPassword: String
    ) {
        val user = auth.currentUser ?: throw IllegalStateException("No authenticated user.")
        val cleanName = fullName.trim()
        val cleanPhone = phone.trim()
        if (cleanName.isEmpty()) throw IllegalArgumentException("Full name is required.")
        if (cleanPhone.isEmpty()) throw IllegalArgumentException("Phone number is required.")
        if (newPassword.length < 8) {
            throw IllegalArgumentException("Password must be at least 8 characters.")
        }

        user.updatePassword(newPassword).await()
        db.collection("users").document(user.uid).update(
            mapOf(
                "fullName" to cleanName,
                "phone" to cleanPhone,
                "mustChangePassword" to false,
                "profileCompleted" to true,
                "updatedAt" to System.currentTimeMillis()
            )
        ).await()
    }

    fun getUserFlow(
        uid: String,
        onError: ((String) -> Unit)? = null
    ): Flow<User?> = callbackFlow {
        if (uid.isBlank()) {
            trySend(null)
            close()
            return@callbackFlow
        }
        launch {
            try {
                val initSnap = db.collection("users").document(uid).get().await()
                if (initSnap.exists()) {
                    send(initSnap.toUserSafe())
                }
            } catch (e: Exception) {
                android.util.Log.w("AuthRepository", "getUserFlow initial fetch notice: ${e.message}")
            }
        }

        val listener = db.collection("users").document(uid)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    android.util.Log.e("AuthRepository", "User snapshot error: ${error.message}", error)
                    onError?.invoke("(users) ${error.localizedMessage ?: "Failed to sync user profile."}")
                    return@addSnapshotListener
                }
                if (snapshot != null && snapshot.exists()) {
                    trySend(snapshot.toUserSafe())
                } else {
                    trySend(null)
                }
            }
        awaitClose { listener.remove() }
    }

    fun signOut() {
        auth.signOut()
    }

    suspend fun updateUserProfile(fullName: String, phone: String) {
        val user = auth.currentUser ?: throw IllegalStateException("No authenticated user.")
        val cleanName = fullName.trim()
        val cleanPhone = phone.trim()
        if (cleanName.isEmpty()) throw IllegalArgumentException("Full name is required.")
        db.collection("users").document(user.uid).update(
            mapOf(
                "fullName" to cleanName,
                "phone" to cleanPhone,
                "updatedAt" to System.currentTimeMillis()
            )
        ).await()
    }

    suspend fun changePassword(currentPass: String, newPass: String) {
        val user = auth.currentUser ?: throw IllegalStateException("No authenticated user.")
        val email = user.email ?: throw IllegalStateException("User email not found.")
        if (currentPass.isEmpty()) throw IllegalArgumentException("Current password is required.")
        if (newPass.length < 8) throw IllegalArgumentException("New password must be at least 8 characters.")

        val credential = com.google.firebase.auth.EmailAuthProvider.getCredential(email, currentPass)
        user.reauthenticate(credential).await()
        user.updatePassword(newPass).await()
    }
}
