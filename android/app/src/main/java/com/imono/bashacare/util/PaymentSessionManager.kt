package com.imono.bashacare.util

import android.content.Context
import android.util.Log
import org.json.JSONObject

data class PaymentSession(
    val paymentID: String,
    val billId: String,
    val buildingId: String,
    val uid: String,
    val amount: Double = 0.0,
    val createdAt: Long = System.currentTimeMillis(),
    val status: String = "initiated", // "initiated", "pending_verification", "completed", "failed", "cancelled"
    val isSandbox: Boolean = true
) {
    fun toJson(): String {
        val sb = StringBuilder()
        sb.append("{")
        sb.append("\"paymentID\":\"").append(escapeJson(paymentID)).append("\",")
        sb.append("\"billId\":\"").append(escapeJson(billId)).append("\",")
        sb.append("\"buildingId\":\"").append(escapeJson(buildingId)).append("\",")
        sb.append("\"uid\":\"").append(escapeJson(uid)).append("\",")
        sb.append("\"amount\":").append(amount).append(",")
        sb.append("\"createdAt\":").append(createdAt).append(",")
        sb.append("\"status\":\"").append(escapeJson(status)).append("\",")
        sb.append("\"isSandbox\":").append(isSandbox)
        sb.append("}")
        return sb.toString()
    }

    companion object {
        fun fromJson(jsonStr: String): PaymentSession? {
            return try {
                val pId = extractString(jsonStr, "paymentID") ?: return null
                val bId = extractString(jsonStr, "billId") ?: ""
                val bldgId = extractString(jsonStr, "buildingId") ?: ""
                val uId = extractString(jsonStr, "uid") ?: ""
                val amt = extractDouble(jsonStr, "amount") ?: 0.0
                val created = extractLong(jsonStr, "createdAt") ?: System.currentTimeMillis()
                val stat = extractString(jsonStr, "status") ?: "initiated"
                val sandbox = extractBoolean(jsonStr, "isSandbox") ?: true
                PaymentSession(
                    paymentID = pId,
                    billId = bId,
                    buildingId = bldgId,
                    uid = uId,
                    amount = amt,
                    createdAt = created,
                    status = stat,
                    isSandbox = sandbox
                )
            } catch (e: Exception) {
                System.err.println("PaymentSession.fromJson failed: ${e.message}")
                null
            }
        }

        private fun extractString(json: String, key: String): String? {
            val pattern = "\"$key\"\\s*:\\s*\"((?:\\\\.|[^\"])*)\"".toRegex()
            val match = pattern.find(json) ?: return null
            return unescapeJson(match.groupValues[1])
        }

        private fun extractLong(json: String, key: String): Long? {
            val pattern = "\"$key\"\\s*:\\s*(-?\\d+)".toRegex()
            val match = pattern.find(json) ?: return null
            return match.groupValues[1].toLongOrNull()
        }

        private fun extractDouble(json: String, key: String): Double? {
            val pattern = "\"$key\"\\s*:\\s*(-?\\d+(?:\\.\\d+)?)".toRegex()
            val match = pattern.find(json) ?: return null
            return match.groupValues[1].toDoubleOrNull()
        }

        private fun extractBoolean(json: String, key: String): Boolean? {
            val pattern = "\"$key\"\\s*:\\s*(true|false)".toRegex()
            val match = pattern.find(json) ?: return null
            return match.groupValues[1].toBooleanStrictOrNull()
        }

        private fun escapeJson(s: String): String {
            return s.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "\\r")
        }

        private fun unescapeJson(s: String): String {
            return s.replace("\\\"", "\"")
                .replace("\\\\", "\\")
                .replace("\\n", "\n")
                .replace("\\r", "\r")
        }
    }
}

object PaymentSessionManager {

    private const val PREFS_NAME = "bashacare_payment_sessions"
    private const val SESSION_TIMEOUT_MS = 30 * 60 * 1000L // 30 minutes

    private fun getKey(uid: String, buildingId: String): String {
        return "bkash_session_${uid.trim()}_${buildingId.trim()}"
    }

    fun saveSession(context: Context, session: PaymentSession) {
        if (session.uid.isBlank() || session.buildingId.isBlank()) return
        try {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit().putString(getKey(session.uid, session.buildingId), session.toJson()).apply()
        } catch (e: Exception) {
            Log.e("PaymentSessionManager", "Failed saving payment session: ${e.message}")
        }
    }

    fun getActiveSession(context: Context, uid: String, buildingId: String): PaymentSession? {
        if (uid.isBlank() || buildingId.isBlank()) return null
        try {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val jsonStr = prefs.getString(getKey(uid, buildingId), null) ?: return null
            val session = PaymentSession.fromJson(jsonStr) ?: return null
            val age = System.currentTimeMillis() - session.createdAt
            if (age > SESSION_TIMEOUT_MS) {
                clearActiveSession(context, uid, buildingId)
                return null
            }
            return session
        } catch (e: Exception) {
            Log.e("PaymentSessionManager", "Failed retrieving payment session: ${e.message}")
            return null
        }
    }

    fun clearActiveSession(context: Context, uid: String, buildingId: String) {
        if (uid.isBlank() || buildingId.isBlank()) return
        try {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit().remove(getKey(uid, buildingId)).apply()
        } catch (e: Exception) {
            Log.e("PaymentSessionManager", "Failed clearing payment session: ${e.message}")
        }
    }
}
