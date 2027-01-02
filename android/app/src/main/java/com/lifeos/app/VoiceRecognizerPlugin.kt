package com.lifeos.app

import android.app.Activity
import android.content.Intent
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.util.Locale
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Rock-solid native Android Voice Recognizer & Text-to-Speech plugin for Jarvis.
 * Uses Android's official Google RecognizerIntent + native TextToSpeech instead of
 * buggy WebView webkitSpeechRecognition (which can throw SecurityException and crash Android).
 */
@CapacitorPlugin(name = "VoiceRecognizer")
class VoiceRecognizerPlugin : Plugin() {

    private var tts: TextToSpeech? = null
    private var ttsReady = false

    private fun ensureTts(onReady: ((TextToSpeech?) -> Unit)) {
        val existing = tts
        if (existing != null && ttsReady) {
            onReady(existing)
            return
        }
        try {
            tts = TextToSpeech(context.applicationContext) { status ->
                ttsReady = (status == TextToSpeech.SUCCESS)
                onReady(if (ttsReady) tts else null)
            }
        } catch (_: Exception) {
            ttsReady = false
            onReady(null)
        }
    }

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        val available = try {
            intent.resolveActivity(context.packageManager) != null
        } catch (_: Exception) {
            false
        }
        call.resolve(JSObject().put("available", available))
    }

    @PluginMethod
    fun listen(call: PluginCall) {
        val lang = call.getString("language") ?: "en-IN"
        val prompt = call.getString("prompt") ?: "Speak to Jarvis..."

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang)
            putExtra(RecognizerIntent.EXTRA_ONLY_RETURN_LANGUAGE_PREFERENCE, false)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 600L)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1500L)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1200L)
            putExtra(RecognizerIntent.EXTRA_PROMPT, prompt)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        }

        val canHandle = try {
            intent.resolveActivity(context.packageManager) != null
        } catch (_: Exception) {
            false
        }
        if (!canHandle) {
            call.resolve(
                JSObject()
                    .put("text", "")
                    .put("unavailable", true)
                    .put("message", "No voice recognition app found. Type your command below!")
            )
            return
        }

        try {
            startActivityForResult(call, intent, "onSpeechResult")
        } catch (e: Exception) {
            call.resolve(
                JSObject()
                    .put("text", "")
                    .put("error", e.message ?: "Could not launch voice input.")
            )
        }
    }

    @ActivityCallback
    private fun onSpeechResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        if (result.resultCode != Activity.RESULT_OK || result.data == null) {
            call.resolve(JSObject().put("text", "").put("cancelled", true))
            return
        }
        val matches = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
        val text = matches?.firstOrNull()?.trim().orEmpty()
        call.resolve(JSObject().put("text", text).put("cancelled", text.isEmpty()))
    }

    @PluginMethod
    fun speak(call: PluginCall) {
        val text = call.getString("text")?.trim().orEmpty()
        val lang = call.getString("language") ?: "en-IN"
        if (text.isEmpty()) {
            call.resolve(JSObject().put("spoken", false))
            return
        }

        ensureTts { engine ->
            if (engine == null) {
                call.resolve(JSObject().put("spoken", false))
                return@ensureTts
            }
            val resolved = AtomicBoolean(false)
            fun finish(ok: Boolean) {
                if (resolved.compareAndSet(false, true)) {
                    call.resolve(JSObject().put("spoken", ok))
                }
            }
            try {
                val parts = lang.split("-", "_")
                val requested = if (parts.size >= 2) Locale(parts[0], parts[1]) else Locale(parts[0])
                val candidates = listOf(requested, Locale("hi", "IN"), Locale("en", "IN"), Locale.US)
                var chosen: Locale? = null
                for (loc in candidates) {
                    val code = engine.isLanguageAvailable(loc)
                    if (code >= TextToSpeech.LANG_AVAILABLE) {
                        engine.language = loc
                        chosen = loc
                        break
                    }
                }
                if (chosen == null) {
                    engine.language = Locale.getDefault()
                }
                engine.setSpeechRate(1.03f)
                val utteranceId = UUID.randomUUID().toString()
                engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(id: String?) {}
                    override fun onDone(id: String?) {
                        if (id == utteranceId) finish(true)
                    }
                    @Deprecated("Deprecated in Java")
                    override fun onError(id: String?) {
                        if (id == utteranceId) finish(false)
                    }
                    override fun onError(id: String?, errorCode: Int) {
                        if (id == utteranceId) finish(false)
                    }
                })
                val res = engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId)
                if (res != TextToSpeech.SUCCESS) {
                    finish(false)
                }
            } catch (_: Exception) {
                finish(false)
            }
        }
    }

    @PluginMethod
    fun stopSpeaking(call: PluginCall) {
        try {
            tts?.stop()
        } catch (_: Exception) {
            // ignore
        }
        call.resolve(JSObject().put("ok", true))
    }

    override fun handleOnDestroy() {
        try {
            tts?.stop()
            tts?.shutdown()
        } catch (_: Exception) {
            // ignore
        }
        tts = null
        ttsReady = false
        super.handleOnDestroy()
    }
}
