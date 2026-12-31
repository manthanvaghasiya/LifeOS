package com.lifeos.app

import android.content.ComponentName
import android.content.Intent
import android.provider.Settings
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

@CapacitorPlugin(name = "UpiDrafts")
class UpiDraftsPlugin : Plugin() {

    private fun isListenerEnabled(): Boolean {
        val flat = Settings.Secure.getString(
            context.contentResolver,
            "enabled_notification_listeners"
        ) ?: return false
        val target = ComponentName(context, PaymentNotificationListenerService::class.java)
            .flattenToString()
        return flat.split(":").any { it.equals(target, ignoreCase = true) }
    }

    @PluginMethod
    fun checkPermission(call: PluginCall) {
        val ret = JSObject().apply {
            put("granted", isListenerEnabled())
            put("available", true)
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun openPermissionSettings(call: PluginCall) {
        try {
            val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            call.resolve(JSObject().put("opened", true))
        } catch (e: Exception) {
            call.reject("Could not open notification access settings: ${e.message}")
        }
    }

    @PluginMethod
    fun getDrafts(call: PluginCall) {
        val raw = PaymentNotificationListenerService.loadDrafts(context)
        val arr = JSArray()
        for (i in 0 until raw.length()) {
            arr.put(raw.get(i))
        }
        call.resolve(JSObject().put("drafts", arr))
    }

    @PluginMethod
    fun dismissDraft(call: PluginCall) {
        val id = call.getString("id") ?: run {
            call.resolve(JSObject().put("ok", false))
            return
        }
        val raw = PaymentNotificationListenerService.loadDrafts(context)
        val next = JSONArray()
        for (i in 0 until raw.length()) {
            val item = raw.optJSONObject(i) ?: continue
            if (item.optString("id") != id) next.put(item)
        }
        PaymentNotificationListenerService.saveDrafts(context, next)
        call.resolve(JSObject().put("ok", true))
    }

    @PluginMethod
    fun clearDrafts(call: PluginCall) {
        PaymentNotificationListenerService.saveDrafts(context, JSONArray())
        call.resolve(JSObject().put("ok", true))
    }

    @PluginMethod
    fun addTestDraft(call: PluginCall) {
        val sample = JSONObject().apply {
            put("id", UUID.randomUUID().toString())
            put("title", "Chai Corner")
            put("amount", 40.0)
            put("type", "expense")
            put("bankAccountName", "ICICI")
            put("paymentMode", "Bank")
            put("sourceApp", "test")
            put("rawText", "Paid Rs.40 to Chai Corner via ICICI UPI (Test Draft)")
            put("timestamp", System.currentTimeMillis())
        }
        PaymentNotificationListenerService.prependDraft(context, sample)
        call.resolve(JSObject().put("ok", true))
    }
}
