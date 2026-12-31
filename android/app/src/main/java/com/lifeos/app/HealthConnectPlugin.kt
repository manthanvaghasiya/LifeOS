package com.lifeos.app

import android.content.Intent
import android.net.Uri
import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.roundToLong

@CapacitorPlugin(name = "HealthConnect")
class HealthConnectPlugin : Plugin() {

    private val pluginScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var permissionLauncher: ActivityResultLauncher<Set<String>>? = null
    private var pendingPermissionCall: PluginCall? = null

    private val permSteps = HealthPermission.getReadPermission(StepsRecord::class)
    private val permDistance = HealthPermission.getReadPermission(DistanceRecord::class)
    private val permSleep = HealthPermission.getReadPermission(SleepSessionRecord::class)
    private val permExercise = HealthPermission.getReadPermission(ExerciseSessionRecord::class)
    private val permWeight = HealthPermission.getReadPermission(WeightRecord::class)

    private val requiredPermissions: Set<String> by lazy {
        setOf(permSteps, permDistance, permSleep, permExercise, permWeight)
    }

    override fun load() {
        super.load()
        try {
            val act = activity ?: return
            permissionLauncher = act.registerForActivityResult(
                PermissionController.createRequestPermissionResultContract()
            ) { granted ->
                val call = pendingPermissionCall
                pendingPermissionCall = null
                if (call == null) return@registerForActivityResult

                val missing = requiredPermissions - granted
                val result = JSObject()
                result.put("available", true)
                result.put("status", "available")
                result.put("granted", granted.isNotEmpty())
                result.put("allGranted", missing.isEmpty())
                result.put("grantedPermissions", JSArray(granted.toList()))
                result.put("missingPermissions", JSArray(missing.toList()))
                call.resolve(result)
            }
        } catch (_: Exception) {
            permissionLauncher = null
        }
    }

    override fun handleOnDestroy() {
        pluginScope.cancel()
        super.handleOnDestroy()
    }

    private fun sdkStatusInfo(): Pair<Int, String> {
        val sdkStatus = HealthConnectClient.getSdkStatus(context, HEALTH_CONNECT_PACKAGE)
        val label = when (sdkStatus) {
            HealthConnectClient.SDK_AVAILABLE -> "available"
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update_required"
            else -> "unavailable"
        }
        return sdkStatus to label
    }

    @PluginMethod
    fun checkAvailability(call: PluginCall) {
        val (sdkStatus, statusLabel) = sdkStatusInfo()
        val result = JSObject()
        result.put("status", statusLabel)
        result.put("available", sdkStatus == HealthConnectClient.SDK_AVAILABLE)

        if (sdkStatus != HealthConnectClient.SDK_AVAILABLE) {
            result.put("granted", false)
            result.put("allGranted", false)
            result.put("grantedPermissions", JSArray())
            result.put("missingPermissions", JSArray(requiredPermissions.toList()))
            call.resolve(result)
            return
        }

        pluginScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val granted = client.permissionController.getGrantedPermissions()
                val relevantGranted = granted.intersect(requiredPermissions)
                val missing = requiredPermissions - granted
                result.put("granted", relevantGranted.isNotEmpty())
                result.put("allGranted", missing.isEmpty())
                result.put("grantedPermissions", JSArray(relevantGranted.toList()))
                result.put("missingPermissions", JSArray(missing.toList()))
                call.resolve(result)
            } catch (e: Exception) {
                call.reject("Failed to check Health Connect permissions: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    override fun requestPermissions(call: PluginCall) {
        val (sdkStatus, statusLabel) = sdkStatusInfo()
        if (sdkStatus == HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
            openPlayStoreForHealthConnect()
            val result = JSObject()
            result.put("available", false)
            result.put("status", "update_required")
            result.put("granted", false)
            result.put("allGranted", false)
            call.resolve(result)
            return
        }

        if (sdkStatus != HealthConnectClient.SDK_AVAILABLE) {
            val result = JSObject()
            result.put("available", false)
            result.put("status", statusLabel)
            result.put("granted", false)
            result.put("allGranted", false)
            call.resolve(result)
            return
        }

        pluginScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val granted = client.permissionController.getGrantedPermissions()
                val missing = requiredPermissions - granted
                if (missing.isEmpty()) {
                    val result = JSObject()
                    result.put("available", true)
                    result.put("status", "available")
                    result.put("granted", true)
                    result.put("allGranted", true)
                    result.put("grantedPermissions", JSArray(requiredPermissions.toList()))
                    result.put("missingPermissions", JSArray())
                    call.resolve(result)
                    return@launch
                }

                val launcher = permissionLauncher
                val act = activity
                if (launcher == null || act == null) {
                    call.reject("Health Connect permission launcher unavailable")
                    return@launch
                }

                act.runOnUiThread {
                    if (pendingPermissionCall != null) {
                        pendingPermissionCall?.reject("Permission request superseded")
                    }
                    pendingPermissionCall = call
                    try {
                        launcher.launch(requiredPermissions)
                    } catch (e: Exception) {
                        pendingPermissionCall = null
                        call.reject("Could not launch Health Connect permissions: ${e.message}", e)
                    }
                }
            } catch (e: Exception) {
                call.reject("Failed to request Health Connect permissions: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun getTodaySummary(call: PluginCall) {
        val (sdkStatus, statusLabel) = sdkStatusInfo()
        if (sdkStatus != HealthConnectClient.SDK_AVAILABLE) {
            call.reject("Health Connect is $statusLabel")
            return
        }

        pluginScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val granted = client.permissionController.getGrantedPermissions()
                if (granted.intersect(requiredPermissions).isEmpty()) {
                    call.reject("Health Connect permissions not granted")
                    return@launch
                }

                val istZone = ZoneId.of("Asia/Kolkata")
                val now = Instant.now()
                val todayDate = LocalDate.now(istZone)
                val todayStart = todayDate.atStartOfDay(istZone).toInstant()
                val sleepStart = todayDate.minusDays(1).atTime(18, 0).atZone(istZone).toInstant()
                val dayRange = TimeRangeFilter.between(todayStart, now)
                val sleepRange = TimeRangeFilter.between(sleepStart, now)

                val result = JSObject()
                result.put("source", "health_connect")
                result.put("dateKey", todayDate.toString())
                result.put("syncedAt", now.toString())
                result.put("grantedCount", granted.intersect(requiredPermissions).size)

                // Deduplicated Steps (Google Fit + Google Health + phone sensors)
                if (permSteps in granted) {
                    try {
                        val agg = client.aggregate(
                            AggregateRequest(
                                metrics = setOf(StepsRecord.COUNT_TOTAL),
                                timeRangeFilter = dayRange
                            )
                        )
                        val steps = agg[StepsRecord.COUNT_TOTAL] ?: 0L
                        result.put("steps", steps)
                    } catch (_: Exception) {
                        result.put("steps", 0)
                    }
                }

                // Deduplicated Distance (meters -> km)
                if (permDistance in granted) {
                    try {
                        val agg = client.aggregate(
                            AggregateRequest(
                                metrics = setOf(DistanceRecord.DISTANCE_TOTAL),
                                timeRangeFilter = dayRange
                            )
                        )
                        val meters = agg[DistanceRecord.DISTANCE_TOTAL]?.inMeters ?: 0.0
                        val km = ((meters / 1000.0) * 100.0).roundToLong() / 100.0
                        result.put("distanceKm", km)
                    } catch (_: Exception) {
                        // Omit if unavailable
                    }
                }

                // Deduplicated Sleep duration (yesterday 6 PM IST -> now)
                if (permSleep in granted) {
                    try {
                        val agg = client.aggregate(
                            AggregateRequest(
                                metrics = setOf(SleepSessionRecord.SLEEP_DURATION_TOTAL),
                                timeRangeFilter = sleepRange
                            )
                        )
                        val seconds = agg[SleepSessionRecord.SLEEP_DURATION_TOTAL]?.seconds ?: 0L
                        if (seconds > 0) {
                            val hours = ((seconds / 3600.0) * 10.0).roundToLong() / 10.0
                            result.put("sleepHours", hours)
                        }
                    } catch (_: Exception) {
                        // Omit if unavailable
                    }
                }

                // Deduplicated Exercise/Workout duration (today IST)
                if (permExercise in granted) {
                    try {
                        val agg = client.aggregate(
                            AggregateRequest(
                                metrics = setOf(ExerciseSessionRecord.EXERCISE_DURATION_TOTAL),
                                timeRangeFilter = dayRange
                            )
                        )
                        val seconds = agg[ExerciseSessionRecord.EXERCISE_DURATION_TOTAL]?.seconds ?: 0L
                        if (seconds > 0) {
                            result.put("workoutMinutes", (seconds / 60L).toInt())
                        }
                    } catch (_: Exception) {
                        // Omit if unavailable
                    }
                }

                // Latest Weight reading from the last 30 days
                if (permWeight in granted) {
                    try {
                        val thirtyDaysAgo = todayDate.minusDays(30).atStartOfDay(istZone).toInstant()
                        val weights = client.readRecords(
                            ReadRecordsRequest(
                                recordType = WeightRecord::class,
                                timeRangeFilter = TimeRangeFilter.between(thirtyDaysAgo, now),
                                ascendingOrder = false,
                                pageSize = 1
                            )
                        )
                        val latestKg = weights.records.firstOrNull()?.weight?.inKilograms
                        if (latestKg != null && latestKg > 20.0) {
                            result.put("weightKg", (latestKg * 10.0).roundToLong() / 10.0)
                        }
                    } catch (_: Exception) {
                        // Omit if unavailable
                    }
                }

                call.resolve(result)
            } catch (e: Exception) {
                call.reject("Failed to read Health Connect summary: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun openSettings(call: PluginCall) {
        val act = activity
        if (act == null) {
            call.reject("Activity unavailable")
            return
        }
        act.runOnUiThread {
            try {
                val intent = Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
                act.startActivity(intent)
                call.resolve(JSObject().put("opened", true))
            } catch (_: Exception) {
                openPlayStoreForHealthConnect()
                call.resolve(JSObject().put("opened", true))
            }
        }
    }

    private fun openPlayStoreForHealthConnect() {
        val act = activity ?: return
        act.runOnUiThread {
            try {
                val marketIntent = Intent(
                    Intent.ACTION_VIEW,
                    Uri.parse("market://details?id=$HEALTH_CONNECT_PACKAGE&url=healthconnect%3A%2F%2Fonboarding")
                )
                marketIntent.setPackage("com.android.vending")
                act.startActivity(marketIntent)
            } catch (_: Exception) {
                try {
                    act.startActivity(
                        Intent(
                            Intent.ACTION_VIEW,
                            Uri.parse("https://play.google.com/store/apps/details?id=$HEALTH_CONNECT_PACKAGE")
                        )
                    )
                } catch (_: Exception) {
                    // Ignore if no browser/store available
                }
            }
        }
    }

    companion object {
        private const val HEALTH_CONNECT_PACKAGE = "com.google.android.apps.healthdata"
    }
}
