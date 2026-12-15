package com.imono.bashacare.data.repository

import android.util.Log
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.imono.bashacare.BuildConfig
import com.imono.bashacare.data.model.BuildingExpense
import com.imono.bashacare.data.model.DigestLog
import com.imono.bashacare.data.model.MaintenanceSchedule
import com.imono.bashacare.data.model.Notice
import com.imono.bashacare.data.model.ServiceBill
import com.imono.bashacare.data.model.toBuildingExpenseSafe
import com.imono.bashacare.data.model.toDigestLogSafe
import com.imono.bashacare.data.model.toMaintenanceScheduleSafe
import com.imono.bashacare.data.model.toServiceBillSafe
import com.imono.bashacare.util.BashaCareConstants
import com.imono.bashacare.util.DomainMath
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.Calendar

data class BkashCheckoutResult(
    val paymentID: String,
    val bkashURL: String,
    val isSandbox: Boolean = true
)

class AccountingRepository(
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance(),
    private val auth: FirebaseAuth = FirebaseAuth.getInstance()
) {

    // --- Firestore Realtime Flows ---

    fun getServiceBillsFlow(
        buildingId: String,
        activeRole: String = "",
        isApproved: Boolean = false,
        assignedFlats: List<String> = emptyList(),
        isTenant: Boolean = false,
        isOwner: Boolean = false,
        isAdmin: Boolean = false,
        isPureManager: Boolean = false,
        onError: ((String) -> Unit)? = null
    ): Flow<List<ServiceBill>> = callbackFlow {
        if (buildingId.isBlank() || !isApproved || activeRole.isBlank()) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }

        val isManagerOrAdmin = isAdmin || isPureManager || activeRole == "admin" || activeRole == "manager"
        val formattedFlats = assignedFlats.map { it.trim().uppercase() }.filter { it.isNotEmpty() }

        if (!isManagerOrAdmin && formattedFlats.isEmpty()) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }

        val baseQuery = db.collection("service_bills").whereEqualTo("buildingId", buildingId)
        val query = if (!isManagerOrAdmin && formattedFlats.isNotEmpty()) {
            baseQuery.whereIn("flatNumber", formattedFlats)
        } else {
            baseQuery
        }

        val listener = query.addSnapshotListener { snapshot, error ->
            if (error != null) {
                Log.e("AccountingRepo", "ServiceBills snapshot error: ${error.message}", error)
                onError?.invoke("(service_bills) ${error.localizedMessage ?: "Failed to load bills."}")
                return@addSnapshotListener
            }
            if (snapshot == null) return@addSnapshotListener
            val bills = snapshot.documents.mapNotNull { it.toServiceBillSafe() }
            trySend(bills)
        }
        awaitClose { listener.remove() }
    }

    fun getBuildingExpensesFlow(
        buildingId: String,
        activeRole: String = "",
        isApproved: Boolean = false,
        onError: ((String) -> Unit)? = null
    ): Flow<List<BuildingExpense>> = callbackFlow {
        if (
            buildingId.isBlank() ||
            !isApproved ||
            activeRole !in setOf("admin", "manager", "owner")
        ) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }
        val listener = db.collection("building_expenses")
            .whereEqualTo("buildingId", buildingId)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e("AccountingRepo", "Expenses snapshot error: ${error.message}", error)
                    onError?.invoke("(building_expenses) ${error.localizedMessage ?: "Failed to load expenses."}")
                    return@addSnapshotListener
                }
                if (snapshot == null) return@addSnapshotListener
                val expenses = snapshot.documents.mapNotNull { it.toBuildingExpenseSafe() }
                trySend(expenses)
            }
        awaitClose { listener.remove() }
    }

    fun getMaintenanceSchedulesFlow(
        buildingId: String,
        activeRole: String = "",
        isApproved: Boolean = false,
        onError: ((String) -> Unit)? = null
    ): Flow<List<MaintenanceSchedule>> = callbackFlow {
        if (buildingId.isBlank() || !isApproved || activeRole.isBlank()) {
            trySend(emptyList())
            close()
            return@callbackFlow
        }
        val listener = db.collection("maintenance_schedules")
            .whereEqualTo("buildingId", buildingId)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e("AccountingRepo", "Schedules snapshot error: ${error.message}", error)
                    onError?.invoke("(maintenance_schedules) ${error.localizedMessage ?: "Failed to load schedules."}")
                    return@addSnapshotListener
                }
                if (snapshot == null) return@addSnapshotListener
                val schedules = snapshot.documents.mapNotNull { it.toMaintenanceScheduleSafe() }
                trySend(schedules)
            }
        awaitClose { listener.remove() }
    }

    fun getDigestLogsFlow(
        buildingId: String,
        activeRole: String = "",
        isApproved: Boolean = false,
        onError: ((String) -> Unit)? = null
    ): Flow<List<DigestLog>> = callbackFlow {
        if (buildingId.isBlank() || !isApproved || activeRole != "admin") {
            trySend(emptyList())
            close()
            return@callbackFlow
        }
        val listener = db.collection("digest_logs")
            .whereEqualTo("buildingId", buildingId)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.e("AccountingRepo", "DigestLogs snapshot error: ${error.message}", error)
                    onError?.invoke("(digest_logs) ${error.localizedMessage ?: "Failed to load digest logs."}")
                    return@addSnapshotListener
                }
                if (snapshot == null) return@addSnapshotListener
                val logs = snapshot.documents.mapNotNull { it.toDigestLogSafe() }
                trySend(logs)
            }
        awaitClose { listener.remove() }
    }

    // --- Direct Firestore Writes ---

    suspend fun submitBillTrxId(
        billId: String,
        paymentMethod: String,
        trxId: String,
        paidByUid: String,
        paidByName: String
    ) {
        val now = System.currentTimeMillis()
        val billRef = db.collection("service_bills").document(billId)
        val updateMap = mapOf<String, Any>(
            "status" to "submitted",
            "paymentMethod" to paymentMethod,
            "trxId" to trxId.trim(),
            "paidByUid" to paidByUid,
            "paidByName" to paidByName,
            "submittedAt" to now
        )
        billRef.update(updateMap).await()
    }

    suspend fun toggleFlatMonthlyBillStatus(
        buildingId: String,
        flatNumber: String,
        monthKey: String,
        markPaid: Boolean,
        paymentChannel: String = "Cash",
        monthlyCharge: Double = 1500.0,
        adminUid: String = "",
        adminName: String = ""
    ) {
        if (buildingId.isBlank() || flatNumber.isBlank() || monthKey.isBlank()) return
        val docId = "${buildingId}_${monthKey}_${flatNumber.uppercase()}"
        val billRef = db.collection("service_bills").document(docId)

        val now = System.currentTimeMillis()
        if (markPaid) {
            val updateData = mapOf<String, Any>(
                "id" to docId,
                "buildingId" to buildingId,
                "monthKey" to monthKey,
                "flatNumber" to flatNumber.uppercase(),
                "baseCharge" to monthlyCharge,
                "totalDue" to monthlyCharge,
                "status" to "paid",
                "paymentMethod" to paymentChannel,
                "paidByUid" to adminUid,
                "paidByName" to adminName,
                "submittedAt" to now,
                "verifiedByUid" to adminUid,
                "verifiedByName" to adminName,
                "verifiedAt" to now,
                "receiptNumber" to "REC-$now"
            )
            billRef.set(updateData, com.google.firebase.firestore.SetOptions.merge()).await()
        } else {
            val updateData = mapOf<String, Any>(
                "status" to "unpaid",
                "trxId" to "",
                "paymentMethod" to ""
            )
            billRef.update(updateData).await()
        }
    }

    suspend fun recordCommonFundExpense(
        buildingId: String,
        category: String,
        amountTaka: Double,
        description: String,
        monthKey: String,
        createdByUid: String
    ) {
        if (buildingId.isBlank() || amountTaka <= 0) return
        val now = System.currentTimeMillis()
        val expenseRef = db.collection("building_expenses").document()
        val expenseData = mapOf<String, Any>(
            "id" to expenseRef.id,
            "buildingId" to buildingId,
            "category" to category,
            "amount" to amountTaka,
            "description" to description.trim(),
            "monthKey" to monthKey,
            "createdBy" to createdByUid,
            "createdAt" to now
        )
        expenseRef.set(expenseData).await()
    }

    suspend fun generateMonthlyBills(
        buildingId: String,
        monthKey: String,
        baseCharge: Double,
        wasaShare: Double,
        generatorShare: Double,
        otherCharge: Double,
        vacantDiscountPercent: Double,
        flatsWithVacancy: Set<String>,
        flatsList: List<String>
    ) {
        if (buildingId.isEmpty() || monthKey.isEmpty() || flatsList.isEmpty()) return
        val now = System.currentTimeMillis()

        for (flatNo in flatsList) {
            val docId = "${buildingId}_${monthKey}_${flatNo.uppercase()}"
            val docRef = db.collection("service_bills").document(docId)

            val existingSnap = docRef.get().await()
            val existingBill = existingSnap.toServiceBillSafe()

            // Skip if bill is already paid
            if (existingBill?.status == "paid") {
                continue
            }

            val isVacant = flatsWithVacancy.contains(flatNo.uppercase())
            val totalDue = DomainMath.calculateServiceBillTotal(
                baseCharge = baseCharge,
                wasaShare = wasaShare,
                generatorShare = generatorShare,
                otherCharge = otherCharge,
                isVacant = isVacant,
                vacantDiscountPercent = vacantDiscountPercent
            )

            val billToSave = ServiceBill(
                id = docId,
                buildingId = buildingId,
                monthKey = monthKey,
                flatNumber = flatNo.uppercase(),
                baseCharge = baseCharge,
                wasaShare = wasaShare,
                generatorShare = generatorShare,
                otherCharge = otherCharge,
                isVacant = isVacant,
                vacantDiscountPercent = vacantDiscountPercent,
                totalDue = totalDue,
                status = existingBill?.status ?: "unpaid",
                paymentMethod = existingBill?.paymentMethod ?: "",
                trxId = existingBill?.trxId ?: "",
                paidByUid = existingBill?.paidByUid ?: "",
                paidByName = existingBill?.paidByName ?: "",
                submittedAt = existingBill?.submittedAt ?: 0L,
                verifiedByUid = existingBill?.verifiedByUid ?: "",
                verifiedByName = existingBill?.verifiedByName ?: "",
                verifiedAt = existingBill?.verifiedAt ?: 0L,
                receiptNumber = existingBill?.receiptNumber ?: "",
                createdAt = existingBill?.createdAt ?: now
            )

            docRef.set(billToSave).await()
        }
    }

    suspend fun logBuildingExpense(
        buildingId: String,
        monthKey: String,
        type: String,
        title: String,
        amount: Double,
        date: Long,
        dieselLiters: Double = 0.0,
        generatorHours: Double = 0.0,
        pumpOrVendor: String = "",
        staffRole: String = "",
        notes: String = "",
        loggedByUid: String,
        loggedByName: String
    ) {
        val docRef = db.collection("building_expenses").document()
        val expense = BuildingExpense(
            id = docRef.id,
            buildingId = buildingId,
            monthKey = monthKey,
            type = type,
            title = title.trim(),
            amount = amount,
            date = if (date > 0) date else System.currentTimeMillis(),
            dieselLiters = dieselLiters,
            generatorHours = generatorHours,
            pumpOrVendor = pumpOrVendor.trim(),
            staffRole = staffRole.trim(),
            notes = notes.trim(),
            loggedByUid = loggedByUid,
            loggedByName = loggedByName,
            createdAt = System.currentTimeMillis()
        )
        docRef.set(expense).await()
    }

    suspend fun copyPreviousMonthPayroll(
        buildingId: String,
        fromMonthKey: String,
        toMonthKey: String,
        loggedByUid: String,
        loggedByName: String
    ): Int {
        if (buildingId.isEmpty() || fromMonthKey.isEmpty() || toMonthKey.isEmpty()) return 0
        val snap = db.collection("building_expenses")
            .whereEqualTo("buildingId", buildingId)
            .whereEqualTo("monthKey", fromMonthKey)
            .get()
            .await()

        val payrollItems = snap.documents.mapNotNull { it.toBuildingExpenseSafe() }
            .filter { it.type == "payroll" || it.type == "lift_amc" || it.type == "utility" }

        if (payrollItems.isEmpty()) return 0
        val now = System.currentTimeMillis()

        for (item in payrollItems) {
            val docRef = db.collection("building_expenses").document()
            val copied = item.copy(
                id = docRef.id,
                monthKey = toMonthKey,
                date = now,
                loggedByUid = loggedByUid,
                loggedByName = loggedByName,
                createdAt = now
            )
            docRef.set(copied).await()
        }
        return payrollItems.size
    }

    suspend fun upsertMaintenanceSchedule(schedule: MaintenanceSchedule) {
        val docId = schedule.id.ifEmpty { db.collection("maintenance_schedules").document().id }
        val toSave = schedule.copy(id = docId, updatedAt = System.currentTimeMillis())
        db.collection("maintenance_schedules").document(docId).set(toSave).await()
    }

    suspend fun markScheduleCompleted(schedule: MaintenanceSchedule) {
        val now = System.currentTimeMillis()
        val cal = Calendar.getInstance().apply {
            timeInMillis = now
            add(Calendar.MONTH, maxOf(1, schedule.intervalMonths))
        }
        val nextDue = cal.timeInMillis

        val docId = schedule.id
        if (docId.isEmpty()) return

        db.collection("maintenance_schedules").document(docId).update(
            mapOf(
                "lastCompletedAt" to now,
                "nextDueAt" to nextDue,
                "updatedAt" to now
            )
        ).await()
    }

    suspend fun postMaintenanceNotice(
        buildingId: String,
        schedule: MaintenanceSchedule,
        authorUid: String,
        authorName: String
    ) {
        val noticeRef = db.collection("notices").document()
        val title = "Maintenance Notice: ${schedule.title}"
        val body = "Urgent maintenance task '${schedule.title}' (${schedule.category}) requires attention. Managed by: $authorName."
        val notice = Notice(
            id = noticeRef.id,
            buildingId = buildingId,
            title = title,
            body = body,
            createdBy = authorUid,
            createdAt = System.currentTimeMillis()
        )
        noticeRef.set(notice).await()
    }

    // --- Authenticated Vercel Resend API Helpers ---

    private suspend fun getIdToken(forceRefresh: Boolean = false): String? {
        val currentUser = auth.currentUser ?: return null
        return try {
            currentUser.getIdToken(forceRefresh).await().token
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("AccountingRepo", "Error getting ID Token: ${e.message}")
            null
        }
    }

    private fun postBkashCreateOnce(token: String, billId: String): Pair<Int, Result<BkashCheckoutResult>> {
        val baseUrl = BuildConfig.API_BASE_URL.trimEnd('/')
        val url = URL("$baseUrl/api/bkash/create")
        var conn: HttpURLConnection? = null
        return try {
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

            val payload = JSONObject().apply {
                put("billId", billId)
                put("source", "android")
            }.toString().toByteArray(Charsets.UTF_8)
            conn.setFixedLengthStreamingMode(payload.size)
            conn.outputStream.use { os -> os.write(payload) }

            val statusCode = conn.responseCode
            if (statusCode in 300..399) {
                val loc = conn.getHeaderField("Location").orEmpty()
                return statusCode to Result.failure(IllegalStateException("Unexpected redirect HTTP $statusCode -> $loc"))
            }

            val stream = if (statusCode in 200..299) conn.inputStream else conn.errorStream
            val responseText = stream?.use {
                BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText()
            } ?: ""

            if (statusCode in 200..299) {
                val json = JSONObject(responseText)
                val bkashUrl = json.optString("bkashURL", "").trim()
                val paymentId = json.optString("paymentID", "").trim()
                val isSandbox = json.optBoolean("sandbox", true)
                if (bkashUrl.startsWith("https://")) {
                    statusCode to Result.success(BkashCheckoutResult(paymentId, bkashUrl, isSandbox))
                } else {
                    statusCode to Result.failure(IllegalStateException("Missing valid bKash checkout URL in response."))
                }
            } else {
                val errMsg = try {
                    val errJson = JSONObject(responseText)
                    errJson.optString("error").ifBlank {
                        errJson.optString("message").ifBlank { "HTTP $statusCode" }
                    }
                } catch (_: Exception) {
                    "HTTP $statusCode: ${responseText.take(160)}"
                }
                statusCode to Result.failure(IllegalStateException("HTTP $statusCode: $errMsg"))
            }
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            0 to Result.failure(e)
        } finally {
            conn?.disconnect()
        }
    }

    suspend fun createBkashCheckout(billId: String): Result<BkashCheckoutResult> = withContext(Dispatchers.IO) {
        val cleanBillId = billId.trim()
        if (cleanBillId.isEmpty()) {
            return@withContext Result.failure(IllegalArgumentException("Invalid bill ID"))
        }
        val initialToken = getIdToken(forceRefresh = false)
            ?: return@withContext Result.failure(IllegalStateException("User not authenticated"))

        val (statusCode, firstRes) = postBkashCreateOnce(initialToken, cleanBillId)
        if (firstRes.isSuccess) return@withContext firstRes

        if (statusCode == 401) {
            val refreshed = getIdToken(forceRefresh = true)
            if (!refreshed.isNullOrBlank()) {
                val (_, retryRes) = postBkashCreateOnce(refreshed, cleanBillId)
                return@withContext retryRes
            }
        }
        firstRes
    }

    suspend fun verifyBillPayment(
        buildingId: String,
        billId: String,
        paymentMethod: String? = null,
        trxId: String? = null,
        payerName: String? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val token = getIdToken()
                ?: return@withContext Result.failure(IllegalStateException("User not authenticated"))

            val url = URL(BashaCareConstants.ENDPOINT_VERIFY_BILL_PAYMENT)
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
                put("billId", billId)
                if (!paymentMethod.isNullOrEmpty()) put("paymentMethod", paymentMethod)
                if (!trxId.isNullOrEmpty()) put("trxId", trxId)
                if (!payerName.isNullOrEmpty()) put("payerName", payerName)
            }

            conn.outputStream.use { os ->
                os.write(jsonBody.toString().toByteArray(Charsets.UTF_8))
            }

            val statusCode = conn.responseCode
            val inputStream = if (statusCode in 200..299) conn.inputStream else conn.errorStream

            val responseText = inputStream?.use { stream ->
                BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).readText()
            } ?: ""

            if (statusCode in 200..299) {
                Result.success(responseText)
            } else {
                val errMsg = try {
                    JSONObject(responseText).optString("error", "HTTP $statusCode")
                } catch (_: Exception) {
                    "HTTP $statusCode: $responseText"
                }
                Result.failure(Exception(errMsg))
            }
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("AccountingRepo", "verifyBillPayment error: ${e.message}", e)
            Result.failure(e)
        }
    }

    suspend fun sendMonthlyDigest(
        buildingId: String,
        monthKey: String,
        dryRun: Boolean
    ): Result<JSONObject> = withContext(Dispatchers.IO) {
        try {
            val token = getIdToken()
                ?: return@withContext Result.failure(IllegalStateException("User not authenticated"))

            val url = URL(BashaCareConstants.ENDPOINT_SEND_MONTHLY_DIGEST)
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
                put("monthKey", monthKey)
                put("dryRun", dryRun)
            }

            conn.outputStream.use { os ->
                os.write(jsonBody.toString().toByteArray(Charsets.UTF_8))
            }

            val statusCode = conn.responseCode
            val inputStream = if (statusCode in 200..299) conn.inputStream else conn.errorStream

            val responseText = inputStream?.use { stream ->
                BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).readText()
            } ?: ""

            if (statusCode in 200..299) {
                val jsonRes = JSONObject(responseText)
                Result.success(jsonRes)
            } else {
                val errMsg = try {
                    JSONObject(responseText).optString("error", "HTTP $statusCode")
                } catch (_: Exception) {
                    "HTTP $statusCode: $responseText"
                }
                Result.failure(Exception(errMsg))
            }
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e("AccountingRepo", "sendMonthlyDigest error: ${e.message}", e)
            Result.failure(e)
        }
    }
}
