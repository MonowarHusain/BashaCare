package com.imono.bashacare.util

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.util.UUID
import kotlin.math.max
import kotlin.math.roundToInt

enum class CompressionProfile(
    val maxDimensionPx: Int,
    val targetMaxBytes: Int,
    val hardCapBytes: Int,
    val startQuality: Int,
    val minQuality: Int,
    val qualityStep: Int
) {
    ISSUE_PHOTO(
        maxDimensionPx = 960,
        targetMaxBytes = 65 * 1024,   // 65 KB
        hardCapBytes = 85 * 1024,     // 85 KB
        startQuality = 68,
        minQuality = 38,
        qualityStep = 7
    ),
    RECEIPT_PHOTO(
        maxDimensionPx = 1150,
        targetMaxBytes = 115 * 1024,  // 115 KB
        hardCapBytes = 145 * 1024,    // 145 KB
        startQuality = 76,
        minQuality = 48,
        qualityStep = 7
    )
}

data class CompressedImageResult(
    val file: File,
    val originalBytes: Long,
    val compressedBytes: Long,
    val width: Int,
    val height: Int
)

object BashaCareImageCompressor {

    private const val TAG = "BashaCareCompressor"

    suspend fun compress(
        context: Context,
        sourceUri: Uri,
        profile: CompressionProfile = CompressionProfile.ISSUE_PHOTO
    ): CompressedImageResult = withContext(Dispatchers.IO) {
        val pendingDir = File(context.filesDir, "pending_uploads").apply {
            if (!exists()) mkdirs()
        }
        val outFile = File(pendingDir, "${UUID.randomUUID()}.webp")
        return@withContext compressToFile(context, sourceUri, profile, outFile)
    }

    suspend fun compressToFile(
        context: Context,
        sourceUri: Uri,
        profile: CompressionProfile,
        targetOutputFile: File
    ): CompressedImageResult = withContext(Dispatchers.IO) {
        var originalSizeBytes = 0L
        try {
            context.contentResolver.openFileDescriptor(sourceUri, "r")?.use { pfd ->
                originalSizeBytes = pfd.statSize
            }
        } catch (_: Exception) {}

        // Pass 1: Decode bounds
        val boundsOptions = BitmapFactory.Options().apply {
            inJustDecodeBounds = true
        }
        context.contentResolver.openInputStream(sourceUri)?.use { input ->
            BitmapFactory.decodeStream(input, null, boundsOptions)
        } ?: throw IllegalArgumentException("Cannot open stream for URI: $sourceUri")

        val rawWidth = boundsOptions.outWidth
        val rawHeight = boundsOptions.outHeight
        if (rawWidth <= 0 || rawHeight <= 0) {
            throw IllegalArgumentException("Invalid image dimensions: ${rawWidth}x${rawHeight}")
        }

        // Calculate power-of-two sampleSize
        var sampleSize = 1
        val maxDim = max(rawWidth, rawHeight)
        while ((maxDim / sampleSize) > profile.maxDimensionPx * 1.5) {
            sampleSize *= 2
        }

        // Pass 2: Decode bitmap using RGB_565 (half memory of ARGB_8888)
        val decodeOptions = BitmapFactory.Options().apply {
            inSampleSize = sampleSize
            inPreferredConfig = Bitmap.Config.RGB_565
        }

        var decodedBitmap: Bitmap = context.contentResolver.openInputStream(sourceUri)?.use { input ->
            BitmapFactory.decodeStream(input, null, decodeOptions)
        } ?: throw IllegalArgumentException("Failed to decode stream for URI: $sourceUri")

        try {
            // Apply EXIF Rotation
            val rotationDegrees = getExifRotation(context, sourceUri)
            if (rotationDegrees != 0) {
                val matrix = Matrix().apply { postRotate(rotationDegrees.toFloat()) }
                val rotated = Bitmap.createBitmap(
                    decodedBitmap, 0, 0, decodedBitmap.width, decodedBitmap.height, matrix, true
                )
                if (rotated != decodedBitmap) {
                    decodedBitmap.recycle()
                    decodedBitmap = rotated
                }
            }

            // Proportionally scale so max(width, height) <= profile.maxDimensionPx
            val currentMax = max(decodedBitmap.width, decodedBitmap.height)
            var workingBitmap: Bitmap = if (currentMax > profile.maxDimensionPx) {
                val scaleFactor = profile.maxDimensionPx.toFloat() / currentMax
                val targetW = (decodedBitmap.width * scaleFactor).roundToInt()
                val targetH = (decodedBitmap.height * scaleFactor).roundToInt()
                val resized = Bitmap.createScaledBitmap(decodedBitmap, targetW, targetH, true)
                if (resized != decodedBitmap) {
                    decodedBitmap.recycle()
                }
                resized
            } else {
                decodedBitmap
            }

            // Iterative Byte-Budget Compression Loop
            val format = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Bitmap.CompressFormat.WEBP_LOSSY
            } else {
                @Suppress("DEPRECATION")
                Bitmap.CompressFormat.WEBP
            }

            var finalBytes: ByteArray? = null
            var currentQuality = profile.startQuality

            while (currentQuality >= profile.minQuality) {
                val baos = ByteArrayOutputStream()
                workingBitmap.compress(format, currentQuality, baos)
                val bytes = baos.toByteArray()
                if (bytes.size <= profile.targetMaxBytes || currentQuality == profile.minQuality) {
                    finalBytes = bytes
                    if (bytes.size <= profile.targetMaxBytes) break
                }
                currentQuality -= profile.qualityStep
            }

            // Hard Cap Fallback: If still exceeds hardCapBytes, scale down by 0.8x once
            val currentBytesSize = finalBytes?.size ?: 0
            if (currentBytesSize > profile.hardCapBytes) {
                val scaledDown = Bitmap.createScaledBitmap(
                    workingBitmap,
                    (workingBitmap.width * 0.8f).roundToInt(),
                    (workingBitmap.height * 0.8f).roundToInt(),
                    true
                )
                if (scaledDown != workingBitmap) {
                    workingBitmap.recycle()
                    workingBitmap = scaledDown
                }
                val baos = ByteArrayOutputStream()
                workingBitmap.compress(format, profile.minQuality + 4, baos)
                finalBytes = baos.toByteArray()
            }

            val resultBytes = finalBytes ?: throw IllegalStateException("Failed to compress bitmap")

            if (targetOutputFile.parentFile?.exists() == false) {
                targetOutputFile.parentFile?.mkdirs()
            }

            FileOutputStream(targetOutputFile).use { out ->
                out.write(resultBytes)
            }

            val finalWidth = workingBitmap.width
            val finalHeight = workingBitmap.height

            if (workingBitmap != decodedBitmap && !decodedBitmap.isRecycled) {
                decodedBitmap.recycle()
            }
            if (!workingBitmap.isRecycled) {
                workingBitmap.recycle()
            }

            val origKb = if (originalSizeBytes > 0) originalSizeBytes / 1024 else 0
            val compKb = resultBytes.size / 1024
            Log.d(TAG, "[ImageCompressor] ${profile.name}: ${origKb} KB -> ${compKb} KB (${finalWidth}x${finalHeight})")

            return@withContext CompressedImageResult(
                file = targetOutputFile,
                originalBytes = originalSizeBytes,
                compressedBytes = resultBytes.size.toLong(),
                width = finalWidth,
                height = finalHeight
            )
        } finally {
            if (!decodedBitmap.isRecycled) {
                decodedBitmap.recycle()
            }
        }
    }

    private fun getExifRotation(context: Context, uri: Uri): Int {
        return try {
            val inputStream: InputStream? = context.contentResolver.openInputStream(uri)
            if (inputStream != null) {
                val exif = ExifInterface(inputStream)
                val orientation = exif.getAttributeInt(
                    ExifInterface.TAG_ORIENTATION,
                    ExifInterface.ORIENTATION_NORMAL
                )
                inputStream.close()
                when (orientation) {
                    ExifInterface.ORIENTATION_ROTATE_90 -> 90
                    ExifInterface.ORIENTATION_ROTATE_180 -> 180
                    ExifInterface.ORIENTATION_ROTATE_270 -> 270
                    else -> 0
                }
            } else 0
        } catch (_: Exception) {
            0
        }
    }
}
