package com.imono.bashacare.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imono.bashacare.ui.theme.LocalBashaCareColors
import com.imono.bashacare.util.BashaCareConstants

@Immutable
data class UtilitarianPillStyle(
    val label: String,
    val containerColor: Color,
    val contentColor: Color,
    val borderColor: Color
)

@Composable
fun UtilitarianHairlineCard(
    modifier: Modifier = Modifier,
    containerColor: Color = MaterialTheme.colorScheme.surface,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    content: @Composable ColumnScope.() -> Unit
) {
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = containerColor),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(modifier = Modifier.padding(contentPadding), content = content)
    }
}

@Composable
fun UtilitarianKpiStatBox(
    label: String,
    value: String,
    valueColor: Color,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .background(
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
                shape = RoundedCornerShape(10.dp)
            )
            .border(
                width = 1.dp,
                color = MaterialTheme.colorScheme.outlineVariant,
                shape = RoundedCornerShape(10.dp)
            )
            .padding(horizontal = 12.dp, vertical = 10.dp)
    ) {
        Column {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.titleMedium.copy(
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace
                ),
                color = valueColor,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun UtilitarianStatusPill(
    style: UtilitarianPillStyle,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        color = style.containerColor,
        contentColor = style.contentColor,
        shape = RoundedCornerShape(6.dp),
        border = BorderStroke(1.dp, style.borderColor)
    ) {
        Text(
            text = style.label,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
fun UtilitarianRoleBadge(
    role: String,
    isBn: Boolean,
    modifier: Modifier = Modifier
) {
    val bashaColors = LocalBashaCareColors.current
    val style = when (role) {
        BashaCareConstants.ROLE_ADMIN -> UtilitarianPillStyle(
            label = if (isBn) "অ্যাডমিন" else "Admin",
            containerColor = Color(0xFF8B5CF6).copy(alpha = 0.12f),
            contentColor = Color(0xFF7C3AED),
            borderColor = Color(0xFF8B5CF6).copy(alpha = 0.35f)
        )
        BashaCareConstants.ROLE_MANAGER -> UtilitarianPillStyle(
            label = if (isBn) "ম্যানেজার" else "Manager",
            containerColor = bashaColors.statusInfoContainer,
            contentColor = bashaColors.statusInfoText,
            borderColor = bashaColors.statusInfoText.copy(alpha = 0.35f)
        )
        BashaCareConstants.ROLE_OWNER -> UtilitarianPillStyle(
            label = if (isBn) "মালিক" else "Owner",
            containerColor = bashaColors.statusVerifiedContainer,
            contentColor = bashaColors.statusVerifiedText,
            borderColor = bashaColors.statusVerifiedText.copy(alpha = 0.35f)
        )
        else -> UtilitarianPillStyle(
            label = if (isBn) "ভাড়াটে" else "Tenant",
            containerColor = bashaColors.statusPendingContainer,
            contentColor = bashaColors.statusPendingText,
            borderColor = bashaColors.statusPendingText.copy(alpha = 0.35f)
        )
    }
    UtilitarianStatusPill(style = style, modifier = modifier)
}

@Composable
fun UtilitarianTicketStatusBadge(
    status: String,
    isBn: Boolean,
    modifier: Modifier = Modifier
) {
    val bashaColors = LocalBashaCareColors.current
    val style = when (status) {
        BashaCareConstants.STATUS_OPEN -> UtilitarianPillStyle(
            label = if (isBn) "খোলা" else "Open",
            containerColor = bashaColors.statusInfoContainer,
            contentColor = bashaColors.statusInfoText,
            borderColor = bashaColors.statusInfoText.copy(alpha = 0.35f)
        )
        BashaCareConstants.STATUS_AWAITING_APPROVAL,
        BashaCareConstants.STATUS_PENDING_APPROVAL -> UtilitarianPillStyle(
            label = if (isBn) "অনুমোদন বাকি" else "Awaiting Approval",
            containerColor = bashaColors.statusPendingContainer,
            contentColor = bashaColors.statusPendingText,
            borderColor = bashaColors.statusPendingText.copy(alpha = 0.35f)
        )
        BashaCareConstants.STATUS_IN_PROGRESS -> UtilitarianPillStyle(
            label = if (isBn) "কাজ চলছে" else "In Progress",
            containerColor = bashaColors.statusInfoContainer,
            contentColor = bashaColors.statusInfoText,
            borderColor = bashaColors.statusInfoText.copy(alpha = 0.35f)
        )
        BashaCareConstants.STATUS_AWAITING_VERIFICATION -> UtilitarianPillStyle(
            label = if (isBn) "যাচাই বাকি" else "Awaiting Verification",
            containerColor = bashaColors.statusPendingContainer,
            contentColor = bashaColors.statusPendingText,
            borderColor = bashaColors.statusPendingText.copy(alpha = 0.35f)
        )
        BashaCareConstants.STATUS_COMPLETED -> UtilitarianPillStyle(
            label = if (isBn) "সম্পন্ন" else "Completed",
            containerColor = bashaColors.statusVerifiedContainer,
            contentColor = bashaColors.statusVerifiedText,
            borderColor = bashaColors.statusVerifiedText.copy(alpha = 0.35f)
        )
        else -> UtilitarianPillStyle(
            label = if (isBn) "বন্ধ" else "Closed",
            containerColor = bashaColors.statusVerifiedContainer,
            contentColor = bashaColors.statusVerifiedText,
            borderColor = bashaColors.statusVerifiedText.copy(alpha = 0.35f)
        )
    }
    UtilitarianStatusPill(style = style, modifier = modifier)
}

@Composable
fun UtilitarianBillStatusBadge(
    status: String,
    isBn: Boolean,
    modifier: Modifier = Modifier
) {
    val bashaColors = LocalBashaCareColors.current
    val style = when (status) {
        BashaCareConstants.BILL_STATUS_PAID -> UtilitarianPillStyle(
            label = if (isBn) "পরিশোধিত" else "Paid",
            containerColor = bashaColors.statusVerifiedContainer,
            contentColor = bashaColors.statusVerifiedText,
            borderColor = bashaColors.statusVerifiedText.copy(alpha = 0.35f)
        )
        BashaCareConstants.BILL_STATUS_SUBMITTED -> UtilitarianPillStyle(
            label = if (isBn) "যাচাই বাকি" else "Pending Verification",
            containerColor = bashaColors.statusPendingContainer,
            contentColor = bashaColors.statusPendingText,
            borderColor = bashaColors.statusPendingText.copy(alpha = 0.35f)
        )
        else -> UtilitarianPillStyle(
            label = if (isBn) "অপরিশোধিত" else "Unpaid",
            containerColor = bashaColors.statusUrgentContainer,
            contentColor = bashaColors.statusUrgentText,
            borderColor = bashaColors.statusUrgentText.copy(alpha = 0.35f)
        )
    }
    UtilitarianStatusPill(style = style, modifier = modifier)
}

@Composable
fun UtilitarianPrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    icon: ImageVector? = null
) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
            .fillMaxWidth()
            .height(56.dp),
        shape = RoundedCornerShape(10.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = MaterialTheme.colorScheme.primary,
            contentColor = Color.White
        )
    ) {
        if (icon != null) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(8.dp))
        }
        Text(text = text, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
    }
}

@Composable
fun UtilitarianEmptyState(
    icon: ImageVector,
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier
) {
    UtilitarianHairlineCard(modifier = modifier) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(28.dp)
            )
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}
