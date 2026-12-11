package com.imono.bashacare.util

import android.content.Context
import android.net.Uri
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.PickVisualMediaRequest
import androidx.core.content.FileProvider
import java.io.File
import java.util.UUID

object MediaPickerHelper {

    fun createTempCameraUri(context: Context): Uri {
        val cameraTempDir = File(context.cacheDir, "camera_temp").apply {
            if (!exists()) mkdirs()
        }
        val photoFile = File(cameraTempDir, "capture_${System.currentTimeMillis()}_${UUID.randomUUID().toString().take(6)}.jpg")
        return FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            photoFile
        )
    }

    fun safeLaunchCamera(
        launcher: ActivityResultLauncher<Uri>,
        uri: Uri,
        onError: (String) -> Unit = {}
    ) {
        try {
            launcher.launch(uri)
        } catch (e: Exception) {
            onError(e.localizedMessage ?: "Camera app not found")
        }
    }

    fun safeLaunchPhotoPicker(
        launcher: ActivityResultLauncher<PickVisualMediaRequest>,
        request: PickVisualMediaRequest,
        onError: (String) -> Unit = {}
    ) {
        try {
            launcher.launch(request)
        } catch (e: Exception) {
            onError(e.localizedMessage ?: "Photo gallery not found")
        }
    }
}
