package com.imono.bashacare.ui.components

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.ColorDanger
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.viewmodel.MainViewModel

@Composable
fun PostNoticeDialog(
    viewModel: MainViewModel,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
    val haptic = LocalHapticFeedback.current

    var title by remember { mutableStateOf("") }
    var body by remember { mutableStateOf("") }
    var validationError by remember { mutableStateOf<String?>(null) }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = Strings.postNotice(),
                style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )
        },
        text = {
            Column(modifier = Modifier.imePadding()) {
                OutlinedTextField(
                    value = title,
                    onValueChange = {
                        title = it
                        validationError = null
                    },
                    label = { Text(Strings.noticeTitleLabel()) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(10.dp))
                OutlinedTextField(
                    value = body,
                    onValueChange = {
                        body = it
                        validationError = null
                    },
                    label = { Text(Strings.noticeMessageLabel()) },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )

                (validationError ?: errorState)?.let { err ->
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(text = err, color = ColorDanger, style = TextStyle(fontSize = 14.sp))
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    if (title.trim().isEmpty() || body.trim().isEmpty()) {
                        validationError = if (lang == Language.EN) "Please fill in title and body." else "শিরোনাম ও বিবরণ দিন।"
                        return@Button
                    }
                    viewModel.createNotice(title.trim(), body.trim()) {
                        Toast.makeText(context, if (lang == Language.EN) "Notice Posted!" else "নোটিশ পোস্ট করা হয়েছে!", Toast.LENGTH_SHORT).show()
                        onDismiss()
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                shape = RoundedCornerShape(10.dp),
                enabled = actionState == null,
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
            ) {
                if (actionState != null) {
                    CircularProgressIndicator(color = Color.White, modifier = Modifier.size(24.dp))
                } else {
                    Text(Strings.postButton(), style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White))
                }
            }
        },
        dismissButton = {
            OutlinedButton(
                onClick = onDismiss,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Text(Strings.cancelButton(), style = TextStyle(fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurface))
            }
        },
        containerColor = MaterialTheme.colorScheme.surface
    )
}

@Composable
fun QuickGuideDialog(
    onDismiss: () -> Unit
) {
    val lang = AppLanguageState.currentLanguage

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = if (lang == Language.EN) "Quick Guide" else "ব্যবহারবিধি",
                style = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                val bullet1 = if (lang == Language.EN)
                    "🛠️ Report Problems: Tap 'Report Problem' to send repair requests directly to your manager."
                else
                    "🛠️ সমস্যা জানান: ভবনের ম্যানেজারকে মেরামতের আবেদন পাঠাতে 'সমস্যা জানান' বাটনে চাপ দিন।"

                val bullet2 = if (lang == Language.EN)
                    "📋 Track Repairs: Check 'Repairs' to view job progress, cost estimates, and receipts."
                else
                    "📋 কাজ পর্যবেক্ষণ: খরচের হিসাব ও কাজের অগ্রগতির জন্য 'মেরামত' তালিকা দেখুন।"

                val bullet3 = if (lang == Language.EN)
                    "📢 Notice Board: Read official announcements and updates from the apartment committee."
                else
                    "📢 নোটিশ বোর্ড: অ্যাপার্টমেন্ট কমিটির জরুরি বার্তা ও নোটিশ দেখতে নোটিশ বোর্ডে যান।"

                val bullet4 = if (lang == Language.EN)
                    "📞 Call Manager: Tap 'Call Manager' anytime for immediate apartment assistance."
                else
                    "📞 ম্যানেজারকে কল: যেকোনো জরুরি দরকারে সরাসরি যোগাযোগ করতে 'ম্যানেজারকে কল' করুন।"

                Text(bullet1, style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurface))
                Text(bullet2, style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurface))
                Text(bullet3, style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurface))
                Text(bullet4, style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurface))
            }
        },
        confirmButton = {
            Button(
                onClick = onDismiss,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
            ) {
                Text(
                    text = if (lang == Language.EN) "Close" else "বন্ধ করুন",
                    style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                )
            }
        },
        containerColor = MaterialTheme.colorScheme.surface
    )
}
