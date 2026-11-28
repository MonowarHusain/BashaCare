package com.imono.bashacare.ui.screens

import android.widget.Toast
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Announcement
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ConfirmationNumber
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Receipt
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
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.ui.i18n.Strings
import com.imono.bashacare.ui.viewmodel.MainViewModel
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun ResidentHomeScreen(
    viewModel: MainViewModel,
    onCreateTicketClick: () -> Unit,
    onTicketClick: (String) -> Unit
) {
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val activeFlat by viewModel.activeFlat.collectAsState()
    val tickets by viewModel.buildingTickets.collectAsState()
    val notices by viewModel.buildingNotices.collectAsState()

    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isTenant = membership?.role == "tenant"
    val moveInDate = activeFlat?.tenantMoveInDate ?: 0L

    var selectedStatusFilter by remember { mutableStateOf("all") }

    // Tenant Isolation: filter flat tickets to createdAt >= moveInDate if role == "tenant"
    val filteredTickets = remember(tickets, membership, isTenant, moveInDate, selectedStatusFilter) {
        tickets.filter { ticket ->
            val isMyFlat = ticket.flatId == membership?.flatId
            val isMoveInValid = if (isTenant && moveInDate > 0) ticket.createdAt >= moveInDate else true
            val matchesFilter = when (selectedStatusFilter) {
                "open" -> ticket.status == "open" || ticket.status == "in_progress"
                "awaiting" -> ticket.status == "awaiting_approval" || ticket.status == "awaiting_verification"
                "completed" -> ticket.status == "completed"
                else -> true
            }
            isMyFlat && isMoveInValid && matchesFilter
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(16.dp)
        ) {
            // Building & Flat Header
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = activeBuilding?.name ?: Strings.residentHomeTitle(),
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                    Text(
                        text = "${Strings.flatNumber()}: ${membership?.flatId ?: ""} (${if (isTenant) Strings.roleTenant() else Strings.roleOwner()})",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                    if (isTenant && moveInDate > 0) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = Strings.tenantIsolationNotice(),
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.8f)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Notice Board Section
            if (notices.isNotEmpty()) {
                val latestNotice = notices.first()
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.tertiaryContainer)
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            Icons.Default.Announcement,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onTertiaryContainer
                        )
                        Spacer(modifier = Modifier.width(12.dp))
                        Column {
                            Text(
                                text = latestNotice.title,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onTertiaryContainer
                            )
                            Text(
                                text = latestNotice.body,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onTertiaryContainer
                            )
                        }
                    }
                }
                Spacer(modifier = Modifier.height(12.dp))
            }

            // Status Filter Chips
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilterChip(
                    selected = selectedStatusFilter == "all",
                    onClick = { selectedStatusFilter = "all" },
                    label = { Text("All") }
                )
                FilterChip(
                    selected = selectedStatusFilter == "open",
                    onClick = { selectedStatusFilter = "open" },
                    label = { Text("Active") }
                )
                FilterChip(
                    selected = selectedStatusFilter == "awaiting",
                    onClick = { selectedStatusFilter = "awaiting" },
                    label = { Text("Pending") }
                )
                FilterChip(
                    selected = selectedStatusFilter == "completed",
                    onClick = { selectedStatusFilter = "completed" },
                    label = { Text("Completed") }
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            // Tickets List
            if (filteredTickets.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "No tickets found for your flat.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(filteredTickets) { ticket ->
                        TicketItemCard(ticket = ticket, onClick = { onTicketClick(ticket.id) })
                    }
                }
            }
        }

        // Floating Create Ticket Button
        FloatingActionButton(
            onClick = onCreateTicketClick,
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(24.dp),
            containerColor = MaterialTheme.colorScheme.primary
        ) {
            Icon(Icons.Default.Add, contentDescription = Strings.createTicketButton())
        }
    }
}

@Composable
fun TicketItemCard(
    ticket: Ticket,
    onClick: () -> Unit
) {
    val dateFormat = remember { SimpleDateFormat("dd MMM, hh:mm a", Locale.getDefault()) }
    val formattedDate = remember(ticket.createdAt) { dateFormat.format(Date(ticket.createdAt)) }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() },
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = ticket.title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
                AssistChip(
                    onClick = { },
                    label = { Text(Strings.statusLabel(ticket.status)) }
                )
            }

            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "${ticket.category} • ${if (ticket.scope == "flat") Strings.scopeInsideFlat() else Strings.scopeCommonArea()} • ${ticket.preferredSlot}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            if (ticket.isInterFlat) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = Strings.isInterFlatLeak(),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.error
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = formattedDate,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.outline
                )

                if (ticket.totalCost > 0) {
                    Text(
                        text = "৳ ${ticket.totalCost}",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CreateTicketScreen(
    viewModel: MainViewModel,
    onTicketCreated: () -> Unit
) {
    val context = LocalContext.current
    var title by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var scope by remember { mutableStateOf("flat") } // "flat" or "common"
    var category by remember { mutableStateOf("Plumbing") } // Plumbing, Electrical, Lift/Generator, Civil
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
            text = Strings.createTicketButton(),
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.primary
        )
        Spacer(modifier = Modifier.height(16.dp))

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

        // Category Selection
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

        // Slot Selection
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

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(text = Strings.isInterFlatLeak(), style = MaterialTheme.typography.bodyMedium)
            Switch(checked = isInterFlat, onCheckedChange = { isInterFlat = it })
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
            Text(
                text = err,
                color = MaterialTheme.colorScheme.error,
                style = MaterialTheme.typography.bodySmall
            )
            Spacer(modifier = Modifier.height(12.dp))
        }

        Button(
            onClick = {
                viewModel.createTicket(
                    targetFlatId = null,
                    title = title,
                    description = description,
                    category = category,
                    scope = scope,
                    isInterFlat = isInterFlat,
                    preferredSlot = preferredSlot
                ) {
                    Toast.makeText(context, "Ticket logged! OTP generated.", Toast.LENGTH_SHORT).show()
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
fun TicketDetailResidentScreen(
    ticketId: String,
    viewModel: MainViewModel,
    onOpenReceipt: (String) -> Unit
) {
    val tickets by viewModel.buildingTickets.collectAsState()
    val ticket = remember(tickets, ticketId) { tickets.find { it.id == ticketId } }
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()

    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isOwner = membership?.role == "owner" || membership?.role == "admin"

    val actionState by viewModel.actionState.collectAsState()

    if (ticket == null) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator()
        }
        return
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(20.dp)
            .verticalScroll(rememberScrollState())
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = ticket.title,
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold
            )
            AssistChip(onClick = {}, label = { Text(Strings.statusLabel(ticket.status)) })
        }

        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = "${ticket.category} • ${if (ticket.scope == "flat") Strings.scopeInsideFlat() else Strings.scopeCommonArea()} • Slot: ${ticket.preferredSlot}",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        Spacer(modifier = Modifier.height(16.dp))

        // Completion Verification OTP Card
        Card(
            modifier = Modifier.fillMaxWidth(),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        Icons.Default.ConfirmationNumber,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = Strings.completionOtpLabel(),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                }
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = ticket.completionOtp,
                    style = MaterialTheme.typography.headlineLarge,
                    fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.primary
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = Strings.completionOtpDescription(),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onPrimaryContainer
                )
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        // Description
        Card(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text(text = Strings.ticketDescription(), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                Spacer(modifier = Modifier.height(4.dp))
                Text(text = ticket.description, style = MaterialTheme.typography.bodyMedium)
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        // Owner Pre-Approval Section (if > 2,000 BDT)
        if (ticket.status == "awaiting_approval") {
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Info, contentDescription = null, tint = MaterialTheme.colorScheme.onErrorContainer)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = Strings.ownerPreApprovalNotice(),
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onErrorContainer
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "${Strings.totalCost()}: ৳ ${ticket.totalCost}",
                        style = MaterialTheme.typography.bodyLarge,
                        fontWeight = FontWeight.Bold
                    )

                    if (isOwner) {
                        Spacer(modifier = Modifier.height(12.dp))
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = { viewModel.approveEstimate(ticket.id) },
                                modifier = Modifier.weight(1f),
                                enabled = actionState == null
                            ) {
                                Text(Strings.approveEstimate())
                            }
                            OutlinedButton(
                                onClick = { viewModel.rejectTicket(ticket.id) },
                                modifier = Modifier.weight(1f),
                                enabled = actionState == null,
                                colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error)
                            ) {
                                Text(Strings.rejectEstimate())
                            }
                        }
                    }
                }
            }
            Spacer(modifier = Modifier.height(16.dp))
        }

        // Bill Verification & Lock Section
        if (ticket.status == "awaiting_verification" || ticket.status == "completed") {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = "Itemized Expense Bill",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(text = "${Strings.vendorName()}: ${ticket.vendorName} (${ticket.vendorPhone})")
                    Text(text = "${Strings.partsCost()}: ৳ ${ticket.partsCost}")
                    Text(text = "${Strings.laborCost()}: ৳ ${ticket.laborCost}")
                    Text(text = "${Strings.pettyCashCost()}: ৳ ${ticket.pettyCashCost}")
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "${Strings.totalCost()}: ৳ ${ticket.totalCost}",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(text = "${Strings.paidFrom()}: ${ticket.paidFrom} | ${Strings.chargedTo()}: ${ticket.chargedTo}")

                    if (ticket.status == "awaiting_verification") {
                        Spacer(modifier = Modifier.height(16.dp))
                        Button(
                            onClick = { viewModel.confirmAndLockBill(ticket.id) },
                            modifier = Modifier.fillMaxWidth(),
                            enabled = actionState == null
                        ) {
                            Icon(Icons.Default.CheckCircle, contentDescription = null)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(Strings.confirmAndLockBill())
                        }
                    }

                    if (ticket.isLocked) {
                        Spacer(modifier = Modifier.height(12.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Lock, contentDescription = null, tint = MaterialTheme.colorScheme.secondary)
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(text = "Bill Locked & Verified", style = MaterialTheme.typography.labelMedium)
                        }
                        Spacer(modifier = Modifier.height(12.dp))
                        Button(
                            onClick = { onOpenReceipt(ticket.id) },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.Receipt, contentDescription = null)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(Strings.shareReceipt())
                        }
                    }
                }
            }
        }
    }
}
