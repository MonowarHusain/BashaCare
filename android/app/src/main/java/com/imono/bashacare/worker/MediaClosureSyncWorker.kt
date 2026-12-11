package com.imono.bashacare.worker

import android.content.Context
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
import java.io.File
import java.util.concurrent.TimeUnit

class MediaClosureSyncWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    private val pendingQueue = PendingMediaQueue.getInstance(appContext)
    private val repo = TicketMediaRepository()

    override suspend fun doWork(): Result {
        val jobs = pendingQueue.jobs.value
        if (jobs.isEmpty()) {
            return Result.success()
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
                        if (closeGateResp.success) {
                            repo.setOtpError(job.ticketId, null)
                            pendingQueue.removeJob(job.id, deleteLocalFile = false)
                        } else if (closeGateResp.statusCode == 409 ||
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

        return if (hasFailure) Result.retry() else Result.success()
    }

    companion object {
        fun enqueue(context: Context) {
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
