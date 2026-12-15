package com.imono.bashacare.util

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintManager
import android.provider.MediaStore
import android.util.Log
import android.widget.Toast
import androidx.core.content.FileProvider
import com.google.firebase.auth.FirebaseAuth
import com.imono.bashacare.BuildConfig
import com.imono.bashacare.ui.i18n.Language
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

class PdfException(
    val code: String,
    message: String,
    val httpStatus: Int = 0
) : Exception(message)

object PdfService {

    private const val TAG = "PdfService"

    /**
     * Clear all cached PDF documents when user logs out or switches account/building.
     */
    fun clearAccountDocumentCache(context: Context) {
        try {
            val docsDir = File(context.cacheDir, "documents")
            if (docsDir.exists()) {
                docsDir.deleteRecursively()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed clearing document cache: ${e.message}")
        }
    }

    /**
     * Fetch PDF bytes from the authoritative shared backend API (`POST /api/documents/pdf`).
     */
    suspend fun fetchSharedPdf(
        context: Context,
        type: String, // "service_bill" | "payment_receipt" | "repair_expense_receipt" | "committee_monthly_statement" | "flat_financial_statement"
        buildingId: String,
        lang: Language = Language.EN,
        paperSize: String = "a4",
        billId: String? = null,
        ticketId: String? = null,
        monthKey: String? = null,
        flatNumber: String? = null
    ): Result<File> = withContext(Dispatchers.IO) {
        val currentUser = FirebaseAuth.getInstance().currentUser
            ?: return@withContext Result.failure(PdfException("UNAUTHORIZED", "User not authenticated"))

        val uid = currentUser.uid
        val langCode = if (lang == Language.BN) "bn" else "en"

        try {
            val token = currentUser.getIdToken(false).await().token
                ?: return@withContext Result.failure(PdfException("UNAUTHORIZED", "Failed to obtain authentication token"))

            val baseUrl = BuildConfig.API_BASE_URL.trimEnd('/')
            val url = URL("$baseUrl/api/documents/pdf")

            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 15_000
                readTimeout = 35_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Accept", "application/pdf")
                setRequestProperty("Authorization", "Bearer $token")
            }

            val payloadJson = JSONObject().apply {
                put("type", type)
                put("buildingId", buildingId)
                put("lang", langCode)
                put("paperSize", paperSize)
                if (!billId.isNullOrBlank()) put("billId", billId)
                if (!ticketId.isNullOrBlank()) put("ticketId", ticketId)
                if (!monthKey.isNullOrBlank()) put("monthKey", monthKey)
                if (!flatNumber.isNullOrBlank()) put("flatNumber", flatNumber)
                put("download", false)
            }.toString().toByteArray(Charsets.UTF_8)

            conn.setFixedLengthStreamingMode(payloadJson.size)
            conn.outputStream.use { os -> os.write(payloadJson) }

            val statusCode = conn.responseCode
            val contentType = conn.contentType.orEmpty()

            if (statusCode in 200..299 && contentType.contains("application/pdf")) {
                val docNumberHeader = conn.getHeaderField("X-BashaCare-Document-Id")
                    ?.replace("[^A-Za-z0-9_-]".toRegex(), "")
                    ?: "${type}_${System.currentTimeMillis()}"

                val cacheDir = File(context.cacheDir, "documents/$uid/$buildingId").apply { mkdirs() }
                val pdfFile = File(cacheDir, "$docNumberHeader.pdf")

                conn.inputStream.use { input ->
                    FileOutputStream(pdfFile).use { output ->
                        input.copyTo(output)
                    }
                }
                return@withContext Result.success(pdfFile)
            }

            // Error handling
            val stream = conn.errorStream ?: conn.inputStream
            val responseText = stream?.use { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() }.orEmpty()

            var errCode: String
            var errMessage: String
            try {
                val errObj = JSONObject(responseText)
                errCode = errObj.optString("code").ifBlank { errObj.optString("error", "HTTP_$statusCode") }
                errMessage = errObj.optString("message").ifBlank { mapErrorCodeToMessage(errCode, lang) }
            } catch (_: Exception) {
                errCode = "HTTP_$statusCode"
                errMessage = "HTTP $statusCode: ${responseText.take(120)}"
            }

            Result.failure(PdfException(errCode, errMessage, statusCode))
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Log.e(TAG, "PDF API request failed: ${e.message}", e)
            Result.failure(e)
        }
    }

    private fun mapErrorCodeToMessage(code: String, lang: Language): String {
        val isBn = lang == Language.BN
        return when (code) {
            "FORBIDDEN_CROSS_BUILDING" -> if (isBn) "অন্য বিল্ডিংয়ের তথ্য অ্যাক্সেস করা যাবে না।" else "Cross-building document access denied."
            "FORBIDDEN_FLAT_ACCESS" -> if (isBn) "নির্দিষ্ট ফ্ল্যাটের তথ্য অ্যাক্সেস করার অনুমতি নেই।" else "Flat access denied."
            "TENANT_MOVE_IN_RESTRICTED" -> if (isBn) "ভাড়াটিয়া আসার আগের নথি অ্যাক্সেস করা যাবে না।" else "Tenant access restricted prior to move-in date."
            "FORBIDDEN_TENANT_REPAIR_EXPENSE" -> if (isBn) "ভাড়াটিয়াদের জন্য মেরামত খরচের রসিদ প্রযোজ্য নয়।" else "Tenants are not authorized to view repair expense receipts."
            "FORBIDDEN_OWNER_TICKET" -> if (isBn) "অন্য ফ্ল্যাটের মেরামত রসিদ দেখা যাবে না।" else "Private ticket receipt access denied."
            "FORBIDDEN_TENANT_LEDGER" -> if (isBn) "ভাড়াটিয়াদের জন্য কমিটির আর্থিক বিবরণী প্রযোজ্য নয়।" else "Tenants are not authorized to view committee financial statements."
            "BILL_NOT_PAID_OR_VERIFIED" -> if (isBn) "বিলটি পরিশোধ বা যাচাই না হওয়া পর্যন্ত রসিদ তৈরি করা যাবে না।" else "Receipt available only for verified paid bills."
            "PDF_RENDERER_UNAVAILABLE" -> if (isBn) "পিডিএফ সার্ভিস সাময়িকভাবে ব্যস্ত। একটু পর চেষ্টা করুন।" else "PDF renderer temporarily unavailable. Please retry."
            else -> if (isBn) "পিডিএফ নথিপত্র তৈরি করতে ব্যর্থ হয়েছে ($code)" else "Failed to generate PDF document ($code)"
        }
    }

    fun openPdfPreview(context: Context, pdfFile: File, title: String = "Document Preview") {
        try {
            val authority = "${context.packageName}.fileprovider"
            val uri: Uri = FileProvider.getUriForFile(context, authority, pdfFile)
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/pdf")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(Intent.createChooser(intent, title).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            })
        } catch (e: Exception) {
            Log.e(TAG, "Cannot open PDF preview: ${e.message}")
            Toast.makeText(context, "No PDF viewer app found to view document.", Toast.LENGTH_SHORT).show()
        }
    }

    fun sharePdf(context: Context, pdfFile: File, title: String = "Share PDF Document") {
        try {
            val authority = "${context.packageName}.fileprovider"
            val uri: Uri = FileProvider.getUriForFile(context, authority, pdfFile)
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "application/pdf"
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            context.startActivity(Intent.createChooser(intent, title).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            })
        } catch (e: Exception) {
            Log.e(TAG, "Cannot share PDF: ${e.message}")
            Toast.makeText(context, "Could not launch share for PDF document.", Toast.LENGTH_SHORT).show()
        }
    }

    fun printPdf(context: Context, pdfFile: File, jobName: String = "BashaCare_Document") {
        try {
            val printManager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager
                ?: run {
                    Toast.makeText(context, "Printing not supported on this device.", Toast.LENGTH_SHORT).show()
                    return
                }

            val printAdapter = object : PrintDocumentAdapter() {
                override fun onLayout(
                    oldAttributes: PrintAttributes?,
                    newAttributes: PrintAttributes?,
                    cancellationSignal: android.os.CancellationSignal?,
                    callback: LayoutResultCallback?,
                    extras: android.os.Bundle?
                ) {
                    if (cancellationSignal?.isCanceled == true) {
                        callback?.onLayoutCancelled()
                        return
                    }
                    val info = android.print.PrintDocumentInfo.Builder(jobName)
                        .setContentType(android.print.PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                        .setPageCount(1)
                        .build()
                    callback?.onLayoutFinished(info, true)
                }

                override fun onWrite(
                    pages: Array<out android.print.PageRange>?,
                    destination: android.os.ParcelFileDescriptor?,
                    cancellationSignal: android.os.CancellationSignal?,
                    callback: WriteResultCallback?
                ) {
                    if (destination == null) {
                        callback?.onWriteFailed("File descriptor null")
                        return
                    }
                    try {
                        pdfFile.inputStream().use { input ->
                            FileOutputStream(destination.fileDescriptor).use { output ->
                                input.copyTo(output)
                            }
                        }
                        callback?.onWriteFinished(arrayOf(android.print.PageRange.ALL_PAGES))
                    } catch (e: Exception) {
                        callback?.onWriteFailed(e.message)
                    }
                }
            }

            printManager.print(jobName, printAdapter, PrintAttributes.Builder().build())
        } catch (e: Exception) {
            Log.e(TAG, "Failed printing PDF: ${e.message}")
            Toast.makeText(context, "Could not print document: ${e.message}", Toast.LENGTH_SHORT).show()
        }
    }

    suspend fun downloadPdfToStorage(context: Context, pdfFile: File, fileName: String): Result<String> = withContext(Dispatchers.IO) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val resolver = context.contentResolver
                val contentValues = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
                    put(MediaStore.MediaColumns.MIME_TYPE, "application/pdf")
                    put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/BashaCare")
                }
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, contentValues)
                    ?: return@withContext Result.failure(Exception("Failed creating download media entry"))

                resolver.openOutputStream(uri)?.use { os ->
                    pdfFile.inputStream().use { isStream -> isStream.copyTo(os) }
                }
                Result.success("Saved to Downloads/BashaCare/$fileName")
            } else {
                val downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                val targetFile = File(downloadsDir, fileName)
                pdfFile.inputStream().use { isStream ->
                    FileOutputStream(targetFile).use { os -> isStream.copyTo(os) }
                }
                Result.success("Saved to ${targetFile.absolutePath}")
            }
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            Result.failure(e)
        }
    }

    /**
     * Fail closed whenever the server responded (authorization, financial gate,
     * validation, or any HTTP 4xx/5xx / unknown HTTP error). Only pure pre-HTTP
     * connectivity failures may invoke an optional local print fallback.
     */
    internal fun shouldBlockLocalFallback(err: Throwable): Boolean {
        return err is PdfException
    }

    enum class Action { PREVIEW, SHARE, PRINT, DOWNLOAD }

    fun executeDocumentAction(
        context: Context,
        scope: CoroutineScope,
        action: Action,
        type: String,
        buildingId: String,
        lang: Language = Language.EN,
        paperSize: String = "a4",
        billId: String? = null,
        ticketId: String? = null,
        monthKey: String? = null,
        flatNumber: String? = null,
        fallbackLocalPrint: (() -> Unit)? = null
    ) {
        Toast.makeText(context, if (lang == Language.BN) "নথি তৈরি করা হচ্ছে..." else "Generating PDF document...", Toast.LENGTH_SHORT).show()
        scope.launch {
            val result = fetchSharedPdf(
                context = context,
                type = type,
                buildingId = buildingId,
                lang = lang,
                paperSize = paperSize,
                billId = billId,
                ticketId = ticketId,
                monthKey = monthKey,
                flatNumber = flatNumber
            )

            result.onSuccess { pdfFile ->
                when (action) {
                    Action.PREVIEW -> openPdfPreview(context, pdfFile, "Document Preview")
                    Action.SHARE -> sharePdf(context, pdfFile, "Share PDF")
                    Action.PRINT -> printPdf(context, pdfFile, "BashaCare_Doc")
                    Action.DOWNLOAD -> {
                        val fileName = "${type}_${System.currentTimeMillis()}.pdf"
                        val dlRes = downloadPdfToStorage(context, pdfFile, fileName)
                        dlRes.onSuccess { msg -> Toast.makeText(context, msg, Toast.LENGTH_SHORT).show() }
                        dlRes.onFailure { err -> Toast.makeText(context, err.message, Toast.LENGTH_SHORT).show() }
                    }
                }
            }.onFailure { err ->
                if (shouldBlockLocalFallback(err)) {
                    val pdfErr = err as PdfException
                    // Fail closed on ALL server/HTTP rejections, including unknown HTTP errors
                    Log.w(TAG, "PDF request rejected by server (${pdfErr.code}, HTTP ${pdfErr.httpStatus}): ${err.message}. Local fallback blocked.")
                    Toast.makeText(context, err.message ?: "Access Denied.", Toast.LENGTH_LONG).show()
                } else if (fallbackLocalPrint != null) {
                    Log.w(TAG, "Shared PDF fetch transport failure ($type): ${err.message}. Invoking local fallback.")
                    fallbackLocalPrint.invoke()
                } else {
                    Toast.makeText(context, err.message ?: "Failed to generate PDF.", Toast.LENGTH_LONG).show()
                }
            }
        }
    }
}
