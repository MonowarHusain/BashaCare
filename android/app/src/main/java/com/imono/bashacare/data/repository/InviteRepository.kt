package com.imono.bashacare.data.repository

import com.google.firebase.auth.FirebaseAuth
import com.imono.bashacare.util.BashaCareConstants
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

data class ExistingInviteUser(
    val uid: String,
    val fullName: String,
    val email: String,
    val existingRoleInBuilding: String?,
    val existingFlatsInBuilding: List<String>,
    val hasOtherBuildings: Boolean
)

sealed class InviteResult {
    data class Invited(val uid: String, val email: String, val flatId: String, val role: String) : InviteResult()
    data class Merged(val uid: String, val flatIds: List<String>) : InviteResult()
    data class Conflict(val message: String, val existingUser: ExistingInviteUser) : InviteResult()
    data class Error(val message: String) : InviteResult()
}

class InviteRepository(
    private val auth: FirebaseAuth = FirebaseAuth.getInstance()
) {
    suspend fun inviteMember(
        buildingId: String,
        email: String,
        tempName: String,
        role: String,
        flatId: String,
        mergeExisting: Boolean = false
    ): InviteResult {
        val currentUser = auth.currentUser
            ?: return InviteResult.Error("You must be signed in to invite members.")

        val idToken = try {
            currentUser.getIdToken(true).await()?.token
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            return InviteResult.Error(e.localizedMessage ?: "Failed to obtain auth token.")
        }

        if (idToken.isNullOrBlank()) {
            return InviteResult.Error("Failed to obtain Firebase ID token.")
        }

        return withContext(Dispatchers.IO) {
            var conn: HttpURLConnection? = null
            try {
                val url = URL(BashaCareConstants.ENDPOINT_INVITE_MEMBER)
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 20_000
                    readTimeout = 25_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                    setRequestProperty("Accept", "application/json")
                    setRequestProperty("Authorization", "Bearer $idToken")
                }

                val payload = JSONObject().apply {
                    put("buildingId", buildingId.trim())
                    put("email", email.trim().lowercase())
                    put("tempName", tempName.trim())
                    put("role", role.trim().lowercase())
                    put("flatId", flatId.trim())
                    put("mergeExisting", mergeExisting)
                }

                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(payload.toString())
                    writer.flush()
                }

                val statusCode = conn.responseCode
                val stream = if (statusCode in 200..299) conn.inputStream else conn.errorStream
                val rawBody = if (stream != null) {
                    BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
                } else {
                    ""
                }

                val json = try {
                    if (rawBody.isNotBlank()) JSONObject(rawBody) else JSONObject()
                } catch (_: Exception) {
                    JSONObject()
                }

                when (statusCode) {
                    200 -> {
                        val status = json.optString("status")
                        if (status == "merged") {
                            val arr = json.optJSONArray("flatIds")
                            val flats = mutableListOf<String>()
                            if (arr != null) {
                                for (i in 0 until arr.length()) {
                                    val f = arr.optString(i).trim()
                                    if (f.isNotEmpty()) flats.add(f)
                                }
                            }
                            InviteResult.Merged(
                                uid = json.optString("uid"),
                                flatIds = flats
                            )
                        } else {
                            InviteResult.Invited(
                                uid = json.optString("uid"),
                                email = json.optString("email", email.trim().lowercase()),
                                flatId = json.optString("flatId", flatId.trim().uppercase()),
                                role = json.optString("role", role.trim().lowercase())
                            )
                        }
                    }

                    409 -> {
                        val code = json.optString("code")
                        if (code == "EMAIL_ALREADY_REGISTERED") {
                            val existingObj = json.optJSONObject("existingUser") ?: JSONObject()
                            val arr = existingObj.optJSONArray("existingFlatsInBuilding")
                            val existingFlats = mutableListOf<String>()
                            if (arr != null) {
                                for (i in 0 until arr.length()) {
                                    val f = arr.optString(i).trim()
                                    if (f.isNotEmpty()) existingFlats.add(f)
                                }
                            }
                            val existingRoleRaw = if (existingObj.isNull("existingRoleInBuilding")) {
                                null
                            } else {
                                existingObj.optString("existingRoleInBuilding").takeIf { it.isNotBlank() }
                            }
                            InviteResult.Conflict(
                                message = json.optString(
                                    "message",
                                    "This email is already registered on BashaCare."
                                ),
                                existingUser = ExistingInviteUser(
                                    uid = existingObj.optString("uid"),
                                    fullName = existingObj.optString("fullName"),
                                    email = existingObj.optString("email", email.trim().lowercase()),
                                    existingRoleInBuilding = existingRoleRaw,
                                    existingFlatsInBuilding = existingFlats,
                                    hasOtherBuildings = existingObj.optBoolean("hasOtherBuildings", false)
                                )
                            )
                        } else {
                            InviteResult.Error(
                                json.optString("error", json.optString("message", "Conflict error (409)."))
                            )
                        }
                    }

                    else -> {
                        val errMsg = json.optString("error")
                            .ifBlank { json.optString("message") }
                            .ifBlank { "Invite request failed (HTTP $statusCode)." }
                        InviteResult.Error(errMsg)
                    }
                }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                InviteResult.Error(e.localizedMessage ?: "Network error while sending invite.")
            } finally {
                conn?.disconnect()
            }
        }
    }
}
