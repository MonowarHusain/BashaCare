package com.imono.bashacare.util

import android.content.Context
import android.content.pm.PackageManager
import android.media.MediaPlayer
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
import com.google.android.gms.tasks.Tasks
import com.google.firebase.auth.FirebaseAuth
import com.imono.bashacare.ui.i18n.Language
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.Locale
import java.util.concurrent.TimeUnit

private const val GOOGLE_TTS_PACKAGE = "com.google.android.tts"
private const val PREFS_NAME = "bashacare_prefs"
private const val KEY_SPEECH_RATE = "tts_speech_rate"
private const val KEY_PREFERRED_VOICE_BN = "preferred_voice_bn"
private const val KEY_PREFERRED_VOICE_EN = "preferred_voice_en"
private const val KEY_PREFERRED_VOICE_LABEL_BN = "preferred_voice_label_bn"
private const val KEY_PREFERRED_VOICE_LABEL_EN = "preferred_voice_label_en"
private const val KEY_VOICE_GENDER = "voice_gender"
private const val OTP_PAUSE_MS = 450L
private const val MAX_CACHE_FILES = 40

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
 * Lazy TTS controller targeting Google Neural Cloud TTS (/api/tts) with disk caching,
 * automatic offline fallback to Google TTS engine, locale-ranked voice selection, and OTP playback.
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

    private var mediaPlayer: MediaPlayer? = null
    private val ioScope = CoroutineScope(Dispatchers.IO)
    private var activeFetchJob: Job? = null

    var loadingId by mutableStateOf<String?>(null)
        private set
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

    fun getVoiceGender(): String {
        return try {
            val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.getString(KEY_VOICE_GENDER, "female") ?: "female"
        } catch (_: Throwable) {
            "female"
        }
    }

    fun setVoiceGender(gender: String) {
        try {
            val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit().putString(KEY_VOICE_GENDER, gender).apply()
        } catch (_: Throwable) {}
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

    private fun getTtsCacheDir(): File {
        val dir = File(appContext.cacheDir, "tts_cache")
        if (!dir.exists()) {
            dir.mkdirs()
        }
        return dir
    }

    private fun computeCacheKey(
        targetLang: Language,
        voiceGender: String,
        speechRate: Float,
        isOtp: Boolean,
        normalizedText: String
    ): String {
        val rateLabel = if (speechRate < 0.9f) "slow" else "normal"
        val rawKey = "${targetLang.name}:$voiceGender:$rateLabel:$isOtp:$normalizedText"
        return hashSha256(rawKey)
    }

    private fun hashSha256(input: String): String {
        val md = MessageDigest.getInstance("SHA-256")
        val bytes = md.digest(input.toByteArray(Charsets.UTF_8))
        return bytes.joinToString("") { "%02x".format(it) }
    }

    private fun pruneCacheIfNeeded() {
        try {
            val dir = getTtsCacheDir()
            val files = dir.listFiles() ?: return
            if (files.size > MAX_CACHE_FILES) {
                val sorted = files.sortedBy { it.lastModified() }
                val toDelete = files.size - MAX_CACHE_FILES
                for (i in 0 until toDelete) {
                    sorted[i].delete()
                }
            }
        } catch (_: Throwable) {}
    }

    private fun playAudioFile(id: String, audioFile: File) {
        mainHandler.post {
            stop()
            try {
                val player = MediaPlayer()
                mediaPlayer = player
                player.setDataSource(audioFile.absolutePath)
                player.prepare()
                currentlySpeakingId = id
                player.setOnCompletionListener {
                    mainHandler.post {
                        if (currentlySpeakingId == id) {
                            currentlySpeakingId = null
                        }
                        try {
                            player.release()
                        } catch (_: Throwable) {}
                        if (mediaPlayer == player) {
                            mediaPlayer = null
                        }
                    }
                }
                player.setOnErrorListener { _, _, _ ->
                    mainHandler.post {
                        if (currentlySpeakingId == id) {
                            currentlySpeakingId = null
                        }
                        try {
                            player.release()
                        } catch (_: Throwable) {}
                        if (mediaPlayer == player) {
                            mediaPlayer = null
                        }
                    }
                    true
                }
                player.start()
            } catch (_: Throwable) {
                currentlySpeakingId = null
                mediaPlayer = null
            }
        }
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

    private fun formatVoiceDisplayName(voice: Voice, targetLang: Language): VoiceOption {
        val locale = voice.locale
        val country = locale?.country?.uppercase(Locale.US).orEmpty()
        val qualityLabel = when {
            voice.quality >= Voice.QUALITY_VERY_HIGH -> if (targetLang == Language.BN) "সর্বোচ্চ মান" else "Very High Quality"
            voice.quality >= Voice.QUALITY_HIGH -> if (targetLang == Language.BN) "হাই কোয়ালিটি" else "High Quality"
            voice.quality >= Voice.QUALITY_NORMAL -> if (targetLang == Language.BN) "সাধারণ মান" else "Standard"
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
        val offlineTag = if (offlineReady) "Local" else "Network"

        val displayName = "$regionLabel • $qualityLabel — $offlineTag"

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

    fun loadAvailableVoices(
        targetLang: Language = lang,
        onLoaded: (List<VoiceOption>) -> Unit
    ) {
        try {
            ensureEngineReady {
                val options = try {
                    filterInstalledVoices(tts?.voices, targetLang)
                        .map { formatVoiceDisplayName(it, targetLang) }
                        .sortedWith(compareByDescending<VoiceOption> { it.score }.thenBy { it.displayName })
                } catch (_: Throwable) {
                    emptyList()
                }
                mainHandler.post { onLoaded(options) }
            }
        } catch (_: Throwable) {
            mainHandler.post { onLoaded(emptyList()) }
        }
    }

    fun loadBanglaVoices(onLoaded: (List<VoiceOption>) -> Unit) {
        loadAvailableVoices(Language.BN, onLoaded)
    }

    fun speak(id: String, text: String, targetLang: Language = lang) {
        try {
            if (text.isBlank()) return
            if (currentlySpeakingId == id || loadingId == id) {
                stop()
                return
            }

            val normalized = SpeechTextNormalizer.normalizeForSpeech(text, targetLang)
            val chunks = SpeechTextNormalizer.splitIntoUtteranceChunks(normalized)
            if (chunks.isEmpty()) return

            stop()

            val voiceGender = getVoiceGender()
            val speechRate = getSpeechRate()
            val cacheKey = computeCacheKey(targetLang, voiceGender, speechRate, isOtp = false, normalizedText = normalized)
            val cacheFile = File(getTtsCacheDir(), "$cacheKey.mp3")

            if (cacheFile.exists() && cacheFile.length() > 0L) {
                playAudioFile(id, cacheFile)
                return
            }

            loadingId = id
            activeFetchJob = ioScope.launch {
                var fetchSuccess = false
                try {
                    val user = FirebaseAuth.getInstance().currentUser
                    val token = user?.let {
                        val task = it.getIdToken(false)
                        val res = Tasks.await(task, 10, TimeUnit.SECONDS)
                        res.token
                    }

                    if (!token.isNullOrBlank()) {
                        val url = URL(BashaCareConstants.ENDPOINT_TTS)
                        val conn = url.openConnection() as HttpURLConnection
                        conn.requestMethod = "POST"
                        conn.connectTimeout = 10_000
                        conn.readTimeout = 20_000
                        conn.doInput = true
                        conn.doOutput = true
                        conn.setRequestProperty("Content-Type", "application/json")
                        conn.setRequestProperty("Authorization", "Bearer $token")

                        val body = JSONObject().apply {
                            put("text", normalized)
                            put("lang", if (targetLang == Language.BN) "bn" else "en")
                            put("voice", voiceGender)
                            put("rate", if (speechRate < 0.9f) "slow" else "normal")
                            put("isOtp", false)
                        }

                        conn.outputStream.use { os ->
                            os.write(body.toString().toByteArray(Charsets.UTF_8))
                        }

                        if (conn.responseCode in 200..299) {
                            val tempFile = File(getTtsCacheDir(), "temp_${System.currentTimeMillis()}.mp3")
                            conn.inputStream.use { input ->
                                FileOutputStream(tempFile).use { output ->
                                    input.copyTo(output)
                                }
                            }
                            pruneCacheIfNeeded()
                            tempFile.renameTo(cacheFile)
                            fetchSuccess = true

                            withContext(Dispatchers.Main) {
                                if (loadingId == id) {
                                    loadingId = null
                                    playAudioFile(id, cacheFile)
                                }
                            }
                        }
                    }
                } catch (_: Throwable) {
                    fetchSuccess = false
                }

                if (!fetchSuccess) {
                    withContext(Dispatchers.Main) {
                        if (loadingId == id) {
                            loadingId = null
                            currentlySpeakingId = id
                            ensureEngineReady {
                                enqueueChunks(id, chunks, voiceOverride = null, targetLang = targetLang)
                            }
                        }
                    }
                }
            }
        } catch (_: Throwable) {
            loadingId = null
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
            if (currentlySpeakingId == id || loadingId == id) {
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
            if (currentlySpeakingId == id || loadingId == id) {
                stop()
                return
            }

            val resolvedPrefix = (prefixText ?: if (targetLang == Language.BN) {
                "আপনার চার সংখ্যার যাচাইকরণ কোড হলো"
            } else {
                "Your 4-digit completion code is"
            }).trim()

            stop()

            val voiceGender = getVoiceGender()
            val speechRate = getSpeechRate()
            val rawOtpText = "$resolvedPrefix ${tokens.joinToString(" ")}"
            val cacheKey = computeCacheKey(targetLang, voiceGender, speechRate, isOtp = true, normalizedText = rawOtpText)
            val cacheFile = File(getTtsCacheDir(), "$cacheKey.mp3")

            if (cacheFile.exists() && cacheFile.length() > 0L) {
                playAudioFile(id, cacheFile)
                return
            }

            loadingId = id
            activeFetchJob = ioScope.launch {
                var fetchSuccess = false
                try {
                    val user = FirebaseAuth.getInstance().currentUser
                    val token = user?.let {
                        val task = it.getIdToken(false)
                        val res = Tasks.await(task, 10, TimeUnit.SECONDS)
                        res.token
                    }

                    if (!token.isNullOrBlank()) {
                        val url = URL(BashaCareConstants.ENDPOINT_TTS)
                        val conn = url.openConnection() as HttpURLConnection
                        conn.requestMethod = "POST"
                        conn.connectTimeout = 10_000
                        conn.readTimeout = 20_000
                        conn.doInput = true
                        conn.doOutput = true
                        conn.setRequestProperty("Content-Type", "application/json")
                        conn.setRequestProperty("Authorization", "Bearer $token")

                        val body = JSONObject().apply {
                            put("text", rawOtpText)
                            put("lang", if (targetLang == Language.BN) "bn" else "en")
                            put("voice", voiceGender)
                            put("rate", if (speechRate < 0.9f) "slow" else "normal")
                            put("isOtp", true)
                        }

                        conn.outputStream.use { os ->
                            os.write(body.toString().toByteArray(Charsets.UTF_8))
                        }

                        if (conn.responseCode in 200..299) {
                            val tempFile = File(getTtsCacheDir(), "temp_${System.currentTimeMillis()}.mp3")
                            conn.inputStream.use { input ->
                                FileOutputStream(tempFile).use { output ->
                                    input.copyTo(output)
                                }
                            }
                            pruneCacheIfNeeded()
                            tempFile.renameTo(cacheFile)
                            fetchSuccess = true

                            withContext(Dispatchers.Main) {
                                if (loadingId == id) {
                                    loadingId = null
                                    playAudioFile(id, cacheFile)
                                }
                            }
                        }
                    }
                } catch (_: Throwable) {
                    fetchSuccess = false
                }

                if (!fetchSuccess) {
                    withContext(Dispatchers.Main) {
                        if (loadingId == id) {
                            loadingId = null
                            currentlySpeakingId = id
                            ensureEngineReady {
                                val engine = tts ?: run {
                                    currentlySpeakingId = null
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
                        }
                    }
                }
            }
        } catch (_: Throwable) {
            loadingId = null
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
        activeFetchJob?.cancel()
        activeFetchJob = null
        pendingAction = null
        activeFinalUtteranceId = null
        loadingId = null
        currentlySpeakingId = null
        try {
            mediaPlayer?.stop()
            mediaPlayer?.release()
        } catch (_: Throwable) {}
        mediaPlayer = null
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
