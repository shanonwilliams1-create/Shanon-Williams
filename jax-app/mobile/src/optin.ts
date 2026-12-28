// Turning on an optional data type: explain what it collects, ask for the
// Android permissions it needs, then switch it on. Used by the Live view and
// by the Record buttons on the home screen.
import { Alert, PermissionsAndroid, Platform } from 'react-native';
import { requestRecordingPermissionsAsync } from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { DATA_TYPES, isOn, setOn, type DataType, isHeld } from './prefs';
import { requestSensorPermissions } from './sensors';
import { openWearableSettings, requestWearablePermissions } from './wearable';

// What each optional type collects, shown before it's turned on.
export const CONSENT: Partial<Record<DataType, string>> = {
  sensors:
    Platform.OS === 'ios'
      ? 'Jax will record your location and how much your phone is moving from time to time, when iPhone allows it.'
      : 'Jax will record your location, your step count and how much your phone is moving, about every 15 minutes, in the background.',
  microphone: 'You can make sound recordings in Jax. Jax only records when you tap Start. AI removes other people\'s voices and any child before anything is used.',
  camera: 'You can take photos and short videos in Jax. Jax only uses the camera when you tap a button. AI removes anything with a child in it before it is used.',
  wearable: 'Jax will read heart rate, steps and sleep from your watch or fitness band through Health Connect. Connecting a wearable makes your data more complete and increases your payout.',
  car: 'Jax may collect driving data while my phone is hooked up to my car. I will be asked before my route data is sold.\n\nEach drive records: start and stop time, distance, speed, hard braking and turning, the route, and the car\'s name. Recording starts when your phone connects to your car by Bluetooth and stops when it disconnects. Jax never asks questions while you drive.',
  groups: 'When you are near other people who use Jax, that time is tagged as a group session with a shared group number. Group data is sold like normal data. If it includes a sensitive topic, everyone in the group must say yes before it is sold, and one no stops it. This uses your location, so Sensors must be on.',
  gallery: 'You can share photos and videos from your gallery. You pick each one yourself from your phone\'s photo picker — Jax never opens your gallery on its own. Before anything is used, Jax takes the location out of the file (it keeps where it was taken locked, and never sells location alone) and deletes any photo or video with a child, more than one person, nudity, or an ID or document in it.',
  sleep_sounds: 'When you start it at night, Jax records sounds while you sleep, such as talking, snoring or night terrors. Quiet stretches are deleted on your phone. Only use it where everyone in the room has agreed.',
};

// Asks Android for whatever the type needs. False = the person said no.
export async function grantFor(t: DataType): Promise<boolean> {
  switch (t) {
    case 'sensors':
      return requestSensorPermissions();
    case 'microphone':
    case 'sleep_sounds':
      return (await requestRecordingPermissionsAsync()).granted;
    case 'camera':
      return (await ImagePicker.requestCameraPermissionsAsync()).granted;
    case 'gallery':
      // Android 13+ uses the no-permission system photo picker, so turning the
      // type on always succeeds; the picker itself is where the person chooses.
      await ImagePicker.requestMediaLibraryPermissionsAsync();
      return true;
    case 'car': {
      if (!(await requestSensorPermissions())) return false; // location, including "Allow all the time"
      const bt = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
      if (bt !== PermissionsAndroid.RESULTS.GRANTED) {
        Alert.alert('Nearby devices needed', 'Jax needs the Nearby devices permission to know when your phone connects to your car.');
        return false;
      }
      return true;
    }
    case 'groups':
      if (!(await isOn('sensors'))) {
        Alert.alert('Turn on Sensors first', 'Group sessions use your location to find other Jax users nearby. Turn on Sensors, then try again.');
        return false;
      }
      return true;
    case 'wearable': {
      const st = await requestWearablePermissions();
      if (st === 'not_installed' || st === 'needs_update') {
        Alert.alert(
          'Health Connect needed',
          st === 'not_installed'
            ? 'Install Health Connect from the Play Store, connect your watch or band app to it, then try again.'
            : 'Update Health Connect from the Play Store, then try again.'
        );
        return false;
      }
      if (st === 'no_permission') {
        Alert.alert('Permission needed', 'Allow Brantvale Jax to read heart rate, steps and sleep in Health Connect.', [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open Health Connect', onPress: openWearableSettings },
        ]);
        return false;
      }
      return true;
    }
    default:
      return true;
  }
}

// Shows the consent text; on "I agree" asks for permissions and turns the type on.
// Resolves true only if it ended up on.
export function enableWithConsent(t: DataType): Promise<boolean> {
  const name = DATA_TYPES.find((d) => d.type === t)?.name ?? t;
  const consent = CONSENT[t];
  return new Promise((resolve) => {
    const agree = async () => {
      if (await grantFor(t)) {
        await setOn(t, true);
        resolve(true);
      } else if (t !== 'wearable') { // Wearable already showed its own, clearer message
        Alert.alert(
          'Permission not given',
          `${name} needs that permission. If you said no before, open your phone's ${Platform.OS === 'ios' ? 'Settings > Brantvale Jax' : 'Settings > Apps > Brantvale Jax > Permissions'} and allow it there.`
        );
        resolve(false);
      }
    };
    if (!consent) return void agree();
    Alert.alert(`Turn on ${name}?`, `${consent}\n\nThis is only for this device. You can turn it off at any time.`, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: 'I agree', onPress: () => void agree() },
    ]);
  });
}

// Opens a recording screen, turning the type on first (with consent) if needed.
export async function ensureOn(t: DataType): Promise<boolean> {
  if (await isHeld()) {
    Alert.alert('Jax is paused', 'Nothing is recorded while Jax is paused or stopped. Tap Resume on the first screen to start again.');
    return false;
  }
  return (await isOn(t)) || enableWithConsent(t);
}
