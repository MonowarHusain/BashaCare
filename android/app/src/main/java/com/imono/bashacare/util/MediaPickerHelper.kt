package com.imono.bashacare.util

import android.content.Context
import android.net.Uri
import android.util.Log
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.FileProvider
import java.io.File
import java.util.UUID

data class BashaCareMediaLaunchers(
    val launchCamera: () -> Unit,
    val launchGallery: () -> Unit
)

object MediaPickerHelper {

    fun createTempCameraUri(context: Context): Uri? {
        return try {
            val cameraDir = File(context.filesDir, "camera").apply {
                if (!exists()) mkdirs()
            }
            val photoFile = File(cameraDir, "cap_${System.currentTimeMillis()}_${UUID.randomUUID().toString().take(6)}.jpg")
            FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                photoFile
            )
        } catch (e: Exception) {
            Log.e("PhotoUploadDebug", "Failed to create FileProvider camera URI: ${e.message}", e)
            null
        }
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

@Composable
fun rememberBashaCareMediaLaunchers(
    maxRemainingSlots: Int,
    onImagesSelected: (List<Uri>) -> Unit,
    onError: (String) -> Unit = {}
): BashaCareMediaLaunchers {
    val context = LocalContext.current
    var pendingCameraUriString by rememberSaveable { mutableStateOf<String?>(null) }

    val takePictureLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicture()
    ) { success ->
        if (success && pendingCameraUriString != null) {
            val uri = Uri.parse(pendingCameraUriString)
            onImagesSelected(listOf(uri))
            pendingCameraUriString = null
        }
    }

    val maxSlots = maxRemainingSlots.coerceAtLeast(1)

    val pickMultipleLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickMultipleVisualMedia(
            maxItems = if (maxSlots >= 2) maxSlots else 2
        )
    ) { uris ->
        if (uris.isNotEmpty()) {
            onImagesSelected(uris.take(maxSlots))
        }
    }

    val pickSingleLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            onImagesSelected(listOf(uri))
        }
    }

    return BashaCareMediaLaunchers(
        launchCamera = {
            try {
                val uri = MediaPickerHelper.createTempCameraUri(context)
                if (uri != null) {
                    pendingCameraUriString = uri.toString()
                    takePictureLauncher.launch(uri)
                } else {
                    onError("Storage unavailable for camera capture")
                }
            } catch (e: Exception) {
                onError(e.localizedMessage ?: "Could not launch camera")
            }
        },
        launchGallery = {
            try {
                val req = PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                if (maxSlots >= 2) {
                    pickMultipleLauncher.launch(req)
                } else {
                    pickSingleLauncher.launch(req)
                }
            } catch (e: Exception) {
                onError(e.localizedMessage ?: "Could not open gallery")
            }
        }
    )
}
