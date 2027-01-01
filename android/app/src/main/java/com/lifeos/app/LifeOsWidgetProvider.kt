package com.lifeos.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import java.util.Locale

class LifeOsWidgetProvider : AppWidgetProvider() {

    companion object {
        const val PREFS_NAME = "lifeos_widget_prefs"
        const val ACTION_ADD_WATER = "com.lifeos.app.WIDGET_ADD_WATER"

        fun updateAllWidgets(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, LifeOsWidgetProvider::class.java))
            if (ids.isEmpty()) return
            for (id in ids) {
                renderWidget(context, manager, id)
            }
        }

        private fun makeActivityIntent(context: Context, reqCode: Int, action: String?): PendingIntent {
            val intent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
                if (!action.isNullOrBlank()) {
                    putExtra("lifeos_action", action)
                }
            }
            return PendingIntent.getActivity(
                context,
                reqCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        private fun renderWidget(context: Context, manager: AppWidgetManager, widgetId: Int) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val pct = prefs.getInt("pct", 0)
            val openTasks = prefs.getInt("openTasks", 0)
            val habitsDone = prefs.getInt("habitsDone", 0)
            val habitsTotal = prefs.getInt("habitsTotal", 0)
            val waterMl = prefs.getInt("waterMl", 0)
            val waterLiters = String.format(Locale.US, "%.1fL", waterMl / 1000.0)

            val views = RemoteViews(context.packageName, R.layout.lifeos_widget).apply {
                setTextViewText(R.id.widget_pct, "$pct% done")
                setTextViewText(R.id.widget_tasks_val, "$openTasks")
                setTextViewText(R.id.widget_habits_val, "$habitsDone/$habitsTotal")
                setTextViewText(R.id.widget_water_val, waterLiters)

                // Open app on root or stat tile tap
                setOnClickPendingIntent(R.id.widget_root, makeActivityIntent(context, 10, null))
                setOnClickPendingIntent(R.id.widget_btn_jarvis, makeActivityIntent(context, 11, "jarvis"))
                setOnClickPendingIntent(R.id.widget_btn_add, makeActivityIntent(context, 12, "expense"))

                // 1-tap +250ml Water directly from Home Screen!
                val waterIntent = Intent(context, LifeOsWidgetProvider::class.java).apply {
                    action = ACTION_ADD_WATER
                }
                val waterPi = PendingIntent.getBroadcast(
                    context,
                    13,
                    waterIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                setOnClickPendingIntent(R.id.widget_btn_water, waterPi)
            }
            manager.updateAppWidget(widgetId, views)
        }
    }

    override fun onUpdate(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
        for (id in appWidgetIds) {
            renderWidget(context, manager, id)
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_ADD_WATER) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val nextWater = prefs.getInt("waterMl", 0) + 250
            val nextPending = prefs.getInt("pendingWaterMl", 0) + 250
            prefs.edit()
                .putInt("waterMl", nextWater)
                .putInt("pendingWaterMl", nextPending)
                .apply()
            updateAllWidgets(context)
        }
    }
}
