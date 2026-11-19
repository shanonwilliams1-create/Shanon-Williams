package expo.modules.usagestats

import android.content.Context
import java.io.File

// Small shared state for car trips: the on/off switch, which car is connected,
// whether the car is moving, and finished trip files waiting to be uploaded.
object TripStore {
  private const val PREFS = "bvjax_car"

  private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun isEnabled(c: Context) = prefs(c).getBoolean("enabled", false)
  fun setEnabled(c: Context, on: Boolean) = prefs(c).edit().putBoolean("enabled", on).apply()

  fun activeCar(c: Context): String? = prefs(c).getString("active_car", null)
  fun setActiveCar(c: Context, address: String?) = prefs(c).edit().putString("active_car", address).apply()

  // "Moving" = a GPS speed over walking pace within the last 60 seconds.
  fun markMoving(c: Context) = prefs(c).edit().putLong("moving_until", System.currentTimeMillis() + 60_000).apply()
  fun isMoving(c: Context) = prefs(c).getLong("moving_until", 0) > System.currentTimeMillis()

  fun dir(c: Context): File = File(c.filesDir, "jax-trips").apply { mkdirs() }
  fun finishedTrips(c: Context): List<File> =
    dir(c).listFiles { f -> f.name.endsWith(".json") && !f.name.startsWith("current") }?.sortedBy { it.name } ?: emptyList()
}
