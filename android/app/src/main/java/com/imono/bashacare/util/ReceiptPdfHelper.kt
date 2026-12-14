package com.imono.bashacare.util

import android.content.Context
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebView
import android.webkit.WebViewClient
import com.imono.bashacare.data.model.BuildingExpense
import com.imono.bashacare.data.model.ServiceBill
import com.imono.bashacare.data.model.Ticket
import com.imono.bashacare.ui.i18n.Language
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Android Integration Points for BashaCare Unified Custom Document Experience (A5.09).
 *
 * SHARED PDF BACKEND INTEGRATION SPECIFICATION (F2 Roadmap):
 * 1. Document Types Supported:
 *    - Type 1: Monthly Service Charge Bill
 *    - Type 2: Verified Payment Receipt
 *    - Type 3: Repair Expense Receipt
 *    - Type 4: Committee Monthly Financial Statement
 *    - Type 5: Individual Flat Financial Statement
 *
 * 2. Visual Style Guidelines:
 *    - Page Size: Standard A4 (210mm x 297mm), with optional A5 for single receipts.
 *    - Background: Pure White (#FFFFFF) for print efficiency.
 *    - Brand Accent: Forest Green (#047857) header accents and totals.
 *    - Typography: UTF-8 bilingual support (English + Bengali Noto Sans font stack).
 *    - Attribution: Official "BashaCare Apartment Management Systems" footer.
 *
 * 3. Mobile Execution Contract:
 *    - Uses native WebView PrintAdapter for local print preview & PDF generation.
 *    - Integrates with Android PrintManager for direct hardware printing or PDF saving.
 *    - Preserves existing local client-side HTML template rendering until F2 backend PDF service is deployed.
 */
object ReceiptPdfHelper {

    // --- Type 3: Repair Expense Receipt ---
    fun printOrSavePdf(
        context: Context,
        ticket: Ticket,
        buildingName: String,
        lang: Language
    ) {
        val isBn = lang == Language.BN
        val dateFormat = SimpleDateFormat("yyyy-MM-dd, hh:mm a", Locale.getDefault())
        val dateRaw = if (ticket.completedAt != null) dateFormat.format(Date(ticket.completedAt)) else dateFormat.format(Date(ticket.createdAt))
        val dateStr = FormatUtils.toLocaleDigits(dateRaw, lang)
        val flatDigits = FormatUtils.toLocaleDigits(ticket.flatId, lang)
        val ticketIdDigits = FormatUtils.toLocaleDigits(ticket.id.take(8), lang)
        val vendorPhoneDigits = FormatUtils.toLocaleDigits(ticket.vendorPhone, lang)

        val partsCostStr = FormatUtils.formatTaka(ticket.partsCost, lang)
        val laborCostStr = FormatUtils.formatTaka(ticket.laborCost, lang)
        val pettyCashCostStr = FormatUtils.formatTaka(ticket.pettyCashCost, lang)
        val totalCostStr = FormatUtils.formatTaka(ticket.totalCost, lang)

        val titleHeader = if (isBn) "রক্ষণাবেক্ষণ খরচের রসিদ" else "Maintenance Payment Receipt"
        val labelBuilding = if (isBn) "অ্যাপার্টমেন্ট / ভবন:" else "Apartment Building:"
        val labelFlat = if (isBn) "ফ্ল্যাট নম্বর:" else "Flat Number:"
        val labelTicketId = if (isBn) "টিকেট আইডি:" else "Ticket ID:"
        val labelIssue = if (isBn) "সমস্যার নাম:" else "Issue Title:"
        val labelCategory = if (isBn) "ক্যাটাগরি:" else "Category:"
        val labelVendor = if (isBn) "মিস্ত্রি / ভেন্ডার:" else "Technician / Vendor:"
        val labelParts = if (isBn) "যন্ত্রাংশ ও মালামাল খরচ:" else "Parts & Materials Cost:"
        val labelLabor = if (isBn) "মজুরি (Labor Cost):" else "Labor Cost (Mozuri):"
        val labelPetty = if (isBn) "পেটি ক্যাশ খরচ:" else "Petty Cash Spent:"
        val labelTotal = if (isBn) "মোট পরিশোধিত বিল:" else "TOTAL AMOUNT PAID:"
        val labelPaidFrom = if (isBn) "অর্থের উৎস:" else "Paid From:"
        val labelChargedTo = if (isBn) "যার খরচে:" else "Charged To:"
        val labelDate = if (isBn) "তারিখ:" else "Date:"
        val stampText = if (isBn) "যাচাইকৃত ও লক করা" else "VERIFIED & LOCKED"

        val emergencyHtml = if (ticket.isEmergencyOverride) {
            """<div style="background-color: #FEE2E2; color: #DC2626; border: 1px solid #DC2626; padding: 6px 12px; border-radius: 6px; font-weight: bold; margin-bottom: 12px;">
                ${if (isBn) "জরুরি ওভাররাইড: " else "Emergency Override: "}${ticket.emergencyReason}
            </div>"""
        } else ""

        val htmlContent = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <title>$titleHeader</title>
                <style>
                    body { font-family: sans-serif; padding: 20px; color: #111827; background-color: #FFFFFF; }
                    .container { border: 2px solid #047857; border-radius: 12px; padding: 24px; max-width: 600px; margin: 0 auto; }
                    .header { font-size: 22px; font-weight: bold; color: #047857; border-bottom: 2px solid #E5E7EB; padding-bottom: 12px; margin-bottom: 16px; }
                    .sub-header { font-size: 16px; color: #4B5563; margin-bottom: 20px; }
                    .row { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px; }
                    .row-label { color: #6B7280; font-weight: 500; }
                    .row-value { font-weight: bold; color: #111827; }
                    .divider { border-bottom: 1px solid #E5E7EB; margin: 16px 0; }
                    .total-box { background-color: #ECFDF5; border: 1.5px solid #047857; border-radius: 8px; padding: 14px; display: flex; justify-content: space-between; align-items: center; margin-top: 16px; }
                    .total-label { font-size: 16px; font-weight: bold; color: #065F46; }
                    .total-amount { font-size: 22px; font-weight: 900; color: #065F46; }
                    .stamp { margin-top: 24px; text-align: center; background-color: #D1FAE5; color: #065F46; border: 1.5px solid #047857; padding: 10px; border-radius: 8px; font-weight: bold; font-size: 16px; }
                    .footer { font-size: 11px; color: #9CA3AF; text-align: center; margin-top: 20px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">$titleHeader</div>
                    <div class="sub-header">$labelBuilding <strong>$buildingName</strong></div>

                    $emergencyHtml

                    <div class="row"><span class="row-label">$labelFlat</span><span class="row-value">$flatDigits</span></div>
                    <div class="row"><span class="row-label">$labelTicketId</span><span class="row-value">$ticketIdDigits</span></div>
                    <div class="row"><span class="row-label">$labelIssue</span><span class="row-value">${ticket.title}</span></div>
                    <div class="row"><span class="row-label">$labelCategory</span><span class="row-value">${ticket.category}</span></div>
                    <div class="row"><span class="row-label">$labelVendor</span><span class="row-value">${ticket.vendorName} ($vendorPhoneDigits)</span></div>

                    <div class="divider"></div>

                    <div class="row"><span class="row-label">$labelParts</span><span class="row-value">$partsCostStr</span></div>
                    <div class="row"><span class="row-label">$labelLabor</span><span class="row-value">$laborCostStr</span></div>
                    <div class="row"><span class="row-label">$labelPetty</span><span class="row-value">$pettyCashCostStr</span></div>

                    <div class="total-box">
                        <span class="total-label">$labelTotal</span>
                        <span class="total-amount">$totalCostStr</span>
                    </div>

                    <div class="divider"></div>

                    <div class="row"><span class="row-label">$labelPaidFrom</span><span class="row-value">${ticket.paidFrom}</span></div>
                    <div class="row"><span class="row-label">$labelChargedTo</span><span class="row-value">${ticket.chargedTo}</span></div>
                    <div class="row"><span class="row-label">$labelDate</span><span class="row-value">$dateStr</span></div>

                    <div class="stamp">✓ $stampText</div>
                    <div class="footer">BashaCare Apartment Maintenance System</div>
                </div>
            </body>
            </html>
        """.trimIndent()

        renderAndPrintHtml(context, "BashaCare_RepairReceipt_${ticket.id.take(8)}", htmlContent)
    }

    // --- Type 1 & Type 2: Monthly Service Charge Bill / Verified Payment Receipt ---
    fun printServiceBillReceipt(
        context: Context,
        buildingName: String,
        bill: ServiceBill,
        lang: Language
    ) {
        val isBn = lang == Language.BN
        val dateFormat = SimpleDateFormat("yyyy-MM-dd, hh:mm a", Locale.getDefault())
        val dateRaw = if (bill.verifiedAt > 0) dateFormat.format(Date(bill.verifiedAt)) else dateFormat.format(Date(bill.createdAt))
        val dateStr = FormatUtils.toLocaleDigits(dateRaw, lang)
        val flatDigits = FormatUtils.toLocaleDigits(bill.flatNumber, lang)
        val monthDigits = FormatUtils.toLocaleDigits(bill.monthKey, lang)
        val receiptNoDigits = FormatUtils.toLocaleDigits(bill.receiptNumber.ifEmpty { bill.id.take(8).uppercase() }, lang)
        val trxIdDigits = FormatUtils.toLocaleDigits(bill.trxId, lang)

        val baseCostStr = FormatUtils.formatTaka(bill.baseCharge, lang)
        val wasaCostStr = FormatUtils.formatTaka(bill.wasaShare, lang)
        val genCostStr = FormatUtils.formatTaka(bill.generatorShare, lang)
        val otherCostStr = FormatUtils.formatTaka(bill.otherCharge, lang)
        val totalDueStr = FormatUtils.formatTaka(bill.totalDue, lang)

        val isPaid = bill.status == "verified" || bill.status == "paid"
        val titleHeader = if (isPaid) {
            if (isBn) "সার্ভিস চার্জ পরিশোধের রসিদ" else "Verified Payment Receipt"
        } else {
            if (isBn) "মাসিক সার্ভিস চার্জ বিল বিবরণী" else "Monthly Service Charge Bill"
        }
        val labelBuilding = if (isBn) "অ্যাপার্টমেন্ট / ভবন:" else "Apartment Building:"
        val labelFlat = if (isBn) "ফ্ল্যাট নম্বর:" else "Flat Number:"
        val labelMonth = if (isBn) "মাস (Month):" else "Billing Month:"
        val labelReceiptNo = if (isBn) "রসিদ নম্বর:" else "Receipt No:"
        val labelBase = if (isBn) "মূল সার্ভিস চার্জ:" else "Base Service Charge:"
        val labelWasa = if (isBn) "ওয়াসা / পানি বিল:" else "WASA / Water Share:"
        val labelGen = if (isBn) "জেনারেটর বিল:" else "Generator Share:"
        val labelOther = if (isBn) "অন্যান্য খরচ:" else "Other Charges:"
        val labelTotal = if (isPaid) (if (isBn) "মোট পরিশোধিত বিল:" else "TOTAL PAID:") else (if (isBn) "মোট প্রদেয় বিল:" else "TOTAL DUE:")
        val labelMethod = if (isBn) "পেমেন্ট মাধ্যম:" else "Payment Method:"
        val labelTrx = if (isBn) "ট্রানজ্যাকশন আইডি (TrxID):" else "TrxID:"
        val labelPaidBy = if (isBn) "পরিশোধ করেছেন:" else "Paid By:"
        val labelVerifiedBy = if (isBn) "যাচাই করেছেন:" else "Verified By:"
        val labelDate = if (isBn) "তারিখ:" else "Date:"
        val stampText = if (isPaid) (if (isBn) "পরিশোধিত ও যাচাইকৃত" else "VERIFIED & PAID") else (if (isBn) "বকেয়া বিল" else "UNPAID BILL")

        val vacantHtml = if (bill.isVacant) {
            """<div style="background-color: #FEF3C7; color: #D97706; border: 1px solid #F59E0B; padding: 6px 12px; border-radius: 6px; font-weight: bold; margin-bottom: 12px;">
                ${if (isBn) "ফ্ল্যাট খালি (${bill.vacantDiscountPercent.toInt()}% ছাড় প্রযোজ্য)" else "Vacant Flat (${bill.vacantDiscountPercent.toInt()}% Discount Applied)"}
            </div>"""
        } else ""

        val htmlContent = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <title>$titleHeader</title>
                <style>
                    body { font-family: sans-serif; padding: 20px; color: #111827; background-color: #FFFFFF; }
                    .container { border: 2px solid #047857; border-radius: 12px; padding: 24px; max-width: 600px; margin: 0 auto; }
                    .header { font-size: 22px; font-weight: bold; color: #047857; border-bottom: 2px solid #E5E7EB; padding-bottom: 12px; margin-bottom: 16px; }
                    .sub-header { font-size: 16px; color: #4B5563; margin-bottom: 20px; }
                    .row { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px; }
                    .row-label { color: #6B7280; font-weight: 500; }
                    .row-value { font-weight: bold; color: #111827; }
                    .divider { border-bottom: 1px solid #E5E7EB; margin: 16px 0; }
                    .total-box { background-color: #ECFDF5; border: 1.5px solid #047857; border-radius: 8px; padding: 14px; display: flex; justify-content: space-between; align-items: center; margin-top: 16px; }
                    .total-label { font-size: 16px; font-weight: bold; color: #065F46; }
                    .total-amount { font-size: 22px; font-weight: 900; color: #065F46; }
                    .stamp { margin-top: 24px; text-align: center; background-color: ${if (isPaid) "#D1FAE5" else "#FEF3C7"}; color: ${if (isPaid) "#065F46" else "#92400E"}; border: 1.5px solid ${if (isPaid) "#047857" else "#F59E0B"}; padding: 10px; border-radius: 8px; font-weight: bold; font-size: 16px; }
                    .footer { font-size: 11px; color: #9CA3AF; text-align: center; margin-top: 20px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">$titleHeader</div>
                    <div class="sub-header">$labelBuilding <strong>$buildingName</strong></div>

                    $vacantHtml

                    <div class="row"><span class="row-label">$labelFlat</span><span class="row-value">$flatDigits</span></div>
                    <div class="row"><span class="row-label">$labelMonth</span><span class="row-value">$monthDigits</span></div>
                    <div class="row"><span class="row-label">$labelReceiptNo</span><span class="row-value">$receiptNoDigits</span></div>

                    <div class="divider"></div>

                    <div class="row"><span class="row-label">$labelBase</span><span class="row-value">$baseCostStr</span></div>
                    <div class="row"><span class="row-label">$labelWasa</span><span class="row-value">$wasaCostStr</span></div>
                    <div class="row"><span class="row-label">$labelGen</span><span class="row-value">$genCostStr</span></div>
                    <div class="row"><span class="row-label">$labelOther</span><span class="row-value">$otherCostStr</span></div>

                    <div class="total-box">
                        <span class="total-label">$labelTotal</span>
                        <span class="total-amount">$totalDueStr</span>
                    </div>

                    <div class="divider"></div>

                    <div class="row"><span class="row-label">$labelMethod</span><span class="row-value">${bill.paymentMethod.ifEmpty { "N/A" }}</span></div>
                    <div class="row"><span class="row-label">$labelTrx</span><span class="row-value">${if (trxIdDigits.isNotBlank()) trxIdDigits else "N/A"}</span></div>
                    <div class="row"><span class="row-label">$labelPaidBy</span><span class="row-value">${bill.paidByName.ifEmpty { "N/A" }}</span></div>
                    <div class="row"><span class="row-label">$labelVerifiedBy</span><span class="row-value">${bill.verifiedByName.ifEmpty { "System Manager" }}</span></div>
                    <div class="row"><span class="row-label">$labelDate</span><span class="row-value">$dateStr</span></div>

                    <div class="stamp">✓ $stampText</div>
                    <div class="footer">BashaCare Building Management System</div>
                </div>
            </body>
            </html>
        """.trimIndent()

        renderAndPrintHtml(context, "BashaCare_BillReceipt_${bill.flatNumber}_${bill.monthKey}", htmlContent)
    }

    // --- Type 4: Committee Monthly Financial Statement ---
    fun printCommitteeMonthlyStatement(
        context: Context,
        buildingName: String,
        monthKey: String,
        totalIncome: Double,
        expenses: List<BuildingExpense>,
        lang: Language
    ) {
        val isBn = lang == Language.BN
        val titleHeader = if (isBn) "কমিটি মাসিক হিসাব বিবরণী ($monthKey)" else "Committee Monthly Financial Statement ($monthKey)"
        val totalExpense = expenses.sumOf { it.amount }
        val netBalance = totalIncome - totalExpense

        val htmlContent = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <title>$titleHeader</title>
                <style>
                    body { font-family: sans-serif; padding: 20px; color: #111827; background-color: #FFFFFF; }
                    .container { border: 2px solid #047857; border-radius: 12px; padding: 24px; max-width: 750px; margin: 0 auto; }
                    .header { font-size: 22px; font-weight: bold; color: #047857; border-bottom: 2px solid #E5E7EB; padding-bottom: 12px; margin-bottom: 16px; }
                    .row { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px; }
                    .table { width: 100%; border-collapse: collapse; margin: 16px 0; }
                    .table th, .table td { border: 1px solid #E5E7EB; padding: 8px 12px; text-align: left; font-size: 13px; }
                    .table th { background-color: #F3F4F6; color: #374151; }
                    .total-box { background-color: #ECFDF5; border: 1.5px solid #047857; border-radius: 8px; padding: 14px; margin-top: 16px; }
                    .footer { font-size: 11px; color: #9CA3AF; text-align: center; margin-top: 20px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">$titleHeader</div>
                    <div class="row"><span>Building: <strong>$buildingName</strong></span><span>Month: <strong>$monthKey</strong></span></div>

                    <div class="total-box">
                        <div class="row"><span>Total Income (Service Charges):</span><strong>${FormatUtils.formatTaka(totalIncome, lang)}</strong></div>
                        <div class="row"><span>Total Expenses:</span><strong>${FormatUtils.formatTaka(totalExpense, lang)}</strong></div>
                        <div class="row" style="font-size: 16px; font-weight: bold; color: #047857;"><span>Net Monthly Balance:</span><strong>${FormatUtils.formatTaka(netBalance, lang)}</strong></div>
                    </div>

                    <div class="footer">BashaCare Committee Financial Statement</div>
                </div>
            </body>
            </html>
        """.trimIndent()

        renderAndPrintHtml(context, "BashaCare_FinancialStatement_$monthKey", htmlContent)
    }

    // --- Type 5: Individual Flat Financial Statement ---
    fun printIndividualFlatStatement(
        context: Context,
        buildingName: String,
        flatId: String,
        bills: List<ServiceBill>,
        lang: Language
    ) {
        val isBn = lang == Language.BN
        val titleHeader = if (isBn) "ফ্ল্যাট $flatId সার্ভিস চার্জ বিবরণী" else "Individual Flat Financial Statement (Flat $flatId)"
        val totalPaid = bills.filter { it.status == "verified" || it.status == "paid" }.sumOf { it.totalDue }
        val totalDue = bills.filter { it.status != "verified" && it.status != "paid" }.sumOf { it.totalDue }

        val htmlContent = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <title>$titleHeader</title>
                <style>
                    body { font-family: sans-serif; padding: 20px; color: #111827; background-color: #FFFFFF; }
                    .container { border: 2px solid #047857; border-radius: 12px; padding: 24px; max-width: 650px; margin: 0 auto; }
                    .header { font-size: 22px; font-weight: bold; color: #047857; border-bottom: 2px solid #E5E7EB; padding-bottom: 12px; margin-bottom: 16px; }
                    .row { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px; }
                    .total-box { background-color: #ECFDF5; border: 1.5px solid #047857; border-radius: 8px; padding: 14px; margin-top: 16px; }
                    .footer { font-size: 11px; color: #9CA3AF; text-align: center; margin-top: 20px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">$titleHeader</div>
                    <div class="row"><span>Building: <strong>$buildingName</strong></span><span>Flat: <strong>$flatId</strong></span></div>

                    <div class="total-box">
                        <div class="row"><span>Total Paid:</span><strong>${FormatUtils.formatTaka(totalPaid, lang)}</strong></div>
                        <div class="row"><span>Outstanding Balance:</span><strong style="color: #DC2626;">${FormatUtils.formatTaka(totalDue, lang)}</strong></div>
                    </div>

                    <div class="footer">BashaCare Flat Statement</div>
                </div>
            </body>
            </html>
        """.trimIndent()

        renderAndPrintHtml(context, "BashaCare_FlatStatement_$flatId", htmlContent)
    }

    private fun renderAndPrintHtml(context: Context, jobName: String, htmlContent: String) {
        val webView = WebView(context.applicationContext)
        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                val printManager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager
                val printAdapter = webView.createPrintDocumentAdapter(jobName)
                printManager?.print(jobName, printAdapter, PrintAttributes.Builder().build())
            }
        }
        webView.loadDataWithBaseURL(null, htmlContent, "text/html", "UTF-8", null)
    }

    fun shareServiceBillReceiptWhatsApp(
        context: Context,
        buildingName: String,
        bill: ServiceBill,
        lang: Language
    ) {
        val totalStr = FormatUtils.formatTaka(bill.totalDue, lang)
        val text = """
            🧾 *BashaCare Receipt / রসিদ*
            🏢 *${buildingName}*
            🏠 Flat: ${bill.flatNumber} | Month: ${bill.monthKey}
            💰 Total Paid: $totalStr
            💳 Method: ${bill.paymentMethod} (TrxID: ${bill.trxId})
            👤 Paid by: ${bill.paidByName}
            ✓ Status: VERIFIED & PAID (${bill.receiptNumber})
        """.trimIndent()

        val intent = android.content.Intent(android.content.Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(android.content.Intent.EXTRA_TEXT, text)
            setPackage("com.whatsapp")
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            try {
                val chooser = android.content.Intent.createChooser(intent.apply { setPackage(null) }, "Share Receipt")
                chooser.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(chooser)
            } catch (_: Exception) {}
        }
    }
}
