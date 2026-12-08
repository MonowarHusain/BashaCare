package com.imono.bashacare

import com.imono.bashacare.util.PhoneValidation
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PhoneValidationTest {

    @Test
    fun isValidBdMobile_acceptsAllValidOperators013To019() {
        val validPrefixes = listOf("013", "014", "015", "016", "017", "018", "019")
        for (prefix in validPrefixes) {
            assertTrue("Expected $prefix to be valid", PhoneValidation.isValidBdMobile("${prefix}12345678"))
        }
    }

    @Test
    fun isValidBdMobile_acceptsBanglaDigitsAndFormattedSpacesOrDashes() {
        assertTrue(PhoneValidation.isValidBdMobile("০১৭১২৩৪৫৬৭৮"))
        assertTrue(PhoneValidation.isValidBdMobile("01712-345678"))
        assertTrue(PhoneValidation.isValidBdMobile("017 1234 5678"))
        assertTrue(PhoneValidation.isValidBdMobile("০১৭১২-৩৪৫৬৭৮"))
    }

    @Test
    fun isValidBdMobile_rejectsInvalidPrefixesCountryCodeAndWrongLengths() {
        assertFalse(PhoneValidation.isValidBdMobile(""))
        assertFalse(PhoneValidation.isValidBdMobile("01012345678"))
        assertFalse(PhoneValidation.isValidBdMobile("01112345678"))
        assertFalse(PhoneValidation.isValidBdMobile("01212345678"))
        assertFalse(PhoneValidation.isValidBdMobile("+8801712345678"))
        assertFalse(PhoneValidation.isValidBdMobile("8801712345678"))
        assertFalse(PhoneValidation.isValidBdMobile("0171234567"))
        assertFalse(PhoneValidation.isValidBdMobile("017123456789"))
        assertFalse(PhoneValidation.isValidBdMobile("017abc45678"))
    }

    @Test
    fun normalizeInput_mapsBanglaDigitsStripsNonDigitsAndCapsAt11() {
        assertEquals("01712345678", PhoneValidation.normalizeInput("০১৭-১২৩৪ 56789"))
        assertEquals("88017123456", PhoneValidation.normalizeInput("+8801712345678"))
    }
}
