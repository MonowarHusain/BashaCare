package com.imono.bashacare.worker

import android.content.Context
import android.util.Log
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.imono.bashacare.data.local.AppDatabase
import com.imono.bashacare.data.local.PendingMediaJob
import com.imono.bashacare.data.local.PendingMediaQueue
import com.imono.bashacare.data.local.SyncWorker
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.repository.TicketMediaRepository
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.io.File
import java.util.concurrent.TimeUnit

class MediaClosureSyncWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val outcome = processQueueNow(applicationContext)
        return if (outcome.shouldScheduleRetry) Result.retry() else Result.success()
    }

    data class QueueProcessOutcome(
        val processedCount: Int,
        val succeededCount: Int,
        val failedMessages: List<String>,
        val shouldScheduleRetry: Boolean
    )

    companion object {
        private val workerMutex = Mutex()
        private const val MAX_RETRIES = 3

        fun isPermanentUploadError(errorMessage: String): Boolean {
            val upper = errorMessage.uppercase()
            return upper.contains("HTTP 400") ||
                upper.contains("HTTP 401") ||
                upper.contains("HTTP 403") ||
                upper.contains("HTTP 404") ||
                upper.contains("SIGN 401") ||
                upper.contains("SIGN 403") ||
                upper.contains("SIGN HTTP 400") ||
                upper.contains("SIGN HTTP 401") ||
                upper.contains("SIGN HTTP 403") ||
                upper.contains("SIGN HTTP 404") ||
                upper.contains("IMAGEKIT 400") ||
                upper.contains("IMAGEKIT 401") ||
                upper.contains("IMAGEKIT 403") ||
                upper.contains("PERMISSION_DENIED") ||
                upper.contains("UNAUTHENTICATED") ||
                upper.contains("INVALID_ARGUMENT") ||
                upper.contains("FORBIDDEN")
        }

        private suspend fun updateLocalCacheAfterPhotoSave(
            context: Context,
            ticketId: String,
            kind: String,
            url: String
        ) {
            try {
                val cacheDao = AppDatabase.getDatabase(context).cacheDao()
                val existing = cacheDao.getTicketById(ticketId) ?: return
                val domain: Ticket = existing.toDomain()
                val updated = when (kind) {
                    "PROOF_PHOTO" -> domain.copy(
                        proofPhotoUrls = (domain.proofPhotoUrls + url).distinct().take(2)
                    )
                    "RECEIPT_PHOTO" -> {
                        val merged = (domain.getAllReceiptPhotoUrls() + url).distinct().take(2)
                        domain.copy(
                            receiptPhotoUrls = merged,
                            receiptPhotoUrl = merged.firstOrNull() ?: url,
                            receiptUploadedAt = domain.receiptUploadedAt ?: System.currentTimeMillis(),
                            receiptVerificationStatus = if (domain.receiptVerificationStatus == "verified") "verified" else "unverified"
                        )
                    }
                    else -> domain.copy(
                        issuePhotoUrls = (domain.issuePhotoUrls + url).distinct().take(3)
                    )
                }
                cacheDao.upsertTicket(updated.toEntityForWorker(isSynced = existing.isSynced))
            } catch (e: Exception) {
                Log.w("PhotoUploadDebug", "Local cache update skipped for $ticketId: ${e.message}")
            }
        }

        private fun Ticket.toEntityForWorker(isSynced: Boolean) =
            com.imono.bashacare.data.local.TicketEntity(
                id = id,
                buildingId = buildingId,
                flatId = flatId,
                title = title,
                description = description,
                category = category,
                scope = scope,
                isInterFlat = isInterFlat,
                preferredSlot = preferredSlot,
                status = status,
                vendorName = vendorName,
                vendorPhone = vendorPhone,
                partsCost = partsCost,
                laborCost = laborCost,
                pettyCashCost = pettyCashCost,
                totalCost = totalCost,
                paidFrom = paidFrom,
                chargedTo = chargedTo,
                isEmergencyOverride = isEmergencyOverride,
                emergencyReason = emergencyReason,
                isLocked = isLocked,
                completionOtp = completionOtp,
                createdBy = createdBy,
                createdAt = createdAt,
                completedAt = completedAt,
                issuePhotoUrlsJson = encodeListForWorker(issuePhotoUrls),
                proofPhotoUrlsJson = encodeListForWorker(proofPhotoUrls),
                receiptPhotoUrlsJson = encodeListForWorker(getAllReceiptPhotoUrls()),
                receiptPhotoUrl = getAllReceiptPhotoUrls().firstOrNull() ?: receiptPhotoUrl,
                receiptUploadedAt = receiptUploadedAt,
                otpVerified = otpVerified,
                otpVerifiedAt = otpVerifiedAt,
                receiptVerificationStatus = receiptVerificationStatus,
                receiptVerifiedByUid = receiptVerifiedByUid,
                receiptVerifiedByName = receiptVerifiedByName,
                receiptVerifiedAt = receiptVerifiedAt,
                receiptVerificationNote = receiptVerificationNote,
                isSynced = isSynced
            )

        private fun encodeListForWorker(items: List<String>): String {
            if (items.isEmpty()) return "[]"
            return items.joinToString(prefix = "[", postfix = "]", separator = ",") { item ->
                "\"" + item.replace("\\", "\\\\").replace("\"", "\\\"") + "\""
            }
        }

        suspend fun processSingleJobNow(
            context: Context,
            jobId: String,
            onStageChange: ((String) -> Unit)? = null
        ): kotlin.Result<String?> = workerMutex.withLock {
            val pendingQueue = PendingMediaQueue.getInstance(context)
            val job = pendingQueue.jobs.value.firstOrNull { it.id == jobId }
                ?: return@withLock kotlin.Result.success(null)
            return@withLock executeSingleJobLocked(
                context = context,
                pendingQueue = pendingQueue,
                repo = TicketMediaRepository(),
                job = job,
                onStageChange = onStageChange
            )
        }

        private suspend fun executeSingleJobLocked(
            context: Context,
            pendingQueue: PendingMediaQueue,
            repo: TicketMediaRepository,
            job: PendingMediaJob,
            onStageChange: ((String) -> Unit)? = null
        ): kotlin.Result<String?> {
            val currentUser = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser
            if (currentUser == null) {
                Log.w("PhotoUploadDebug", "Skipping media upload: No authenticated user")
                return kotlin.Result.failure(IllegalStateException("User not authenticated"))
            }
            val currentUid = currentUser.uid

            if (job.createdByUid.isNullOrBlank()) {
                Log.w("PhotoUploadDebug", "Quarantining unattributed legacy media job ${job.id}")
                pendingQueue.markFailed(job.id, "Quarantined: missing createdByUid")
                return kotlin.Result.failure(IllegalStateException("Unattributed media job"))
            }

            if (job.createdByUid != currentUid) {
                Log.d("PhotoUploadDebug", "Skipping job ${job.id} for user ${job.createdByUid} (current: $currentUid)")
                return kotlin.Result.failure(IllegalStateException("Job belongs to another user"))
            }

            when (job.kind) {
                "ISSUE_PHOTO", "PROOF_PHOTO", "RECEIPT_PHOTO" -> {
                    val localPath = job.localFilePath
                    val localFile = if (!localPath.isNullOrBlank()) File(localPath) else null
                    if (localFile == null || !localFile.exists() || localFile.length() == 0L) {
                        Log.w("PhotoUploadDebug", "Dropping corrupt/missing photo job ${job.id} ($localPath)")
                        pendingQueue.removeJob(job.id, deleteLocalFile = false)
                        return kotlin.Result.failure(IllegalStateException("Selected photo file was missing or empty."))
                    }

                    // Ensure offline-created ticket document exists on Firestore before attaching photos
                    SyncWorker.flushPendingTicketCreates(context, job.ticketId)

                    onStageChange?.invoke("Signing...")
                    val sigRes = repo.requestUploadSignature(job.buildingId, job.ticketId)
                    if (sigRes.isFailure) {
                        val errMsg = sigRes.exceptionOrNull()?.message ?: "Signing failed"
                        pendingQueue.markFailed(job.id, errMsg)
                        return kotlin.Result.failure(IllegalStateException(errMsg))
                    }
                    val sig = sigRes.getOrNull()!!

                    onStageChange?.invoke("Uploading...")
                    val ext = if (localFile.extension.equals("jpg", ignoreCase = true)) "jpg" else "webp"
                    val prefix = when (job.kind) {
                        "PROOF_PHOTO" -> "proof"
                        "RECEIPT_PHOTO" -> "receipt"
                        else -> "issue"
                    }
                    val uploadRes = repo.uploadWebPToImageKit(
                        file = localFile,
                        sig = sig,
                        fileName = "${prefix}_${job.ticketId}_${System.currentTimeMillis()}.$ext"
                    )
                    if (uploadRes.isFailure) {
                        val errMsg = uploadRes.exceptionOrNull()?.message ?: "ImageKit upload failed"
                        pendingQueue.markFailed(job.id, errMsg)
                        return kotlin.Result.failure(IllegalStateException(errMsg))
                    }
                    val imageUrl = uploadRes.getOrNull()!!

                    onStageChange?.invoke("Saving...")
                    when (job.kind) {
                        "ISSUE_PHOTO" -> {
                            val appendRes = repo.appendIssuePhotoUrl(job.ticketId, imageUrl)
                            if (appendRes.isFailure) {
                                val errMsg = appendRes.exceptionOrNull()?.message ?: "Firestore update failed"
                                pendingQueue.markFailed(job.id, errMsg)
                                return kotlin.Result.failure(IllegalStateException(errMsg))
                            }
                        }
                        "PROOF_PHOTO" -> {
                            val appendRes = repo.appendProofPhotoUrl(job.ticketId, imageUrl)
                            if (appendRes.isFailure) {
                                val errMsg = appendRes.exceptionOrNull()?.message ?: "Firestore update failed"
                                pendingQueue.markFailed(job.id, errMsg)
                                return kotlin.Result.failure(IllegalStateException(errMsg))
                            }
                        }
                        "RECEIPT_PHOTO" -> {
                            val appendRes = repo.appendReceiptPhotoUrl(job.ticketId, imageUrl)
                            val gateRes = repo.submitCloseGate(job.buildingId, job.ticketId, receiptPhotoUrl = imageUrl)
                            if (gateRes.isSuccess) {
                                val closeGateResp = gateRes.getOrNull()!!
                                val accepted = closeGateResp.success ||
                                    closeGateResp.statusCode == 409 ||
                                    closeGateResp.errorCode.contains("TICKET_ALREADY_LOCKED", ignoreCase = true)
                                if (!accepted && appendRes.isFailure) {
                                    val errMsg = closeGateResp.message.ifBlank { closeGateResp.errorCode.ifBlank { "Receipt save failed" } }
                                    pendingQueue.markFailed(job.id, errMsg)
                                    return kotlin.Result.failure(IllegalStateException(errMsg))
                                }
                            } else if (appendRes.isFailure) {
                                val errMsg = gateRes.exceptionOrNull()?.message
                                    ?: appendRes.exceptionOrNull()?.message
                                    ?: "Receipt upload save failed"
                                pendingQueue.markFailed(job.id, errMsg)
                                return kotlin.Result.failure(IllegalStateException(errMsg))
                            }
                        }
                    }

                    updateLocalCacheAfterPhotoSave(context, job.ticketId, job.kind, imageUrl)
                    pendingQueue.removeJob(job.id, deleteLocalFile = true)
                    return kotlin.Result.success(imageUrl)
                }

                "OFFLINE_OTP" -> {
                    val otp = job.otp
                    if (otp.isNullOrBlank()) {
                        pendingQueue.removeJob(job.id, deleteLocalFile = false)
                        return kotlin.Result.success(null)
                    }
                    SyncWorker.flushPendingTicketCreates(context, job.ticketId)
                    val gateRes = repo.submitCloseGate(job.buildingId, job.ticketId, otp = otp)
                    if (gateRes.isSuccess) {
                        val closeGateResp = gateRes.getOrNull()!!
                        if (closeGateResp.success ||
                            closeGateResp.statusCode == 409 ||
                            closeGateResp.errorCode.contains("TICKET_ALREADY_LOCKED", ignoreCase = true)
                        ) {
                            repo.setOtpError(job.ticketId, null)
                            pendingQueue.removeJob(job.id, deleteLocalFile = false)
                            return kotlin.Result.success(null)
                        } else if (closeGateResp.statusCode == 400 ||
                            closeGateResp.errorCode.contains("INVALID_OTP", ignoreCase = true) ||
                            closeGateResp.message.contains("INVALID_OTP", ignoreCase = true)
                        ) {
                            repo.setOtpError(job.ticketId, "Queued OTP was incorrect — please re-enter from resident")
                            pendingQueue.removeJob(job.id, deleteLocalFile = false)
                            return kotlin.Result.failure(IllegalStateException("Invalid completion OTP"))
                        } else {
                            val errMsg = closeGateResp.message.ifBlank { closeGateResp.errorCode }
                            pendingQueue.markFailed(job.id, errMsg)
                            return kotlin.Result.failure(IllegalStateException(errMsg))
                        }
                    } else {
                        val errMsg = gateRes.exceptionOrNull()?.message ?: "Close gate network error"
                        pendingQueue.markFailed(job.id, errMsg)
                        return kotlin.Result.failure(IllegalStateException(errMsg))
                    }
                }
            }
            return kotlin.Result.success(null)
        }

        suspend fun processQueueNow(
            context: Context,
            targetTicketId: String? = null,
            forceRetryExhausted: Boolean = false
        ): QueueProcessOutcome = workerMutex.withLock {
            val pendingQueue = PendingMediaQueue.getInstance(context)
            val repo = TicketMediaRepository()

            val snapshotJobs = pendingQueue.jobs.value.let { list ->
                if (targetTicketId != null) list.filter { it.ticketId == targetTicketId } else list
            }
            if (snapshotJobs.isEmpty()) {
                return@withLock QueueProcessOutcome(0, 0, emptyList(), shouldScheduleRetry = false)
            }

            var succeeded = 0
            val errors = mutableListOf<String>()
            var shouldRetry = false

            val currentUid = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid
            for (job in snapshotJobs) {
                if (job.createdByUid != null && !currentUid.isNullOrBlank() && job.createdByUid != currentUid) {
                    Log.w("PhotoUploadDebug", "Skipping job ${job.id} created by ${job.createdByUid} because active user is $currentUid")
                    continue
                }
                if (!forceRetryExhausted && job.retryCount >= MAX_RETRIES) {
                    Log.w("PhotoUploadDebug", "Skipping job ${job.id} (${job.kind}) at retry limit ${job.retryCount}: ${job.lastError}")
                    if (!job.lastError.isNullOrBlank()) errors.add(job.lastError)
                    continue
                }
                if (!forceRetryExhausted && !job.lastError.isNullOrBlank() && isPermanentUploadError(job.lastError)) {
                    Log.w("PhotoUploadDebug", "Skipping permanently failed job ${job.id}: ${job.lastError}")
                    errors.add(job.lastError)
                    continue
                }

                val res = executeSingleJobLocked(context, pendingQueue, repo, job)
                if (res.isSuccess) {
                    succeeded++
                } else {
                    val errMsg = res.exceptionOrNull()?.message ?: "Upload failed"
                    errors.add(errMsg)
                    val updatedJob = pendingQueue.jobs.value.firstOrNull { it.id == job.id }
                    val newRetries = updatedJob?.retryCount ?: (job.retryCount + 1)
                    if (!isPermanentUploadError(errMsg) && newRetries < MAX_RETRIES) {
                        shouldRetry = true
                    }
                }
            }

            QueueProcessOutcome(
                processedCount = snapshotJobs.size,
                succeededCount = succeeded,
                failedMessages = errors,
                shouldScheduleRetry = shouldRetry
            )
        }

        fun enqueue(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val workRequest = OneTimeWorkRequestBuilder<MediaClosureSyncWorker>()
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
                .build()

            WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
                "MediaClosureSyncWorker",
                ExistingWorkPolicy.REPLACE,
                workRequest
            )
        }
    }
}
