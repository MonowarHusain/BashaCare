package com.imono.bashacare

import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.util.SpeechTextNormalizer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SpeechTextNormalizerTest {

    @Test
    fun normalizeForSpeech_convertsCurrencyAndCommasForBanglaAndEnglish() {
        assertEquals(
            "মোট বিল ৩৫৫০ টাকা",
            SpeechTextNormalizer.normalizeForSpeech("মোট বিল ৳ ৩,৫৫০", Language.BN)
        )
        assertEquals(
            "Total bill 3550 taka",
            SpeechTextNormalizer.normalizeForSpeech("Total bill ৳ 3,550", Language.EN)
        )
        assertEquals(
            "Amount 12450 taka",
            SpeechTextNormalizer.normalizeForSpeech("Amount BDT 12,450", Language.EN)
        )
        assertEquals(
            "২৫০০ টাকা",
            SpeechTextNormalizer.normalizeForSpeech("BDT 2,500", Language.BN)
        )
    }

    @Test
    fun normalizeForSpeech_expandsFlatUnitsClearly() {
        assertEquals(
            "ফ্ল্যাট ৫ বি সার্ভিস চার্জ",
            SpeechTextNormalizer.normalizeForSpeech("ফ্ল্যাট 5B সার্ভিস চার্জ", Language.BN)
        )
        assertEquals(
            "Flat 5 B maintenance",
            SpeechTextNormalizer.normalizeForSpeech("Flat 5B maintenance", Language.EN)
        )
        assertEquals(
            "Flat 12 C",
            SpeechTextNormalizer.normalizeForSpeech("Flat 12C", Language.EN)
        )
    }

    @Test
    fun normalizeForSpeech_stripsUiSymbolsAndHandlesBlankInput() {
        assertEquals("", SpeechTextNormalizer.normalizeForSpeech("   \n  ", Language.EN))

        val raw = "🔊 ফ্ল্যাট 4A • পরিশোধিত ✓ • ৳ ৪,৫০০"
        assertEquals(
            "ফ্ল্যাট ৪ এ। পরিশোধিত। ৪৫০০ টাকা",
            SpeechTextNormalizer.normalizeForSpeech(raw, Language.BN)
        )

        val rawEn = "🔊 Flat 4A — Paid ✓ | ৳ 4,500"
        assertEquals(
            "Flat 4 A, Paid, 4500 taka",
            SpeechTextNormalizer.normalizeForSpeech(rawEn, Language.EN)
        )
    }

    @Test
    fun tokenizeOtpForSpeech_producesBanglaSpokenWordsAndEnglishDigits() {
        assertEquals(
            listOf("চার", "আট", "দুই", "নয়"),
            SpeechTextNormalizer.tokenizeOtpForSpeech("4829", Language.BN)
        )
        assertEquals(
            listOf("শূন্য", "সাত", "এক", "পাঁচ"),
            SpeechTextNormalizer.tokenizeOtpForSpeech("০৭১৫", Language.BN)
        )
        assertEquals(
            listOf("4", "8", "2", "9"),
            SpeechTextNormalizer.tokenizeOtpForSpeech("4-8-2-9", Language.EN)
        )
        assertTrue(SpeechTextNormalizer.tokenizeOtpForSpeech("   ", Language.BN).isEmpty())
    }
}
