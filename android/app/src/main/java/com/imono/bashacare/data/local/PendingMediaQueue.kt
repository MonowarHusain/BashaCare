package com.imono.bashacare.data.local

import androidx.compose.runtime.Immutable
import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

@Immutable
data class PendingMediaJob(
    val id: String = UUID.randomUUID().toString(),
    val buildingId: String,
    val ticketId: String,
    val kind: String, // "ISSUE_PHOTO" | "RECEIPT_PHOTO" | "OFFLINE_OTP"
    val localFilePath: String? = null,
    val otp: String? = null,
    val createdByUid: String? = null,
    val createdAt: Long = System.currentTimeMillis(),
    val retryCount: Int = 0,
    val lastError: String? = null
) {
    fun toJson(): String {
        val sb = StringBuilder()
        sb.append("{")
        sb.append("\"id\":\"").append(escapeJson(id)).append("\",")
        sb.append("\"buildingId\":\"").append(escapeJson(buildingId)).append("\",")
        sb.append("\"ticketId\":\"").append(escapeJson(ticketId)).append("\",")
        sb.append("\"kind\":\"").append(escapeJson(kind)).append("\",")
        if (localFilePath != null) {
            sb.append("\"localFilePath\":\"").append(escapeJson(localFilePath)).append("\",")
        } else {
            sb.append("\"localFilePath\":null,")
        }
        if (otp != null) {
            sb.append("\"otp\":\"").append(escapeJson(otp)).append("\",")
        } else {
            sb.append("\"otp\":null,")
        }
        if (createdByUid != null) {
            sb.append("\"createdByUid\":\"").append(escapeJson(createdByUid)).append("\",")
        } else {
            sb.append("\"createdByUid\":null,")
        }
        sb.append("\"createdAt\":").append(createdAt).append(",")
        sb.append("\"retryCount\":").append(retryCount).append(",")
        if (lastError != null) {
            sb.append("\"lastError\":\"").append(escapeJson(lastError)).append("\"")
        } else {
            sb.append("\"lastError\":null")
        }
        sb.append("}")
        return sb.toString()
    }

    companion object {
        fun fromJson(jsonStr: String): PendingMediaJob? {
            return try {
                val id = extractString(jsonStr, "id") ?: return null
                val buildingId = extractString(jsonStr, "buildingId") ?: ""
                val ticketId = extractString(jsonStr, "ticketId") ?: ""
                val kind = extractString(jsonStr, "kind") ?: ""
                val localFilePath = extractString(jsonStr, "localFilePath")
                val otp = extractString(jsonStr, "otp")
                val createdByUid = extractString(jsonStr, "createdByUid")
                val createdAt = extractLong(jsonStr, "createdAt") ?: System.currentTimeMillis()
                val retryCount = extractInt(jsonStr, "retryCount") ?: 0
                val lastError = extractString(jsonStr, "lastError")
                PendingMediaJob(
                    id = id,
                    buildingId = buildingId,
                    ticketId = ticketId,
                    kind = kind,
                    localFilePath = localFilePath,
                    otp = otp,
                    createdByUid = createdByUid,
                    createdAt = createdAt,
                    retryCount = retryCount,
                    lastError = lastError
                )
            } catch (e: Exception) {
                System.err.println("PendingMediaQueue.fromJson failed: ${e.message}")
                null
            }
        }

        fun parseList(jsonStr: String): List<PendingMediaJob> {
            val list = mutableListOf<PendingMediaJob>()
            val n = jsonStr.length
            var i = 0
            while (i < n) {
                if (jsonStr[i] == '{') {
                    val start = i
                    var depth = 0
                    var inString = false
                    var escaped = false
                    while (i < n) {
                        val c = jsonStr[i]
                        if (inString) {
                            if (escaped) {
                                escaped = false
                            } else if (c == '\\') {
                                escaped = true
                            } else if (c == '"') {
                                inString = false
                            }
                        } else {
                            when (c) {
                                '"' -> inString = true
                                '{' -> depth++
                                '}' -> {
                                    depth--
                                    if (depth == 0) {
                                        val objStr = jsonStr.substring(start, i + 1)
                                        fromJson(objStr)?.let { list.add(it) }
                                        break
                                    }
                                }
                            }
                        }
                        i++
                    }
                }
                i++
            }
            return list
        }

        fun toJsonList(jobs: List<PendingMediaJob>): String {
            return jobs.joinToString(prefix = "[", postfix = "]", separator = ",") { it.toJson() }
        }

        private fun extractString(json: String, key: String): String? {
            val pattern = "\"$key\"\\s*:\\s*(\"(?:\\\\.|[^\"\\\\])*\"|null)".toRegex()
            val match = pattern.find(json) ?: return null
            val valueStr = match.groupValues[1]
            if (valueStr == "null") return null
            return unescapeJson(valueStr.substring(1, valueStr.length - 1))
        }

        private fun extractLong(json: String, key: String): Long? {
            val pattern = "\"$key\"\\s*:\\s*(-?\\d+)".toRegex()
            val match = pattern.find(json) ?: return null
            return match.groupValues[1].toLongOrNull()
        }

        private fun extractInt(json: String, key: String): Int? {
            val pattern = "\"$key\"\\s*:\\s*(-?\\d+)".toRegex()
            val match = pattern.find(json) ?: return null
            return match.groupValues[1].toIntOrNull()
        }

        private fun escapeJson(s: String): String {
            return s.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "\\r")
                .replace("\t", "\\t")
        }

        private fun unescapeJson(s: String): String {
            return s.replace("\\\"", "\"")
                .replace("\\\\", "\\")
                .replace("\\n", "\n")
                .replace("\\r", "\r")
                .replace("\\t", "\t")
        }
    }
}

class PendingMediaQueue internal constructor(private val baseDir: File) {

    constructor(context: Context) : this(File(context.filesDir, "pending_uploads"))

    private val queueFile = File(baseDir, "queue.json")
    private val tmpFile = File(baseDir, "queue.json.tmp")
    private val mutex = Mutex()

    private val _jobs = MutableStateFlow<List<PendingMediaJob>>(emptyList())
    val jobs: StateFlow<List<PendingMediaJob>> = _jobs.asStateFlow()

    init {
        loadFromDisk()
    }

    private fun loadFromDisk() {
        if (!baseDir.exists()) {
            baseDir.mkdirs()
        }
        if (queueFile.exists()) {
            try {
                val jsonText = queueFile.readText()
                _jobs.value = PendingMediaJob.parseList(jsonText)
            } catch (e: Exception) {
                System.err.println("PendingMediaQueue.loadFromDisk failed: ${e.message}")
                _jobs.value = emptyList()
            }
        } else {
            _jobs.value = emptyList()
        }
    }

    private suspend fun persistLocked(updatedList: List<PendingMediaJob>) {
        _jobs.value = updatedList
        withContext(Dispatchers.IO) {
            try {
                if (!baseDir.exists()) {
                    baseDir.mkdirs()
                }
                val jsonText = PendingMediaJob.toJsonList(updatedList)
                FileOutputStream(tmpFile).use { out ->
                    out.write(jsonText.toByteArray(Charsets.UTF_8))
                    out.flush()
                }
                if (tmpFile.exists()) {
                    if (queueFile.exists()) {
                        queueFile.delete()
                    }
                    tmpFile.renameTo(queueFile)
                }
            } catch (e: Exception) {
                System.err.println("PendingMediaQueue.persistLocked failed: ${e.message}")
            }
        }
    }

    suspend fun enqueueIssuePhoto(
        buildingId: String,
        ticketId: String,
        localFile: File,
        existingRemoteCount: Int = 0,
        createdByUid: String? = null
    ): PendingMediaJob? = mutex.withLock {
        val currentJobs = _jobs.value
        val queuedIssueCount = currentJobs.count { it.ticketId == ticketId && it.kind == "ISSUE_PHOTO" }
        if (existingRemoteCount + queuedIssueCount >= 3) {
            return null
        }
        val job = PendingMediaJob(
            buildingId = buildingId,
            ticketId = ticketId,
            kind = "ISSUE_PHOTO",
            localFilePath = localFile.absolutePath,
            createdByUid = createdByUid,
            createdAt = System.currentTimeMillis()
        )
        val newList = currentJobs + job
        persistLocked(newList)
        return job
    }

    suspend fun enqueueProofPhoto(
        buildingId: String,
        ticketId: String,
        localFile: File,
        existingRemoteCount: Int = 0,
        createdByUid: String? = null
    ): PendingMediaJob? = mutex.withLock {
        val currentJobs = _jobs.value
        val queuedProofCount = currentJobs.count { it.ticketId == ticketId && it.kind == "PROOF_PHOTO" }
        if (existingRemoteCount + queuedProofCount >= 2) {
            return null
        }
        val job = PendingMediaJob(
            buildingId = buildingId,
            ticketId = ticketId,
            kind = "PROOF_PHOTO",
            localFilePath = localFile.absolutePath,
            createdByUid = createdByUid,
            createdAt = System.currentTimeMillis()
        )
        val newList = currentJobs + job
        persistLocked(newList)
        return job
    }

    suspend fun enqueueReceiptPhoto(
        buildingId: String,
        ticketId: String,
        localFile: File,
        existingRemoteCount: Int = 0,
        createdByUid: String? = null
    ): PendingMediaJob? = mutex.withLock {
        val currentJobs = _jobs.value
        val queuedReceiptCount = currentJobs.count { it.ticketId == ticketId && it.kind == "RECEIPT_PHOTO" }
        if (existingRemoteCount + queuedReceiptCount >= 2) {
            return null
        }
        val job = PendingMediaJob(
            buildingId = buildingId,
            ticketId = ticketId,
            kind = "RECEIPT_PHOTO",
            localFilePath = localFile.absolutePath,
            createdByUid = createdByUid,
            createdAt = System.currentTimeMillis()
        )
        val newList = currentJobs + job
        persistLocked(newList)
        return job
    }

    suspend fun retryJob(jobId: String) = mutex.withLock {
        val currentJobs = _jobs.value
        val newList = currentJobs.map { job ->
            if (job.id == jobId) {
                job.copy(retryCount = 0, lastError = null)
            } else {
                job
            }
        }
        persistLocked(newList)
    }

    suspend fun enqueueOfflineOtp(
        buildingId: String,
        ticketId: String,
        otp: String,
        createdByUid: String? = null
    ): PendingMediaJob = mutex.withLock {
        val currentJobs = _jobs.value
        val filtered = currentJobs.filterNot { it.ticketId == ticketId && it.kind == "OFFLINE_OTP" }
        val job = PendingMediaJob(
            buildingId = buildingId,
            ticketId = ticketId,
            kind = "OFFLINE_OTP",
            otp = otp,
            createdByUid = createdByUid,
            createdAt = System.currentTimeMillis()
        )
        val newList = filtered + job
        persistLocked(newList)
        return job
    }

    suspend fun markFailed(jobId: String, error: String) = mutex.withLock {
        val currentJobs = _jobs.value
        val newList = currentJobs.map { job ->
            if (job.id == jobId) {
                job.copy(
                    retryCount = job.retryCount + 1,
                    lastError = error
                )
            } else {
                job
            }
        }
        persistLocked(newList)
    }

    suspend fun removeJob(jobId: String, deleteLocalFile: Boolean = true) = mutex.withLock {
        val currentJobs = _jobs.value
        val targetJob = currentJobs.find { it.id == jobId }
        if (targetJob != null && deleteLocalFile && !targetJob.localFilePath.isNullOrBlank()) {
            try {
                val f = File(targetJob.localFilePath)
                if (f.exists()) {
                    f.delete()
                }
            } catch (e: Exception) {
                System.err.println("PendingMediaQueue.removeJob file delete failed: ${e.message}")
            }
        }
        val newList = currentJobs.filterNot { it.id == jobId }
        persistLocked(newList)
    }

    fun getJobsForTicket(ticketId: String): List<PendingMediaJob> {
        return _jobs.value.filter { it.ticketId == ticketId }
    }

    companion object {
        @Volatile
        private var INSTANCE: PendingMediaQueue? = null

        fun getInstance(context: Context): PendingMediaQueue {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: PendingMediaQueue(context).also { INSTANCE = it }
            }
        }

        fun createForTesting(dir: File): PendingMediaQueue {
            return PendingMediaQueue(dir)
        }
    }
}
