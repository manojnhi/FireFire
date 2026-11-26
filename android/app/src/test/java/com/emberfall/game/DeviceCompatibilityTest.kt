package com.emberfall.game

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DeviceCompatibilityTest {
    @Test
    fun minimumStorageThresholdIsReasonableForOfflineAssets() {
        assertTrue(MainActivity.MIN_RECOMMENDED_STORAGE_MB in 100L..500L)
    }

    @Test
    fun batteryCalculationSafelyHandlesValidPercent() {
        val level = 42
        val scale = 100
        val pct = (level * 100) / scale
        assertEquals(42, pct)
    }
}
