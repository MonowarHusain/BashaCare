package com.imono.bashacare.data.repository

import android.util.Log
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.imono.bashacare.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.Base64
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

    private suspend fun getIdToken(forceRefresh: Boolean = false): String? {
        val currentUser = auth.currentUser ?: return null
        return try {
            currentUser.getIdToken(forceRefresh).await().token
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("PhotoUploadDebug", "[2/4] Failed getting Firebase ID token (forceRefresh=$forceRefresh): ${e.message}", e)
            null
        }
    }

    private fun extractServerErrorDetail(rawText: String, fallback: String): String {
        if (rawText.isBlank()) return fallback
        return try {
            val json = JSONObject(rawText)
            json.optString("message").ifBlank {
                json.optString("error").ifBlank {
                    json.optString("code").ifBlank { rawText.take(160) }
                }
            }
        } catch (_: Exception) {
            rawText.take(160)
        }
    }

    private suspend fun fetchUploadSignatureOnce(
        token: String,
        buildingId: String,
        ticketId: String
    ): Pair<Int, Result<UploadSignature>> {
        val baseUrl = BuildConfig.API_BASE_URL.trimEnd('/')
        val signEndpoint = "$baseUrl/api/upload-sign"
        var postStatus = 0
        var postErrDetail = ""

        // Primary: POST /api/upload-sign (matches Web imageUpload.ts)
        var postConn: HttpURLConnection? = null
        try {
            postConn = (URL(signEndpoint).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                instanceFollowRedirects = false
                connectTimeout = 20_000
                readTimeout = 30_000
                doOutput = true
                setRequestProperty("Accept", "application/json")
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
                setRequestProperty("Authorization", "Bearer $token")
            }

            val jsonBody = JSONObject().apply {
                put("buildingId", buildingId)
                put("ticketId", ticketId)
            }.toString().toByteArray(Charsets.UTF_8)
            postConn.setFixedLengthStreamingMode(jsonBody.size)
            postConn.outputStream.use { os -> os.write(jsonBody) }

            postStatus = postConn.responseCode
            if (postStatus in 300..399) {
                val loc = postConn.getHeaderField("Location").orEmpty()
                postErrDetail = "Redirect HTTP $postStatus to $loc"
                Log.w("PhotoUploadDebug", "[2/4] Signing POST $signEndpoint -> HTTP $postStatus ($loc)")
            } else {
                val stream = if (postStatus in 200..299) postConn.inputStream else postConn.errorStream
                val text = stream?.use { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() } ?: ""
                Log.d("PhotoUploadDebug", "[2/4] Signing POST $signEndpoint -> HTTP $postStatus")
                if (postStatus in 200..299) {
                    val json = JSONObject(text)
                    val sig = UploadSignature(
                        token = json.getString("token"),
                        expire = json.optLong("expire", System.currentTimeMillis() / 1000 + 1800),
                        signature = json.getString("signature"),
                        publicKey = json.getString("publicKey"),
                        folder = json.optString("folder", "/bashacare/$buildingId/tickets/$ticketId")
                    )
                    return postStatus to Result.success(sig)
                }
                postErrDetail = extractServerErrorDetail(text, "HTTP $postStatus")
                Log.w("PhotoUploadDebug", "[2/4] Signing POST failed ($postStatus): $postErrDetail")
            }
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            postErrDetail = e.message ?: "Network error"
            Log.w("PhotoUploadDebug", "[2/4] Signing POST exception: $postErrDetail", e)
        } finally {
            postConn?.disconnect()
        }

        // Fallback: GET /api/imagekit/auth
        val authEndpoint = "$baseUrl/api/imagekit/auth"
        var authConn: HttpURLConnection? = null
        try {
            authConn = (URL(authEndpoint).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                instanceFollowRedirects = false
                connectTimeout = 20_000
                readTimeout = 30_000
                setRequestProperty("Accept", "application/json")
                setRequestProperty("Authorization", "Bearer $token")
            }

            val authStatus = authConn.responseCode
            if (authStatus in 300..399) {
                val loc = authConn.getHeaderField("Location").orEmpty()
                val err = "Redirect HTTP $authStatus to $loc"
                Log.e("PhotoUploadDebug", "[2/4] Signing GET $authEndpoint -> $err")
                return authStatus to Result.failure(IllegalStateException("Sign $authStatus: $err"))
            }

            val stream = if (authStatus in 200..299) authConn.inputStream else authConn.errorStream
            val text = stream?.use { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() } ?: ""
            Log.d("PhotoUploadDebug", "[2/4] Signing GET $authEndpoint -> HTTP $authStatus")

            if (authStatus in 200..299) {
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
                return authStatus to Result.success(sig)
            }

            val authErrDetail = extractServerErrorDetail(text, "HTTP $authStatus")
            val combinedMsg = "Sign HTTP $authStatus: $authErrDetail (primary POST $postStatus: $postErrDetail)"
            Log.e("PhotoUploadDebug", "[2/4] $combinedMsg")
            val effectiveCode = if (postStatus == 401 || authStatus == 401) 401 else authStatus
            return effectiveCode to Result.failure(IllegalStateException(combinedMsg))
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            val errMsg = e.localizedMessage ?: "Signing network error"
            Log.e("PhotoUploadDebug", "[2/4] Signing GET exception: $errMsg", e)
            return postStatus to Result.failure(IllegalStateException("Sign error ($errMsg; POST $postStatus: $postErrDetail)", e))
        } finally {
            authConn?.disconnect()
        }
    }

    suspend fun requestUploadSignature(
        buildingId: String,
        ticketId: String
    ): Result<UploadSignature> = withContext(Dispatchers.IO) {
        val initialToken = getIdToken(forceRefresh = false)
            ?: return@withContext Result.failure(IllegalStateException("Authentication required: please sign in again."))

        val (statusCode, firstResult) = fetchUploadSignatureOnce(initialToken, buildingId, ticketId)
        if (firstResult.isSuccess) return@withContext firstResult

        // Retry once with a force-refreshed Firebase ID token on 401
        if (statusCode == 401) {
            Log.w("PhotoUploadDebug", "[2/4] Received HTTP 401; retrying with force-refreshed ID token")
            val refreshedToken = getIdToken(forceRefresh = true)
            if (!refreshedToken.isNullOrBlank()) {
                val (_, retryResult) = fetchUploadSignatureOnce(refreshedToken, buildingId, ticketId)
                return@withContext retryResult
            }
        }
        firstResult
    }

    suspend fun uploadWebPToImageKit(
        file: File,
        sig: UploadSignature,
        fileName: String = "photo_${UUID.randomUUID()}.webp"
    ): Result<String> = withContext(Dispatchers.IO) {
        if (!file.exists() || file.length() == 0L) {
            return@withContext Result.failure(IllegalStateException("Compressed file missing or empty: ${file.absolutePath}"))
        }
        val cleanFileName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
        val rawBytes = file.readBytes()
        val dataUri = "data:image/webp;base64," + Base64.getEncoder().encodeToString(rawBytes)

        val boundary = "BashaCareBoundary${System.currentTimeMillis()}"
        val lineEnd = "\r\n"
        val bodyBaos = ByteArrayOutputStream()

        fun appendTextField(name: String, value: String) {
            bodyBaos.write("--$boundary$lineEnd".toByteArray(Charsets.UTF_8))
            bodyBaos.write("Content-Disposition: form-data; name=\"$name\"$lineEnd".toByteArray(Charsets.UTF_8))
            bodyBaos.write("Content-Type: text/plain; charset=UTF-8$lineEnd$lineEnd".toByteArray(Charsets.UTF_8))
            bodyBaos.write(value.toByteArray(Charsets.UTF_8))
            bodyBaos.write(lineEnd.toByteArray(Charsets.UTF_8))
        }

        appendTextField("file", dataUri)
        appendTextField("fileName", cleanFileName)
        appendTextField("folder", sig.folder)
        appendTextField("publicKey", sig.publicKey)
        appendTextField("signature", sig.signature)
        appendTextField("expire", sig.expire.toString())
        appendTextField("token", sig.token)
        appendTextField("useUniqueFileName", "true")
        bodyBaos.write("--$boundary--$lineEnd".toByteArray(Charsets.UTF_8))

        val payloadBytes = bodyBaos.toByteArray()

        var conn: HttpURLConnection? = null
        try {
            val url = URL("https://upload.imagekit.io/api/v1/files/upload")
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                instanceFollowRedirects = false
                connectTimeout = 20_000
                readTimeout = 45_000
                doOutput = true
                doInput = true
                useCaches = false
                setFixedLengthStreamingMode(payloadBytes.size)
                setRequestProperty("Accept", "application/json")
                setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")
            }

            conn.outputStream.use { os ->
                os.write(payloadBytes)
                os.flush()
            }

            val statusCode = conn.responseCode
            val stream = if (statusCode in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.use { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() } ?: ""

            val parsed = parseImageKitUploadResponse(statusCode, text)
            parsed.onSuccess { imageUrl ->
                Log.d("PhotoUploadDebug", "[3/4] ImageKit POST -> HTTP $statusCode ($imageUrl)")
            }.onFailure { err ->
                Log.e("PhotoUploadDebug", "[3/4] ImageKit POST -> HTTP $statusCode (${err.message})")
            }
            parsed
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("PhotoUploadDebug", "[3/4] ImageKit POST -> Exception: ${e.message}", e)
            Result.failure(e)
        } finally {
            conn?.disconnect()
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
                "photoUrls" to FieldValue.arrayUnion(url),
                "updatedAt" to System.currentTimeMillis()
            )
            docRef.update(updates).await()
            Log.d("PhotoUploadDebug", "[4/4] Firestore update tickets/$ticketId -> OK (issuePhotoUrls & photoUrls)")
            Result.success(Unit)
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("PhotoUploadDebug", "[4/4] Firestore update tickets/$ticketId -> ERROR: ${e.message}", e)
            Result.failure(e)
        }
    }

    suspend fun appendProofPhotoUrl(
        ticketId: String,
        url: String
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val docRef = db.collection("tickets").document(ticketId)
            val updates = mapOf(
                "proofPhotoUrls" to FieldValue.arrayUnion(url),
                "updatedAt" to System.currentTimeMillis()
            )
            docRef.update(updates).await()
            Log.d("PhotoUploadDebug", "[4/4] Firestore update tickets/$ticketId -> OK (proofPhotoUrls)")
            Result.success(Unit)
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("PhotoUploadDebug", "[4/4] Firestore update tickets/$ticketId -> ERROR: ${e.message}", e)
            Result.failure(e)
        }
    }

    suspend fun appendReceiptPhotoUrl(
        ticketId: String,
        url: String
    ): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val now = System.currentTimeMillis()
            val docRef = db.collection("tickets").document(ticketId)
            val updates = mapOf(
                "receiptPhotoUrls" to FieldValue.arrayUnion(url),
                "receiptPhotoUrl" to url,
                "receiptUploadedAt" to now,
                "updatedAt" to now
            )
            docRef.update(updates).await()
            Log.d("PhotoUploadDebug", "[4/4] Firestore update tickets/$ticketId -> OK (receiptPhotoUrls & receiptPhotoUrl)")
            Result.success(Unit)
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("PhotoUploadDebug", "[4/4] Firestore update tickets/$ticketId -> ERROR: ${e.message}", e)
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
            val token = getIdToken(forceRefresh = false)
                ?: return@withContext Result.failure(IllegalStateException("User not authenticated"))

            val baseUrl = BuildConfig.API_BASE_URL.trimEnd('/')
            val url = URL("$baseUrl/api/tickets/close-gate")
            var conn: HttpURLConnection? = null
            try {
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    instanceFollowRedirects = false
                    connectTimeout = 20_000
                    readTimeout = 30_000
                    doOutput = true
                    setRequestProperty("Accept", "application/json")
                    setRequestProperty("Content-Type", "application/json; charset=utf-8")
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
            val token = getIdToken(forceRefresh = false)
                ?: return@withContext Result.failure(IllegalStateException("User not authenticated"))

            val baseUrl = BuildConfig.API_BASE_URL.trimEnd('/')
            val url = URL("$baseUrl/api/tickets/verify-receipt")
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
                    val err = extractServerErrorDetail(text, "Verification failed ($statusCode)")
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

    companion object {
        private fun extractJsonStringField(json: String, field: String): String? {
            val regex = "\"$field\"\\s*:\\s*\"((?:\\\\.|[^\"\\\\])*)\"".toRegex()
            val match = regex.find(json) ?: return null
            return match.groupValues[1]
                .replace("\\/", "/")
                .replace("\\\"", "\"")
                .replace("\\\\", "\\")
                .trim()
        }

        /**
         * Parses ImageKit's `/api/v1/files/upload` JSON response and validates `https://` URLs.
         */
        fun parseImageKitUploadResponse(statusCode: Int, responseText: String): Result<String> {
            if (statusCode in 200..299) {
                val url = extractJsonStringField(responseText, "url").orEmpty()
                return if (url.startsWith("https://")) {
                    Result.success(url)
                } else if (url.isNotBlank()) {
                    Result.failure(IllegalStateException("ImageKit returned non-HTTPS url: $url"))
                } else {
                    Result.failure(IllegalStateException("ImageKit response missing url ($statusCode)"))
                }
            }
            val msg = extractJsonStringField(responseText, "message")
                ?: extractJsonStringField(responseText, "error")
                ?: responseText.trim().take(180).ifBlank { "HTTP $statusCode" }
            return Result.failure(IllegalStateException("ImageKit $statusCode: $msg"))
        }
    }
}
