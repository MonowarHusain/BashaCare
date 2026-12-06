package com.imono.bashacare.util

import com.imono.bashacare.ui.i18n.Language
import java.text.NumberFormat
import java.util.Locale

object FormatUtils {
    private val bnDigits = charArrayOf('০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯')

    private val numberFormatThreadLocal = ThreadLocal.withInitial {
        NumberFormat.getInstance(Locale.US)
    }

    fun toLocaleDigits(input: String, lang: Language): String {
        if (input.isEmpty() || lang != Language.BN) return input
        val sb = StringBuilder(input.length)
        for (i in 0 until input.length) {
            val ch = input[i]
            if (ch in '0'..'9') {
                sb.append(bnDigits[ch - '0'])
            } else {
                sb.append(ch)
            }
        }
        return sb.toString()
    }

    fun toLocaleDigits(input: Int, lang: Language): String = toLocaleDigits(input.toString(), lang)
    fun toLocaleDigits(input: Long, lang: Language): String = toLocaleDigits(input.toString(), lang)

    fun formatTaka(amount: Double, lang: Language): String {
        if (amount.isNaN() || amount.isInfinite()) {
            return "৳ " + toLocaleDigits("0", lang)
        }
        val fmt = numberFormatThreadLocal.get() ?: NumberFormat.getInstance(Locale.US)
        if (amount % 1.0 == 0.0) {
            fmt.maximumFractionDigits = 0
            fmt.minimumFractionDigits = 0
        } else {
            fmt.minimumFractionDigits = 2
            fmt.maximumFractionDigits = 2
        }
        val formatted = fmt.format(amount)
        return "৳ " + toLocaleDigits(formatted, lang)
    }
}

fun Number.formatTaka(lang: Language): String = FormatUtils.formatTaka(this.toDouble(), lang)
