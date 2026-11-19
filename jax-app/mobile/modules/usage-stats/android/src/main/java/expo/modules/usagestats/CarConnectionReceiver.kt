package expo.modules.usagestats

import android.bluetooth.BluetoothClass
import android.bluetooth.BluetoothDevice
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

// Starts a trip when the phone connects to a car over Bluetooth, and ends it
// when that car disconnects. Only runs if the participant turned Car data on
// (TripStore.isEnabled). Android still delivers these two Bluetooth broadcasts
// to apps that aren't running, so trips start without opening Jax.
class CarConnectionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (!TripStore.isEnabled(context)) return
    val device: BluetoothDevice? =
      if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE, BluetoothDevice::class.java)
      else @Suppress("DEPRECATION") intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
    if (device == null) return

    val (isCar, name) = try {
      val cls = device.bluetoothClass?.deviceClass
      val car = cls == BluetoothClass.Device.AUDIO_VIDEO_CAR_AUDIO || cls == BluetoothClass.Device.AUDIO_VIDEO_HANDSFREE
      car to (device.name ?: "")
    } catch (e: SecurityException) {
      // No "Nearby devices" permission: can't tell what this is, so don't start a trip.
      false to ""
    }
    val address = device.address ?: return

    when (intent.action) {
      BluetoothDevice.ACTION_ACL_CONNECTED -> if (isCar) TripService.start(context, address, name, "bluetooth")
      BluetoothDevice.ACTION_ACL_DISCONNECTED -> if (TripStore.activeCar(context) == address) TripService.stop(context)
    }
  }
}
