package com.imono.bashacare.ui.components

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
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
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.model.Building
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.theme.ColorSuccess
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.util.FormatUtils

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ContactsBottomSheet(
    building: Building?,
    isManagerOrAdmin: Boolean,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    val buildingId = building?.buildingId ?: ""
    val prefs = remember(buildingId) {
        context.getSharedPreferences("bashacare_building_contacts_$buildingId", Context.MODE_PRIVATE)
    }

    var gatePhone by remember { mutableStateOf(prefs.getString("gate_phone", "") ?: "") }
    var liftPhone by remember { mutableStateOf(prefs.getString("lift_phone", "") ?: "") }

    var editingField by remember { mutableStateOf<String?>(null) }
    var tempPhoneInput by remember { mutableStateOf("") }

    val managerPhone = building?.managerPhone?.ifBlank { "Not set" } ?: "Not set"

    fun dialNumber(number: String) {
        val clean = number.filter { it.isDigit() || it == '+' }
        if (clean.length >= 3) {
            try {
                val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$clean"))
                context.startActivity(intent)
            } catch (_: Exception) {
                Toast.makeText(context, if (lang == Language.EN) "Unable to place call" else "কল করা সম্ভব হয়নি", Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun openWhatsApp(number: String) {
        val digits = number.filter { it.isDigit() }
        val formattedBd = when {
            digits.startsWith("880") -> digits
            digits.startsWith("0") -> "88$digits"
            else -> "880$digits"
        }
        try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$formattedBd"))
            context.startActivity(intent)
        } catch (_: Exception) {
            Toast.makeText(context, if (lang == Language.EN) "WhatsApp not available" else "WhatsApp চালু করা যাচ্ছে না", Toast.LENGTH_SHORT).show()
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 24.dp)
                .verticalScroll(rememberScrollState())
        ) {
            Text(
                text = if (lang == Language.EN) "Emergency & Building Contacts" else "জরুরি ও ভবন যোগাযোগের তালিকা",
                style = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = building?.name ?: "",
                style = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            )

            Spacer(modifier = Modifier.height(16.dp))

            // Primary Card: Manager Contacts
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.5.dp, PrimaryBlue),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = if (lang == Language.EN) "Building Manager" else "ভবন ম্যানেজার",
                        style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = PrimaryBlue)
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = FormatUtils.toLocaleDigits(managerPhone, lang),
                        style = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurface)
                    )

                    Spacer(modifier = Modifier.height(14.dp))

                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = { dialNumber(managerPhone) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 56.dp),
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                        ) {
                            Icon(Icons.Default.Call, contentDescription = null, tint = Color.White)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = if (lang == Language.EN) "📞 Call Manager" else "📞 ম্যানেজারকে কল",
                                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                            )
                        }

                        Button(
                            onClick = { openWhatsApp(managerPhone) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 56.dp),
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = ColorSuccess)
                        ) {
                            Icon(Icons.Default.Phone, contentDescription = null, tint = Color.White)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = if (lang == Language.EN) "💬 WhatsApp Manager" else "💬 WhatsApp বার্তা",
                                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(20.dp))
            HorizontalDivider(color = MaterialTheme.colorScheme.outline)
            Spacer(modifier = Modifier.height(16.dp))

            Text(
                text = if (lang == Language.EN) "Building & Dhaka Hotline Services" else "ভবন ও জাতীয় জরুরি হটলাইন",
                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            )

            Spacer(modifier = Modifier.height(12.dp))

            ContactRowItem(
                label = if (lang == Language.EN) "Security Gate / Guard" else "সিকিউরিটি গেট / গার্ড",
                phone = gatePhone.ifBlank { if (lang == Language.EN) "Not set" else "যুক্ত করা হয়নি" },
                isEditable = isManagerOrAdmin,
                onDial = { if (gatePhone.isNotBlank()) dialNumber(gatePhone) },
                onEdit = {
                    editingField = "gate"
                    tempPhoneInput = gatePhone
                }
            )

            Spacer(modifier = Modifier.height(10.dp))

            ContactRowItem(
                label = if (lang == Language.EN) "Lift Emergency Helpline" else "লিফট জরুরি হেল্পলাইন",
                phone = liftPhone.ifBlank { if (lang == Language.EN) "Not set" else "যুক্ত করা হয়নি" },
                isEditable = isManagerOrAdmin,
                onDial = { if (liftPhone.isNotBlank()) dialNumber(liftPhone) },
                onEdit = {
                    editingField = "lift"
                    tempPhoneInput = liftPhone
                }
            )

            Spacer(modifier = Modifier.height(10.dp))

            ContactRowItem(
                label = if (lang == Language.EN) "National Emergency Service" else "জাতীয় জরুরি সেবা",
                phone = "999",
                isEditable = false,
                onDial = { dialNumber("999") }
            )

            Spacer(modifier = Modifier.height(10.dp))

            ContactRowItem(
                label = if (lang == Language.EN) "Dhaka WASA Water Hotline" else "ঢাকা ওয়াসা পানির লাইন",
                phone = "16162",
                isEditable = false,
                onDial = { dialNumber("16162") }
            )

            Spacer(modifier = Modifier.height(10.dp))

            ContactRowItem(
                label = if (lang == Language.EN) "DPDC / DESCO Electricity" else "বিদ্যুৎ জরুরি (ডিপিডিসি / ডেসকো)",
                phone = "16116",
                isEditable = false,
                onDial = { dialNumber("16116") }
            )
        }
    }

    editingField?.let { field ->
        AlertDialog(
            onDismissRequest = { editingField = null },
            title = {
                Text(
                    text = if (field == "gate") (if (lang == Language.EN) "Edit Security Phone" else "গেটের ফোন নম্বর দিন") else (if (lang == Language.EN) "Edit Lift Helpline" else "লিফট জরুরি নম্বর দিন"),
                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                )
            },
            text = {
                OutlinedTextField(
                    value = tempPhoneInput,
                    onValueChange = { tempPhoneInput = it },
                    label = { Text(if (lang == Language.EN) "Phone Number" else "মোবাইল নম্বর") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        val clean = tempPhoneInput.trim()
                        if (field == "gate") {
                            gatePhone = clean
                            prefs.edit().putString("gate_phone", clean).apply()
                        } else {
                            liftPhone = clean
                            prefs.edit().putString("lift_phone", clean).apply()
                        }
                        editingField = null
                    },
                    modifier = Modifier.heightIn(min = 48.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Text(if (lang == Language.EN) "Save" else "সংরক্ষণ", style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = Color.White))
                }
            },
            dismissButton = {
                OutlinedButton(
                    onClick = { editingField = null },
                    modifier = Modifier.heightIn(min = 48.dp),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Text(if (lang == Language.EN) "Cancel" else "বাতিল", style = TextStyle(fontSize = 15.sp))
                }
            },
            containerColor = MaterialTheme.colorScheme.surface
        )
    }
}

@Composable
fun ContactRowItem(
    label: String,
    phone: String,
    isEditable: Boolean = false,
    onDial: () -> Unit,
    onEdit: (() -> Unit)? = null
) {
    val lang = AppLanguageState.currentLanguage
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(text = label, style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface))
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = FormatUtils.toLocaleDigits(phone, lang),
                    style = TextStyle(fontSize = 15.sp, fontFamily = FontFamily.Monospace, color = PrimaryBlue)
                )
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                if (isEditable && onEdit != null) {
                    IconButton(onClick = onEdit) {
                        Icon(Icons.Default.Edit, contentDescription = "Edit", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(20.dp))
                    }
                }

                Button(
                    onClick = onDial,
                    modifier = Modifier.heightIn(min = 44.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                ) {
                    Icon(Icons.Default.Call, contentDescription = null, modifier = Modifier.size(18.dp), tint = Color.White)
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(if (lang == Language.EN) "Call" else "কল", style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Color.White))
                }
            }
        }
    }
}
