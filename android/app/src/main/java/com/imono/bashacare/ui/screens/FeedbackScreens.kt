package com.imono.bashacare.ui.screens

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Feedback
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.model.FeedbackMessage
import com.imono.bashacare.data.model.FeedbackThread
import com.imono.bashacare.ui.components.BashaCareCard
import com.imono.bashacare.ui.components.BashaCarePrimaryButton
import com.imono.bashacare.ui.components.BashaCareStatusBadge
import com.imono.bashacare.ui.components.EmptyStateCard
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.theme.StatusCompletedContainer
import com.imono.bashacare.ui.theme.StatusCompletedText
import com.imono.bashacare.ui.theme.StatusOpenContainer
import com.imono.bashacare.ui.theme.StatusOpenText
import com.imono.bashacare.ui.viewmodel.MainViewModel
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FeedbackListScreen(
    viewModel: MainViewModel,
    onNavigateBack: () -> Unit,
    onNavigateToChat: (String) -> Unit
) {
    val lang = AppLanguageState.currentLanguage
    val threads by viewModel.feedbackThreads.collectAsState()
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isManagement = membership?.isAdminRole() == true || membership?.isPureManagerRole() == true

    var selectedFilter by remember { mutableStateOf("all") }
    var showCreateSheet by remember { mutableStateOf(false) }

    val filteredThreads = remember(threads, selectedFilter) {
        when (selectedFilter) {
            "open" -> threads.filter { it.status == "open" }
            "resolved" -> threads.filter { it.status == "resolved" }
            else -> threads
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        text = Strings.feedbackAndChat(lang),
                        style = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    )
                },
                navigationIcon = {
                    IconButton(onClick = onNavigateBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Back"
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.surface,
                    titleContentColor = MaterialTheme.colorScheme.onSurface
                )
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background)
                .padding(horizontal = 16.dp)
        ) {
            Spacer(modifier = Modifier.height(8.dp))

            BashaCarePrimaryButton(
                text = Strings.newFeedbackBtn(lang),
                onClick = { showCreateSheet = true },
                icon = Icons.Default.Add,
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilterChip(
                    selected = selectedFilter == "all",
                    onClick = { selectedFilter = "all" },
                    label = { Text(Strings.filterAll(lang)) },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = PrimaryBlue,
                        selectedLabelColor = Color.White
                    )
                )
                FilterChip(
                    selected = selectedFilter == "open",
                    onClick = { selectedFilter = "open" },
                    label = { Text(Strings.filterOpen(lang)) },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = PrimaryBlue,
                        selectedLabelColor = Color.White
                    )
                )
                FilterChip(
                    selected = selectedFilter == "resolved",
                    onClick = { selectedFilter = "resolved" },
                    label = { Text(Strings.filterResolved(lang)) },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = PrimaryBlue,
                        selectedLabelColor = Color.White
                    )
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            if (filteredThreads.isEmpty()) {
                EmptyStateCard(
                    icon = Icons.Default.Feedback,
                    title = Strings.noFeedbackThreads(lang),
                    subtitle = if (lang == Language.EN) "Tap button above to create a new feedback thread." else "নতুন মতামত জমা দিতে উপরের বোতামে চাপুন।"
                )
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    items(filteredThreads, key = { it.id }) { thread ->
                        FeedbackThreadCard(
                            thread = thread,
                            isManagement = isManagement,
                            onClick = { onNavigateToChat(thread.id) }
                        )
                    }
                    item { Spacer(modifier = Modifier.height(24.dp)) }
                }
            }
        }
    }

    if (showCreateSheet) {
        CreateFeedbackBottomSheet(
            viewModel = viewModel,
            onDismiss = { showCreateSheet = false },
            onThreadCreated = { threadId ->
                showCreateSheet = false
                onNavigateToChat(threadId)
            }
        )
    }
}

@Composable
fun FeedbackThreadCard(
    thread: FeedbackThread,
    isManagement: Boolean,
    onClick: () -> Unit
) {
    val lang = AppLanguageState.currentLanguage
    val isUnread = if (isManagement) thread.unreadByAdmin else thread.unreadByResident

    val categoryText = when (thread.category) {
        "future_issue" -> Strings.categoryFutureIssue(lang)
        "suggestion", "feedback" -> Strings.categorySuggestion(lang)
        "billing" -> Strings.categoryBilling(lang)
        else -> Strings.categoryGeneral(lang)
    }

    val dateStr = remember(thread.lastMessageAt) {
        if (thread.lastMessageAt <= 0) ""
        else SimpleDateFormat("d MMM, hh:mm a", Locale.getDefault()).format(Date(thread.lastMessageAt))
    }

    val statusBadgeLabel = if (thread.status == "open") Strings.filterOpen(lang) else Strings.filterResolved(lang)
    val statusBg = if (thread.status == "open") StatusOpenContainer else StatusCompletedContainer
    val statusColor = if (thread.status == "open") StatusOpenText else StatusCompletedText

    BashaCareCard(
        modifier = Modifier.clickable { onClick() },
        padding = 14.dp
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = PrimaryBlue.copy(alpha = 0.12f)
                ) {
                    Text(
                        text = categoryText,
                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue),
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }

                if (!thread.ticketId.isNullOrBlank()) {
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = MaterialTheme.colorScheme.secondaryContainer
                    ) {
                        Text(
                            text = if (lang == Language.BN) "মেরামত টিকেট" else "Repair Ticket",
                            style = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSecondaryContainer),
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 3.dp)
                        )
                    }
                }

                if (isManagement && thread.flatNumber.isNotBlank()) {
                    Text(
                        text = "Flat ${thread.flatNumber}",
                        style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    )
                }
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                if (isUnread) {
                    Box(
                        modifier = Modifier
                            .size(10.dp)
                            .clip(CircleShape)
                            .background(PrimaryBlue)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                }

                BashaCareStatusBadge(
                    label = statusBadgeLabel,
                    containerColor = statusBg,
                    textColor = statusColor
                )
            }
        }

        Spacer(modifier = Modifier.height(8.dp))

        Text(
            text = thread.subject,
            style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )

        Spacer(modifier = Modifier.height(4.dp))

        Text(
            text = thread.lastMessage,
            style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant),
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )

        Spacer(modifier = Modifier.height(8.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = if (isManagement) "${thread.createdByName} • ${thread.createdByRole.uppercase()}" else "Management Chat",
                style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            )
            Text(
                text = dateStr,
                style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CreateFeedbackBottomSheet(
    viewModel: MainViewModel,
    onDismiss: () -> Unit,
    onThreadCreated: (String) -> Unit
) {
    val lang = AppLanguageState.currentLanguage
    val context = LocalContext.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    var category by remember { mutableStateOf("future_issue") }
    var subject by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    var isLoading by remember { mutableStateOf(false) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Text(
                text = Strings.createFeedbackTitle(lang),
                style = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )

            Text(
                text = if (lang == Language.EN) "Select Category" else "ক্যাটাগরি নির্বাচন করুন",
                style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                val categories = listOf(
                    "future_issue" to Strings.categoryFutureIssue(lang),
                    "feedback" to Strings.categorySuggestion(lang),
                    "billing" to Strings.categoryBilling(lang),
                    "general" to Strings.categoryGeneral(lang)
                )

                LazyColumn(
                    modifier = Modifier.height(90.dp)
                ) {
                    item {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            categories.take(2).forEach { (catKey, catLabel) ->
                                FilterChip(
                                    selected = category == catKey,
                                    onClick = { category = catKey },
                                    label = { Text(catLabel) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = PrimaryBlue,
                                        selectedLabelColor = Color.White
                                    )
                                )
                            }
                        }
                    }
                    item {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            categories.drop(2).forEach { (catKey, catLabel) ->
                                FilterChip(
                                    selected = category == catKey,
                                    onClick = { category = catKey },
                                    label = { Text(catLabel) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = PrimaryBlue,
                                        selectedLabelColor = Color.White
                                    )
                                )
                            }
                        }
                    }
                }
            }

            OutlinedTextField(
                value = subject,
                onValueChange = { subject = it },
                label = { Text(Strings.subjectLabel(lang)) },
                placeholder = { Text(Strings.subjectPlaceholder(lang)) },
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = PrimaryBlue,
                    unfocusedBorderColor = MaterialTheme.colorScheme.outline
                )
            )

            OutlinedTextField(
                value = message,
                onValueChange = { message = it },
                label = { Text(Strings.messageLabel(lang)) },
                placeholder = { Text(Strings.messagePlaceholder(lang)) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(120.dp),
                shape = RoundedCornerShape(12.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = PrimaryBlue,
                    unfocusedBorderColor = MaterialTheme.colorScheme.outline
                ),
                maxLines = 5
            )

            BashaCarePrimaryButton(
                text = Strings.sendButton(lang),
                onClick = {
                    if (subject.isBlank() || message.isBlank()) {
                        Toast.makeText(context, if (lang == Language.BN) "সব তথ্য লিখুন" else "Please fill all fields", Toast.LENGTH_SHORT).show()
                        return@BashaCarePrimaryButton
                    }
                    isLoading = true
                    viewModel.createFeedbackThread(
                        category = category,
                        subject = subject.trim(),
                        initialMessage = message.trim(),
                        onSuccess = { newThreadId ->
                            isLoading = false
                            onThreadCreated(newThreadId)
                        },
                        onError = { err ->
                            isLoading = false
                            Toast.makeText(context, err, Toast.LENGTH_LONG).show()
                        }
                    )
                },
                isLoading = isLoading,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FeedbackChatScreen(
    threadId: String,
    viewModel: MainViewModel,
    onNavigateBack: () -> Unit
) {
    val lang = AppLanguageState.currentLanguage
    val context = LocalContext.current
    val threads by viewModel.feedbackThreads.collectAsState()
    val messages by viewModel.activeFeedbackMessages.collectAsState()
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isManagement = membership?.isAdminRole() == true || membership?.isPureManagerRole() == true

    val thread = remember(threads, threadId) { threads.find { it.id == threadId } }

    var inputText by remember { mutableStateOf("") }
    var isSending by remember { mutableStateOf(false) }

    val listState = rememberLazyListState()

    LaunchedEffect(threadId) {
        viewModel.openFeedbackThread(threadId)
    }

    LaunchedEffect(messages.size) {
        if (messages.isNotEmpty()) {
            listState.animateScrollToItem(messages.size - 1)
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = thread?.subject ?: Strings.feedbackAndChat(lang),
                            style = TextStyle(fontSize = 17.sp, fontWeight = FontWeight.Bold),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (thread != null) {
                            Text(
                                text = if (isManagement) "Flat ${thread.flatNumber} • ${thread.createdByName}" else "Management Support",
                                style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant),
                                maxLines = 1
                            )
                        }
                    }
                },
                navigationIcon = {
                    IconButton(onClick = {
                        viewModel.closeFeedbackThread()
                        onNavigateBack()
                    }) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Back"
                        )
                    }
                },
                actions = {
                    if (isManagement && thread != null) {
                        TextButton(
                            onClick = {
                                viewModel.toggleFeedbackStatus(
                                    threadId = thread.id,
                                    currentStatus = thread.status,
                                    onError = { err -> Toast.makeText(context, err, Toast.LENGTH_SHORT).show() }
                                )
                            }
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = if (thread.status == "open") Icons.Default.CheckCircle else Icons.Default.Refresh,
                                    contentDescription = null,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = if (thread.status == "open") Strings.markResolved(lang) else Strings.reopenThread(lang),
                                    style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold)
                                )
                            }
                        }
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.surface,
                    titleContentColor = MaterialTheme.colorScheme.onSurface
                )
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background)
        ) {
            LazyColumn(
                state = listState,
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                item { Spacer(modifier = Modifier.height(8.dp)) }

                items(messages, key = { it.id }) { msg ->
                    val isMe = msg.senderUid == user?.uid
                    ChatMessageBubble(message = msg, isMe = isMe)
                }

                item { Spacer(modifier = Modifier.height(12.dp)) }
            }

            Surface(
                modifier = Modifier.fillMaxWidth(),
                color = MaterialTheme.colorScheme.surface,
                tonalElevation = 2.dp,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = inputText,
                        onValueChange = { inputText = it },
                        placeholder = { Text(Strings.writeMessagePlaceholder(lang)) },
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 52.dp),
                        shape = RoundedCornerShape(24.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = PrimaryBlue,
                            unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant
                        ),
                        maxLines = 4
                    )

                    Surface(
                        modifier = Modifier
                            .size(52.dp)
                            .clip(CircleShape)
                            .clickable(enabled = inputText.isNotBlank() && !isSending) {
                                val textToSend = inputText.trim()
                                if (textToSend.isBlank()) return@clickable
                                isSending = true
                                viewModel.sendFeedbackMessage(
                                    threadId = threadId,
                                    text = textToSend,
                                    onSuccess = {
                                        inputText = ""
                                        isSending = false
                                    },
                                    onError = { err ->
                                        isSending = false
                                        Toast.makeText(context, err, Toast.LENGTH_LONG).show()
                                    }
                                )
                            },
                        color = if (inputText.isNotBlank() && !isSending) PrimaryBlue else MaterialTheme.colorScheme.outlineVariant,
                        contentColor = Color.White
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            if (isSending) {
                                CircularProgressIndicator(
                                    color = Color.White,
                                    modifier = Modifier.size(20.dp),
                                    strokeWidth = 2.dp
                                )
                            } else {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.Send,
                                    contentDescription = "Send",
                                    modifier = Modifier.size(22.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ChatMessageBubble(
    message: FeedbackMessage,
    isMe: Boolean
) {
    val dateStr = remember(message.createdAt) {
        if (message.createdAt <= 0) ""
        else SimpleDateFormat("hh:mm a", Locale.getDefault()).format(Date(message.createdAt))
    }

    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = if (isMe) Alignment.End else Alignment.Start
    ) {
        if (!isMe) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.padding(bottom = 2.dp, start = 4.dp)
            ) {
                Text(
                    text = message.senderName,
                    style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                )
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = PrimaryBlue.copy(alpha = 0.12f)
                ) {
                    Text(
                        text = message.senderRole.uppercase(),
                        style = TextStyle(fontSize = 10.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue),
                        modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp)
                    )
                }
            }
        }

        Surface(
            shape = if (isMe) RoundedCornerShape(18.dp, 18.dp, 4.dp, 18.dp) else RoundedCornerShape(18.dp, 18.dp, 18.dp, 4.dp),
            color = if (isMe) PrimaryBlue else MaterialTheme.colorScheme.surfaceVariant,
            border = if (!isMe) BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant) else null,
            modifier = Modifier.fillMaxWidth(0.82f)
        ) {
            Column(
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
            ) {
                Text(
                    text = message.text,
                    style = TextStyle(
                        fontSize = 15.sp,
                        color = if (isMe) Color.White else MaterialTheme.colorScheme.onSurfaceVariant
                    )
                )

                Spacer(modifier = Modifier.height(4.dp))

                Text(
                    text = dateStr,
                    style = TextStyle(
                        fontSize = 11.sp,
                        color = if (isMe) Color.White.copy(alpha = 0.75f) else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.75f)
                    ),
                    modifier = Modifier.align(Alignment.End)
                )
            }
        }
    }
}
