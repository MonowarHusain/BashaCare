package com.imono.bashacare.util

import android.content.Context
import android.net.Uri
import java.io.File

object ImageCompressor {

    suspend fun compressToPendingWebP(
        context: Context,
        sourceUri: Uri,
        maxDimension: Int = 1280,
        quality: Int = 75
    ): File {
        val profile = if (maxDimension <= 1000) CompressionProfile.ISSUE_PHOTO else CompressionProfile.RECEIPT_PHOTO
        return BashaCareImageCompressor.compress(context, sourceUri, profile).file
    }
}
