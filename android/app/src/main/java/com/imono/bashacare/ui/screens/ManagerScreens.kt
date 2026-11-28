package com.imono.bashacare.ui.screens

import android.widget.Toast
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Announcement
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ConfirmationNumber
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Switch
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.viewmodel.MainViewModel

@Composable
fun ManagerHomeScreen(
    viewModel: MainViewModel,
    onLogProxyTicketClick: () -> Unit,
    onCompleteJobClick: (String) -> Unit
) {
    var selectedTabIndex by remember { mutableIntStateOf(0) }
    var isPostNoticeDialogOpen by remember { mutableStateOf(false) }
    var estimateTicketTarget by remember { mutableStateOf<Ticket?>(null) }

    val tickets by viewModel.buildingTickets.collectAsState()
    val pendingMembers by viewModel.pendingMembers.collectAsState()
    val notices by viewModel.buildingNotices.collectAsState()

    var selectedStatusFilter by remember { mutableStateOf("all") }

    val filteredTickets = remember(tickets, selectedStatusFilter) {
        if (selectedStatusFilter == "all") tickets
        else tickets.filter { it.status == selectedStatusFilter }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        // Tab Navigation
        TabRow(selectedTabIndex = selectedTabIndex) {
            Tab(
                selected = selectedTabIndex == 0,
                onClick = { selectedTabIndex = 0 },
                text = { Text(Strings.tabTickets()) },
                icon = { Icon(Icons.Default.FilterList, contentDescription = null) }
            )
            Tab(
                selected = selectedTabIndex == 1,
                onClick = { selectedTabIndex = 1 },
                text = { Text("${Strings.tabMembers()} (${pendingMembers.size})") },
                icon = { Icon(Icons.Default.Group, contentDescription = null) }
            )
            Tab(
                selected = selectedTabIndex == 2,
                onClick = { selectedTabIndex = 2 },
                text = { Text(Strings.tabNotices()) },
                icon = { Icon(Icons.Default.Announcement, contentDescription = null) }
            )
        }

        when (selectedTabIndex) {
            0 -> {
                // Ticket Queue Tab
                Column(modifier = Modifier.padding(16.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Button(onClick = onLogProxyTicketClick) {
                            Icon(Icons.Default.PersonAdd, contentDescription = null)
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(Strings.logProxyTicket())
                        }
                    }

                    Spacer(modifier = Modifier.height(8.dp))

                    // Status Filters
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        FilterChip(
                            selected = selectedStatusFilter == "all",
                            onClick = { selectedStatusFilter = "all" },
                            label = { Text("All") }
                        )
                        FilterChip(
                            selected = selectedStatusFilter == "open",
                            onClick = { selectedStatusFilter = "open" },
                            label = { Text("Open") }
                        )
                        FilterChip(
                            selected = selectedStatusFilter == "in_progress",
                            onClick = { selectedStatusFilter = "in_progress" },
                            label = { Text("Active") }
                        )
                        FilterChip(
                            selected = selectedStatusFilter == "awaiting_approval",
                            onClick = { selectedStatusFilter = "awaiting_approval" },
                            label = { Text("Approval") }
                        )
                        FilterChip(
                            selected = selectedStatusFilter == "completed",
                            onClick = { selectedStatusFilter = "completed" },
                            label = { Text("Done") }
                        )
                    }

                    Spacer(modifier = Modifier.height(8.dp))

                    if (filteredTickets.isEmpty()) {
                        Box(
                            modifier = Modifier.fillMaxSize(),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("No tickets in queue.")
                        }
                    } else {
                        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(filteredTickets) { ticket ->
                                ManagerTicketCard(
                                    ticket = ticket,
                                    onEstimateClick = { estimateTicketTarget = ticket },
                                    onCompleteClick = { onCompleteJobClick(ticket.id) }
                                )
                            }
                        }
                    }
                }
            }
            1 -> {
                // Member Approvals Tab
                Column(modifier = Modifier.padding(16.dp)) {
                    if (pendingMembers.isEmpty()) {
                        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            Text("No pending member requests.")
                        }
                    } else {
                        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(pendingMembers) { (user, membership) ->
                                Card(modifier = Modifier.fillMaxWidth()) {
                                    Column(modifier = Modifier.padding(16.dp)) {
                                        Text(
                                            text = user.fullName,
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Text(text = "Username: ${user.username} | Phone: ${user.phone}")
                                        Text(
                                            text = "Flat: ${membership.flatId} | Role: ${membership.role.uppercase()}",
                                            fontWeight = FontWeight.SemiBold,
                                            color = MaterialTheme.colorScheme.primary
                                        )
                                        Spacer(modifier = Modifier.height(12.dp))
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Button(
                                                onClick = { viewModel.approveMember(user.uid) },
                                                modifier = Modifier.weight(1f)
                                            ) {
                                                Icon(Icons.Default.CheckCircle, contentDescription = null)
                                                Spacer(modifier = Modifier.width(4.dp))
                                                Text(Strings.approveMember())
                                            }
                                            OutlinedButton(
                                                onClick = { viewModel.rejectMember(user.uid) },
                                                modifier = Modifier.weight(1f),
                                                colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error)
                                            ) {
                                                Icon(Icons.Default.Close, contentDescription = null)
                                                Spacer(modifier = Modifier.width(4.dp))
                                                Text(Strings.rejectMember())
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            2 -> {
                // Notice Board Tab
                Column(modifier = Modifier.padding(16.dp)) {
                    Button(onClick = { isPostNoticeDialogOpen = true }) {
                        Icon(Icons.Default.Add, contentDescription = null)
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(Strings.postNotice())
                    }
                    Spacer(modifier = Modifier.height(12.dp))

                    if (notices.isEmpty()) {
                        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            Text("No notices posted.")
                        }
                    } else {
                        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(notices) { notice ->
                                Card(modifier = Modifier.fillMaxWidth()) {
                                    Column(modifier = Modifier.padding(16.dp)) {
                                        Text(
                                            text = notice.title,
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Spacer(modifier = Modifier.height(4.dp))
                                        Text(text = notice.body, style = MaterialTheme.typography.bodyMedium)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (isPostNoticeDialogOpen) {
        PostNoticeDialog(
            viewModel = viewModel,
            onDismiss = { isPostNoticeDialogOpen = false }
        )
    }

    estimateTicketTarget?.let { ticket ->
        EstimateOverrideDialog(
            ticket = ticket,
            viewModel = viewModel,
            onDismiss = { estimateTicketTarget = null }
        )
    }
}

@Composable
fun ManagerTicketCard(
    ticket: Ticket,
    onEstimateClick: () -> Unit,
    onCompleteClick: () -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Flat ${ticket.flatId}: ${ticket.title}",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
                AssistChip(onClick = {}, label = { Text(Strings.statusLabel(ticket.status)) })
            }

            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "${ticket.category} • Slot: ${ticket.preferredSlot}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            if (ticket.isEmergencyOverride) {
                Text(
                    text = "EMERGENCY: ${ticket.emergencyReason}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.error,
                    fontWeight = FontWeight.Bold
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (ticket.status == "open") {
                    Button(
                        onClick = onEstimateClick,
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Estimate / Emergency")
                    }
                }

                if (ticket.status == "in_progress" || ticket.status == "open" || ticket.status == "awaiting_verification") {
                    Button(
                        onClick = onCompleteClick,
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Build, contentDescription = null)
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(if (ticket.isLocked) "View Record" else "Complete Job")
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LogProxyTicketScreen(
    viewModel: MainViewModel,
    onTicketCreated: () -> Unit
) {
    val context = LocalContext.current
    var flatId by remember { mutableStateOf("") }
    var title by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("Plumbing") }
    var scope by remember { mutableStateOf("flat") }
    var isInterFlat by remember { mutableStateOf(false) }
    var preferredSlot by remember { mutableStateOf("9AM-12PM") }

    val categories = listOf("Plumbing", "Electrical", "Lift/Generator", "Civil")
    val slots = listOf("9AM-12PM", "12PM-5PM", "5PM-9PM")
    var categoryExpanded by remember { mutableStateOf(false) }
    var slotExpanded by remember { mutableStateOf(false) }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(20.dp)
            .verticalScroll(rememberScrollState())
    ) {
        Text(
            text = Strings.logProxyTicket(),
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.primary
        )
        Spacer(modifier = Modifier.height(16.dp))

        OutlinedTextField(
            value = flatId,
            onValueChange = { flatId = it },
            label = { Text(Strings.flatNumber()) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(modifier = Modifier.height(12.dp))

        // Scope Selection
        Text(text = Strings.scopeLabel(), style = MaterialTheme.typography.titleSmall)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                RadioButton(selected = scope == "flat", onClick = { scope = "flat" })
                Text(Strings.scopeInsideFlat())
            }
            Spacer(modifier = Modifier.width(16.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                RadioButton(selected = scope == "common", onClick = { scope = "common" })
                Text(Strings.scopeCommonArea())
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        ExposedDropdownMenuBox(
            expanded = categoryExpanded,
            onExpandedChange = { categoryExpanded = !categoryExpanded }
        ) {
            OutlinedTextField(
                value = category,
                onValueChange = {},
                readOnly = true,
                label = { Text(Strings.categoryLabel()) },
                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = categoryExpanded) },
                modifier = Modifier.menuAnchor().fillMaxWidth()
            )
            ExposedDropdownMenu(
                expanded = categoryExpanded,
                onDismissRequest = { categoryExpanded = false }
            ) {
                categories.forEach { cat ->
                    DropdownMenuItem(
                        text = { Text(cat) },
                        onClick = {
                            category = cat
                            categoryExpanded = false
                        }
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        ExposedDropdownMenuBox(
            expanded = slotExpanded,
            onExpandedChange = { slotExpanded = !slotExpanded }
        ) {
            OutlinedTextField(
                value = preferredSlot,
                onValueChange = {},
                readOnly = true,
                label = { Text(Strings.preferredSlot()) },
                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = slotExpanded) },
                modifier = Modifier.menuAnchor().fillMaxWidth()
            )
            ExposedDropdownMenu(
                expanded = slotExpanded,
                onDismissRequest = { slotExpanded = false }
            ) {
                slots.forEach { slot ->
                    DropdownMenuItem(
                        text = { Text(slot) },
                        onClick = {
                            preferredSlot = slot
                            slotExpanded = false
                        }
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        OutlinedTextField(
            value = title,
            onValueChange = { title = it },
            label = { Text(Strings.ticketTitle()) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        Spacer(modifier = Modifier.height(12.dp))

        OutlinedTextField(
            value = description,
            onValueChange = { description = it },
            label = { Text(Strings.ticketDescription()) },
            minLines = 3,
            modifier = Modifier.fillMaxWidth()
        )

        Spacer(modifier = Modifier.height(16.dp))

        errorState?.let { err ->
            Text(text = err, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
            Spacer(modifier = Modifier.height(12.dp))
        }

        Button(
            onClick = {
                viewModel.createTicket(
                    targetFlatId = flatId,
                    title = title,
                    description = description,
                    category = category,
                    scope = scope,
                    isInterFlat = isInterFlat,
                    preferredSlot = preferredSlot
                ) {
                    Toast.makeText(context, "Proxy ticket created!", Toast.LENGTH_SHORT).show()
                    onTicketCreated()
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
                Text(Strings.submitTicket())
            }
        }
    }
}

@Composable
fun EstimateOverrideDialog(
    ticket: Ticket,
    viewModel: MainViewModel,
    onDismiss: () -> Unit
) {
    var estimateText by remember { mutableStateOf("") }
    var isEmergency by remember { mutableStateOf(false) }
    var emergencyReason by remember { mutableStateOf("") }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Submit Estimate or Emergency Override") },
        text = {
            Column {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(Strings.emergencyOverride(), style = MaterialTheme.typography.titleSmall)
                    Switch(checked = isEmergency, onCheckedChange = { isEmergency = it })
                }

                if (isEmergency) {
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = emergencyReason,
                        onValueChange = { emergencyReason = it },
                        label = { Text(Strings.emergencyReason()) },
                        modifier = Modifier.fillMaxWidth()
                    )
                } else {
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = estimateText,
                        onValueChange = { estimateText = it },
                        label = { Text("Estimated Cost (BDT)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Text(
                        text = "Estimates > 2,000 BDT require flat owner pre-approval.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                errorState?.let { err ->
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(text = err, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val est = estimateText.toDoubleOrNull() ?: 0.0
                    viewModel.submitEstimateOrEmergency(ticket.id, est, isEmergency, emergencyReason) {
                        onDismiss()
                    }
                },
                enabled = actionState == null
            ) {
                Text("Submit")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        }
    )
}

@Composable
fun CompleteJobScreen(
    ticketId: String,
    viewModel: MainViewModel,
    onCompleteSuccess: () -> Unit
) {
    val tickets by viewModel.buildingTickets.collectAsState()
    val ticket = remember(tickets, ticketId) { tickets.find { it.id == ticketId } }

    var vendorName by remember { mutableStateOf(ticket?.vendorName ?: "") }
    var vendorPhone by remember { mutableStateOf(ticket?.vendorPhone ?: "") }
    var partsCostText by remember { mutableStateOf(ticket?.partsCost?.toString() ?: "0.0") }
    var laborCostText by remember { mutableStateOf(ticket?.laborCost?.toString() ?: "0.0") }
    var pettyCashText by remember { mutableStateOf(ticket?.pettyCashCost?.toString() ?: "0.0") }

    var paidFrom by remember { mutableStateOf(ticket?.paidFrom ?: "petty_cash") } // petty_cash, committee_fund
    var chargedTo by remember { mutableStateOf(ticket?.chargedTo ?: "flat") } // flat, common_fund
    var residentOtp by remember { mutableStateOf("") }

    val partsCost = partsCostText.toDoubleOrNull() ?: 0.0
    val laborCost = laborCostText.toDoubleOrNull() ?: 0.0
    val pettyCashCost = pettyCashText.toDoubleOrNull() ?: 0.0
    val calculatedTotal = partsCost + laborCost + pettyCashCost

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    if (ticket == null) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator()
        }
        return
    }

    val isLocked = ticket.isLocked

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(20.dp)
            .verticalScroll(rememberScrollState())
    ) {
        Text(
            text = Strings.completeJobTitle(),
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.primary
        )
        Text(text = "Flat ${ticket.flatId}: ${ticket.title}", style = MaterialTheme.typography.titleMedium)

        Spacer(modifier = Modifier.height(16.dp))

        OutlinedTextField(
            value = vendorName,
            onValueChange = { vendorName = it },
            label = { Text(Strings.vendorName()) },
            enabled = !isLocked,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(modifier = Modifier.height(12.dp))
        OutlinedTextField(
            value = vendorPhone,
            onValueChange = { vendorPhone = it },
            label = { Text(Strings.vendorPhone()) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
            enabled = !isLocked,
            modifier = Modifier.fillMaxWidth()
        )

        Spacer(modifier = Modifier.height(16.dp))

        OutlinedTextField(
            value = partsCostText,
            onValueChange = { partsCostText = it },
            label = { Text(Strings.partsCost()) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            enabled = !isLocked,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(modifier = Modifier.height(12.dp))
        OutlinedTextField(
            value = laborCostText,
            onValueChange = { laborCostText = it },
            label = { Text(Strings.laborCost()) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            enabled = !isLocked,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(modifier = Modifier.height(12.dp))
        OutlinedTextField(
            value = pettyCashText,
            onValueChange = { pettyCashText = it },
            label = { Text(Strings.pettyCashCost()) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            enabled = !isLocked,
            modifier = Modifier.fillMaxWidth()
        )

        Spacer(modifier = Modifier.height(12.dp))
        Text(
            text = "${Strings.totalCost()}: ৳ $calculatedTotal",
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.primary
        )

        Spacer(modifier = Modifier.height(16.dp))

        // Paid From Selection
        Text(text = Strings.paidFrom(), style = MaterialTheme.typography.titleSmall)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                RadioButton(
                    selected = paidFrom == "petty_cash",
                    onClick = { paidFrom = "petty_cash" },
                    enabled = !isLocked
                )
                Text(Strings.paidFromPettyCash())
            }
            Spacer(modifier = Modifier.width(12.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                RadioButton(
                    selected = paidFrom == "committee_fund",
                    onClick = { paidFrom = "committee_fund" },
                    enabled = !isLocked
                )
                Text(Strings.paidFromCommitteeFund())
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        // Charged To Selection
        Text(text = Strings.chargedTo(), style = MaterialTheme.typography.titleSmall)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                RadioButton(
                    selected = chargedTo == "flat",
                    onClick = { chargedTo = "flat" },
                    enabled = !isLocked
                )
                Text(Strings.chargedToFlat())
            }
            Spacer(modifier = Modifier.width(12.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                RadioButton(
                    selected = chargedTo == "common_fund",
                    onClick = { chargedTo = "common_fund" },
                    enabled = !isLocked
                )
                Text(Strings.chargedToCommonFund())
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        // Resident 4-Digit OTP Entry
        OutlinedTextField(
            value = residentOtp,
            onValueChange = { residentOtp = it },
            label = { Text(Strings.enterResidentOtp()) },
            leadingIcon = { Icon(Icons.Default.ConfirmationNumber, contentDescription = null) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            enabled = !isLocked,
            modifier = Modifier.fillMaxWidth()
        )
        Text(
            text = Strings.residentNotHomeNote(),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        Spacer(modifier = Modifier.height(20.dp))

        errorState?.let { err ->
            Text(text = err, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
            Spacer(modifier = Modifier.height(12.dp))
        }

        if (!isLocked) {
            Button(
                onClick = {
                    viewModel.completeJob(
                        ticket = ticket,
                        vendorName = vendorName,
                        vendorPhone = vendorPhone,
                        partsCost = partsCost,
                        laborCost = laborCost,
                        pettyCashCost = pettyCashCost,
                        paidFrom = paidFrom,
                        chargedTo = chargedTo,
                        enteredOtp = residentOtp
                    ) {
                        onCompleteSuccess()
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
                    Text(Strings.saveJobCompletion())
                }
            }
        }
    }
}

@Composable
fun PostNoticeDialog(
    viewModel: MainViewModel,
    onDismiss: () -> Unit
) {
    var title by remember { mutableStateOf("") }
    var body by remember { mutableStateOf("") }

    val actionState by viewModel.actionState.collectAsState()
    val errorState by viewModel.errorState.collectAsState()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(Strings.postNotice()) },
        text = {
            Column {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Notice Title") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedTextField(
                    value = body,
                    onValueChange = { body = it },
                    label = { Text("Notice Message") },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )

                errorState?.let { err ->
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(text = err, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    viewModel.createNotice(title, body) {
                        onDismiss()
                    }
                },
                enabled = actionState == null
            ) {
                Text("Post")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        }
    )
}
