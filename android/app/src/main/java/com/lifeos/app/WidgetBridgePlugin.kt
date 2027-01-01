package com.lifeos.app

import android.content.Context
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "LifeOsWidget")
class WidgetBridgePlugin : Plugin() {

    @PluginMethod
    fun updateSummary(call: PluginCall) {
        val prefs = context.getSharedPreferences(LifeOsWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE)
        val editor = prefs.edit()
        call.getInt("pct")?.let { editor.putInt("pct", it) }
        call.getInt("openTasks")?.let { editor.putInt("openTasks", it) }
        call.getInt("habitsDone")?.let { editor.putInt("habitsDone", it) }
        call.getInt("habitsTotal")?.let { editor.putInt("habitsTotal", it) }
        call.getInt("waterMl")?.let { incoming ->
            val pending = prefs.getInt("pendingWaterMl", 0)
            editor.putInt("waterMl", incoming + pending)
        }
        editor.apply()
        LifeOsWidgetProvider.updateAllWidgets(context)
        call.resolve(JSObject().put("ok", true))
    }

    @PluginMethod
    fun consumePendingWater(call: PluginCall) {
        val prefs = context.getSharedPreferences(LifeOsWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE)
        val pending = prefs.getInt("pendingWaterMl", 0)
        if (pending > 0) {
            prefs.edit().putInt("pendingWaterMl", 0).apply()
        }
        call.resolve(JSObject().put("pendingMl", pending))
    }
}
