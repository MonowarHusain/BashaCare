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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.ui.text.TextStyle
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.ColorDanger
import com.imono.bashacare.ui.theme.ColorSuccess
import com.imono.bashacare.ui.theme.ColorWarning
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.util.FormatUtils
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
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
import coil.request.ImageRequest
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
    var tempCameraUriString by rememberSaveable { mutableStateOf<String?>(null) }

    val takePictureLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.TakePicture()
    ) { success ->
        if (success && tempCameraUriString != null) {
            onPhotoCaptured(Uri.parse(tempCameraUriString))
        }
        tempCameraUriString = null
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
            tempCameraUriString = uri.toString()
            try {
                takePictureLauncher.launch(uri)
            } catch (_: Exception) {
                Toast.makeText(context, "Could not open camera app", Toast.LENGTH_SHORT).show()
                onDismissRequest()
            }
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
                    try {
                        val cameraTempDir = File(context.cacheDir, "camera_temp").apply { if (!exists()) mkdirs() }
                        val photoFile = File(cameraTempDir, "camera_${UUID.randomUUID()}.jpg")
                        val uri = FileProvider.getUriForFile(
                            context,
                            "${context.packageName}.fileprovider",
                            photoFile
                        )
                        tempCameraUriString = uri.toString()
                        cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                    } catch (_: Exception) {
                        Toast.makeText(context, "Could not launch camera", Toast.LENGTH_SHORT).show()
                    }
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
                    try {
                        pickMediaLauncher.launch(
                            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                        )
                    } catch (_: Exception) {
                        Toast.makeText(context, "Could not open photo picker", Toast.LENGTH_SHORT).show()
                    }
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
                val rawModel = if (photo.file != null) photo.file else appendImageKitThumbnail(photo.urlOrPath)
                val model = ImageRequest.Builder(LocalContext.current)
                    .data(rawModel)
                    .crossfade(true)
                    .build()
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
                        color = ColorWarning.copy(alpha = 0.18f),
                        shape = RoundedCornerShape(4.dp)
                    ) {
                        Text(
                            text = "Pending Sync",
                            style = MaterialTheme.typography.labelSmall,
                            fontSize = 9.sp,
                            color = ColorWarning,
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
                val rawModel = photo.file ?: photo.urlOrPath
                val model = ImageRequest.Builder(LocalContext.current)
                    .data(rawModel)
                    .crossfade(true)
                    .build()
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
                        color = ColorWarning.copy(alpha = 0.18f),
                        shape = RoundedCornerShape(16.dp)
                    ) {
                        Text(
                            text = "Offline Copy (Pending Sync)",
                            style = MaterialTheme.typography.bodyMedium,
                            color = ColorWarning,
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
    onSubmitOtp: (String) -> Unit,
    onTakeReceiptPhotoClick: (() -> Unit)? = null,
    onChooseReceiptGalleryClick: (() -> Unit)? = null,
    onRemoveReceiptJob: ((PendingMediaJob) -> Unit)? = null,
    onRetryReceiptJob: ((PendingMediaJob) -> Unit)? = null
) {
    val lang = AppLanguageState.currentLanguage
    val haptic = LocalHapticFeedback.current
    val ticketJobs = remember(pendingJobs, ticket.id) { pendingJobs.filter { it.ticketId == ticket.id } }
    val hasQueuedOtp = remember(ticketJobs) { ticketJobs.any { it.kind == "OFFLINE_OTP" } }
    val pendingReceiptJobs = remember(ticketJobs) { ticketJobs.filter { it.kind == "RECEIPT_PHOTO" } }
    val hasQueuedReceipt = pendingReceiptJobs.isNotEmpty()
    val allReceiptUrls = remember(ticket) { ticket.getAllReceiptPhotoUrls() }
    val otpError = otpErrors[ticket.id]

    var otpInput by remember { mutableStateOf("") }
    var offlineOtpNotice by remember { mutableStateOf(false) }

    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outline),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(
            modifier = Modifier.padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Text(
                text = if (lang == Language.EN) "Complete & Close Ticket (2 Steps Required)" else "কাজ সম্পন্ন ও টিকিট বন্ধ (২টি ধাপ)",
                style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )

            Text(
                text = Strings.bothStepsSyncedNotice(lang),
                style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            )

            // Inline Red Banner for Invalid OTP
            if (!otpError.isNullOrBlank()) {
                Surface(
                    color = ColorDanger.copy(alpha = 0.12f),
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, ColorDanger),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = Strings.invalidOtpInlineBanner(lang),
                        style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = ColorDanger),
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
                    )
                }
            }

            // Step 1 — Vendor Receipt Photo
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = Strings.step1VendorReceipt(lang),
                    style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                )

                val (gate1Text, gate1Bg, gate1Fg) = when {
                    ticket.totalCost == 0.0 -> Triple("✓ Exempt (৳0)", ColorSuccess.copy(alpha = 0.14f), ColorSuccess)
                    allReceiptUrls.isNotEmpty() -> Triple("✓ Uploaded (${allReceiptUrls.size}/2)", ColorSuccess.copy(alpha = 0.14f), ColorSuccess)
                    hasQueuedReceipt -> Triple("☁ Pending Sync (${pendingReceiptJobs.size})", ColorWarning.copy(alpha = 0.14f), ColorWarning)
                    else -> Triple("Required", ColorDanger.copy(alpha = 0.14f), ColorDanger)
                }

                Surface(color = gate1Bg, shape = RoundedCornerShape(12.dp)) {
                    Text(
                        text = gate1Text,
                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = gate1Fg),
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }
            }

            val receiptDisplayPhotos = remember(allReceiptUrls, pendingReceiptJobs) {
                val remotes = allReceiptUrls.mapIndexed { idx, url ->
                    DisplayPhotoItem(id = "receipt_$idx", model = url, isSaved = true)
                }
                val pendings = pendingReceiptJobs.mapNotNull { job ->
                    val path = job.localFilePath ?: return@mapNotNull null
                    DisplayPhotoItem(
                        id = "receipt_job_${job.id}",
                        model = java.io.File(path),
                        isQueued = true,
                        isFailed = !job.lastError.isNullOrBlank(),
                        isSaved = false
                    )
                }
                remotes + pendings
            }

            if (ticket.totalCost > 0 || allReceiptUrls.isNotEmpty() || hasQueuedReceipt) {
                BashaCarePhotoSection(
                    photos = receiptDisplayPhotos,
                    maxPhotos = 2,
                    title = Strings.uploadReceiptPhoto(lang),
                    isRequired = ticket.totalCost > 0,
                    isLocked = ticket.isLocked,
                    canRemove = !ticket.isLocked,
                    onTakePhotoClick = onTakeReceiptPhotoClick ?: onAddReceiptClick,
                    onChooseGalleryClick = onChooseReceiptGalleryClick ?: onAddReceiptClick,
                    onRemovePhotoClick = onRemoveReceiptJob?.let { cb ->
                        { item ->
                            val jobId = item.id.removePrefix("receipt_job_")
                            pendingReceiptJobs.firstOrNull { it.id == jobId }?.let(cb)
                        }
                    },
                    onRetryPhotoClick = onRetryReceiptJob?.let { cb ->
                        { item ->
                            val jobId = item.id.removePrefix("receipt_job_")
                            pendingReceiptJobs.firstOrNull { it.id == jobId }?.let(cb)
                        }
                    }
                )
            }

            HorizontalDivider(color = MaterialTheme.colorScheme.outline)

            // Step 2 — Resident Completion Code
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = Strings.step2ResidentOtp(lang),
                    style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                )

                val (gate2Text, gate2Bg, gate2Fg) = when {
                    ticket.otpVerified || ticket.isLocked || ticket.status == "completed" -> Triple("✓ Verified", ColorSuccess.copy(alpha = 0.14f), ColorSuccess)
                    hasQueuedOtp -> Triple("☁ Pending Sync", ColorWarning.copy(alpha = 0.14f), ColorWarning)
                    else -> Triple("Required", ColorDanger.copy(alpha = 0.14f), ColorDanger)
                }

                Surface(color = gate2Bg, shape = RoundedCornerShape(12.dp)) {
                    Text(
                        text = gate2Text,
                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = gate2Fg),
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }
            }

            if (!ticket.otpVerified && !ticket.isLocked && ticket.status != "completed") {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    // 4-Digit Box Input Visual Representation
                    OutlinedTextField(
                        value = otpInput,
                        onValueChange = { if (it.length <= 4) otpInput = it },
                        label = { Text(if (lang == Language.EN) "Enter 4-Digit Resident Code" else "৪-সংখ্যার রেসিডেন্ট কোড দিন") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        textStyle = TextStyle(
                            fontSize = 24.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 12.sp,
                            textAlign = TextAlign.Center,
                            fontFeatureSettings = "tnum"
                        )
                    )

                    Button(
                        onClick = {
                            if (otpInput.isNotBlank()) {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                onSubmitOtp(otpInput)
                                offlineOtpNotice = true
                                otpInput = ""
                            }
                        },
                        enabled = otpInput.length == 4,
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 56.dp),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = PrimaryBlue,
                            contentColor = Color.White
                        )
                    ) {
                        Text(
                            text = Strings.submitCodeAndCloseTicket(lang),
                            style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold)
                        )
                    }

                    Text(
                        text = Strings.offlineReassuranceNotice(lang),
                        style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    )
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
    onPhotoClick: (String) -> Unit,
    onFlagClick: (() -> Unit)? = null
) {
    val receiptUrls = remember(ticket) { ticket.getAllReceiptPhotoUrls() }
    if (receiptUrls.isEmpty()) return

    val lang = AppLanguageState.currentLanguage
    val haptic = LocalHapticFeedback.current
    val isVerified = ticket.receiptVerificationStatus == "verified"
    val isManager = userRole.trim().equals("manager", ignoreCase = true) || userRole.trim().equals("pure_manager", ignoreCase = true)

    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outline),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(
            modifier = Modifier.padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = Strings.vendorCashMemo(lang),
                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                )

                val badgeText = if (isVerified) {
                    Strings.receiptVerifiedBy(ticket.receiptVerifiedByName, lang)
                } else {
                    Strings.unverifiedReceiptBadge(lang)
                }
                val badgeBg = if (isVerified) ColorSuccess.copy(alpha = 0.14f) else ColorWarning.copy(alpha = 0.14f)
                val badgeFg = if (isVerified) ColorSuccess else ColorWarning

                Surface(color = badgeBg, shape = RoundedCornerShape(20.dp)) {
                    Text(
                        text = badgeText,
                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = badgeFg),
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                    )
                }
            }

            // Crisp Receipt Photo Card(s) with Tap to Zoom Pill
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                receiptUrls.forEachIndexed { idx, receiptUrl ->
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(if (receiptUrls.size > 1) 170.dp else 200.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .border(1.5.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(12.dp))
                            .clickable { onPhotoClick(receiptUrl) }
                    ) {
                        val receiptModel = ImageRequest.Builder(LocalContext.current)
                            .data(appendImageKitTransform(receiptUrl, "w-320,q-55,f-webp"))
                            .crossfade(true)
                            .build()
                        AsyncImage(
                            model = receiptModel,
                            contentDescription = "Receipt Photo ${idx + 1}",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )

                        Surface(
                            modifier = Modifier
                                .align(Alignment.BottomEnd)
                                .padding(10.dp),
                            shape = RoundedCornerShape(16.dp),
                            color = Color.Black.copy(alpha = 0.7f)
                        ) {
                            Text(
                                text = Strings.tapToZoomReceipt(lang),
                                style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White),
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }
                    }
                }
            }

            Text(
                text = Strings.confirmReceiptMatchesCost(FormatUtils.formatTaka(ticket.totalCost, lang), lang),
                style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            )

            // Strict RBAC: Managers must NEVER see or trigger the "Verify Receipt" CTA button
            if (!isManager && !isVerified) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            onVerifyClick()
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 56.dp),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = ColorSuccess, contentColor = Color.White)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center
                        ) {
                            Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(22.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = Strings.verifyReceiptButton(lang),
                                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold)
                            )
                        }
                    }

                    if (onFlagClick != null) {
                        OutlinedButton(
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                onFlagClick()
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 52.dp),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.5.dp, ColorDanger),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = ColorDanger)
                        ) {
                            Text(
                                text = if (lang == Language.EN) "Flag / Re-upload Needed" else "ত্রুটি চিহ্নিত করুন / নতুন রসিদ চাই",
                                style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = ColorDanger)
                            )
                        }
                    }
                }
            }
        }
    }
}
