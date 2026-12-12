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
import com.imono.bashacare.data.local.PendingMediaQueue
import com.imono.bashacare.data.repository.TicketMediaRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.io.File
import java.util.concurrent.TimeUnit

class MediaClosureSyncWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val success = processQueueNow(applicationContext)
        return if (success) Result.success() else Result.retry()
    }

    companion object {
        suspend fun processQueueNow(context: Context): Boolean {
            val pendingQueue = PendingMediaQueue.getInstance(context)
            val repo = TicketMediaRepository()

            val jobs = pendingQueue.jobs.value
            if (jobs.isEmpty()) {
                return true
            }

            var hasFailure = false

            for (job in jobs) {
                when (job.kind) {
                    "ISSUE_PHOTO" -> {
                        val localPath = job.localFilePath
                        if (localPath.isNullOrBlank() || !File(localPath).exists()) {
                            pendingQueue.removeJob(job.id, deleteLocalFile = false)
                            continue
                        }

                        val sigRes = repo.requestUploadSignature(job.buildingId, job.ticketId)
                        if (sigRes.isFailure) {
                            pendingQueue.markFailed(job.id, sigRes.exceptionOrNull()?.message ?: "Upload sign failed")
                            hasFailure = true
                            continue
                        }
                        val sig = sigRes.getOrNull()!!

                        val uploadRes = repo.uploadWebPToImageKit(File(localPath), sig)
                        if (uploadRes.isFailure) {
                            pendingQueue.markFailed(job.id, uploadRes.exceptionOrNull()?.message ?: "ImageKit upload failed")
                            hasFailure = true
                            continue
                        }
                        val imageUrl = uploadRes.getOrNull()!!

                        val appendRes = repo.appendIssuePhotoUrl(job.ticketId, imageUrl)
                        if (appendRes.isFailure) {
                            pendingQueue.markFailed(job.id, appendRes.exceptionOrNull()?.message ?: "Firestore append failed")
                            hasFailure = true
                            continue
                        }

                        pendingQueue.removeJob(job.id, deleteLocalFile = true)
                    }

                    "PROOF_PHOTO" -> {
                        val localPath = job.localFilePath
                        if (localPath.isNullOrBlank() || !File(localPath).exists()) {
                            pendingQueue.removeJob(job.id, deleteLocalFile = false)
                            continue
                        }

                        val sigRes = repo.requestUploadSignature(job.buildingId, job.ticketId)
                        if (sigRes.isFailure) {
                            pendingQueue.markFailed(job.id, sigRes.exceptionOrNull()?.message ?: "Upload sign failed")
                            hasFailure = true
                            continue
                        }
                        val sig = sigRes.getOrNull()!!

                        val uploadRes = repo.uploadWebPToImageKit(File(localPath), sig)
                        if (uploadRes.isFailure) {
                            pendingQueue.markFailed(job.id, uploadRes.exceptionOrNull()?.message ?: "ImageKit upload failed")
                            hasFailure = true
                            continue
                        }
                        val imageUrl = uploadRes.getOrNull()!!

                        val appendRes = repo.appendProofPhotoUrl(job.ticketId, imageUrl)
                        if (appendRes.isFailure) {
                            pendingQueue.markFailed(job.id, appendRes.exceptionOrNull()?.message ?: "Firestore append failed")
                            hasFailure = true
                            continue
                        }

                        pendingQueue.removeJob(job.id, deleteLocalFile = true)
                    }

                    "RECEIPT_PHOTO" -> {
                        val localPath = job.localFilePath
                        if (localPath.isNullOrBlank() || !File(localPath).exists()) {
                            pendingQueue.removeJob(job.id, deleteLocalFile = false)
                            continue
                        }

                        val sigRes = repo.requestUploadSignature(job.buildingId, job.ticketId)
                        if (sigRes.isFailure) {
                            pendingQueue.markFailed(job.id, sigRes.exceptionOrNull()?.message ?: "Upload sign failed")
                            hasFailure = true
                            continue
                        }
                        val sig = sigRes.getOrNull()!!

                        val uploadRes = repo.uploadWebPToImageKit(File(localPath), sig)
                        if (uploadRes.isFailure) {
                            pendingQueue.markFailed(job.id, uploadRes.exceptionOrNull()?.message ?: "ImageKit upload failed")
                            hasFailure = true
                            continue
                        }
                        val receiptUrl = uploadRes.getOrNull()!!

                        val appendRes = repo.appendReceiptPhotoUrl(job.ticketId, receiptUrl)
                        if (appendRes.isFailure) {
                            Log.w("MediaSyncWorker", "appendReceiptPhotoUrl warning: ${appendRes.exceptionOrNull()?.message}")
                        }

                        val gateRes = repo.submitCloseGate(job.buildingId, job.ticketId, receiptPhotoUrl = receiptUrl)
                        if (gateRes.isSuccess) {
                            val closeGateResp = gateRes.getOrNull()!!
                            if (closeGateResp.success ||
                                closeGateResp.statusCode == 409 ||
                                closeGateResp.errorCode.contains("TICKET_ALREADY_LOCKED", ignoreCase = true)
                            ) {
                                pendingQueue.removeJob(job.id, deleteLocalFile = true)
                            } else {
                                pendingQueue.markFailed(job.id, closeGateResp.errorCode.ifBlank { closeGateResp.message })
                                hasFailure = true
                            }
                        } else {
                            pendingQueue.markFailed(job.id, gateRes.exceptionOrNull()?.message ?: "Close gate failed")
                            hasFailure = true
                        }
                    }

                    "OFFLINE_OTP" -> {
                        val otp = job.otp
                        if (otp.isNullOrBlank()) {
                            pendingQueue.removeJob(job.id, deleteLocalFile = false)
                            continue
                        }

                        val gateRes = repo.submitCloseGate(job.buildingId, job.ticketId, otp = otp)
                        if (gateRes.isSuccess) {
                            val closeGateResp = gateRes.getOrNull()!!
                            if (closeGateResp.success ||
                                closeGateResp.statusCode == 409 ||
                                closeGateResp.errorCode.contains("TICKET_ALREADY_LOCKED", ignoreCase = true)
                            ) {
                                repo.setOtpError(job.ticketId, null)
                                pendingQueue.removeJob(job.id, deleteLocalFile = false)
                            } else if (closeGateResp.statusCode == 400 ||
                                closeGateResp.errorCode.contains("INVALID_OTP", ignoreCase = true) ||
                                closeGateResp.message.contains("INVALID_OTP", ignoreCase = true)
                            ) {
                                repo.setOtpError(job.ticketId, "Queued OTP was incorrect — please re-enter from resident")
                                pendingQueue.removeJob(job.id, deleteLocalFile = false)
                            } else {
                                pendingQueue.markFailed(job.id, closeGateResp.errorCode.ifBlank { closeGateResp.message })
                                hasFailure = true
                            }
                        } else {
                            pendingQueue.markFailed(job.id, gateRes.exceptionOrNull()?.message ?: "Close gate network error")
                            hasFailure = true
                        }
                    }
                }
            }

            return !hasFailure
        }

        fun enqueue(context: Context) {
            // Immediate execution pass on Dispatchers.IO
            CoroutineScope(Dispatchers.IO).launch {
                try {
                    processQueueNow(context.applicationContext)
                } catch (_: Exception) {}
            }

            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val workRequest = OneTimeWorkRequestBuilder<MediaClosureSyncWorker>()
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 10, TimeUnit.SECONDS)
                .build()

            WorkManager.getInstance(context).enqueueUniqueWork(
                "MediaClosureSyncWorker",
                ExistingWorkPolicy.APPEND_OR_REPLACE,
                workRequest
            )
        }
    }
}
