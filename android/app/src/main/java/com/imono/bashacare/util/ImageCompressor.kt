package com.imono.bashacare.util

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.util.UUID
import kotlin.math.max
import kotlin.math.roundToInt

object ImageCompressor {

    suspend fun compressToPendingWebP(
        context: Context,
        sourceUri: Uri,
        maxDimension: Int = 1280,
        quality: Int = 75
    ): File = withContext(Dispatchers.IO) {
        val pendingDir = File(context.filesDir, "pending_uploads")
        if (!pendingDir.exists()) {
            pendingDir.mkdirs()
        }

        val options = BitmapFactory.Options().apply {
            inJustDecodeBounds = true
        }
        context.contentResolver.openInputStream(sourceUri)?.use { input ->
            BitmapFactory.decodeStream(input, null, options)
        }

        val originalWidth = options.outWidth
        val originalHeight = options.outHeight

        var sampleSize = 1
        if (originalWidth > maxDimension || originalHeight > maxDimension) {
            val halfWidth = originalWidth / 2
            val halfHeight = originalHeight / 2
            while ((halfWidth / sampleSize) >= maxDimension && (halfHeight / sampleSize) >= maxDimension) {
                sampleSize *= 2
            }
        }

        val decodeOptions = BitmapFactory.Options().apply {
            inSampleSize = sampleSize
        }
        var decodedBitmap = context.contentResolver.openInputStream(sourceUri)?.use { input ->
            BitmapFactory.decodeStream(input, null, decodeOptions)
        } ?: throw IllegalArgumentException("Failed to decode image from URI: $sourceUri")

        val rotationDegrees = getExifRotation(context, sourceUri)
        if (rotationDegrees != 0) {
            val matrix = Matrix().apply { postRotate(rotationDegrees.toFloat()) }
            val rotatedBitmap = Bitmap.createBitmap(
                decodedBitmap, 0, 0, decodedBitmap.width, decodedBitmap.height, matrix, true
            )
            if (rotatedBitmap != decodedBitmap) {
                decodedBitmap.recycle()
                decodedBitmap = rotatedBitmap
            }
        }

        val currentMax = max(decodedBitmap.width, decodedBitmap.height)
        val scaledBitmap = if (currentMax > maxDimension) {
            val scaleFactor = maxDimension.toFloat() / currentMax
            val targetWidth = (decodedBitmap.width * scaleFactor).roundToInt()
            val targetHeight = (decodedBitmap.height * scaleFactor).roundToInt()
            val resized = Bitmap.createScaledBitmap(decodedBitmap, targetWidth, targetHeight, true)
            if (resized != decodedBitmap) {
                decodedBitmap.recycle()
            }
            resized
        } else {
            decodedBitmap
        }

        val outFile = File(pendingDir, "${UUID.randomUUID()}.webp")
        FileOutputStream(outFile).use { outStream ->
            val format = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Bitmap.CompressFormat.WEBP_LOSSY
            } else {
                @Suppress("DEPRECATION")
                Bitmap.CompressFormat.WEBP
            }
            scaledBitmap.compress(format, quality, outStream)
        }

        scaledBitmap.recycle()

        return@withContext outFile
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
