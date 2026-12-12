package com.imono.bashacare.data.repository

import android.util.Log
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.imono.bashacare.util.BashaCareConstants
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.DataOutputStream
import java.io.File
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID
import kotlin.coroutines.cancellation.CancellationException

data class UploadSignature(
    val token: String,
    val expire: Long,
    val signature: String,
    val publicKey: String,
    val folder: String
)

data class CloseGateResponse(
    val statusCode: Int,
    val success: Boolean,
    val isLocked: Boolean = false,
    val message: String = "",
    val errorCode: String = ""
)

class TicketMediaRepository(
    private val auth: FirebaseAuth = FirebaseAuth.getInstance(),
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    private val _otpErrors = MutableStateFlow<Map<String, String>>(emptyMap())
    val otpErrors: StateFlow<Map<String, String>> = _otpErrors.asStateFlow()

    fun setOtpError(ticketId: String, error: String?) {
        val current = _otpErrors.value.toMutableMap()
        if (error == null) {
            current.remove(ticketId)
        } else {
            current[ticketId] = error
        }
        _otpErrors.value = current
    }

    private suspend fun getIdToken(): String? {
        val currentUser = auth.currentUser ?: return null
        return try {
            currentUser.getIdToken(false).await().token
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("TicketMediaRepo", "Error getting ID token", e)
            null
        }
    }

    suspend fun requestUploadSignature(
        buildingId: String,
        ticketId: String
    ): Result<UploadSignature> = withContext(Dispatchers.IO) {
        try {
            val token = getIdToken()
                ?: return@withContext Result.failure(IllegalStateException("User not authenticated"))

            val baseUrl = com.imono.bashacare.BuildConfig.API_BASE_URL.trimEnd('/')

            // Primary Attempt: POST /api/upload-sign (matches Web imageUpload.ts)
            try {
                val url = URL("$baseUrl/api/upload-sign")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 15_000
                    readTimeout = 25_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Authorization", "Bearer $token")
                }

                val jsonBody = JSONObject().apply {
                    put("buildingId", buildingId)
                    put("ticketId", ticketId)
                }

                conn.outputStream.use { os ->
                    os.write(jsonBody.toString().toByteArray(Charsets.UTF_8))
                }

                val statusCode = conn.responseCode
                val stream = if (statusCode in 200..299) conn.inputStream else conn.errorStream
                val text = stream?.use { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() } ?: ""
                conn.disconnect()

                if (statusCode in 200..299) {
                    val json = JSONObject(text)
                    val sig = UploadSignature(
                        token = json.getString("token"),
                        expire = json.optLong("expire", System.currentTimeMillis() / 1000 + 1800),
                        signature = json.getString("signature"),
                        publicKey = json.getString("publicKey"),
                        folder = json.optString("folder", "/bashacare/$buildingId/tickets/$ticketId")
                    )
                    Log.d("PhotoUploadDebug", "[2/4] Sign API (/api/upload-sign) HTTP $statusCode SUCCESS")
                    return@withContext Result.success(sig)
                } else {
                    Log.w("PhotoUploadDebug", "[2/4] Sign API (/api/upload-sign) HTTP $statusCode Error: $text — trying /api/imagekit/auth fallback")
                }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                Log.w("PhotoUploadDebug", "[2/4] Sign API (/api/upload-sign) Exception: ${e.message} — trying fallback")
            }

            // Fallback Attempt: GET /api/imagekit/auth
            val fallbackUrl = URL("$baseUrl/api/imagekit/auth")
            var conn: HttpURLConnection? = null
            try {
                conn = (fallbackUrl.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 15_000
                    readTimeout = 25_000
                    setRequestProperty("Accept", "application/json")
                    setRequestProperty("Authorization", "Bearer $token")
                }

                val statusCode = conn.responseCode
                val stream = if (statusCode in 200..299) conn.inputStream else conn.errorStream
                val text = stream?.use { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() } ?: ""

                if (statusCode in 200..299) {
                    val json = JSONObject(text)
                    val targetFolder = if (buildingId.isNotBlank() && ticketId.isNotBlank()) {
                        "/bashacare/$buildingId/tickets/$ticketId"
                    } else {
                        "/bashacare/tickets"
                    }
                    val sig = UploadSignature(
                        token = json.getString("token"),
                        expire = json.optLong("expire", System.currentTimeMillis() / 1000 + 1800),
                        signature = json.getString("signature"),
                        publicKey = json.getString("publicKey"),
                        folder = targetFolder
                    )
                    Log.d("PhotoUploadDebug", "[2/4] Sign API (/api/imagekit/auth fallback) HTTP $statusCode SUCCESS")
                    Result.success(sig)
                } else {
                    Log.e("PhotoUploadDebug", "[2/4] Sign API (/api/imagekit/auth fallback) HTTP $statusCode Error: $text")
                    Result.failure(Exception("Failed to get signature ($statusCode): $text"))
                }
            } finally {
                conn?.disconnect()
            }
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("PhotoUploadDebug", "[2/4] Sign API Exception: ${e.message}", e)
            Result.failure(e)
        }
    }

    suspend fun uploadWebPToImageKit(
        file: File,
        sig: UploadSignature,
        fileName: String = "${UUID.randomUUID()}.webp"
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val boundary = "*****" + System.currentTimeMillis() + "*****"
            val lineEnd = "\r\n"
            val twoHyphens = "--"

            val url = URL("https://upload.imagekit.io/api/v1/files/upload")
            var conn: HttpURLConnection? = null
            try {
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 30_000
                    readTimeout = 45_000
                    doOutput = true
                    doInput = true
                    useCaches = false
                    setRequestProperty("Connection", "Keep-Alive")
                    setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")
                }

                DataOutputStream(conn.outputStream).use { dos ->
                    fun addFormField(name: String, value: String) {
                        dos.writeBytes(twoHyphens + boundary + lineEnd)
                        dos.writeBytes("Content-Disposition: form-data; name=\"$name\"$lineEnd")
                        dos.writeBytes("Content-Type: text/plain; charset=UTF-8$lineEnd")
                        dos.writeBytes(lineEnd)
                        dos.write(value.toByteArray(Charsets.UTF_8))
                        dos.writeBytes(lineEnd)
                    }

                    addFormField("publicKey", sig.publicKey)
                    addFormField("token", sig.token)
                    addFormField("expire", sig.expire.toString())
                    addFormField("signature", sig.signature)
                    addFormField("folder", sig.folder)
                    addFormField("fileName", fileName)

                    dos.writeBytes(twoHyphens + boundary + lineEnd)
                    dos.writeBytes("Content-Disposition: form-data; name=\"file\"; filename=\"$fileName\"$lineEnd")
                    dos.writeBytes("Content-Type: image/webp$lineEnd")
                    dos.writeBytes(lineEnd)

                    file.inputStream().use { input ->
                        val buffer = ByteArray(4096)
                        var bytesRead: Int
                        while (input.read(buffer).also { bytesRead = it } != -1) {
                            dos.write(buffer, 0, bytesRead)
                        }
                    }
                    dos.writeBytes(lineEnd)
                    dos.writeBytes(twoHyphens + boundary + twoHyphens + lineEnd)
                    dos.flush()
                }

                val statusCode = conn.responseCode
                val stream = if (statusCode in 200..299) conn.inputStream else conn.errorStream
                val text = stream?.use { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() } ?: ""

                if (statusCode in 200..299) {
                    val json = JSONObject(text)
                    val imageUrl = json.optString("url")
                    if (imageUrl.isNotBlank()) {
                        Log.d("PhotoUploadDebug", "[3/4] ImageKit HTTP $statusCode -> $imageUrl")
                        Result.success(imageUrl)
                    } else {
                        Log.e("PhotoUploadDebug", "[3/4] ImageKit HTTP $statusCode Missing URL: $text")
                        Result.failure(Exception("ImageKit response missing url"))
                    }
                } else {
                    Log.e("PhotoUploadDebug", "[3/4] ImageKit HTTP $statusCode Error: $text")
                    Result.failure(Exception("ImageKit upload error ($statusCode): $text"))
                }
            } finally {
                conn?.disconnect()
            }
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("PhotoUploadDebug", "[3/4] ImageKit Exception: ${e.message}", e)
            Result.failure(e)
        }
    }

    suspend fun appendIssuePhotoUrl(
        ticketId: String,
        url: String
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val docRef = db.collection("tickets").document(ticketId)
            val updates = mapOf(
                "issuePhotoUrls" to FieldValue.arrayUnion(url),
                "photoUrls" to FieldValue.arrayUnion(url)
            )
            docRef.update(updates).await()
            Log.d("PhotoUploadDebug", "[4/4] Firestore update: SUCCESS (issuePhotoUrls & photoUrls for $ticketId)")
            Result.success(Unit)
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("PhotoUploadDebug", "[4/4] Firestore update: ERROR for $ticketId: ${e.message}", e)
            Result.failure(e)
        }
    }

    suspend fun appendProofPhotoUrl(
        ticketId: String,
        url: String
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val docRef = db.collection("tickets").document(ticketId)
            docRef.update("proofPhotoUrls", FieldValue.arrayUnion(url)).await()
            Log.d("PhotoUploadDebug", "[4/4] Firestore update: SUCCESS (proofPhotoUrls for $ticketId)")
            Result.success(Unit)
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("PhotoUploadDebug", "[4/4] Firestore update: ERROR for $ticketId: ${e.message}", e)
            Result.failure(e)
        }
    }

    suspend fun appendReceiptPhotoUrl(
        ticketId: String,
        url: String
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val docRef = db.collection("tickets").document(ticketId)
            val updates = mapOf(
                "receiptPhotoUrls" to FieldValue.arrayUnion(url),
                "receiptPhotoUrl" to url,
                "receiptUploadedAt" to System.currentTimeMillis()
            )
            docRef.update(updates).await()
            Log.d("PhotoUploadDebug", "[4/4] Firestore update: SUCCESS (receiptPhotoUrls & receiptPhotoUrl for $ticketId)")
            Result.success(Unit)
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("PhotoUploadDebug", "[4/4] Firestore update: ERROR for $ticketId: ${e.message}", e)
            Result.failure(e)
        }
    }

    suspend fun submitCloseGate(
        buildingId: String,
        ticketId: String,
        otp: String? = null,
        receiptPhotoUrl: String? = null,
        mode: String? = null,
        reason: String? = null,
        notes: String? = null
    ): Result<CloseGateResponse> = withContext(Dispatchers.IO) {
        try {
            val token = getIdToken()
                ?: return@withContext Result.failure(IllegalStateException("User not authenticated"))

            val url = URL("${BashaCareConstants.BASE_API_URL}/api/tickets/close-gate")
            var conn: HttpURLConnection? = null
            try {
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 15_000
                    readTimeout = 25_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Authorization", "Bearer $token")
                }

                val jsonBody = JSONObject().apply {
                    put("buildingId", buildingId)
                    put("ticketId", ticketId)
                    if (!otp.isNullOrBlank()) put("otp", otp)
                    if (!receiptPhotoUrl.isNullOrBlank()) put("receiptPhotoUrl", receiptPhotoUrl)
                    if (!mode.isNullOrBlank()) put("mode", mode)
                    if (!reason.isNullOrBlank()) {
                        put("overrideReason", reason)
                        put("reason", reason)
                    }
                    if (!notes.isNullOrBlank()) {
                        put("note", notes)
                        put("notes", notes)
                    }
                }

                conn.outputStream.use { os ->
                    os.write(jsonBody.toString().toByteArray(Charsets.UTF_8))
                }

                val statusCode = conn.responseCode
                val stream = if (statusCode in 200..299) conn.inputStream else conn.errorStream
                val text = stream?.use { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() } ?: ""

                val json = if (text.isNotBlank()) try { JSONObject(text) } catch (_: Exception) { JSONObject() } else JSONObject()
                val isLocked = json.optBoolean("isLocked", false)
                val err = json.optString("error", "")
                val msg = json.optString("message", "").ifBlank { err }
                val code = json.optString("code", "").ifBlank { err }

                val response = CloseGateResponse(
                    statusCode = statusCode,
                    success = statusCode in 200..299,
                    isLocked = isLocked,
                    message = msg,
                    errorCode = code
                )

                if (statusCode in 200..299) {
                    setOtpError(ticketId, null)
                    Result.success(response)
                } else {
                    Result.success(response)
                }
            } finally {
                conn?.disconnect()
            }
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Result.failure(e)
        }
    }

    suspend fun verifyReceipt(
        buildingId: String,
        ticketId: String
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val token = getIdToken()
                ?: return@withContext Result.failure(IllegalStateException("User not authenticated"))

            val url = URL("${BashaCareConstants.BASE_API_URL}/api/tickets/verify-receipt")
            var conn: HttpURLConnection? = null
            try {
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 15_000
                    readTimeout = 25_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Authorization", "Bearer $token")
                }

                val jsonBody = JSONObject().apply {
                    put("buildingId", buildingId)
                    put("ticketId", ticketId)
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
                    val json = if (text.isNotBlank()) try { JSONObject(text) } catch (_: Exception) { JSONObject() } else JSONObject()
                    val err = json.optString("error", "Verification failed ($statusCode)")
                    Result.failure(Exception(err))
                }
            } finally {
                conn?.disconnect()
            }
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Result.failure(e)
        }
    }
}
