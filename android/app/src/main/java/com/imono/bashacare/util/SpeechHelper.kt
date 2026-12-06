package com.imono.bashacare.util

import android.content.Context
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import com.imono.bashacare.ui.i18n.Language
import java.util.Locale

class SpeechHelper(
    context: Context,
    private val lang: Language
) : TextToSpeech.OnInitListener {

    private var tts: TextToSpeech? = try {
        TextToSpeech(context.applicationContext, this)
    } catch (_: Throwable) {
        null
    }

    var currentlySpeakingId by mutableStateOf<String?>(null)
        private set
    private var isInitialized = false

    override fun onInit(status: Int) {
        try {
            if (status == TextToSpeech.SUCCESS) {
                isInitialized = true
                setupTtsLanguage()
                tts?.setSpeechRate(0.9f)
                tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {
                        currentlySpeakingId = utteranceId
                    }

                    override fun onDone(utteranceId: String?) {
                        if (currentlySpeakingId == utteranceId) {
                            currentlySpeakingId = null
                        }
                    }

                    @Deprecated("Deprecated in Java")
                    override fun onError(utteranceId: String?) {
                        if (currentlySpeakingId == utteranceId) {
                            currentlySpeakingId = null
                        }
                    }
                })
            }
        } catch (_: Throwable) {}
    }

    private fun setupTtsLanguage(targetLang: Language = lang) {
        try {
            val locale = if (targetLang == Language.BN) Locale("bn", "BD") else Locale.US
            val result = tts?.setLanguage(locale)
            if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts?.language = Locale.getDefault()
            }
        } catch (_: Throwable) {}
    }

    fun speak(id: String, text: String) {
        try {
            if (!isInitialized || text.isBlank()) return
            if (currentlySpeakingId == id) {
                stop()
                return
            }
            stop()
            setupTtsLanguage(lang)
            currentlySpeakingId = id
            tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, id)
        } catch (_: Throwable) {}
    }

    fun stop() {
        try {
            tts?.stop()
        } catch (_: Throwable) {}
        currentlySpeakingId = null
    }

    fun shutdown() {
        stop()
        try {
            tts?.shutdown()
        } catch (_: Throwable) {}
        tts = null
    }
}

@Composable
fun rememberSpeechHelper(lang: Language): SpeechHelper {
    val context = LocalContext.current
    val speechHelper = remember(context, lang) { SpeechHelper(context, lang) }

    DisposableEffect(speechHelper) {
        onDispose {
            speechHelper.shutdown()
        }
    }

    return speechHelper
}
