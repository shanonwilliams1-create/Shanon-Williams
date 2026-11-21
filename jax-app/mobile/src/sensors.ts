// Sensors (opt-in): location, steps and a short motion reading, taken each
// background run (~15 min) while Sensors is on.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Accelerometer } from 'expo-sensors';
import { PermissionsAndroid } from 'react-native';
import { getStepCount } from '../modules/usage-stats';
import { isHeld, isOn } from './prefs';
import { queueSamples, type Sample } from './samples';

const LAST_STEPS = 'bvjax:lastStepCount';
const sid = (kind: string, at: number) => `${kind}:${at}`;

export async function requestSensorPermissions(): Promise<boolean> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) return false;
  // Background location has its own screen on Android 11+ ("Allow all the time").
  await Location.requestBackgroundPermissionsAsync();
  await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION);
  return true;
}

async function readLocation(now: number): Promise<Sample | null> {
  const perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted) return null;
  const pos =
    (await Location.getLastKnownPositionAsync({ maxAge: 15 * 60 * 1000 })) ??
    (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  if (!pos) return null;
  const { latitude, longitude, accuracy, speed } = pos.coords;
  return { id: sid('location', pos.timestamp), kind: 'location', at: pos.timestamp || now, data: { latitude, longitude, accuracy, speed } };
}

// Steps since the last reading, from the phone's step counter.
async function readSteps(now: number): Promise<Sample | null> {
  const total = await getStepCount();
  if (total == null) return null;
  const prev = Number((await AsyncStorage.getItem(LAST_STEPS)) ?? NaN);
  await AsyncStorage.setItem(LAST_STEPS, String(total));
  if (!Number.isFinite(prev)) return null; // first reading: nothing to compare yet
  // The counter resets when the phone restarts; then the new total is the steps since.
  const steps = total >= prev ? total - prev : total;
  return { id: sid('steps', now), kind: 'steps', at: now, data: { steps } };
}

// A 3-second accelerometer reading, summarised: how much the phone is moving.
function readMotion(now: number): Promise<Sample | null> {
  return new Promise((resolve) => {
    const mags: number[] = [];
    Accelerometer.setUpdateInterval(100);
    const sub = Accelerometer.addListener(({ x, y, z }) => mags.push(Math.sqrt(x * x + y * y + z * z)));
    setTimeout(() => {
      sub.remove();
      if (mags.length < 5) return resolve(null);
      const mean = mags.reduce((a, b) => a + b, 0) / mags.length;
      const sd = Math.sqrt(mags.reduce((a, b) => a + (b - mean) ** 2, 0) / mags.length);
      resolve({ id: sid('motion', now), kind: 'motion', at: now, data: { meanG: +mean.toFixed(3), sdG: +sd.toFixed(3), readings: mags.length } });
    }, 3000);
  });
}

export async function collectSensors(): Promise<number> {
  if (!(await isOn('sensors')) || (await isHeld())) return 0;
  const now = Date.now();
  const results = await Promise.allSettled([readLocation(now), readSteps(now), readMotion(now)]);
  const samples = results.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []));
  await queueSamples(samples);
  return samples.length;
}
