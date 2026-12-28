import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import type { UsageEventType } from '../modules/usage-stats';

// Every kind of data Jax can collect. Only some exist in the app today; the
// optional ones start off until the person turns them on, one by one,
// on this device.
export type DataType = 'standard' | 'questions' | 'sensors' | 'microphone' | 'camera' | 'wearable' | 'sleep_sounds' | 'car' | 'groups' | 'gallery';

const ALL_DATA_TYPES: { type: DataType; name: string; desc: string; optIn: boolean }[] = [
  { type: 'standard', name: 'Standard data', desc: 'Screen on/off, lock/unlock and which apps you use', optIn: false },
  { type: 'questions', name: 'Pop-up questions', desc: 'Short questions at random times. You can always skip.', optIn: false },
  { type: 'sensors', name: 'Sensors', desc: Platform.OS === 'ios' ? 'Motion and location, when iPhone allows it' : 'Motion, steps and location, about every 15 minutes', optIn: true },
  { type: 'microphone', name: 'Microphone', desc: 'Sound recordings you start yourself', optIn: true },
  { type: 'camera', name: 'Camera', desc: 'Photos and short videos you take in Jax', optIn: true },
  { type: 'wearable', name: 'Wearable', desc: 'Heart rate, sleep and steps from your watch or band (through Health Connect)', optIn: true },
  { type: 'sleep_sounds', name: 'Sleep sounds', desc: 'Night-time sound recording while you sleep', optIn: true },
  { type: 'car', name: 'Car data', desc: 'Your drives, recorded while your phone is connected to your car', optIn: true },
  { type: 'groups', name: 'Group sessions', desc: 'Tags time spent near other Jax users as a group session', optIn: true },
  { type: 'gallery', name: 'Share photos & videos', desc: 'Share photos and videos you choose from your gallery', optIn: true },
];

// Apple does not let apps see screen or app use, and this app has no car
// recorder or Health Connect there, so iPhone and iPad do not offer those.
export const DATA_TYPES =
  Platform.OS === 'ios' ? ALL_DATA_TYPES.filter((d) => !['standard', 'car', 'wearable'].includes(d.type)) : ALL_DATA_TYPES;

const KEYS = {
  secret: 'bvjax:deviceSecret',
  paused: 'bvjax:paused', // { [DataType]: pausedAtMs }
  remindedAt: 'bvjax:remindedAt', // { [DataType]: ms }
  remindersOn: 'bvjax:remindersOn',
  recent: 'bvjax:recentEvents',
  lastQuestionAt: 'bvjax:lastQuestionAt',
  notifiedSales: 'bvjax:notifiedSales',
  notifiedAiQuestions: 'bvjax:notifiedAiQuestions',
  galleryNudgedAt: 'bvjax:galleryNudgedAt',
  holds: 'bvjax:holds', // Pause / Stop windows: [{ from, to|null }]
} as const;

const getJson = async <T>(k: string, fallback: T): Promise<T> => {
  const raw = await AsyncStorage.getItem(k);
  return raw ? (JSON.parse(raw) as T) : fallback;
};
const setJson = (k: string, v: unknown) => AsyncStorage.setItem(k, JSON.stringify(v));

// Pause and Stop ("holds"). While a hold is on, nothing is collected, and
// anything stamped inside a hold window is thrown away even if the phone
// catches up later. to = null means Stop (until turned back on).
export type Hold = { from: number; to: number | null };
export const getHolds = () => getJson<Hold[]>(KEYS.holds, []);
export const inHold = (t: number, holds: Hold[]) => holds.some((h) => t >= h.from && (h.to === null || t < h.to));
export async function currentHold(): Promise<Hold | null> {
  const now = Date.now();
  return (await getHolds()).find((h) => h.from <= now && (h.to === null || h.to > now)) ?? null;
}
export const isHeld = async () => !!(await currentHold());
export async function startHold(ms: number | null): Promise<void> {
  const now = Date.now();
  const kept = (await getHolds())
    .filter((h) => h.to === null || h.to > now - 30 * 24 * 60 * 60 * 1000)
    .map((h) => (h.to === null || h.to > now ? { ...h, to: now } : h));
  await setJson(KEYS.holds, [...kept, { from: now, to: ms === null ? null : now + ms }].slice(-50));
  onHoldChange?.();
}
export async function endHold(): Promise<void> {
  const now = Date.now();
  await setJson(KEYS.holds, (await getHolds()).map((h) => (h.to === null || h.to > now ? { ...h, to: now } : h)));
  onHoldChange?.();
}
let onHoldChange: (() => void) | null = null;
export const onHoldChanged = (fn: () => void) => {
  onHoldChange = fn;
};

// Random secret for this install, sent with every study request so a device ID
// alone can't be used to read or delete this device's answers.
export async function getDeviceSecret(): Promise<string> {
  let s = await AsyncStorage.getItem(KEYS.secret);
  if (!s) {
    s = Array.from(Crypto.getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
    await AsyncStorage.setItem(KEYS.secret, s);
  }
  return s;
}

// On / paused ---------------------------------------------------------------
// state[type] = 'on', or the time it was paused. Missing = never set: standard
// data and questions start on (they're part of joining); every optional type
// starts off until the person turns it on.

type State = Partial<Record<DataType, 'on' | number>>;
export const getState = () => getJson<State>(KEYS.paused, {});
export async function getPaused(): Promise<Partial<Record<DataType, number>>> {
  const st = await getState();
  return Object.fromEntries(Object.entries(st).filter(([, v]) => typeof v === 'number')) as Partial<Record<DataType, number>>;
}
const optIn = (t: DataType) => ALL_DATA_TYPES.find((d) => d.type === t)?.optIn ?? true;
export async function isOn(t: DataType): Promise<boolean> {
  const v = (await getState())[t];
  return v === 'on' || (v === undefined && !optIn(t));
}
export async function setOn(t: DataType, on: boolean): Promise<void> {
  const st = await getState();
  st[t] = on ? 'on' : Date.now();
  await setJson(KEYS.paused, st);
  onChange?.(t, on);
}
// Set by the app at start-up (avoids an import cycle with the server client).
let onChange: ((t: DataType, on: boolean) => void) | null = null;
export const onDataTypeChange = (fn: (t: DataType, on: boolean) => void) => {
  onChange = fn;
};
export async function allOn(): Promise<Record<DataType, boolean>> {
  const entries = await Promise.all(DATA_TYPES.map(async (d) => [d.type, await isOn(d.type)] as const));
  return Object.fromEntries(entries) as Record<DataType, boolean>;
}

export const getRemindedAt = () => getJson<Partial<Record<DataType, number>>>(KEYS.remindedAt, {});
export const setRemindedAt = (v: Partial<Record<DataType, number>>) => setJson(KEYS.remindedAt, v);

export const getRemindersOn = async () => (await AsyncStorage.getItem(KEYS.remindersOn)) !== 'off';
export const setRemindersOn = (on: boolean) => AsyncStorage.setItem(KEYS.remindersOn, on ? 'on' : 'off');

// Recent events, for the Live view (the send queue empties after each sync) ---

export type RecentEvent = { type: UsageEventType; timestamp: number; packageName: string | null };
export const getRecent = () => getJson<RecentEvent[]>(KEYS.recent, []);
export async function addRecent(events: RecentEvent[]): Promise<void> {
  if (!events.length) return;
  const all = [...(await getRecent()), ...events].sort((a, b) => b.timestamp - a.timestamp).slice(0, 50);
  await setJson(KEYS.recent, all);
}

// Question pacing and sale notifications ------------------------------------

export const getLastQuestionAt = async () => Number((await AsyncStorage.getItem(KEYS.lastQuestionAt)) ?? 0);
export const setLastQuestionAt = (ms: number) => AsyncStorage.setItem(KEYS.lastQuestionAt, String(ms));
export const getNotifiedSales = () => getJson<string[]>(KEYS.notifiedSales, []);
export const setNotifiedSales = (ids: string[]) => setJson(KEYS.notifiedSales, ids.slice(-200));
export const getNotifiedAiQuestions = () => getJson<string[]>(KEYS.notifiedAiQuestions, []);
export const setNotifiedAiQuestions = (ids: string[]) => setJson(KEYS.notifiedAiQuestions, ids.slice(-200));

export const getGalleryNudgedAt = async () => Number((await AsyncStorage.getItem(KEYS.galleryNudgedAt)) ?? 0);
export const setGalleryNudgedAt = (ms: number) => AsyncStorage.setItem(KEYS.galleryNudgedAt, String(ms));

export async function clearStudyPrefs(): Promise<void> {
  await AsyncStorage.multiRemove([KEYS.paused, KEYS.remindedAt, KEYS.recent, KEYS.lastQuestionAt, KEYS.notifiedSales, KEYS.notifiedAiQuestions, KEYS.galleryNudgedAt]);
}
