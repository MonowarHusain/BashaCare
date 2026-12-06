package com.imono.bashacare

import com.imono.bashacare.ui.i18n.Language
import com.imono.bashacare.util.FormatUtils
import com.imono.bashacare.util.formatTaka
import org.junit.Assert.assertEquals
import org.junit.Test

class FormatUtilsTest {

    @Test
    fun toLocaleDigits_translatesOnlyWhenBangla() {
        assertEquals("Flat 4B • 2026-12", FormatUtils.toLocaleDigits("Flat 4B • 2026-12", Language.EN))
        assertEquals("Flat ৪B • ২০২৬-১২", FormatUtils.toLocaleDigits("Flat 4B • 2026-12", Language.BN))
        assertEquals("৭৩১৪", FormatUtils.toLocaleDigits(7314, Language.BN))
    }

    @Test
    fun formatTaka_omitsTrailingPointZeroAndFormatsDecimalsCleanly() {
        assertEquals("৳ 2,500", FormatUtils.formatTaka(2500.0, Language.EN))
        assertEquals("৳ ২,৫০০", FormatUtils.formatTaka(2500.0, Language.BN))

        assertEquals("৳ 1,234.50", FormatUtils.formatTaka(1234.5, Language.EN))
        assertEquals("৳ ১,২৩৪.৫০", FormatUtils.formatTaka(1234.5, Language.BN))
    }

    @Test
    fun formatTaka_handlesZeroNanAndInfinitySafely() {
        assertEquals("৳ 0", FormatUtils.formatTaka(0.0, Language.EN))
        assertEquals("৳ ০", FormatUtils.formatTaka(0.0, Language.BN))
        assertEquals("৳ 0", FormatUtils.formatTaka(Double.NaN, Language.EN))
        assertEquals("৳ ০", FormatUtils.formatTaka(Double.POSITIVE_INFINITY, Language.BN))
        assertEquals("৳ ০", 0.formatTaka(Language.BN))
    }
}
