package com.imono.bashacare.util

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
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
        } catch (e: Exception) {
            Log.w("PhotoUploadDebug", "Could not stat file size for $sourceUri: ${e.message}")
        }

        // Pass 1: Decode bounds (fallback to ImageDecoder on API 28+ for HEIC / vendor streams)
        val boundsOptions = BitmapFactory.Options().apply {
            inJustDecodeBounds = true
        }
        val openedForBounds = context.contentResolver.openInputStream(sourceUri)?.use { input ->
            BitmapFactory.decodeStream(input, null, boundsOptions)
            true
        } ?: false
        if (!openedForBounds) {
            throw IllegalArgumentException("Cannot open photo stream from URI: $sourceUri")
        }

        var decodedBitmap: Bitmap? = null
        val rawWidth = boundsOptions.outWidth
        val rawHeight = boundsOptions.outHeight

        if (rawWidth > 0 && rawHeight > 0) {
            var sampleSize = 1
            val maxDim = max(rawWidth, rawHeight)
            while ((maxDim / sampleSize) > profile.maxDimensionPx * 1.5) {
                sampleSize *= 2
            }

            val decodeOptions = BitmapFactory.Options().apply {
                inSampleSize = sampleSize
                inPreferredConfig = Bitmap.Config.RGB_565
            }

            decodedBitmap = context.contentResolver.openInputStream(sourceUri)?.use { input ->
                BitmapFactory.decodeStream(input, null, decodeOptions)
            }
        }

        if (decodedBitmap == null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                val source = ImageDecoder.createSource(context.contentResolver, sourceUri)
                decodedBitmap = ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
                    decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                    val size = info.size
                    val maxSrc = max(size.width, size.height)
                    if (maxSrc > profile.maxDimensionPx) {
                        val scale = profile.maxDimensionPx.toFloat() / maxSrc
                        decoder.setTargetSize(
                            (size.width * scale).roundToInt().coerceAtLeast(1),
                            (size.height * scale).roundToInt().coerceAtLeast(1)
                        )
                    }
                }
                Log.d("PhotoUploadDebug", "Decoded photo via ImageDecoder fallback (${decodedBitmap.width}x${decodedBitmap.height})")
            } catch (e: Exception) {
                Log.e("PhotoUploadDebug", "ImageDecoder fallback failed for $sourceUri: ${e.message}", e)
                throw IllegalArgumentException("Unsupported or unreadable image format (${e.localizedMessage ?: "decode failed"})", e)
            }
        }

        if (decodedBitmap == null) {
            throw IllegalArgumentException("Failed to decode image (${rawWidth}x${rawHeight}) from URI: $sourceUri")
        }

        var currentBitmap: Bitmap = decodedBitmap
        try {
            // Apply EXIF Rotation
            val rotationDegrees = getExifRotation(context, sourceUri)
            if (rotationDegrees != 0) {
                val matrix = Matrix().apply { postRotate(rotationDegrees.toFloat()) }
                val rotated = Bitmap.createBitmap(
                    currentBitmap, 0, 0, currentBitmap.width, currentBitmap.height, matrix, true
                )
                if (rotated != currentBitmap) {
                    currentBitmap.recycle()
                    currentBitmap = rotated
                }
            }

            // Proportionally scale so max(width, height) <= profile.maxDimensionPx
            val currentMax = max(currentBitmap.width, currentBitmap.height)
            var workingBitmap: Bitmap = if (currentMax > profile.maxDimensionPx) {
                val scaleFactor = profile.maxDimensionPx.toFloat() / currentMax
                val targetW = (currentBitmap.width * scaleFactor).roundToInt().coerceAtLeast(1)
                val targetH = (currentBitmap.height * scaleFactor).roundToInt().coerceAtLeast(1)
                val resized = Bitmap.createScaledBitmap(currentBitmap, targetW, targetH, true)
                if (resized != currentBitmap) {
                    currentBitmap.recycle()
                }
                resized
            } else {
                currentBitmap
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
                val ok = workingBitmap.compress(format, currentQuality, baos)
                if (!ok) {
                    Log.w("PhotoUploadDebug", "Bitmap.compress(WEBP, q=$currentQuality) returned false")
                }
                val bytes = baos.toByteArray()
                if (bytes.isNotEmpty() && (bytes.size <= profile.targetMaxBytes || currentQuality == profile.minQuality)) {
                    finalBytes = bytes
                    if (bytes.size <= profile.targetMaxBytes) break
                }
                currentQuality -= profile.qualityStep
            }

            // Hard Cap Fallback: If still exceeds hardCapBytes, scale down by 0.8x once
            val currentBytesSize = finalBytes?.size ?: 0
            if (currentBytesSize == 0 || currentBytesSize > profile.hardCapBytes) {
                val scaledDown = Bitmap.createScaledBitmap(
                    workingBitmap,
                    (workingBitmap.width * 0.8f).roundToInt().coerceAtLeast(1),
                    (workingBitmap.height * 0.8f).roundToInt().coerceAtLeast(1),
                    true
                )
                if (scaledDown != workingBitmap) {
                    workingBitmap.recycle()
                    workingBitmap = scaledDown
                }
                val baos = ByteArrayOutputStream()
                workingBitmap.compress(format, (profile.minQuality + 4).coerceAtMost(95), baos)
                finalBytes = baos.toByteArray()
            }

            val resultBytes = finalBytes?.takeIf { it.isNotEmpty() }
                ?: throw IllegalStateException("Compressed WebP output was empty")

            if (targetOutputFile.parentFile?.exists() == false) {
                targetOutputFile.parentFile?.mkdirs()
            }

            FileOutputStream(targetOutputFile).use { out ->
                out.write(resultBytes)
                out.flush()
            }

            if (!targetOutputFile.exists() || targetOutputFile.length() == 0L) {
                throw IllegalStateException("Failed to persist compressed file at ${targetOutputFile.absolutePath}")
            }

            val finalWidth = workingBitmap.width
            val finalHeight = workingBitmap.height

            if (!workingBitmap.isRecycled) {
                workingBitmap.recycle()
            }

            Log.d("PhotoUploadDebug", "[1/4] Compressed ${profile.name} -> ${targetOutputFile.length()}B (${finalWidth}x${finalHeight}) at ${targetOutputFile.absolutePath}")

            return@withContext CompressedImageResult(
                file = targetOutputFile,
                originalBytes = originalSizeBytes,
                compressedBytes = targetOutputFile.length(),
                width = finalWidth,
                height = finalHeight
            )
        } finally {
            if (!currentBitmap.isRecycled) {
                currentBitmap.recycle()
            }
        }
    }

    private fun getExifRotation(context: Context, uri: Uri): Int {
        return try {
            context.contentResolver.openInputStream(uri)?.use { inputStream ->
                val exif = ExifInterface(inputStream)
                val orientation = exif.getAttributeInt(
                    ExifInterface.TAG_ORIENTATION,
                    ExifInterface.ORIENTATION_NORMAL
                )
                when (orientation) {
                    ExifInterface.ORIENTATION_ROTATE_90 -> 90
                    ExifInterface.ORIENTATION_ROTATE_180 -> 180
                    ExifInterface.ORIENTATION_ROTATE_270 -> 270
                    else -> 0
                }
            } ?: 0
        } catch (e: Exception) {
            Log.w("PhotoUploadDebug", "EXIF orientation lookup skipped for $uri: ${e.message}")
            0
        }
    }
}
