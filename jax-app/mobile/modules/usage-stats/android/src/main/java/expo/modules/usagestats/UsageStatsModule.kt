package expo.modules.usagestats

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.Process
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.ModuleDefinition

class UsageStatsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("UsageStats")

    // True when the user has enabled "Usage access" for this app.
    Function("hasUsageAccess") {
      hasUsageAccess()
    }

    // Opens the system Usage access settings screen.
    Function("openUsageAccessSettings") {
      val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
    }

    // Car data on/off. While on, connecting to a car by Bluetooth starts a trip.
    Function("setCarEnabled") { on: Boolean ->
      TripStore.setEnabled(context, on)
      if (!on) TripService.stop(context)
    }

    // True while a car is connected and recording.
    Function("isTripActive") { TripStore.activeCar(context) != null }

    // True if the phone has been moving faster than walking pace in the last minute
    // during a drive. Used to hold back pop-up questions while driving.
    Function("isDriving") { TripStore.activeCar(context) != null && TripStore.isMoving(context) }

    // Finished trips waiting to be uploaded, as JSON strings.
    Function("listTrips") { TripStore.finishedTrips(context).map { it.readText() } }

    // Called after the server has a trip.
    Function("deleteTrip") { id: String ->
      TripStore.finishedTrips(context).filter { it.readText().contains("\"id\":\"$id\"") }.forEach { it.delete() }
    }

    // Steps counted by the phone's built-in step sensor since it last restarted,
    // or null if the phone has no step sensor or ACTIVITY_RECOGNITION isn't granted.
    // The caller works out steps between readings from the difference.
    AsyncFunction("getStepCount") { promise: Promise ->
      val sm = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
      val sensor = sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
      if (sensor == null) {
        promise.resolve(null)
        return@AsyncFunction
      }
      var done = false
      val listener = object : SensorEventListener {
        override fun onSensorChanged(event: SensorEvent) {
          if (done) return
          done = true
          sm.unregisterListener(this)
          promise.resolve(event.values[0].toDouble())
        }
        override fun onAccuracyChanged(s: Sensor?, accuracy: Int) {}
      }
      try {
        sm.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_NORMAL)
      } catch (e: SecurityException) {
        promise.resolve(null)
        return@AsyncFunction
      }
      // The step counter reports immediately when registered; give up after 3s.
      android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({
        if (!done) {
          done = true
          sm.unregisterListener(listener)
          promise.resolve(null)
        }
      }, 3000)
    }

    // Returns screen on/off, lock/unlock and app foreground/background events
    // in [startMs, endMs). Requires usage access.
    AsyncFunction("queryEvents") { startMs: Double, endMs: Double ->
      if (!hasUsageAccess()) {
        throw UsageAccessDeniedException()
      }
      val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
      val events = usm.queryEvents(startMs.toLong(), endMs.toLong())
      val out = ArrayList<Map<String, Any?>>()
      val event = UsageEvents.Event()
      while (events.hasNextEvent()) {
        events.getNextEvent(event)
        val type = mapEventType(event.eventType) ?: continue
        val isScreenEvent = type.startsWith("SCREEN_") || type.startsWith("KEYGUARD_")
        out.add(
          mapOf(
            "type" to type,
            "timestamp" to event.timeStamp.toDouble(),
            "packageName" to if (isScreenEvent) null else event.packageName,
            "className" to if (isScreenEvent) null else event.className
          )
        )
      }
      out
    }
  }

  private fun hasUsageAccess(): Boolean {
    val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      appOps.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    } else {
      @Suppress("DEPRECATION")
      appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  // Numeric values from android.app.usage.UsageEvents.Event. Screen and
  // keyguard events exist from API 28 (Android 9) onward.
  private fun mapEventType(type: Int): String? = when (type) {
    1 -> "APP_FOREGROUND"   // ACTIVITY_RESUMED / MOVE_TO_FOREGROUND
    2 -> "APP_BACKGROUND"   // ACTIVITY_PAUSED / MOVE_TO_BACKGROUND
    15 -> "SCREEN_ON"       // SCREEN_INTERACTIVE
    16 -> "SCREEN_OFF"      // SCREEN_NON_INTERACTIVE
    17 -> "KEYGUARD_SHOWN"  // device locked
    18 -> "KEYGUARD_HIDDEN" // device unlocked
    else -> null
  }
}

class UsageAccessDeniedException :
  expo.modules.kotlin.exception.CodedException("Usage access has not been granted")
