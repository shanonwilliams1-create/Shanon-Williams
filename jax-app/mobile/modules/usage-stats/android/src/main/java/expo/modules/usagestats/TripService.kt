package expo.modules.usagestats

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.IBinder
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.security.MessageDigest
import kotlin.math.PI
import kotlin.math.abs

// Records one drive while the phone is connected to a car: GPS route, distance,
// speed, hard braking and hard turns, time of day, and the car's Bluetooth
// name. Shows an Android "Recording a drive" notification while it runs. The
// finished trip is saved to a file; the app uploads it on its next sync.
class TripService : Service(), LocationListener {
  companion object {
    private const val CHANNEL = "jax_driving"
    private const val NOTIFICATION_ID = 7341
    private const val HARD_BRAKE_MPS2 = 3.0   // slowing faster than ~0.3 g
    private const val HARD_TURN_MPS2 = 3.0    // sideways force over ~0.3 g
    private const val MOVING_MPS = 2.5        // faster than walking pace

    fun start(c: Context, address: String, name: String, via: String) {
      val i = Intent(c, TripService::class.java).putExtra("address", address).putExtra("name", name).putExtra("via", via)
      try {
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i) else c.startService(i)
      } catch (e: Exception) {
        // Android refused to start it (e.g. location permission missing): no trip.
      }
    }

    fun stop(c: Context) {
      c.stopService(Intent(c, TripService::class.java))
    }
  }

  private var lm: LocationManager? = null
  private var tripId = ""
  private var startedAt = 0L
  private var carName = ""
  private var carHash = ""
  private var via = ""
  private val route = JSONArray()
  private var last: Location? = null
  private var distanceM = 0.0
  private var maxSpeed = 0.0
  private var speedSum = 0.0
  private var speedCount = 0
  private var hardBrakes = 0
  private var hardTurns = 0
  private var sinceFlush = 0

  override fun onBind(intent: Intent?): IBinder? = null

  @SuppressLint("MissingPermission")
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    startAsForeground()
    if (tripId.isNotEmpty()) return START_NOT_STICKY // already recording
    val address = intent?.getStringExtra("address") ?: ""
    carName = intent?.getStringExtra("name") ?: ""
    via = intent?.getStringExtra("via") ?: ""
    // The car's Bluetooth address identifies it; store only a one-way hash.
    carHash = MessageDigest.getInstance("SHA-256").digest(address.toByteArray()).joinToString("") { "%02x".format(it) }.take(16)
    startedAt = System.currentTimeMillis()
    tripId = "trip-$startedAt"
    TripStore.setActiveCar(this, address)
    finishLeftover()
    lm = getSystemService(Context.LOCATION_SERVICE) as LocationManager
    try {
      lm?.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 0f, this, Looper.getMainLooper())
    } catch (e: SecurityException) {
      stopSelf()
    }
    return START_NOT_STICKY
  }

  private fun startAsForeground() {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= 26) {
      nm.createNotificationChannel(NotificationChannel(CHANNEL, "Driving", NotificationManager.IMPORTANCE_LOW))
    }
    val n: Notification =
      (if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CHANNEL) else @Suppress("DEPRECATION") Notification.Builder(this))
        .setContentTitle("Brantvale Jax")
        .setContentText("Recording a drive. Turn off Car data in Jax to stop.")
        .setSmallIcon(applicationInfo.icon)
        .setOngoing(true)
        .build()
    if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
    else startForeground(NOTIFICATION_ID, n)
  }

  override fun onLocationChanged(loc: Location) {
    val speed = if (loc.hasSpeed()) loc.speed.toDouble() else 0.0
    val prev = last
    if (prev != null) {
      distanceM += prev.distanceTo(loc)
      val dt = (loc.time - prev.time) / 1000.0
      if (dt in 0.5..3.0) {
        val prevSpeed = if (prev.hasSpeed()) prev.speed.toDouble() else 0.0
        if ((prevSpeed - speed) / dt >= HARD_BRAKE_MPS2) hardBrakes++
        if (loc.hasBearing() && prev.hasBearing() && speed > 5.0) {
          var dBearing = abs(loc.bearing - prev.bearing).toDouble()
          if (dBearing > 180) dBearing = 360 - dBearing
          val yawRate = dBearing * PI / 180.0 / dt // radians per second
          if (speed * yawRate >= HARD_TURN_MPS2) hardTurns++
        }
      }
    }
    if (speed > MOVING_MPS) TripStore.markMoving(this)
    maxSpeed = maxOf(maxSpeed, speed)
    speedSum += speed
    speedCount++
    route.put(JSONArray().put(loc.time).put(loc.latitude).put(loc.longitude).put(speed).put(if (loc.hasBearing()) loc.bearing.toDouble() else JSONObject.NULL))
    last = loc
    if (++sinceFlush >= 30) {
      sinceFlush = 0
      write(File(TripStore.dir(this), "current.json"), System.currentTimeMillis())
    }
  }

  override fun onDestroy() {
    try { lm?.removeUpdates(this) } catch (e: Exception) {}
    TripStore.setActiveCar(this, null)
    if (tripId.isNotEmpty() && route.length() > 0) write(File(TripStore.dir(this), "$tripId.json"), System.currentTimeMillis())
    File(TripStore.dir(this), "current.json").delete()
    super.onDestroy()
  }

  // A trip cut short (phone restarted, app killed) is kept as a finished trip.
  private fun finishLeftover() {
    val f = File(TripStore.dir(this), "current.json")
    if (f.exists()) f.renameTo(File(TripStore.dir(this), "trip-leftover-${f.lastModified()}.json"))
  }

  private fun write(f: File, endedAt: Long) {
    val json = JSONObject()
      .put("id", tripId)
      .put("startedAt", startedAt)
      .put("endedAt", endedAt)
      .put("distanceM", distanceM)
      .put("maxSpeedMps", maxSpeed)
      .put("avgSpeedMps", if (speedCount > 0) speedSum / speedCount else 0.0)
      .put("hardBrakes", hardBrakes)
      .put("hardTurns", hardTurns)
      .put("car", JSONObject().put("name", carName).put("id", carHash).put("type", via))
      .put("route", route)
    f.writeText(json.toString())
  }
}
