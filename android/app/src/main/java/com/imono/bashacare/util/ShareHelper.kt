package com.imono.bashacare.util

import android.content.Context
import android.content.Intent
import android.widget.Toast
import com.imono.bashacare.data.model.ServiceBill
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.ui.i18n.Language

object ShareHelper {

    fun shareServiceBill(context: Context, bill: ServiceBill, lang: Language) {
        val amountStr = FormatUtils.formatTaka(bill.totalDue, lang)
        val statusText = when (bill.status) {
            "paid" -> if (lang == Language.BN) "পরিশোধিত" else "Paid"
            "submitted" -> if (lang == Language.BN) "রসিদ জমা (যাচাই বাকি)" else "Submitted (Unverified)"
            else -> if (lang == Language.BN) "বকেয়া" else "Unpaid / Due"
        }

        val message = if (lang == Language.BN) {
            """
            🏠 বাসাকেয়ার বিল সামারি
            --------------------------
            ফ্ল্যাট: ${bill.flatNumber}
            মাস: ${bill.monthKey}
            মোট বিল: $amountStr
            স্ট্যাটাস: $statusText
            ${if (bill.receiptNumber.isNotBlank()) "রসিদ নম্বর: ${bill.receiptNumber}" else ""}

            বাসাকেয়ার অ্যাপের মাধ্যমে শেয়ার করা হয়েছে।
            """.trimIndent()
        } else {
            """
            🏠 BashaCare Bill Summary
            --------------------------
            Flat: ${bill.flatNumber}
            Month: ${bill.monthKey}
            Total Amount: $amountStr
            Status: $statusText
            ${if (bill.receiptNumber.isNotBlank()) "Receipt No: ${bill.receiptNumber}" else ""}

            Shared via BashaCare App.
            """.trimIndent()
        }

        shareText(context, message, if (lang == Language.BN) "বিল শেয়ার করুন" else "Share Bill Summary")
    }

    fun shareTicketRecord(context: Context, ticket: Ticket, lang: Language, includeOtp: Boolean = false) {
        val costStr = FormatUtils.formatTaka(ticket.totalCost, lang)
        val statusText = when (ticket.status) {
            "completed" -> if (lang == Language.BN) "সম্পন্ন" else "Completed"
            "awaiting_verification" -> if (lang == Language.BN) "যাচাইয়ের অপেক্ষায়" else "Awaiting Verification"
            "in_progress" -> if (lang == Language.BN) "চলমান" else "In Progress"
            else -> if (lang == Language.BN) "খোলা" else "Open"
        }

        val message = if (lang == Language.BN) {
            """
            🛠️ বাসাকেয়ার মেরামত রেকর্ড
            --------------------------
            বিষয়: ${ticket.title}
            ফ্ল্যাট/স্থান: ${ticket.flatId}
            ক্যাটাগরি: ${ticket.category}
            খরচ: $costStr
            স্ট্যাটাস: $statusText
            ${if (includeOtp && !ticket.completionOtp.isNullOrBlank()) "ওটিপি: ${ticket.completionOtp}" else ""}

            বাসাকেয়ার অ্যাপের মাধ্যমে শেয়ার করা হয়েছে।
            """.trimIndent()
        } else {
            """
            🛠️ BashaCare Repair Record
            --------------------------
            Issue: ${ticket.title}
            Flat/Scope: ${ticket.flatId}
            Category: ${ticket.category}
            Cost: $costStr
            Status: $statusText
            ${if (includeOtp && !ticket.completionOtp.isNullOrBlank()) "OTP: ${ticket.completionOtp}" else ""}

            Shared via BashaCare App.
            """.trimIndent()
        }

        shareText(context, message, if (lang == Language.BN) "মেরামত বিবরণ শেয়ার করুন" else "Share Repair Record")
    }

    fun shareText(context: Context, text: String, chooserTitle: String) {
        try {
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, text)
            }
            val chooser = Intent.createChooser(intent, chooserTitle).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(chooser)
        } catch (_: Exception) {
            Toast.makeText(context, "Could not launch share", Toast.LENGTH_SHORT).show()
        }
    }
}
