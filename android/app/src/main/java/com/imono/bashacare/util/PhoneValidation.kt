package com.imono.bashacare.util

object PhoneValidation {
    private val BD_MOBILE_REGEX = Regex("^01[3-9]\\d{8}$")

    private fun convertBanglaDigits(raw: String): String {
        val sb = StringBuilder(raw.length)
        for (ch in raw) {
            if (ch in '\u09E6'..'\u09EF') {
                sb.append(('0'.code + (ch.code - '\u09E6'.code)).toChar())
            } else {
                sb.append(ch)
            }
        }
        return sb.toString()
    }

    /**
     * Normalizes controlled mobile text input by converting Bangla digits (০-৯) to ASCII (0-9),
     * keeping only ASCII digits, and capping length at 11 digits.
     */
    fun normalizeInput(raw: String): String {
        val converted = convertBanglaDigits(raw)
        val digitsOnly = buildString(converted.length) {
            for (ch in converted) {
                if (ch in '0'..'9') append(ch)
            }
        }
        return digitsOnly.take(11)
    }

    /**
     * Validates a strict 11-digit Bangladesh mobile number (013-019).
     * Strips accidental spaces or dashes only when the resulting value is exactly 11 digits,
     * so +88 prefixes or 12+ digit numbers are rejected rather than truncated.
     */
    fun isValidBdMobile(raw: String): Boolean {
        val cleaned = convertBanglaDigits(raw)
            .trim()
            .replace(" ", "")
            .replace("-", "")
        if (cleaned.length != 11) return false
        return BD_MOBILE_REGEX.matches(cleaned) && BD_MOBILE_REGEX.matches(normalizeInput(cleaned))
    }

    fun isValidOptionalBdMobile(raw: String): Boolean {
        return raw.isBlank() || isValidBdMobile(raw)
    }
}
