package com.lifeos.app

import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.util.Base64
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.ByteArrayOutputStream

@CapacitorPlugin(name = "LifeOsShare")
class ShareBridgePlugin : Plugin() {

    companion object {
        @Volatile
        private var pendingShare: JSObject? = null
        @Volatile
        private var instance: ShareBridgePlugin? = null
        @Volatile
        private var pendingAction: String? = null

        fun handleIntent(hostActivity: android.app.Activity, intent: Intent?) {
            if (intent == null) return

            // Handle deep-link action from Home Screen Widget (jarvis / expense)
            val widgetAction = intent.getStringExtra("lifeos_action")
            if (!widgetAction.isNullOrBlank()) {
                pendingAction = widgetAction
                intent.removeExtra("lifeos_action")
                instance?.notifyListeners("widgetAction", JSObject().put("action", widgetAction), true)
            }

            if (intent.action != Intent.ACTION_SEND) return
            val mime = intent.type ?: return

            if (mime.startsWith("text/")) {
                val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT)
                    ?: intent.getStringExtra(Intent.EXTRA_SUBJECT)
                    ?: return
                if (sharedText.isBlank()) return
                val payload = JSObject().apply {
                    put("kind", "text")
                    put("mimeType", mime)
                    put("text", sharedText.trim().take(4000))
                }
                pendingShare = payload
                intent.action = Intent.ACTION_MAIN
                instance?.notifyListeners("shareReceived", payload, true)
                return
            }

            if (mime.startsWith("image/") || mime == "application/pdf") {
                val uri: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableExtra(Intent.EXTRA_STREAM)
                }
                if (uri == null) return

                Thread {
                    try {
                        val payload = readUriPayload(hostActivity, uri, mime)
                        if (payload != null) {
                            pendingShare = payload
                            hostActivity.runOnUiThread {
                                instance?.notifyListeners("shareReceived", payload, true)
                            }
                        }
                    } catch (_: Exception) {
                        // Ignore unreadable stream gracefully
                    }
                }.start()
                intent.action = Intent.ACTION_MAIN
            }
        }

        private fun readUriPayload(activity: android.app.Activity, uri: Uri, mime: String): JSObject? {
            val cr = activity.contentResolver
            if (mime == "application/pdf") {
                val bytes = cr.openInputStream(uri)?.use { it.readBytes() } ?: return null
                if (bytes.size > 3_500_000) return null
                val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
                return JSObject().apply {
                    put("kind", "pdf")
                    put("mimeType", "application/pdf")
                    put("dataBase64", "data:application/pdf;base64,$b64")
                    put("fileName", "shared_receipt.pdf")
                }
            }

            // Compress shared images / payment screenshots to max 1600px JPEG for fast Gemini Vision upload
            val rawBytes = cr.openInputStream(uri)?.use { it.readBytes() } ?: return null
            val bitmap = BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size) ?: return null
            val maxDim = 1600
            val scaled = if (bitmap.width > maxDim || bitmap.height > maxDim) {
                val ratio = minOf(maxDim.toFloat() / bitmap.width, maxDim.toFloat() / bitmap.height)
                Bitmap.createScaledBitmap(
                    bitmap,
                    (bitmap.width * ratio).toInt().coerceAtLeast(1),
                    (bitmap.height * ratio).toInt().coerceAtLeast(1),
                    true
                )
            } else {
                bitmap
            }
            val out = ByteArrayOutputStream()
            scaled.compress(Bitmap.CompressFormat.JPEG, 82, out)
            val b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
            return JSObject().apply {
                put("kind", "image")
                put("mimeType", "image/jpeg")
                put("dataBase64", "data:image/jpeg;base64,$b64")
                put("fileName", "shared_bill.jpg")
            }
        }
    }

    override fun load() {
        super.load()
        instance = this
    }

    @PluginMethod
    fun getPendingShare(call: PluginCall) {
        val ret = JSObject()
        ret.put("share", pendingShare)
        ret.put("action", pendingAction)
        call.resolve(ret)
    }

    @PluginMethod
    fun clearPendingShare(call: PluginCall) {
        pendingShare = null
        pendingAction = null
        call.resolve(JSObject().put("ok", true))
    }
}
