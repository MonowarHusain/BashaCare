package com.imono.bashacare.ui.components

import android.Manifest
import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Receipt
import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.FileProvider
import coil.compose.AsyncImage
import com.imono.bashacare.data.local.PendingMediaJob
import com.imono.bashacare.data.model.Ticket
import java.io.File
import java.util.UUID

data class DisplayPhoto(
    val urlOrPath: String,
    val isPendingSync: Boolean,
    val file: File? = null
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PhotoSourceSheet(
    onDismissRequest: () -> Unit,
    onPhotoCaptured: (Uri) -> Unit
) {
    val context = LocalContext.current
    var tempCameraUri by remember { mutableStateOf<Uri?>(null) }

    val takePictureLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicture()
    ) { success ->
        if (success && tempCameraUri != null) {
            onPhotoCaptured(tempCameraUri!!)
        }
        onDismissRequest()
    }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { isGranted ->
        if (isGranted) {
            val cameraTempDir = File(context.cacheDir, "camera_temp").apply { if (!exists()) mkdirs() }
            val photoFile = File(cameraTempDir, "camera_${UUID.randomUUID()}.jpg")
            val uri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                photoFile
            )
            tempCameraUri = uri
            takePictureLauncher.launch(uri)
        } else {
            Toast.makeText(context, "Camera permission is required to take photos", Toast.LENGTH_SHORT).show()
            onDismissRequest()
        }
    }

    val pickMediaLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            onPhotoCaptured(uri)
        }
        onDismissRequest()
    }

    ModalBottomSheet(
        onDismissRequest = onDismissRequest,
        dragHandle = { BottomSheetDefaults.DragHandle() },
        containerColor = MaterialTheme.colorScheme.surface,
        tonalElevation = 0.dp
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Add Photo",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface
            )

            Surface(
                onClick = {
                    val cameraTempDir = File(context.cacheDir, "camera_temp").apply { if (!exists()) mkdirs() }
                    val photoFile = File(cameraTempDir, "camera_${UUID.randomUUID()}.jpg")
                    val uri = FileProvider.getUriForFile(
                        context,
                        "${context.packageName}.fileprovider",
                        photoFile
                    )
                    tempCameraUri = uri
                    cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.CameraAlt,
                        contentDescription = "Take Photo",
                        tint = MaterialTheme.colorScheme.primary
                    )
                    Text(
                        text = "Take Photo",
                        style = MaterialTheme.typography.bodyLarge,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
            }

            Surface(
                onClick = {
                    pickMediaLauncher.launch(
                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                    )
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.PhotoLibrary,
                        contentDescription = "Choose from Gallery",
                        tint = MaterialTheme.colorScheme.primary
                    )
                    Text(
                        text = "Choose from Gallery",
                        style = MaterialTheme.typography.bodyLarge,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))
        }
    }
}

fun appendImageKitThumbnail(url: String): String {
    if (!url.startsWith("http")) return url
    return if (url.contains("?")) "$url&tr=w-240,h-240,c-at_max" else "$url?tr=w-240,h-240,c-at_max"
}

@Composable
fun TicketPhotoStrip(
    remoteUrls: List<String>,
    pendingJobs: List<PendingMediaJob>,
    modifier: Modifier = Modifier,
    onPhotoClick: (DisplayPhoto) -> Unit = {}
) {
    val displayPhotos = remember(remoteUrls, pendingJobs) {
        val list = mutableListOf<DisplayPhoto>()
        remoteUrls.forEach { url ->
            if (url.isNotBlank()) {
                list.add(DisplayPhoto(urlOrPath = url, isPendingSync = false))
            }
        }
        pendingJobs.forEach { job ->
            val path = job.localFilePath
            if (!path.isNullOrBlank()) {
                val f = File(path)
                if (f.exists()) {
                    list.add(DisplayPhoto(urlOrPath = path, isPendingSync = true, file = f))
                }
            }
        }
        list
    }

    if (displayPhotos.isEmpty()) return

    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        displayPhotos.forEach { photo ->
            Box(
                modifier = Modifier
                    .size(80.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(8.dp))
                    .clickable { onPhotoClick(photo) }
            ) {
                val model = if (photo.file != null) photo.file else appendImageKitThumbnail(photo.urlOrPath)
                AsyncImage(
                    model = model,
                    contentDescription = "Photo",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )

                if (photo.isPendingSync) {
                    Surface(
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .fillMaxWidth()
                            .padding(2.dp),
                        color = Color(0xFFFFF3CD),
                        shape = RoundedCornerShape(4.dp)
                    ) {
                        Text(
                            text = "Pending Sync",
                            style = MaterialTheme.typography.labelSmall,
                            fontSize = 9.sp,
                            color = Color(0xFF856404),
                            textAlign = TextAlign.Center,
                            maxLines = 1,
                            modifier = Modifier.padding(vertical = 1.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun PhotoLightboxDialog(
    photo: DisplayPhoto,
    onDismissRequest: () -> Unit
) {
    Dialog(
        onDismissRequest = onDismissRequest,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.92f))
        ) {
            IconButton(
                onClick = onDismissRequest,
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(16.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.Close,
                    contentDescription = "Close",
                    tint = Color.White
                )
            }

            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                val model = photo.file ?: photo.urlOrPath
                AsyncImage(
                    model = model,
                    contentDescription = "Enlarged Photo",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                )

                if (photo.isPendingSync) {
                    Spacer(modifier = Modifier.height(16.dp))
                    Surface(
                        color = Color(0xFFFFF3CD),
                        shape = RoundedCornerShape(16.dp)
                    ) {
                        Text(
                            text = "Offline Copy (Pending Sync)",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color(0xFF856404),
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun DualGateClosurePanel(
    ticket: Ticket,
    pendingJobs: List<PendingMediaJob>,
    otpErrors: Map<String, String>,
    onAddReceiptClick: () -> Unit,
    onSubmitOtp: (String) -> Unit
) {
    val ticketJobs = remember(pendingJobs, ticket.id) { pendingJobs.filter { it.ticketId == ticket.id } }
    val hasQueuedOtp = remember(ticketJobs) { ticketJobs.any { it.kind == "OFFLINE_OTP" } }
    val hasQueuedReceipt = remember(ticketJobs) { ticketJobs.any { it.kind == "RECEIPT_PHOTO" } }
    val otpError = otpErrors[ticket.id]

    var otpInput by remember { mutableStateOf("") }
    var offlineOtpNotice by remember { mutableStateOf(false) }

    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Dual-Gate Ticket Closure",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface
            )

            if (!otpError.isNullOrBlank()) {
                Surface(
                    color = Color(0xFFF8D7DA),
                    shape = RoundedCornerShape(8.dp),
                    border = BorderStroke(1.dp, Color(0xFFF5C6CB)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = otpError,
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFF721C24),
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                    )
                }
            }

            // Gate 1 Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Gate 1 — Resident OTP",
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold
                )

                val (gate1Text, gate1Bg, gate1Fg) = when {
                    ticket.otpVerified || ticket.isLocked || ticket.status == "completed" -> Triple("✓ Verified", Color(0xFFD4EDDA), Color(0xFF155724))
                    hasQueuedOtp -> Triple("☁ Pending Sync", Color(0xFFFFF3CD), Color(0xFF856404))
                    else -> Triple("⏳ Missing", Color(0xFFE2E3E5), Color(0xFF383D41))
                }

                Surface(color = gate1Bg, shape = RoundedCornerShape(12.dp)) {
                    Text(
                        text = gate1Text,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = gate1Fg,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }

            if (!ticket.otpVerified && !ticket.isLocked && ticket.status != "completed") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedTextField(
                        value = otpInput,
                        onValueChange = { if (it.length <= 4) otpInput = it },
                        label = { Text("4-Digit OTP") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    Button(
                        onClick = {
                            if (otpInput.isNotBlank()) {
                                onSubmitOtp(otpInput)
                                offlineOtpNotice = true
                                otpInput = ""
                            }
                        },
                        enabled = otpInput.length == 4,
                        shape = RoundedCornerShape(8.dp)
                    ) {
                        Text("Submit")
                    }
                }
                if (offlineOtpNotice) {
                    Text(
                        text = "Saved offline — will verify & close automatically when online.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }

            HorizontalDivider()

            // Gate 2 Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Gate 2 — Vendor Receipt",
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold
                )

                val (gate2Text, gate2Bg, gate2Fg) = when {
                    ticket.totalCost == 0.0 -> Triple("✓ Exempt (৳0)", Color(0xFFD4EDDA), Color(0xFF155724))
                    ticket.receiptPhotoUrl.isNotBlank() -> Triple("✓ Uploaded", Color(0xFFD4EDDA), Color(0xFF155724))
                    hasQueuedReceipt -> Triple("☁ Pending Sync", Color(0xFFFFF3CD), Color(0xFF856404))
                    else -> Triple("⏳ Required", Color(0xFFF8D7DA), Color(0xFF721C24))
                }

                Surface(color = gate2Bg, shape = RoundedCornerShape(12.dp)) {
                    Text(
                        text = gate2Text,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = gate2Fg,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }

            if (ticket.totalCost > 0 && ticket.receiptPhotoUrl.isBlank() && !hasQueuedReceipt && !ticket.isLocked) {
                OutlinedButton(
                    onClick = onAddReceiptClick,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Icon(Icons.Default.Receipt, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Upload Receipt Photo")
                }
            }
        }
    }
}

@Composable
fun ReceiptAuditCard(
    ticket: Ticket,
    userRole: String,
    onVerifyClick: () -> Unit,
    onPhotoClick: (String) -> Unit
) {
    if (ticket.receiptPhotoUrl.isBlank()) return

    val haptic = LocalHapticFeedback.current

    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Vendor Receipt",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )

                val isVerified = ticket.receiptVerificationStatus == "verified"
                val badgeText = if (isVerified) {
                    if (ticket.receiptVerifiedByName.isNotBlank()) "Verified by ${ticket.receiptVerifiedByName}" else "Receipt Verified"
                } else {
                    "Unverified Receipt"
                }
                val badgeBg = if (isVerified) Color(0xFFD4EDDA) else Color(0xFFFFF3CD)
                val badgeFg = if (isVerified) Color(0xFF155724) else Color(0xFF856404)

                Surface(color = badgeBg, shape = RoundedCornerShape(12.dp)) {
                    Text(
                        text = badgeText,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = badgeFg,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }

            Box(
                modifier = Modifier
                    .size(100.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(8.dp))
                    .clickable { onPhotoClick(ticket.receiptPhotoUrl) }
            ) {
                AsyncImage(
                    model = ticket.receiptPhotoUrl,
                    contentDescription = "Receipt Photo",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            }

            val isManager = userRole.trim().equals("manager", ignoreCase = true)
            val isVerified = ticket.receiptVerificationStatus == "verified"

            if (!isManager && !isVerified) {
                Button(
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                        onVerifyClick()
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(56.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)
                ) {
                    Text(
                        text = "Verify Receipt",
                        style = MaterialTheme.typography.bodyLarge,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }
    }
}
