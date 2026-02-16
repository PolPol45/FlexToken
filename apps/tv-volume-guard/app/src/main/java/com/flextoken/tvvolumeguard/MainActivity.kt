package com.flextoken.tvvolumeguard

import android.media.AudioManager
import android.os.Bundle
import android.widget.SeekBar
import android.widget.Switch
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import kotlin.math.roundToInt

class MainActivity : AppCompatActivity() {

    private lateinit var audioManager: AudioManager
    private val detector = AdLoudnessDetector()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        audioManager = getSystemService(AudioManager::class.java)

        val statusText = findViewById<TextView>(R.id.statusText)
        val reductionText = findViewById<TextView>(R.id.reductionText)
        val reductionSeek = findViewById<SeekBar>(R.id.reductionSeek)
        val enabledSwitch = findViewById<Switch>(R.id.enableSwitch)
        val simulateNormal = findViewById<SeekBar>(R.id.simulateNormalSeek)
        val simulateAd = findViewById<SeekBar>(R.id.simulateAdSeek)

        enabledSwitch.setOnCheckedChangeListener { _, checked ->
            statusText.text = if (checked) getString(R.string.monitoring_on) else getString(R.string.monitoring_off)
        }

        reductionSeek.max = 60
        reductionSeek.progress = 30
        reductionText.text = getString(R.string.reduction_label, 30)

        reductionSeek.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                reductionText.text = getString(R.string.reduction_label, progress)
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) = Unit
            override fun onStopTrackingTouch(seekBar: SeekBar?) = Unit
        })

        val simulateListener = object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                if (!fromUser || !enabledSwitch.isChecked) return

                val simulatedDb = if (seekBar?.id == R.id.simulateAdSeek) {
                    -22.0 + (progress / 100.0) * 20.0
                } else {
                    -40.0 + (progress / 100.0) * 25.0
                }

                val state = detector.consumeSample(simulatedDb)
                if (state == AdState.CONFIRMED_AD) {
                    applyTemporaryReduction(reductionSeek.progress)
                    statusText.text = getString(R.string.detected_ad)
                } else if (state == AdState.NORMAL_PROGRAM) {
                    restoreVolume()
                    statusText.text = getString(R.string.program_normal)
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) = Unit
            override fun onStopTrackingTouch(seekBar: SeekBar?) = Unit
        }

        simulateNormal.setOnSeekBarChangeListener(simulateListener)
        simulateAd.setOnSeekBarChangeListener(simulateListener)
    }

    private var savedVolume: Int? = null

    private fun applyTemporaryReduction(percent: Int) {
        val maxVol = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
        val current = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC)
        if (savedVolume == null) savedVolume = current

        val reduced = (current * (1 - percent / 100.0)).roundToInt().coerceAtLeast(1)
        val bounded = reduced.coerceIn(1, maxVol)
        audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, bounded, 0)
    }

    private fun restoreVolume() {
        val target = savedVolume ?: return
        audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0)
        savedVolume = null
    }
}
