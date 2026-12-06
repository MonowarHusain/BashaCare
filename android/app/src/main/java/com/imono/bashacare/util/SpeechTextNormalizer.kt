package com.imono.bashacare.util

import com.imono.bashacare.ui.i18n.Language

/**
 * Pure JVM text normalizer converting BashaCare receipts, billing summaries, flat tags,
 * and 4-digit OTP codes into natural spoken Bangla and English utterances.
 */
object SpeechTextNormalizer {

    private val bnDigits = charArrayOf('০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯')

    private val bnDigitWords = arrayOf(
        "শূন্য",
        "এক",
        "দুই",
        "তিন",
        "চার",
        "পাঁচ",
        "ছয়",
        "সাত",
        "আট",
        "নয়"
    )

    private val bnLetterPhonetics = mapOf(
        'A' to "এ",
        'B' to "বি",
        'C' to "সি",
        'D' to "ডি",
        'E' to "ই",
        'F' to "এফ",
        'G' to "জি",
        'H' to "এইচ",
        'I' to "আই",
        'J' to "জে",
        'K' to "কে",
        'L' to "এল",
        'M' to "এম",
        'N' to "এন",
        'O' to "ও",
        'P' to "পি",
        'Q' to "কিউ",
        'R' to "আর",
        'S' to "এস",
        'T' to "টি",
        'U' to "ইউ",
        'V' to "ভি",
        'W' to "ডব্লিউ",
        'X' to "এক্স",
        'Y' to "ওয়াই",
        'Z' to "জেড"
    )

    private val currencyRegex = Regex(
        pattern = """(?:৳|BDT|Tk\.?)\s*([0-9০-৯][0-9০-৯,]*(?:\.[0-9০-৯]+)?)""",
        option = RegexOption.IGNORE_CASE
    )

    private val flatRegex = Regex(
        pattern = """(?:Flat|ফ্ল্যাট)[\s\-:]*([0-9০-৯]+)\s*([A-Za-z])?\b""",
        option = RegexOption.IGNORE_CASE
    )

    private val numericCommaRegex = Regex("""(?<=[0-9০-৯]),(?=[0-9০-৯])""")
    private val uiSymbolRegex = Regex("""[✓✔🔊⏹🔇🔔📋🛠️📢📞⚡🔧🏠💳📄]""")
    private val surrogateEmojiRegex = Regex("""[\uD83C-\uDBFF\uDC00-\uDFFF]+|\uFE0F|\u200D""")
    private val pauseSeparatorRegex = Regex("""\s*[•|—–]+\s*""")
    private val multiSpaceRegex = Regex("""\s+""")

    fun normalizeForSpeech(rawText: String, lang: Language): String {
        if (rawText.isBlank()) return ""

        var text = rawText.trim()

        // 1. Expand currency expressions before stripping numeric commas
        text = currencyRegex.replace(text) { match ->
            val rawNum = match.groupValues[1].replace(",", "")
            val localizedNum = convertDigits(rawNum, lang)
            if (lang == Language.BN) "$localizedNum টাকা" else "$localizedNum taka"
        }

        // 2. Expand flat labels (e.g., Flat 5B -> "ফ্ল্যাট ৫ বি" / "Flat 5 B")
        text = flatRegex.replace(text) { match ->
            val unitDigits = convertDigits(match.groupValues[1], lang)
            val suffixChar = match.groupValues.getOrNull(2)?.trim()?.uppercase()?.firstOrNull()
            if (lang == Language.BN) {
                val suffixSpoken = suffixChar?.let { bnLetterPhonetics[it] ?: it.toString() }
                if (suffixSpoken != null) "ফ্ল্যাট $unitDigits $suffixSpoken" else "ফ্ল্যাট $unitDigits"
            } else {
                if (suffixChar != null) "Flat $unitDigits $suffixChar" else "Flat $unitDigits"
            }
        }

        // 3. Remove comma thousand-separators inside remaining numbers & strip symbols before pause tokens
        text = numericCommaRegex.replace(text, "")
        text = uiSymbolRegex.replace(text, " ")
        text = surrogateEmojiRegex.replace(text, " ")

        // 4. Replace UI separators with natural speech pauses
        val pauseToken = if (lang == Language.BN) "। " else ", "
        text = pauseSeparatorRegex.replace(text, pauseToken)

        return multiSpaceRegex.replace(text, " ").trim()
    }

    fun tokenizeOtpForSpeech(otp: String, lang: Language): List<String> {
        if (otp.isBlank()) return emptyList()
        val tokens = mutableListOf<String>()
        for (ch in otp) {
            val digitIndex = when (ch) {
                in '0'..'9' -> ch - '0'
                in '০'..'৯' -> ch - '০'
                else -> -1
            }
            if (digitIndex in 0..9) {
                tokens += if (lang == Language.BN) {
                    bnDigitWords[digitIndex]
                } else {
                    digitIndex.toString()
                }
            }
        }
        return tokens
    }

    fun splitIntoUtteranceChunks(text: String, maxChars: Int = 220): List<String> {
        val clean = text.trim()
        if (clean.isEmpty()) return emptyList()
        if (clean.length <= maxChars) return listOf(clean)

        val chunks = mutableListOf<String>()
        val sentences = clean.split(Regex("""(?<=[।.!?])\s+|\n+"""))
        val buffer = StringBuilder()

        for (sentence in sentences) {
            val part = sentence.trim()
            if (part.isEmpty()) continue
            if (buffer.isNotEmpty() && buffer.length + 1 + part.length > maxChars) {
                chunks += buffer.toString().trim()
                buffer.clear()
            }
            if (part.length > maxChars) {
                if (buffer.isNotEmpty()) {
                    chunks += buffer.toString().trim()
                    buffer.clear()
                }
                chunks += part
            } else {
                if (buffer.isNotEmpty()) buffer.append(' ')
                buffer.append(part)
            }
        }
        if (buffer.isNotEmpty()) {
            chunks += buffer.toString().trim()
        }
        return chunks
    }

    private fun convertDigits(input: String, lang: Language): String {
        val sb = StringBuilder(input.length)
        for (ch in input) {
            when {
                lang == Language.BN && ch in '0'..'9' -> sb.append(bnDigits[ch - '0'])
                lang == Language.EN && ch in '০'..'৯' -> sb.append(('0'.code + (ch - '০')).toChar())
                else -> sb.append(ch)
            }
        }
        return sb.toString()
    }
}
