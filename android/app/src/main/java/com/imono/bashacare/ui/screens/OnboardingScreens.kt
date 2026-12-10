package com.imono.bashacare.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddBusiness
import androidx.compose.material.icons.filled.GroupAdd
import androidx.compose.material.icons.filled.HourglassTop
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Source
import com.imono.bashacare.data.model.toUserSafe
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.theme.CardBorderColor
import com.imono.bashacare.ui.viewmodel.MainViewModel
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await

@Composable
fun OnboardingScreen(
    viewModel: MainViewModel,
    onOnboardingComplete: () -> Unit
) {
    var selectedTabIndex by remember { mutableIntStateOf(0) }

    // Form states - Create Apartment
    var buildingName by remember { mutableStateOf("") }
    var buildingAddress by remember { mutableStateOf("") }
    var createFlatNo by remember { mutableStateOf("") }

    // Form states - Join Apartment
    var apartmentCode by remember { mutableStateOf("") }
    var selectedRole by remember { mutableStateOf("tenant") } // "owner" or "tenant"
    var joinFlatNo by remember { mutableStateOf("") }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(24.dp)
            .verticalScroll(rememberScrollState())
            .imePadding(),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(modifier = Modifier.height(16.dp))
        Text(
            text = Strings.onboardingTitle(),
            style = MaterialTheme.typography.headlineMedium,
            color = MaterialTheme.colorScheme.primary
        )
        Spacer(modifier = Modifier.height(20.dp))

        TabRow(selectedTabIndex = selectedTabIndex) {
            Tab(
                selected = selectedTabIndex == 0,
                onClick = { selectedTabIndex = 0 },
                text = { Text(Strings.createBuildingTab(), style = MaterialTheme.typography.bodyLarge) },
                icon = { Icon(Icons.Default.AddBusiness, contentDescription = null) }
            )
            Tab(
                selected = selectedTabIndex == 1,
                onClick = { selectedTabIndex = 1 },
                text = { Text(Strings.joinBuildingTab(), style = MaterialTheme.typography.bodyLarge) },
                icon = { Icon(Icons.Default.GroupAdd, contentDescription = null) }
            )
        }

        Spacer(modifier = Modifier.height(24.dp))

        Card(
            modifier = Modifier.fillMaxWidth(),
            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            border = BorderStroke(1.dp, CardBorderColor)
        ) {
            Column(
                modifier = Modifier.padding(20.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                if (selectedTabIndex == 0) {
                    // Create Apartment Form
                    OutlinedTextField(
                        value = buildingName,
                        onValueChange = { buildingName = it },
                        label = { Text(Strings.buildingName(), style = MaterialTheme.typography.bodyLarge) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    OutlinedTextField(
                        value = buildingAddress,
                        onValueChange = { buildingAddress = it },
                        label = { Text(Strings.buildingAddress(), style = MaterialTheme.typography.bodyLarge) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    OutlinedTextField(
                        value = createFlatNo,
                        onValueChange = { createFlatNo = it },
                        label = { Text(Strings.flatNumber(), style = MaterialTheme.typography.bodyLarge) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(20.dp))

                    errorState?.let { err ->
                        Text(
                            text = err,
                            color = MaterialTheme.colorScheme.error,
                            style = MaterialTheme.typography.bodyMedium
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                    }

                    Button(
                        onClick = {
                            viewModel.createBuilding(buildingName, buildingAddress, createFlatNo) {
                                onOnboardingComplete()
                            }
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(56.dp),
                        shape = RoundedCornerShape(12.dp),
                        enabled = actionState == null
                    ) {
                        if (actionState != null) {
                            CircularProgressIndicator(color = MaterialTheme.colorScheme.onPrimary, modifier = Modifier.size(28.dp))
                        } else {
                            Text(Strings.createApartmentButton(), style = MaterialTheme.typography.titleMedium)
                        }
                    }
                } else {
                    // Join Apartment Form
                    OutlinedTextField(
                        value = apartmentCode,
                        onValueChange = { apartmentCode = it },
                        label = { Text(Strings.apartmentCode(), style = MaterialTheme.typography.bodyLarge) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(16.dp))

                    Text(
                        text = Strings.roleLabel(),
                        style = MaterialTheme.typography.titleSmall,
                        modifier = Modifier.align(Alignment.Start)
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            RadioButton(
                                selected = selectedRole == "tenant",
                                onClick = { selectedRole = "tenant" }
                            )
                            Text(Strings.roleTenant(), style = MaterialTheme.typography.bodyLarge)
                        }
                        Spacer(modifier = Modifier.width(16.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            RadioButton(
                                selected = selectedRole == "owner",
                                onClick = { selectedRole = "owner" }
                            )
                            Text(Strings.roleOwner(), style = MaterialTheme.typography.bodyLarge)
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    OutlinedTextField(
                        value = joinFlatNo,
                        onValueChange = { joinFlatNo = it },
                        label = { Text(Strings.flatNumber(), style = MaterialTheme.typography.bodyLarge) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(20.dp))

                    errorState?.let { err ->
                        Text(
                            text = err,
                            color = MaterialTheme.colorScheme.error,
                            style = MaterialTheme.typography.bodyMedium
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                    }

                    Button(
                        onClick = {
                            viewModel.joinBuilding(apartmentCode, selectedRole, joinFlatNo) {
                                onOnboardingComplete()
                            }
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(56.dp),
                        shape = RoundedCornerShape(12.dp),
                        enabled = actionState == null
                    ) {
                        if (actionState != null) {
                            CircularProgressIndicator(color = MaterialTheme.colorScheme.onPrimary, modifier = Modifier.size(28.dp))
                        } else {
                            Text(Strings.submitJoinRequestButton(), style = MaterialTheme.typography.titleMedium)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun PendingApprovalScreen(
    viewModel: MainViewModel,
    onSwitchBuilding: () -> Unit
) {
    val actionState by viewModel.actionState.collectAsState()
    val userDoc by viewModel.userDoc.collectAsState()
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var isRefreshing by remember { mutableStateOf(false) }

    val activeBuildingId = viewModel.resolveActiveBuildingId(userDoc)
    val activeMembership = userDoc?.memberships?.get(activeBuildingId)
    val isRejected = activeMembership?.status?.equals("rejected", ignoreCase = true) == true
    val lang = AppLanguageState.currentLanguage

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(24.dp)
            .imePadding(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Icon(
            Icons.Default.HourglassTop,
            contentDescription = null,
            modifier = Modifier.size(80.dp),
            tint = if (isRejected) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.tertiary
        )
        Spacer(modifier = Modifier.height(24.dp))
        Text(
            text = if (isRejected) {
                if (lang == Language.EN) "Request Rejected" else "আবেদন বাতিল করা হয়েছে"
            } else {
                Strings.pendingApprovalTitle()
            },
            style = MaterialTheme.typography.headlineMedium
        )
        Spacer(modifier = Modifier.height(12.dp))
        Text(
            text = if (isRejected) {
                if (lang == Language.EN)
                    "Your membership request was declined by the building admin or manager. You can switch or join another building below."
                else
                    "ভবনের অ্যাডমিন বা ম্যানেজার আপনার আবেদনটি অনুমোদন করেননি। আপনি নিচে থেকে অন্য ভবনে যুক্ত হতে পারেন।"
            } else {
                Strings.pendingApprovalBody()
            },
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(modifier = Modifier.height(24.dp))

        val firebaseUser = FirebaseAuth.getInstance().currentUser
        val userContact = userDoc?.phone?.ifBlank { userDoc?.email.orEmpty() }?.ifBlank { firebaseUser?.email.orEmpty() } ?: firebaseUser?.email.orEmpty()

        if (userContact.isNotBlank()) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (lang == Language.EN) "Registered Contact" else "নিবন্ধিত যোগাযোগের তথ্য",
                            style = TextStyle(fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        )
                        Text(
                            text = userContact,
                            style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                        )
                    }
                    OutlinedButton(
                        onClick = {
                            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                            clipboard.setPrimaryClip(ClipData.newPlainText("Registered Contact", userContact))
                            Toast.makeText(context, if (lang == Language.EN) "Copied contact info!" else "যোগাযোগের তথ্য কপি করা হয়েছে!", Toast.LENGTH_SHORT).show()
                        },
                        shape = RoundedCornerShape(8.dp)
                    ) {
                        Text(if (lang == Language.EN) "Copy" else "কপি")
                    }
                }
            }
            Spacer(modifier = Modifier.height(20.dp))
        }

        Button(
            onClick = {
                scope.launch {
                    isRefreshing = true
                    try {
                        val uid = FirebaseAuth.getInstance().currentUser?.uid
                        if (uid != null) {
                            val snap = FirebaseFirestore.getInstance().collection("users").document(uid).get(Source.SERVER).await()
                            val user = snap.toUserSafe()
                            val bId = user?.activeBuildingId ?: ""
                            val m = user?.memberships?.get(bId)
                            if (m == null || m.status == "pending") {
                                val lang = AppLanguageState.currentLanguage
                                val msg = if (lang == Language.EN) "Still waiting for approval" else "অনুমোদনের অপেক্ষায় আছে"
                                Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                            }
                        }
                    } catch (_: Exception) {
                        val lang = AppLanguageState.currentLanguage
                        val msg = if (lang == Language.EN) "Still waiting for approval" else "অনুমোদনের অপেক্ষায় আছে"
                        Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
                    } finally {
                        isRefreshing = false
                    }
                }
            },
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp),
            shape = RoundedCornerShape(12.dp),
            enabled = actionState == null && !isRefreshing
        ) {
            if (isRefreshing) {
                CircularProgressIndicator(
                    modifier = Modifier.size(28.dp),
                    color = MaterialTheme.colorScheme.onPrimary
                )
            } else {
                Text(Strings.refreshStatus(), style = MaterialTheme.typography.titleMedium)
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        OutlinedButton(
            onClick = onSwitchBuilding,
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp),
            shape = RoundedCornerShape(12.dp)
        ) {
            Text(Strings.switchBuilding(), style = MaterialTheme.typography.titleMedium)
        }

        Spacer(modifier = Modifier.height(16.dp))

        TextButton(onClick = { viewModel.signOut() }) {
            Text(Strings.signOut(), style = MaterialTheme.typography.labelLarge)
        }
    }
}

@androidx.compose.ui.tooling.preview.Preview(name = "Light", showBackground = true)
@androidx.compose.ui.tooling.preview.Preview(name = "Dark", uiMode = android.content.res.Configuration.UI_MODE_NIGHT_YES, showBackground = true)
@Composable
fun PendingApprovalScreenPreview() {
    com.imono.bashacare.ui.theme.BashaCareTheme {
        Surface(modifier = Modifier.fillMaxSize()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text("Pending Approval Screen Preview", style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.Bold))
            }
        }
    }
}
