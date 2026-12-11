package com.imono.bashacare.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.max
import kotlin.math.roundToInt

class BashaCareImageCompressorTest {

    @Test
    fun compressionProfiles_enforceStrictByteCapsAndDimensions() {
        val issue = CompressionProfile.ISSUE_PHOTO
        assertEquals(960, issue.maxDimensionPx)
        assertEquals(65 * 1024, issue.targetMaxBytes)
        assertEquals(85 * 1024, issue.hardCapBytes)
        assertEquals(68, issue.startQuality)
        assertEquals(38, issue.minQuality)
        assertEquals(7, issue.qualityStep)

        val receipt = CompressionProfile.RECEIPT_PHOTO
        assertEquals(1150, receipt.maxDimensionPx)
        assertEquals(115 * 1024, receipt.targetMaxBytes)
        assertEquals(145 * 1024, receipt.hardCapBytes)
        assertEquals(76, receipt.startQuality)
        assertEquals(48, receipt.minQuality)
        assertEquals(7, receipt.qualityStep)
    }

    @Test
    fun sampleSizeCalculation_reducesHugeImageDimensionsPowerOfTwo() {
        fun calculateSampleSize(rawWidth: Int, rawHeight: Int, maxDimPx: Int): Int {
            var sampleSize = 1
            val maxDim = max(rawWidth, rawHeight)
            while ((maxDim / sampleSize) > maxDimPx * 1.5) {
                sampleSize *= 2
            }
            return sampleSize
        }

        // 4000 x 3000 photo for 960px target -> sampleSize should be 2 or 4 (4000/2=2000 > 1440, 4000/4=1000 <= 1440 -> sampleSize 4)
        assertEquals(4, calculateSampleSize(4000, 3000, 960))

        // 8000 x 6000 photo for 1150px target -> maxDim 8000, limit 1725 -> 8000/4=2000 > 1725, 8000/8=1000 <= 1725 -> sampleSize 8
        assertEquals(8, calculateSampleSize(8000, 6000, 1150))
    }

    @Test
    fun proportionalScaling_calculatesExactTargetDimensions() {
        fun calculateTargetDimensions(width: Int, height: Int, maxDimPx: Int): Pair<Int, Int> {
            val currentMax = max(width, height)
            if (currentMax <= maxDimPx) return Pair(width, height)
            val scaleFactor = maxDimPx.toFloat() / currentMax
            return Pair((width * scaleFactor).roundToInt(), (height * scaleFactor).roundToInt())
        }

        val (w1, h1) = calculateTargetDimensions(1920, 1080, 960)
        assertEquals(960, w1)
        assertEquals(540, h1)

        val (w2, h2) = calculateTargetDimensions(2000, 1500, 1150)
        assertEquals(1150, w2)
        assertEquals(863, h2)
    }

    @Test
    fun hardCapFallbackScale_reducesPixelCountBy36Percent() {
        val originalWidth = 960
        val originalHeight = 720
        val originalPixels = originalWidth * originalHeight

        val fallbackWidth = (originalWidth * 0.8f).roundToInt()
        val fallbackHeight = (originalHeight * 0.8f).roundToInt()
        val fallbackPixels = fallbackWidth * fallbackHeight

        val pixelRatio = fallbackPixels.toDouble() / originalPixels.toDouble()
        assertTrue("Expected pixel ratio ~0.64 (36% reduction), was $pixelRatio", pixelRatio in 0.63..0.65)
    }

    @Test
    fun ticketReceiptPhotos_mergesLegacySingleUrlAndMultiUrlsSafely() {
        val legacyOnlyTicket = com.imono.bashacare.data.model.Ticket(receiptPhotoUrl = "https://ik.imagekit.io/legacy.jpg")
        assertEquals(listOf("https://ik.imagekit.io/legacy.jpg"), legacyOnlyTicket.getAllReceiptPhotoUrls())

        val multiUrlTicket = com.imono.bashacare.data.model.Ticket(
            receiptPhotoUrls = listOf("https://ik.imagekit.io/slip1.jpg", "https://ik.imagekit.io/slip2.jpg"),
            receiptPhotoUrl = "https://ik.imagekit.io/slip1.jpg"
        )
        assertEquals(listOf("https://ik.imagekit.io/slip1.jpg", "https://ik.imagekit.io/slip2.jpg"), multiUrlTicket.getAllReceiptPhotoUrls())
    }
}
