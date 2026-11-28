package com.imono.bashacare.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddBusiness
import androidx.compose.material.icons.filled.HourglassTop
import androidx.compose.material.icons.filled.GroupAdd
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.viewmodel.MainViewModel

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
            .padding(24.dp)
            .verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(modifier = Modifier.height(16.dp))
        Text(
            text = Strings.onboardingTitle(),
            style = MaterialTheme.typography.headlineMedium,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.primary
        )
        Spacer(modifier = Modifier.height(20.dp))

        TabRow(selectedTabIndex = selectedTabIndex) {
            Tab(
                selected = selectedTabIndex == 0,
                onClick = { selectedTabIndex = 0 },
                text = { Text(Strings.createBuildingTab()) },
                icon = { Icon(Icons.Default.AddBusiness, contentDescription = null) }
            )
            Tab(
                selected = selectedTabIndex == 1,
                onClick = { selectedTabIndex = 1 },
                text = { Text(Strings.joinBuildingTab()) },
                icon = { Icon(Icons.Default.GroupAdd, contentDescription = null) }
            )
        }

        Spacer(modifier = Modifier.height(24.dp))

        Card(
            modifier = Modifier.fillMaxWidth(),
            elevation = CardDefaults.cardElevation(defaultElevation = 4.dp)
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
                        label = { Text(Strings.buildingName()) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    OutlinedTextField(
                        value = buildingAddress,
                        onValueChange = { buildingAddress = it },
                        label = { Text(Strings.buildingAddress()) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    OutlinedTextField(
                        value = createFlatNo,
                        onValueChange = { createFlatNo = it },
                        label = { Text(Strings.flatNumber()) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(20.dp))

                    errorState?.let { err ->
                        Text(
                            text = err,
                            color = MaterialTheme.colorScheme.error,
                            style = MaterialTheme.typography.bodySmall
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
                            .height(50.dp),
                        enabled = actionState == null
                    ) {
                        if (actionState != null) {
                            CircularProgressIndicator(color = MaterialTheme.colorScheme.onPrimary, modifier = Modifier.size(24.dp))
                        } else {
                            Text(Strings.createApartmentButton())
                        }
                    }
                } else {
                    // Join Apartment Form
                    OutlinedTextField(
                        value = apartmentCode,
                        onValueChange = { apartmentCode = it },
                        label = { Text(Strings.apartmentCode()) },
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
                            Text(Strings.roleTenant())
                        }
                        Spacer(modifier = Modifier.height(16.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            RadioButton(
                                selected = selectedRole == "owner",
                                onClick = { selectedRole = "owner" }
                            )
                            Text(Strings.roleOwner())
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    OutlinedTextField(
                        value = joinFlatNo,
                        onValueChange = { joinFlatNo = it },
                        label = { Text(Strings.flatNumber()) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(20.dp))

                    errorState?.let { err ->
                        Text(
                            text = err,
                            color = MaterialTheme.colorScheme.error,
                            style = MaterialTheme.typography.bodySmall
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
                            .height(50.dp),
                        enabled = actionState == null
                    ) {
                        if (actionState != null) {
                            CircularProgressIndicator(color = MaterialTheme.colorScheme.onPrimary, modifier = Modifier.size(24.dp))
                        } else {
                            Text(Strings.submitJoinRequestButton())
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

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Icon(
            Icons.Default.HourglassTop,
            contentDescription = null,
            modifier = Modifier.size(80.dp),
            tint = MaterialTheme.colorScheme.tertiary
        )
        Spacer(modifier = Modifier.height(24.dp))
        Text(
            text = Strings.pendingApprovalTitle(),
            style = MaterialTheme.typography.headlineMedium,
            fontWeight = FontWeight.Bold
        )
        Spacer(modifier = Modifier.height(12.dp))
        Text(
            text = Strings.pendingApprovalBody(),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(modifier = Modifier.height(32.dp))

        Button(
            onClick = {
                // User document stream will automatically refresh when approved
            },
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp),
            enabled = actionState == null
        ) {
            Text(Strings.refreshStatus())
        }

        Spacer(modifier = Modifier.height(12.dp))

        OutlinedButton(
            onClick = onSwitchBuilding,
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
        ) {
            Text(Strings.switchBuilding())
        }

        Spacer(modifier = Modifier.height(16.dp))

        TextButton(onClick = { viewModel.signOut() }) {
            Text(Strings.signOut())
        }
    }
}
