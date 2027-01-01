package com.lifeos.app

import android.content.pm.PackageManager
import android.os.Build
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "BiometricUnlock")
class BiometricUnlockPlugin : Plugin() {

    private fun allowedAuthenticators(): Int =
        BiometricManager.Authenticators.BIOMETRIC_STRONG or
            BiometricManager.Authenticators.BIOMETRIC_WEAK

    private fun detectLabel(): Pair<String, Map<String, Boolean>> {
        val pm = context.packageManager
        val hasFingerprint = pm.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT)
        val hasFace = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            pm.hasSystemFeature(PackageManager.FEATURE_FACE)
        } else {
            false
        }
        val label = when {
            hasFingerprint && hasFace -> "Fingerprint & Face Unlock"
            hasFace -> "Face Unlock"
            else -> "Fingerprint / Biometric"
        }
        return label to mapOf("hasFingerprint" to hasFingerprint, "hasFace" to hasFace)
    }

    @PluginMethod
    fun checkSupport(call: PluginCall) {
        val manager = BiometricManager.from(context)
        val status = manager.canAuthenticate(allowedAuthenticators())
        val available = status == BiometricManager.BIOMETRIC_SUCCESS
        val (label, caps) = detectLabel()
        val ret = JSObject().apply {
            put("available", available)
            put("mode", "android_biometric")
            put("label", label)
            put("hasFingerprint", caps["hasFingerprint"] == true)
            put("hasFace", caps["hasFace"] == true)
            put("statusCode", status)
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun authenticate(call: PluginCall) {
        val hostActivity = activity as? FragmentActivity
        if (hostActivity == null) {
            call.reject("Biometric prompt requires an active Android screen.")
            return
        }

        val title = call.getString("title") ?: "Unlock LifeOS"
        val subtitle = call.getString("subtitle") ?: "Use your Face or Fingerprint to continue"
        val negativeText = call.getString("negativeButtonText") ?: "Use PIN"

        hostActivity.runOnUiThread {
            try {
                val executor = ContextCompat.getMainExecutor(hostActivity)
                val callback = object : BiometricPrompt.AuthenticationCallback() {
                    override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                        super.onAuthenticationSucceeded(result)
                        call.resolve(JSObject().put("authenticated", true))
                    }

                    override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                        super.onAuthenticationError(errorCode, errString)
                        val ret = JSObject().apply {
                            put("authenticated", false)
                            put("cancelled", errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON ||
                                errorCode == BiometricPrompt.ERROR_USER_CANCELED)
                            put("errorCode", errorCode)
                            put("message", errString.toString())
                        }
                        call.resolve(ret)
                    }

                    override fun onAuthenticationFailed() {
                        super.onAuthenticationFailed()
                        // Prompt remains open for retry; do not resolve early
                    }
                }

                val prompt = BiometricPrompt(hostActivity, executor, callback)
                val promptInfo = BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title)
                    .setSubtitle(subtitle)
                    .setNegativeButtonText(negativeText)
                    .setAllowedAuthenticators(allowedAuthenticators())
                    // Instant unlock with Face Unlock (no second "Confirm" tap required!)
                    .setConfirmationRequired(false)
                    .build()

                prompt.authenticate(promptInfo)
            } catch (e: Exception) {
                call.resolve(
                    JSObject().apply {
                        put("authenticated", false)
                        put("message", e.message ?: "Biometric authentication failed.")
                    }
                )
            }
        }
    }
}
