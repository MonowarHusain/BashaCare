package com.imono.bashacare.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Receipt
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.data.model.getAssignedFlats
import com.imono.bashacare.ui.components.EmptyStateCard
import com.imono.bashacare.ui.components.SubScreenTopBar
import com.imono.bashacare.ui.i18n.AppLanguageState
import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.ui.theme.ColorSuccess
import com.imono.bashacare.ui.theme.ColorWarning
import com.imono.bashacare.ui.theme.PrimaryBlue
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.util.FormatUtils
import com.imono.bashacare.util.ReceiptPdfHelper
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun BillsLedgerScreen(
    viewModel: MainViewModel,
    onBackClick: () -> Unit,
    onOpenReceipt: (String) -> Unit
) {
    val context = LocalContext.current
    val lang = AppLanguageState.currentLanguage
    val user by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val tickets by viewModel.buildingTickets.collectAsState()

    val bId = activeBuilding?.buildingId ?: ""
    val membership = user?.memberships?.get(bId)
    val isAdmin = membership?.isAdminRole() == true
    val isPureManager = membership?.isPureManagerRole() == true
    val isOwner = membership?.isOwnerRole() == true
    val assignedFlats = remember(membership) { getAssignedFlats(membership) }
    val flatsLabel = remember(assignedFlats, membership) {
        if (assignedFlats.isNotEmpty()) assignedFlats.joinToString(", ") else membership?.flatId?.trim().orEmpty()
    }

    var ownerTabIndex by remember { mutableIntStateOf(0) }
    var selectedMonthFilter by remember { mutableStateOf("All") }

    val monthFormatter = remember { SimpleDateFormat("MMM yyyy", Locale.US) }

    val relevantTickets = remember(tickets, isAdmin, isPureManager, isOwner, assignedFlats, ownerTabIndex) {
        when {
            isAdmin || isPureManager -> tickets
            isOwner -> {
                if (ownerTabIndex == 0) {
                    tickets.filter { tk ->
                        assignedFlats.any { tk.flatId.trim().equals(it, ignoreCase = true) }
                    }
                } else {
                    tickets.filter { it.scope == "common" || it.flatId.equals("Common", ignoreCase = true) }
                }
            }
            else -> emptyList()
        }
    }

    val availableMonths = remember(relevantTickets) {
        val monthsSet = mutableSetOf<String>()
        relevantTickets.forEach { t ->
            if (t.createdAt > 0L) {
                monthsSet.add(monthFormatter.format(Date(t.createdAt)))
            }
        }
        listOf("All") + monthsSet.toList().sortedDescending()
    }

    val filteredTickets = remember(relevantTickets, selectedMonthFilter) {
        if (selectedMonthFilter == "All") relevantTickets
        else relevantTickets.filter { t -> monthFormatter.format(Date(t.createdAt)) == selectedMonthFilter }
    }

    val lockedSpendSum = remember(filteredTickets) {
        filteredTickets.filter { it.isLocked || it.status == "completed" }.sumOf { it.totalCost }
    }

    val managerPettyCashDueSum = remember(tickets) {
        tickets.filter { (it.isLocked || it.status == "completed") && it.paidFrom == "petty_cash" }.sumOf { it.pettyCashCost }
    }

    Scaffold(
        topBar = {
            SubScreenTopBar(
                title = if (lang == Language.EN) "Bills & Financial Ledger" else "বিল ও হিসাব লেজার",
                onBackClick = onBackClick
            )
        },
        containerColor = MaterialTheme.colorScheme.background
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(16.dp)
        ) {
            if (isOwner && !isAdmin) {
                TabRow(
                    selectedTabIndex = ownerTabIndex,
                    containerColor = MaterialTheme.colorScheme.surface
                ) {
                    Tab(
                        selected = ownerTabIndex == 0,
                        onClick = { ownerTabIndex = 0 },
                        text = {
                            Text(
                                text = if (lang == Language.EN) {
                                    if (assignedFlats.size > 1) "My Flats ($flatsLabel)" else "My Flat ($flatsLabel)"
                                } else {
                                    "আমার ফ্ল্যাট ($flatsLabel)"
                                },
                                style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold)
                            )
                        }
                    )
                    Tab(
                        selected = ownerTabIndex == 1,
                        onClick = { ownerTabIndex = 1 },
                        text = {
                            Text(
                                text = if (lang == Language.EN) "Common Fund" else "কমন ফান্ড",
                                style = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.Bold)
                            )
                        }
                    )
                }
                Spacer(modifier = Modifier.height(14.dp))
            }

            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.5.dp, PrimaryBlue),
                shape = RoundedCornerShape(16.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = if (lang == Language.EN) "Total Certified Spend" else "মোট অনুমোদিত খরচ",
                        style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = FormatUtils.formatTaka(lockedSpendSum, lang),
                        style = TextStyle(
                            fontSize = 28.sp,
                            fontWeight = FontWeight.ExtraBold,
                            fontFamily = FontFamily.Monospace,
                            color = ColorSuccess
                        )
                    )

                    if (isPureManager || isAdmin) {
                        Spacer(modifier = Modifier.height(12.dp))
                        HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                        Spacer(modifier = Modifier.height(12.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = if (lang == Language.EN) "Manager Petty Cash Due:" else "ম্যানেজার পেটি ক্যাশ পাওনা:",
                                style = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                            )
                            Text(
                                text = FormatUtils.formatTaka(managerPettyCashDueSum, lang),
                                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = ColorWarning)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                items(availableMonths) { monthName ->
                    val isSelected = selectedMonthFilter == monthName
                    val displayLabel = if (monthName == "All") (if (lang == Language.EN) "All Months" else "সব মাস") else monthName

                    Surface(
                        onClick = { selectedMonthFilter = monthName },
                        shape = RoundedCornerShape(12.dp),
                        color = if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, if (isSelected) PrimaryBlue else MaterialTheme.colorScheme.outline),
                        modifier = Modifier.heightIn(min = 40.dp)
                    ) {
                        Box(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = displayLabel,
                                style = TextStyle(
                                    fontSize = 13.sp,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                    color = if (isSelected) Color.White else MaterialTheme.colorScheme.onSurface
                                )
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            if (filteredTickets.isEmpty()) {
                EmptyStateCard(
                    icon = Icons.Default.Receipt,
                    title = if (lang == Language.EN) "No Bills Recorded" else "কোনো বিল নথিভুক্ত নেই",
                    subtitle = if (lang == Language.EN) "No maintenance bills found for this selection" else "এই ফিল্টারে কোনো খরচের হিসাব পাওয়া যায়নি"
                )
            } else {
                LazyColumn(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    items(filteredTickets) { ticket ->
                        LedgerBillCard(
                            ticket = ticket,
                            lang = lang,
                            onOpenReceipt = { onOpenReceipt(ticket.id) },
                            onPrintPdf = {
                                ReceiptPdfHelper.printOrSavePdf(
                                    context = context,
                                    ticket = ticket,
                                    buildingName = activeBuilding?.name ?: "Apartment",
                                    lang = lang
                                )
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun LedgerBillCard(
    ticket: Ticket,
    lang: Language,
    onOpenReceipt: () -> Unit,
    onPrintPdf: () -> Unit
) {
    val dateFormat = remember { SimpleDateFormat("dd MMM yyyy", Locale.getDefault()) }
    val dateStr = FormatUtils.toLocaleDigits(dateFormat.format(Date(if (ticket.completedAt != null) ticket.completedAt else ticket.createdAt)), lang)

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onOpenReceipt() },
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = PrimaryBlue.copy(alpha = 0.12f)
                ) {
                    Text(
                        text = if (lang == Language.EN) "Flat ${FormatUtils.toLocaleDigits(ticket.flatId, lang)}" else "ফ্ল্যাট ${FormatUtils.toLocaleDigits(ticket.flatId, lang)}",
                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = PrimaryBlue),
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Lock, contentDescription = null, tint = ColorSuccess, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = if (ticket.isLocked) (if (lang == Language.EN) "Locked" else "লকড") else (if (lang == Language.EN) "Pending" else "চলমান"),
                        style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = if (ticket.isLocked) ColorSuccess else ColorWarning)
                    )
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = ticket.title,
                style = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )

            Spacer(modifier = Modifier.height(4.dp))

            Text(
                text = "${ticket.category} • $dateStr",
                style = TextStyle(fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            )

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = FormatUtils.formatTaka(ticket.totalCost, lang),
                    style = TextStyle(fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, fontFamily = FontFamily.Monospace, color = PrimaryBlue)
                )

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        onClick = onPrintPdf,
                        modifier = Modifier.heightIn(min = 40.dp),
                        shape = RoundedCornerShape(8.dp),
                        border = BorderStroke(1.dp, PrimaryBlue),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = PrimaryBlue)
                    ) {
                        Icon(Icons.Default.Print, contentDescription = "PDF", modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(if (lang == Language.EN) "PDF" else "পিডিএফ", style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold))
                    }

                    Button(
                        onClick = onOpenReceipt,
                        modifier = Modifier.heightIn(min = 40.dp),
                        shape = RoundedCornerShape(8.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue)
                    ) {
                        Icon(Icons.Default.Receipt, contentDescription = "Receipt", modifier = Modifier.size(16.dp), tint = Color.White)
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(if (lang == Language.EN) "Receipt" else "রসিদ", style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White))
                    }
                }
            }
        }
    }
}
