package com.imono.bashacare.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.rememberTransformableState
import androidx.compose.foundation.gestures.transformable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.ZoomIn
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import android.net.Uri
import android.util.Log
import coil.compose.AsyncImage
import coil.request.ImageRequest
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.BashaCareTheme
import com.imono.bashacare.ui.theme.ColorDanger
import com.imono.bashacare.ui.theme.ColorWarning
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.util.FormatUtils
import java.io.File

data class DisplayPhotoItem(
    val id: String,
    val model: Any, // Uri, File or String URL
    val isQueued: Boolean = false,
    val isUploading: Boolean = false,
    val isSaved: Boolean = true,
    val isFailed: Boolean = false,
    val sizeBytes: Long? = null,
    val errorMessage: String? = null
)

fun appendImageKitTransform(url: String, transform: String): String {
    val clean = url.trim()
    if (clean.isEmpty() || !clean.contains("imagekit.io", ignoreCase = true)) return clean
    return try {
        val parsed = Uri.parse(clean)
        val builder = parsed.buildUpon().clearQuery()
        for (paramName in parsed.queryParameterNames) {
            if (paramName != "tr") {
                builder.appendQueryParameter(paramName, parsed.getQueryParameter(paramName))
            }
        }
        builder.appendQueryParameter("tr", transform)
        builder.build().toString()
    } catch (_: Exception) {
        clean
    }
}

@Composable
fun BashaCarePhotoZoomDialog(
    photoModel: Any,
    caption: String? = null,
    onDismiss: () -> Unit
) {
    val lang = AppLanguageState.currentLanguage
    val context = LocalContext.current

    var scale by remember { mutableFloatStateOf(1f) }
    var offset by remember { mutableStateOf(Offset.Zero) }

    val state = rememberTransformableState { zoomChange, offsetChange, _ ->
        scale = (scale * zoomChange).coerceIn(1f, 4f)
        if (scale > 1f) {
            offset += offsetChange
        } else {
            offset = Offset.Zero
        }
    }

    var useRawFallback by remember(photoModel) { mutableStateOf(false) }

    val highResModel = remember(photoModel, useRawFallback) {
        if (photoModel is String) {
            val targetUrl = if (useRawFallback) photoModel else appendImageKitTransform(photoModel, "w-1080,q-72,f-webp")
            ImageRequest.Builder(context)
                .data(targetUrl)
                .crossfade(true)
                .build()
        } else {
            photoModel
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.95f))
        ) {
            AsyncImage(
                model = highResModel,
                contentDescription = "Zoomed Photo",
                contentScale = ContentScale.Fit,
                onError = { err ->
                    if (photoModel is String && !useRawFallback) {
                        Log.w("PhotoUploadDebug", "Zoom transform URL failed, falling back to raw URL: ${err.result.throwable.message}")
                        useRawFallback = true
                    }
                },
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer(
                        scaleX = scale,
                        scaleY = scale,
                        translationX = offset.x,
                        translationY = offset.y
                    )
                    .transformable(state = state)
            )

            // Top Close Button
            Surface(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(16.dp),
                shape = RoundedCornerShape(24.dp),
                color = Color.Black.copy(alpha = 0.65f),
                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.3f))
            ) {
                Row(
                    modifier = Modifier
                        .clickable { onDismiss() }
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Default.Close,
                        contentDescription = "Close",
                        tint = Color.White,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = if (lang == Language.BN) "বন্ধ করুন" else "Close",
                        style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    )
                }
            }

            // Bottom Helper Pill & Caption
            Column(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(bottom = 24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                if (!caption.isNullOrBlank()) {
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = Color.Black.copy(alpha = 0.8f)
                    ) {
                        Text(
                            text = caption,
                            style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Color.White),
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
                        )
                    }
                }

                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = Color.Black.copy(alpha = 0.7f)
                ) {
                    Text(
                        text = Strings.tapToZoom(lang),
                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Medium, color = Color.White),
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
                    )
                }
            }
        }
    }
}

@Composable
fun BashaCarePhotoSection(
    photos: List<DisplayPhotoItem>,
    onTakePhotoClick: () -> Unit,
    onChooseGalleryClick: () -> Unit,
    onRemovePhotoClick: ((DisplayPhotoItem) -> Unit)? = null,
    onRetryPhotoClick: ((DisplayPhotoItem) -> Unit)? = null,
    modifier: Modifier = Modifier,
    title: String? = null,
    subtitle: String? = null,
    isRequired: Boolean = false,
    maxPhotos: Int = 3,
    isLocked: Boolean = false,
    canRemove: Boolean = true,
    isUploading: Boolean = false,
    uploadStatusText: String? = null,
    errorMessage: String? = null
) {
    val lang = AppLanguageState.currentLanguage
    val haptic = LocalHapticFeedback.current
    val sectionTitle = title ?: Strings.addPhotosTitle(lang)
    val isMaxReached = photos.size >= maxPhotos

    var selectedZoomPhoto by remember { mutableStateOf<DisplayPhotoItem?>(null) }

    selectedZoomPhoto?.let { photoItem ->
        val photoIndex = photos.indexOf(photoItem)
        val caption = if (photos.size > 1 && photoIndex >= 0) {
            if (lang == Language.BN)
                "ছবি ${FormatUtils.toLocaleDigits((photoIndex + 1).toString(), lang)} / ${FormatUtils.toLocaleDigits(photos.size.toString(), lang)}"
            else
                "Photo ${photoIndex + 1} of ${photos.size}"
        } else null

        BashaCarePhotoZoomDialog(
            photoModel = photoItem.model,
            caption = caption,
            onDismiss = { selectedZoomPhoto = null }
        )
    }

    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outlineVariant),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Header Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    Text(
                        text = sectionTitle,
                        style = TextStyle(
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    )

                    if (isRequired) {
                        Spacer(modifier = Modifier.width(6.dp))
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = ColorDanger.copy(alpha = 0.12f)
                        ) {
                            Text(
                                text = Strings.receiptPhotosRequired(lang),
                                style = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Bold, color = ColorDanger),
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                }

                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = if (isMaxReached) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                ) {
                    Text(
                        text = "${FormatUtils.toLocaleDigits(photos.size.toString(), lang)} / ${FormatUtils.toLocaleDigits(maxPhotos.toString(), lang)}",
                        style = TextStyle(
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            fontFeatureSettings = "tnum",
                            color = MaterialTheme.colorScheme.primary
                        ),
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }
            }

            if (!subtitle.isNullOrBlank()) {
                Text(
                    text = subtitle,
                    style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                )
            }

            if (isUploading || !uploadStatusText.isNullOrBlank()) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = PrimaryBlue.copy(alpha = 0.1f),
                    border = BorderStroke(1.dp, PrimaryBlue.copy(alpha = 0.4f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(16.dp),
                            color = PrimaryBlue,
                            strokeWidth = 2.dp
                        )
                        Text(
                            text = uploadStatusText ?: if (lang == Language.BN) "ছবি আপলোড হচ্ছে..." else "Uploading photo...",
                            style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = PrimaryBlue)
                        )
                    }
                }
            }

            val firstFailedPhotoError = remember(photos, errorMessage) {
                errorMessage?.takeIf { it.isNotBlank() }
                    ?: photos.firstOrNull { it.isFailed && !it.errorMessage.isNullOrBlank() }?.errorMessage
            }
            if (!firstFailedPhotoError.isNullOrBlank()) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = ColorDanger.copy(alpha = 0.1f),
                    border = BorderStroke(1.dp, ColorDanger.copy(alpha = 0.6f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = firstFailedPhotoError,
                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = ColorDanger),
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                    )
                }
            }

            // Action Buttons (Hidden when locked)
            if (!isLocked) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            onTakePhotoClick()
                        },
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 56.dp),
                        enabled = !isMaxReached && !isUploading,
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, if (!isMaxReached && !isUploading) PrimaryBlue else MaterialTheme.colorScheme.outlineVariant),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = PrimaryBlue)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center
                        ) {
                            Icon(Icons.Default.CameraAlt, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = Strings.takePhoto(lang),
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            )
                        }
                    }

                    OutlinedButton(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            onChooseGalleryClick()
                        },
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 56.dp),
                        enabled = !isMaxReached && !isUploading,
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, if (!isMaxReached && !isUploading) MaterialTheme.colorScheme.outline else MaterialTheme.colorScheme.outlineVariant),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.onSurface)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center
                        ) {
                            Icon(Icons.Default.PhotoLibrary, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = Strings.chooseFromGallery(lang),
                                style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            )
                        }
                    }
                }
            } else {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.Lock,
                        contentDescription = "Locked",
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = Strings.ticketLockedPhotosNote(lang),
                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Medium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    )
                }
            }

            // Thumbnail Strip
            if (photos.isNotEmpty()) {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    items(photos, key = { it.id }) { photo ->
                        var useRawThumb by remember(photo.model) { mutableStateOf(false) }
                        val imageModel = remember(photo.model, useRawThumb) {
                            if (photo.model is String) {
                                if (useRawThumb) photo.model else appendImageKitTransform(photo.model, "w-320,q-55,f-webp")
                            } else {
                                photo.model
                            }
                        }

                        val sizeKbStr = remember(photo.model, photo.sizeBytes) {
                            val model = photo.model
                            val bytes = photo.sizeBytes ?: if (model is File) model.length() else null
                            if (bytes != null && bytes > 0) "${bytes / 1024} KB" else null
                        }

                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Box(
                                modifier = Modifier
                                    .size(104.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .border(1.5.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(12.dp))
                                    .clickable { selectedZoomPhoto = photo }
                            ) {
                                AsyncImage(
                                    model = imageModel,
                                    contentDescription = "Photo Thumbnail",
                                    contentScale = ContentScale.Crop,
                                    onError = { err ->
                                        if (photo.model is String && !useRawThumb) {
                                            Log.w("PhotoUploadDebug", "Thumbnail transform failed, falling back to raw URL: ${err.result.throwable.message}")
                                            useRawThumb = true
                                        }
                                    },
                                    modifier = Modifier.fillMaxSize()
                                )

                                // Bottom-Right Zoom Pill
                                Surface(
                                    modifier = Modifier
                                        .align(Alignment.BottomEnd)
                                        .padding(4.dp),
                                    shape = CircleShape,
                                    color = Color.Black.copy(alpha = 0.65f)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.ZoomIn,
                                        contentDescription = "Zoom",
                                        tint = Color.White,
                                        modifier = Modifier
                                            .padding(4.dp)
                                            .size(14.dp)
                                    )
                                }

                                // Status / Size Overlay
                                if (photo.isUploading) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .background(Color.Black.copy(alpha = 0.5f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        CircularProgressIndicator(
                                            modifier = Modifier.size(24.dp),
                                            color = Color.White,
                                            strokeWidth = 2.5.dp
                                        )
                                    }
                                } else if (!isLocked && photo.isFailed && onRetryPhotoClick != null) {
                                    Surface(
                                        modifier = Modifier
                                            .align(Alignment.TopStart)
                                            .padding(4.dp)
                                            .clickable { onRetryPhotoClick(photo) },
                                        shape = RoundedCornerShape(6.dp),
                                        color = ColorDanger.copy(alpha = 0.9f)
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Icon(Icons.Default.Refresh, contentDescription = "Retry", tint = Color.White, modifier = Modifier.size(10.dp))
                                            Spacer(modifier = Modifier.width(2.dp))
                                            Text(
                                                text = Strings.retryPhoto(lang),
                                                style = TextStyle(fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                            )
                                        }
                                    }
                                } else if (photo.isQueued) {
                                    Surface(
                                        modifier = Modifier
                                            .align(Alignment.TopStart)
                                            .padding(4.dp),
                                        shape = RoundedCornerShape(6.dp),
                                        color = ColorWarning.copy(alpha = 0.9f)
                                    ) {
                                        val label = if (sizeKbStr != null) {
                                            if (lang == Language.BN) "সিঙ্ক বাকি ($sizeKbStr)" else "Queued ($sizeKbStr)"
                                        } else {
                                            if (lang == Language.BN) "সিঙ্ক বাকি" else "Queued"
                                        }
                                        Text(
                                            text = label,
                                            style = TextStyle(
                                                fontSize = 9.sp,
                                                fontWeight = FontWeight.Bold,
                                                fontFamily = FontFamily.Monospace,
                                                fontFeatureSettings = "tnum",
                                                color = Color.White
                                            ),
                                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp)
                                        )
                                    }
                                } else if (sizeKbStr != null) {
                                    Surface(
                                        modifier = Modifier
                                            .align(Alignment.TopStart)
                                            .padding(4.dp),
                                        shape = RoundedCornerShape(6.dp),
                                        color = Color.Black.copy(alpha = 0.65f)
                                    ) {
                                        Text(
                                            text = sizeKbStr,
                                            style = TextStyle(
                                                fontSize = 9.sp,
                                                fontWeight = FontWeight.Bold,
                                                fontFamily = FontFamily.Monospace,
                                                fontFeatureSettings = "tnum",
                                                color = Color.White
                                            ),
                                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp)
                                        )
                                    }
                                }
                            }

                            if (!isLocked && canRemove && !photo.isSaved && onRemovePhotoClick != null) {
                                Spacer(modifier = Modifier.height(4.dp))
                                OutlinedButton(
                                    onClick = {
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        onRemovePhotoClick(photo)
                                    },
                                    modifier = Modifier.heightIn(min = 36.dp),
                                    shape = RoundedCornerShape(8.dp),
                                    border = BorderStroke(1.dp, ColorDanger.copy(alpha = 0.5f)),
                                    colors = ButtonDefaults.outlinedButtonColors(contentColor = ColorDanger)
                                ) {
                                    Icon(Icons.Default.Delete, contentDescription = null, modifier = Modifier.size(14.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(
                                        text = Strings.removePhoto(lang),
                                        style = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// Backward compatibility alias for BashaCarePhotoAddSection
@Composable
fun BashaCarePhotoAddSection(
    photos: List<DisplayPhotoItem>,
    onTakePhotoClick: () -> Unit,
    onChooseGalleryClick: () -> Unit,
    onRemovePhotoClick: ((DisplayPhotoItem) -> Unit)? = null,
    modifier: Modifier = Modifier,
    title: String? = null,
    maxPhotos: Int = 2,
    canRemove: Boolean = true,
    isUploading: Boolean = false
) {
    BashaCarePhotoSection(
        photos = photos,
        onTakePhotoClick = onTakePhotoClick,
        onChooseGalleryClick = onChooseGalleryClick,
        onRemovePhotoClick = onRemovePhotoClick,
        modifier = modifier,
        title = title,
        maxPhotos = maxPhotos,
        canRemove = canRemove,
        isUploading = isUploading
    )
}

@Preview(name = "Photo Section Empty Light", showBackground = true)
@Preview(name = "Photo Section Empty Dark", uiMode = android.content.res.Configuration.UI_MODE_NIGHT_YES, showBackground = true)
@Composable
fun BashaCarePhotoSectionEmptyPreview() {
    BashaCareTheme {
        Surface {
            Box(modifier = Modifier.padding(16.dp)) {
                BashaCarePhotoSection(
                    photos = emptyList(),
                    title = "Issue Photos (Optional)",
                    subtitle = "Up to 3 photos • Auto-compressed for fast upload",
                    onTakePhotoClick = {},
                    onChooseGalleryClick = {}
                )
            }
        }
    }
}

@Preview(name = "Photo Section Receipt Required Light", showBackground = true)
@Composable
fun BashaCarePhotoSectionReceiptPreview() {
    BashaCareTheme {
        Surface {
            Box(modifier = Modifier.padding(16.dp)) {
                BashaCarePhotoSection(
                    photos = listOf(
                        DisplayPhotoItem("1", "https://ik.imagekit.io/demo/tr:w-400,q-75/sample.jpg", isQueued = true, sizeBytes = 85 * 1024)
                    ),
                    title = "Vendor Receipt / Cash Memo",
                    isRequired = true,
                    maxPhotos = 2,
                    onTakePhotoClick = {},
                    onChooseGalleryClick = {},
                    onRemovePhotoClick = {}
                )
            }
        }
    }
}

@Preview(name = "Photo Section Locked Dark", uiMode = android.content.res.Configuration.UI_MODE_NIGHT_YES, showBackground = true)
@Composable
fun BashaCarePhotoSectionLockedPreview() {
    BashaCareTheme {
        Surface {
            Box(modifier = Modifier.padding(16.dp)) {
                BashaCarePhotoSection(
                    photos = listOf(
                        DisplayPhotoItem("1", "https://ik.imagekit.io/demo/sample.jpg", isSaved = true)
                    ),
                    title = "Proof of Work",
                    isLocked = true,
                    onTakePhotoClick = {},
                    onChooseGalleryClick = {}
                )
            }
        }
    }
}
