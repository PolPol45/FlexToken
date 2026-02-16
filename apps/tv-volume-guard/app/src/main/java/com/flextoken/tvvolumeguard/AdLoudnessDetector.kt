package com.flextoken.tvvolumeguard

enum class AdState {
    NORMAL_PROGRAM,
    POSSIBLE_AD,
    CONFIRMED_AD
}

class AdLoudnessDetector(
    private val thresholdDb: Double = 6.0,
    private val confirmSamples: Int = 16,
    private val recoverSamples: Int = 12
) {
    private val baselineWindow = ArrayDeque<Double>()
    private val maxWindow = 360 // ~180s a 500ms

    private var elevatedCount = 0
    private var normalCount = 0
    private var state = AdState.NORMAL_PROGRAM

    fun consumeSample(loudnessDb: Double): AdState {
        val baseline = if (baselineWindow.isEmpty()) loudnessDb else baselineWindow.average()
        val elevated = loudnessDb > baseline + thresholdDb

        if (elevated) {
            elevatedCount++
            normalCount = 0
        } else {
            normalCount++
            if (elevatedCount > 0) elevatedCount--
        }

        state = when {
            elevatedCount >= confirmSamples -> AdState.CONFIRMED_AD
            elevatedCount >= confirmSamples / 2 -> AdState.POSSIBLE_AD
            normalCount >= recoverSamples -> AdState.NORMAL_PROGRAM
            else -> state
        }

        baselineWindow.addLast(loudnessDb)
        if (baselineWindow.size > maxWindow) baselineWindow.removeFirst()

        return state
    }
}
