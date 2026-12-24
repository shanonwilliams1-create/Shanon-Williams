// Wearable (opt-in): heart rate, steps and sleep from a watch or band, read
// from Android's Health Connect (where Samsung Health, Fitbit, Google Fit and
// most wearable apps store their data).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  SdkAvailabilityStatus,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  readRecords,
  requestPermission,
} from 'react-native-health-connect';
import { isHeld, isOn } from './prefs';
import { queueSamples, type Sample } from './samples';

const CURSOR = 'bvjax:wearableCursor';
const FIRST_LOOKBACK_MS = 24 * 60 * 60 * 1000;

const PERMISSIONS = [
  { accessType: 'read', recordType: 'HeartRate' },
  { accessType: 'read', recordType: 'Steps' },
  { accessType: 'read', recordType: 'SleepSession' },
  { accessType: 'read', recordType: 'BackgroundAccessPermission' },
] as const;

export type WearableStatus = 'ready' | 'not_installed' | 'needs_update' | 'no_permission';

export async function wearableStatus(): Promise<WearableStatus> {
  // Health Connect is Android only; iPhone and iPad have none.
  if (Platform.OS !== 'android') return 'not_installed';
  const sdk = await getSdkStatus();
  if (sdk === SdkAvailabilityStatus.SDK_UNAVAILABLE) return 'not_installed';
  if (sdk === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'needs_update';
  await initialize();
  const granted = await getGrantedPermissions();
  return granted.some((p) => p.recordType === 'HeartRate' || p.recordType === 'Steps' || p.recordType === 'SleepSession')
    ? 'ready'
    : 'no_permission';
}

export async function requestWearablePermissions(): Promise<WearableStatus> {
  const status = await wearableStatus();
  if (status === 'not_installed' || status === 'needs_update') return status;
  await requestPermission([...PERMISSIONS]);
  return wearableStatus();
}

export const openWearableSettings = () => openHealthConnectSettings();

export async function collectWearable(): Promise<number> {
  if (!(await isOn('wearable')) || (await isHeld())) return 0;
  if ((await wearableStatus()) !== 'ready') return 0;
  const now = Date.now();
  const since = Number((await AsyncStorage.getItem(CURSOR)) ?? now - FIRST_LOOKBACK_MS);
  const timeRangeFilter = { operator: 'between' as const, startTime: new Date(since).toISOString(), endTime: new Date(now).toISOString() };
  const samples: Sample[] = [];

  const hr = await readRecords('HeartRate', { timeRangeFilter }).catch(() => ({ records: [] }));
  for (const r of hr.records)
    for (const x of r.samples) {
      const at = Date.parse(x.time);
      samples.push({ id: `hr:${at}:${x.beatsPerMinute}`, kind: 'wearable_heart_rate', at, data: { bpm: x.beatsPerMinute, source: r.metadata?.dataOrigin } });
    }
  const steps = await readRecords('Steps', { timeRangeFilter }).catch(() => ({ records: [] }));
  for (const r of steps.records) {
    const at = Date.parse(r.startTime);
    samples.push({ id: `ws:${r.metadata?.id ?? at}`, kind: 'wearable_steps', at, data: { count: r.count, start: r.startTime, end: r.endTime, source: r.metadata?.dataOrigin } });
  }
  const sleep = await readRecords('SleepSession', { timeRangeFilter }).catch(() => ({ records: [] }));
  for (const r of sleep.records) {
    const at = Date.parse(r.startTime);
    samples.push({
      id: `sl:${r.metadata?.id ?? at}`,
      kind: 'wearable_sleep',
      at,
      data: { start: r.startTime, end: r.endTime, stages: r.stages ?? [], source: r.metadata?.dataOrigin },
    });
  }

  await queueSamples(samples);
  await AsyncStorage.setItem(CURSOR, String(now));
  return samples.length;
}
