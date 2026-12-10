package com.imono.bashacare.util

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import com.imono.bashacare.ui.i18n.Language
import java.util.Locale

private const val GOOGLE_TTS_PACKAGE = "com.google.android.tts"
private const val PREFS_NAME = "bashacare_prefs"
private const val KEY_SPEECH_RATE = "tts_speech_rate"
private const val KEY_PREFERRED_VOICE_BN = "preferred_voice_bn"
private const val KEY_PREFERRED_VOICE_EN = "preferred_voice_en"
private const val KEY_PREFERRED_VOICE_LABEL_BN = "preferred_voice_label_bn"
private const val KEY_PREFERRED_VOICE_LABEL_EN = "preferred_voice_label_en"
private const val OTP_PAUSE_MS = 450L

@Immutable
data class VoiceOption(
    val name: String,
    val displayName: String,
    val localeTag: String,
    val qualityLabel: String,
    val isOfflineReady: Boolean,
    val isInstalled: Boolean = true,
    val score: Int
)

/**
 * Lazy on-device TTS controller targeting Google's TTS engine with locale-ranked Bangla/English
 * voice selection, natural speech normalization, sentence chunking, and paused 4-digit OTP playback.
 * Enforces zero eager IPC binder initialization during application startup.
 */
class SpeechHelper(
    context: Context,
    private val lang: Language
) : TextToSpeech.OnInitListener {

    private val appContext: Context = context.applicationContext
    private val mainHandler = Handler(Looper.getMainLooper())
    private var tts: TextToSpeech? = null
    private var isInitialized = false
    private var triedGoogleEngine = false
    private var fallbackAttempted = false
    private var pendingAction: (() -> Unit)? = null
    private var activeFinalUtteranceId: String? = null

    var currentlySpeakingId by mutableStateOf<String?>(null)
        private set
    var isUsingGoogleEngine by mutableStateOf(false)
        private set

    override fun onInit(status: Int) {
        try {
            if (status == TextToSpeech.SUCCESS) {
                isInitialized = true
                isUsingGoogleEngine = triedGoogleEngine && !fallbackAttempted
                tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) = Unit

                    override fun onDone(utteranceId: String?) {
                        if (utteranceId != null && utteranceId == activeFinalUtteranceId) {
                            mainHandler.post {
                                if (activeFinalUtteranceId == utteranceId) {
                                    currentlySpeakingId = null
                                    activeFinalUtteranceId = null
                                }
                            }
                        }
                    }

                    @Deprecated("Deprecated in Java")
                    override fun onError(utteranceId: String?) {
                        mainHandler.post {
                            currentlySpeakingId = null
                            activeFinalUtteranceId = null
                        }
                    }
                })

                val action = pendingAction
                pendingAction = null
                action?.invoke()
            } else if (triedGoogleEngine && !fallbackAttempted) {
                fallbackAttempted = true
                triedGoogleEngine = false
                isUsingGoogleEngine = false
                try {
                    tts?.shutdown()
                } catch (_: Throwable) {}
                tts = TextToSpeech(appContext, this)
            } else {
                isInitialized = false
                isUsingGoogleEngine = false
                mainHandler.post {
                    currentlySpeakingId = null
                    activeFinalUtteranceId = null
                }
                pendingAction = null
            }
        } catch (_: Throwable) {
            isInitialized = false
            pendingAction = null
            mainHandler.post {
                currentlySpeakingId = null
                activeFinalUtteranceId = null
            }
        }
    }

    private fun ensureEngineReady(action: () -> Unit) {
        if (tts != null && isInitialized) {
            action()
            return
        }
        val prevPending = pendingAction
        pendingAction = {
            prevPending?.invoke()
            action()
        }
        if (tts == null) {
            if (isPackageInstalled(GOOGLE_TTS_PACKAGE)) {
                triedGoogleEngine = true
                fallbackAttempted = false
                tts = TextToSpeech(appContext, this, GOOGLE_TTS_PACKAGE)
            } else {
                triedGoogleEngine = false
                fallbackAttempted = true
                tts = TextToSpeech(appContext, this)
            }
        }
    }

    private fun isPackageInstalled(packageName: String): Boolean {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                appContext.packageManager.getPackageInfo(
                    packageName,
                    PackageManager.PackageInfoFlags.of(0)
                )
            } else {
                @Suppress("DEPRECATION")
                appContext.packageManager.getPackageInfo(packageName, 0)
            }
            true
        } catch (_: Throwable) {
            false
        }
    }

    fun getSpeechRate(): Float {
        return try {
            val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.getFloat(KEY_SPEECH_RATE, 0.95f).coerceIn(0.6f, 1.4f)
        } catch (_: Throwable) {
            0.95f
        }
    }

    fun setSpeechRate(rate: Float) {
        try {
            val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit().putFloat(KEY_SPEECH_RATE, rate.coerceIn(0.6f, 1.4f)).apply()
            tts?.setSpeechRate(rate.coerceIn(0.6f, 1.4f))
        } catch (_: Throwable) {}
    }

    fun readPreferredVoiceName(targetLang: Language = lang): String? {
        return try {
            val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val key = if (targetLang == Language.BN) KEY_PREFERRED_VOICE_BN else KEY_PREFERRED_VOICE_EN
            val value = prefs.getString(key, null)?.takeIf { it.isNotBlank() }
            if (value != null) return value
            if (targetLang == lang) {
                prefs.getString("preferred_voice_name", null)?.takeIf { it.isNotBlank() }
            } else null
        } catch (_: Throwable) {
            null
        }
    }

    fun readPreferredVoiceLabel(targetLang: Language = lang): String {
        return try {
            val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val key = if (targetLang == Language.BN) KEY_PREFERRED_VOICE_LABEL_BN else KEY_PREFERRED_VOICE_LABEL_EN
            val label = prefs.getString(key, null)
            if (!label.isNullOrBlank()) return label
            if (targetLang == lang) {
                prefs.getString("preferred_voice_label", "") ?: ""
            } else ""
        } catch (_: Throwable) {
            ""
        }
    }

    fun setPreferredVoice(targetLang: Language, voiceName: String, voiceLabel: String) {
        try {
            val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val keyName = if (targetLang == Language.BN) KEY_PREFERRED_VOICE_BN else KEY_PREFERRED_VOICE_EN
            val keyLabel = if (targetLang == Language.BN) KEY_PREFERRED_VOICE_LABEL_BN else KEY_PREFERRED_VOICE_LABEL_EN
            prefs.edit()
                .putString(keyName, voiceName)
                .putString(keyLabel, voiceLabel)
                .apply()
        } catch (_: Throwable) {}
    }

    private fun applyVoiceAndRate(
        targetLang: Language = lang,
        voiceOverride: String? = null
    ) {
        val engine = tts ?: return
        try {
            val preferred = voiceOverride ?: readPreferredVoiceName(targetLang)
            val chosen = selectBestVoice(engine.voices, targetLang, preferred)
            if (chosen != null) {
                engine.voice = chosen
            } else {
                val locale = if (targetLang == Language.BN) Locale("bn", "BD") else Locale.US
                val result = engine.setLanguage(locale)
                if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
                    engine.language = if (targetLang == Language.BN) Locale("bn", "IN") else Locale.getDefault()
                }
            }
        } catch (_: Throwable) {
            try {
                engine.language = if (targetLang == Language.BN) Locale("bn", "BD") else Locale.US
            } catch (_: Throwable) {}
        }

        try {
            engine.setPitch(1.0f)
            val rate = getSpeechRate()
            engine.setSpeechRate(rate)
        } catch (_: Throwable) {
            try {
                engine.setSpeechRate(0.95f)
            } catch (_: Throwable) {}
        }
    }

    fun selectBestVoice(
        voices: Set<Voice>?,
        targetLang: Language,
        preferredVoiceName: String?
    ): Voice? {
        return try {
            val installed = filterInstalledVoices(voices, targetLang)
            if (installed.isEmpty()) return null

            if (!preferredVoiceName.isNullOrBlank()) {
                installed.firstOrNull { it.name == preferredVoiceName }?.let { return it }
            }

            installed.maxWithOrNull(
                compareBy<Voice> { scoreVoice(it, targetLang) }
                    .thenBy { !it.isNetworkConnectionRequired }
                    .thenBy { it.quality }
                    .thenByDescending { it.name }
            )
        } catch (_: Throwable) {
            null
        }
    }

    private fun filterInstalledVoices(voices: Set<Voice>?, targetLang: Language): List<Voice> {
        if (voices.isNullOrEmpty()) return emptyList()
        val validLangs = if (targetLang == Language.BN) setOf("bn", "ben") else setOf("en", "eng")
        return voices.filter { voice ->
            val features = voice.features
            val isMissing = features?.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) == true
            val localeLang = voice.locale?.language?.lowercase(Locale.US).orEmpty()
            !isMissing && localeLang in validLangs
        }
    }

    private fun scoreVoice(voice: Voice, targetLang: Language): Int {
        val locale = voice.locale ?: return 0
        val country = locale.country.uppercase(Locale.US)
        var score = 0

        score += when (targetLang) {
            Language.BN -> when (country) {
                "BD" -> 100
                "IN" -> 60
                else -> 40
            }
            Language.EN -> when (country) {
                "US", "GB" -> 100
                else -> 60
            }
        }

        score += when {
            voice.quality >= Voice.QUALITY_VERY_HIGH -> 40
            voice.quality >= Voice.QUALITY_HIGH -> 30
            voice.quality >= Voice.QUALITY_NORMAL -> 15
            else -> 0
        }

        if (!voice.isNetworkConnectionRequired) {
            score += 10
        }

        return score
    }

    private fun formatVoiceDisplayName(voice: Voice, index: Int, targetLang: Language): VoiceOption {
        val locale = voice.locale
        val country = locale?.country?.uppercase(Locale.US).orEmpty()
        val qualityLabel = when {
            voice.quality >= Voice.QUALITY_VERY_HIGH -> if (targetLang == Language.BN) "উচ্চমান" else "High Quality"
            voice.quality >= Voice.QUALITY_HIGH -> if (targetLang == Language.BN) "উচ্চমান" else "High Quality"
            voice.quality >= Voice.QUALITY_NORMAL -> if (targetLang == Language.BN) "সাধারণ" else "Standard"
            else -> if (targetLang == Language.BN) "বেসিক" else "Basic"
        }

        val regionLabel = when (targetLang) {
            Language.BN -> when (country) {
                "BD" -> "Bangla (Bangladesh)"
                "IN" -> "Bangla (India)"
                else -> "Bangla"
            }
            Language.EN -> when (country) {
                "US" -> "English (US)"
                "GB" -> "English (UK)"
                "IN" -> "English (India)"
                "AU" -> "English (Australia)"
                else -> "English (${country.ifBlank { "Global" }})"
            }
        }

        val offlineReady = !voice.isNetworkConnectionRequired
        val features = voice.features
        val isInstalled = features == null || !features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)
        val tag = if (offlineReady) "Offline" else qualityLabel

        val displayName = "$regionLabel • Voice ${index + 1} ($tag)"

        return VoiceOption(
            name = voice.name,
            displayName = displayName,
            localeTag = locale?.toLanguageTag().orEmpty(),
            qualityLabel = qualityLabel,
            isOfflineReady = offlineReady,
            isInstalled = isInstalled,
            score = scoreVoice(voice, targetLang)
        )
    }

    fun loadVoicesForLanguage(
        targetLang: Language,
        onLoaded: (List<VoiceOption>) -> Unit
    ) {
        try {
            ensureEngineReady {
                val options = try {
                    val filtered = filterInstalledVoices(tts?.voices, targetLang)
                        .sortedWith(
                            compareByDescending<Voice> { scoreVoice(it, targetLang) }
                                .thenBy { !it.isNetworkConnectionRequired }
                                .thenByDescending { it.quality }
                        )
                    filtered.mapIndexed { idx, v -> formatVoiceDisplayName(v, idx, targetLang) }
                } catch (_: Throwable) {
                    emptyList()
                }
                mainHandler.post { onLoaded(options) }
            }
        } catch (_: Throwable) {
            mainHandler.post { onLoaded(emptyList()) }
        }
    }

    fun loadAvailableVoices(
        targetLang: Language = lang,
        onLoaded: (List<VoiceOption>) -> Unit
    ) {
        loadVoicesForLanguage(targetLang, onLoaded)
    }

    fun loadBanglaVoices(onLoaded: (List<VoiceOption>) -> Unit) {
        loadVoicesForLanguage(Language.BN, onLoaded)
    }

    fun speak(id: String, text: String, targetLang: Language = lang) {
        try {
            if (text.isBlank()) return
            if (currentlySpeakingId == id) {
                stop()
                return
            }

            val normalized = SpeechTextNormalizer.normalizeForSpeech(text, targetLang)
            val chunks = SpeechTextNormalizer.splitIntoUtteranceChunks(normalized)
            if (chunks.isEmpty()) return

            stop()
            currentlySpeakingId = id
            ensureEngineReady {
                enqueueChunks(id, chunks, voiceOverride = null, targetLang = targetLang)
            }
        } catch (_: Throwable) {
            currentlySpeakingId = null
            activeFinalUtteranceId = null
        }
    }

    fun previewVoice(
        voiceName: String,
        targetLang: Language = lang,
        sampleText: String? = null
    ) {
        val text = sampleText ?: if (targetLang == Language.BN) {
            "ফ্ল্যাট ৫ বি, মোট বিল ৩,৫৫০ টাকা।"
        } else {
            "Flat 5B, total bill 3,550 Taka."
        }
        val previewId = "preview_$voiceName"
        try {
            if (currentlySpeakingId == previewId) {
                stop()
                return
            }

            val normalized = SpeechTextNormalizer.normalizeForSpeech(text, targetLang)
            val chunks = SpeechTextNormalizer.splitIntoUtteranceChunks(normalized)
            if (chunks.isEmpty()) return

            stop()
            currentlySpeakingId = previewId
            ensureEngineReady {
                enqueueChunks(previewId, chunks, voiceOverride = voiceName, targetLang = targetLang)
            }
        } catch (_: Throwable) {
            currentlySpeakingId = null
            activeFinalUtteranceId = null
        }
    }

    fun previewVoice(
        id: String,
        sampleText: String,
        voiceName: String?,
        targetLang: Language = lang
    ) {
        try {
            if (sampleText.isBlank()) return
            if (currentlySpeakingId == id) {
                stop()
                return
            }

            val normalized = SpeechTextNormalizer.normalizeForSpeech(sampleText, targetLang)
            val chunks = SpeechTextNormalizer.splitIntoUtteranceChunks(normalized)
            if (chunks.isEmpty()) return

            stop()
            currentlySpeakingId = id
            ensureEngineReady {
                enqueueChunks(id, chunks, voiceOverride = voiceName, targetLang = targetLang)
            }
        } catch (_: Throwable) {
            currentlySpeakingId = null
            activeFinalUtteranceId = null
        }
    }

    fun speakOtp(id: String, otp: String, prefixText: String? = null, targetLang: Language = lang) {
        try {
            val tokens = SpeechTextNormalizer.tokenizeOtpForSpeech(otp, targetLang)
            if (tokens.isEmpty()) return
            if (currentlySpeakingId == id) {
                stop()
                return
            }

            val resolvedPrefix = (prefixText ?: if (targetLang == Language.BN) {
                "আপনার চার সংখ্যার যাচাইকরণ কোড হলো"
            } else {
                "Your 4-digit completion code is"
            }).trim()

            stop()
            currentlySpeakingId = id
            ensureEngineReady {
                val engine = tts ?: run {
                    mainHandler.post { currentlySpeakingId = null }
                    return@ensureEngineReady
                }
                applyVoiceAndRate(targetLang, voiceOverride = null)

                val finalUtteranceId = "${id}__final"
                activeFinalUtteranceId = finalUtteranceId

                if (resolvedPrefix.isNotEmpty()) {
                    engine.speak(resolvedPrefix, TextToSpeech.QUEUE_FLUSH, null, "${id}__prefix")
                    engine.playSilentUtterance(OTP_PAUSE_MS, TextToSpeech.QUEUE_ADD, "${id}__pause_pre")
                }

                tokens.forEachIndexed { idx, token ->
                    val isFirst = idx == 0 && resolvedPrefix.isEmpty()
                    val isLast = idx == tokens.lastIndex
                    val queueMode = if (isFirst) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
                    val utteranceId = if (isLast) finalUtteranceId else "${id}__digit_$idx"
                    engine.speak(token, queueMode, null, utteranceId)
                    if (!isLast) {
                        engine.playSilentUtterance(OTP_PAUSE_MS, TextToSpeech.QUEUE_ADD, "${id}__pause_$idx")
                    }
                }
            }
        } catch (_: Throwable) {
            currentlySpeakingId = null
            activeFinalUtteranceId = null
        }
    }

    private fun enqueueChunks(
        id: String,
        chunks: List<String>,
        voiceOverride: String?,
        targetLang: Language = lang
    ) {
        val engine = tts ?: run {
            mainHandler.post { currentlySpeakingId = null }
            return
        }
        applyVoiceAndRate(targetLang, voiceOverride)
        val finalUtteranceId = "${id}__final"
        activeFinalUtteranceId = finalUtteranceId

        chunks.forEachIndexed { index, chunk ->
            val queueMode = if (index == 0) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
            val utteranceId = if (index == chunks.lastIndex) finalUtteranceId else "${id}__part_$index"
            engine.speak(chunk, queueMode, null, utteranceId)
        }
    }

    fun stop() {
        pendingAction = null
        activeFinalUtteranceId = null
        currentlySpeakingId = null
        try {
            tts?.stop()
        } catch (_: Throwable) {}
    }

    fun shutdown() {
        stop()
        try {
            tts?.shutdown()
        } catch (_: Throwable) {}
        tts = null
        isInitialized = false
        triedGoogleEngine = false
        fallbackAttempted = false
        isUsingGoogleEngine = false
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
