// Queue + upload for everything that isn't a usage event: sensor readings and
// wearable records (small JSON "samples"), and recordings / photos / videos
// ("media" files). Both are kept on the phone until the server confirms it has
// them, so nothing is lost if the phone is offline.
import { getHolds, inHold } from './prefs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import { API_BASE, INGEST_KEY } from './config';
import { getDeviceSecret } from './prefs';
import { getParticipant, resetDeviceId } from './storage';
import { deleteTrip, listTrips } from '../modules/usage-stats';

export type SampleKind =
  | 'location'
  | 'steps'
  | 'motion'
  | 'wearable_heart_rate'
  | 'wearable_steps'
  | 'wearable_sleep';

export type Sample = { id: string; kind: SampleKind; at: number; data: Record<string, unknown> };

export type MediaKind = 'microphone' | 'sleep_sounds' | 'photo' | 'video' | 'gallery_photo' | 'gallery_video';
export type MediaItem = { id: string; kind: MediaKind; uri: string; mime: string; recordedAt: number };

const KEYS = { samples: 'bvjax:samples', media: 'bvjax:media' } as const;
const MAX_SAMPLES = 20_000;

let lock: Promise<unknown> = Promise.resolve();
const locked = <T>(fn: () => Promise<T>): Promise<T> => {
  const run = lock.then(fn, fn);
  lock = run.catch(() => undefined);
  return run;
};
const read = async <T>(k: string): Promise<T[]> => JSON.parse((await AsyncStorage.getItem(k)) ?? '[]');

export const queueSamples = (samples: Sample[]) =>
  samples.length
    ? locked(async () => {
        // Nothing from a Pause / Stop window is kept.
        const holds = await getHolds();
        const kept = samples.filter((x) => !inHold(x.at, holds));
        const all = [...(await read<Sample>(KEYS.samples)), ...kept].slice(-MAX_SAMPLES);
        await AsyncStorage.setItem(KEYS.samples, JSON.stringify(all));
      })
    : Promise.resolve();

export const queueMedia = (item: MediaItem) =>
  locked(async () => {
    const all = [...(await read<MediaItem>(KEYS.media)), item];
    await AsyncStorage.setItem(KEYS.media, JSON.stringify(all));
  });

export const getQueuedSamples = async (): Promise<Sample[]> => read<Sample>(KEYS.samples);

export const pendingCounts = async () => ({
  samples: (await read<Sample>(KEYS.samples)).length,
  media: (await read<MediaItem>(KEYS.media)).length,
});

async function headers(extra: Record<string, string>) {
  const [{ id }, secret] = await Promise.all([getParticipant(), getDeviceSecret()]);
  return { 'X-Jax-Key': INGEST_KEY, 'X-Jax-Device': id, 'X-Jax-Secret': secret, ...extra };
}

// True when a response says this device ID is taken by another phone.
async function secretClash(res: Response): Promise<boolean> {
  if (res.status !== 403) return false;
  const j = await res.clone().json().catch(() => ({}) as { error?: string });
  return String((j as { error?: string }).error ?? '').includes('secret does not match');
}

export async function syncSamples(): Promise<number> {
  if (!API_BASE) return 0;
  let sent = 0, reIded = false;
  while (true) {
    const batch = (await read<Sample>(KEYS.samples)).slice(0, 500);
    if (!batch.length) break;
    const res = await fetch(`${API_BASE}/samples`, {
      method: 'POST',
      headers: await headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ samples: batch }),
    });
    if (!res.ok) {
      if (!reIded && (await secretClash(res))) { await resetDeviceId(); reIded = true; continue; }
      throw new Error(`Samples upload failed: ${res.status}`);
    }
    const done = new Set(batch.map((s) => s.id));
    await locked(async () => {
      const rest = (await read<Sample>(KEYS.samples)).filter((s) => !done.has(s.id));
      await AsyncStorage.setItem(KEYS.samples, JSON.stringify(rest));
    });
    sent += batch.length;
  }
  return sent;
}

// Uploads queued files one at a time and deletes each from the phone once the
// server has it. The server holds every file as "waiting for the AI filter"
// until it has been checked (see the server's jaxMedia.js).
let uploading: Promise<number> | null = null;
export function uploadMedia(): Promise<number> {
  uploading ??= doUploadMedia().finally(() => {
    uploading = null;
  });
  return uploading;
}

async function doUploadMedia(): Promise<number> {
  if (!API_BASE) return 0;
  let sent = 0, reIded = false;
  for (const item of await read<MediaItem>(KEYS.media)) {
    const file = new File(item.uri);
    if (!file.exists) {
      await dropMedia(item.id);
      continue;
    }
    const res = await fetch(`${API_BASE}/media`, {
      method: 'POST',
      headers: await headers({
        'Content-Type': item.mime,
        'X-Jax-Media-Kind': item.kind,
        'X-Jax-Media-Id': item.id,
        'X-Jax-Recorded-At': String(item.recordedAt),
      }),
      body: await file.bytes(),
    });
    if (!res.ok) {
      if (!reIded && (await secretClash(res))) { await resetDeviceId(); reIded = true; continue; }
      throw new Error(`Upload failed: ${res.status}`);
    }
    file.delete();
    await dropMedia(item.id);
    sent++;
  }
  return sent;
}

const dropMedia = (id: string) =>
  locked(async () => {
    const rest = (await read<MediaItem>(KEYS.media)).filter((m) => m.id !== id);
    await AsyncStorage.setItem(KEYS.media, JSON.stringify(rest));
  });

// Finished car trips (written by the native trip recorder) go up, then are deleted on the phone.
export async function uploadTrips(): Promise<number> {
  if (!API_BASE) return 0;
  const trips = listTrips();
  if (!trips.length) return 0;
  const post = async () =>
    fetch(API_BASE + '/trips', {
      method: 'POST',
      headers: await headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ trips }),
    });
  let res = await post();
  if (!res.ok && (await secretClash(res))) {
    await resetDeviceId();
    res = await post();
  }
  if (!res.ok) throw new Error('Trip upload failed: ' + res.status);
  for (const t of trips) deleteTrip(t.id);
  return trips.length;
}

export async function syncObservations(): Promise<number> {
  if (!API_BASE) return 0;
  const { getQueuedObservations, removeObservations } = await import('./agents');
  let sent = 0;
  while (true) {
    const batch = (await getQueuedObservations()).slice(0, 200);
    if (!batch.length) break;
    const res = await fetch(`${API_BASE}/observations`, {
      method: 'POST',
      headers: await headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ observations: batch }),
    });
    if (!res.ok) throw new Error(`Observations sync failed: ${res.status}`);
    await removeObservations(new Set(batch.map(o => o.id)));
    sent += batch.length;
  }
  return sent;
}

export async function clearSamplesAndMedia(): Promise<void> {
  for (const m of await read<MediaItem>(KEYS.media)) {
    try {
      new File(m.uri).delete();
    } catch {}
  }
  await AsyncStorage.multiRemove([KEYS.samples, KEYS.media]);
}
