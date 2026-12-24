import AsyncStorage from '@react-native-async-storage/async-storage';
import { getBig, removeBig, setBig } from './bigStorage';
import * as Crypto from 'expo-crypto';
import { CONSENT_VERSION, DEVICE_ID_PREFIX, MAX_QUEUED_EVENTS } from './config';
import type { BehavioralEvent, ConsentRecord, Participant } from './types';

const KEYS = {
  participant: 'bvjax:participant',
  consent: 'bvjax:consent',
  queue: 'bvjax:eventQueue',
  cursor: 'bvjax:collectCursor',
  lastSync: 'bvjax:lastSync',
} as const;

async function getJson<T>(key: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : null;
}

const setJson = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value));

// Serializes read-modify-write on the queue so the foreground UI and the
// background task (same JS runtime) can't clobber each other.
let queueLock: Promise<unknown> = Promise.resolve();
function withQueueLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = queueLock.then(fn, fn);
  queueLock = run.catch(() => undefined);
  return run;
}

// Participant ---------------------------------------------------------------

// Crockford base32: no I, L, O or U, so IDs are easy to read out loud.
const ID_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function newDeviceId(): string {
  const bytes = Crypto.getRandomBytes(8);
  let id = DEVICE_ID_PREFIX;
  for (const b of bytes) id += ID_ALPHABET[b % 32];
  return id; // e.g. BV-7KQ2M9XD
}

// Watermark: each Crockford character → unique emoji/symbol. Deterministic,
// no extra storage needed. Same ID always gives the same watermark.
const MARK_CHARS = ['★','◆','▲','●','■','◎','⊕','⊗','☀','☽','⚡','❄','🔥','💧','🌊','🌪','🌈','⚓','🔮','💎','🗝','🎭','🎯','🎲','🧿','🌀','🔯','⚜','🏵','🎪','🌸','🍀'];
export function idToWatermark(id: string): string {
  return [...id.replace(/^BV-/i, '').toUpperCase()]
    .map(ch => { const i = ID_ALPHABET.indexOf(ch); return i >= 0 ? MARK_CHARS[i] : ch; })
    .join('');
}
export function watermarkToId(mark: string): string {
  const payload = [...mark]
    .map(ch => { const i = MARK_CHARS.indexOf(ch); return i >= 0 ? ID_ALPHABET[i] : ch; })
    .join('');
  return payload ? 'BV-' + payload : '';
}

// One ID per install, created on first launch and kept for the life of the
// install. Reinstalling the app (or clearing its data) creates a new ID.
export async function getParticipant(): Promise<Participant> {
  const existing = await getJson<Participant>(KEYS.participant);
  if (existing) return existing;
  const id = newDeviceId();
  const seeded = { id, name: `Device ${id}` };
  await setJson(KEYS.participant, seeded);
  return seeded;
}

// Give this install a brand-new device ID. Used when the server reports that
// this ID already belongs to another phone (two phones that inherited the old
// shared BV-NW-001 ID), and from the home-screen button.
export async function resetDeviceId(): Promise<Participant> {
  const id = newDeviceId();
  const seeded = { id, name: `Device ${id}` };
  await setJson(KEYS.participant, seeded);
  return seeded;
}

// Consent -------------------------------------------------------------------

export const getConsent = () => getJson<ConsentRecord>(KEYS.consent);

export async function hasActiveConsent(): Promise<boolean> {
  const consent = await getConsent();
  return !!consent?.granted && consent.version === CONSENT_VERSION;
}
export const setConsent = (record: ConsentRecord) => setJson(KEYS.consent, record);

// Collection cursor (epoch ms of the end of the last collected window) -------

export async function getCursor(): Promise<number | null> {
  const raw = await AsyncStorage.getItem(KEYS.cursor);
  return raw ? Number(raw) : null;
}
export const setCursor = (ms: number) => AsyncStorage.setItem(KEYS.cursor, String(ms));

// Event queue ---------------------------------------------------------------

export const getQueuedEvents = async (): Promise<BehavioralEvent[]> => JSON.parse((await getBig(KEYS.queue)) ?? '[]');

export function enqueueEvents(events: BehavioralEvent[]): Promise<number> {
  return withQueueLock(async () => {
    const queue = await getQueuedEvents();
    queue.push(...events);
    const trimmed = queue.length > MAX_QUEUED_EVENTS ? queue.slice(-MAX_QUEUED_EVENTS) : queue;
    await setBig(KEYS.queue, JSON.stringify(trimmed));
    return trimmed.length;
  });
}

export function removeEvents(ids: Set<string>): Promise<void> {
  return withQueueLock(async () => {
    const queue = await getQueuedEvents();
    await setBig(KEYS.queue, JSON.stringify(queue.filter((e) => !ids.has(e.id))));
  });
}

export function clearQueue(): Promise<void> {
  return withQueueLock(() => removeBig(KEYS.queue));
}

// Sync status ---------------------------------------------------------------

export const getLastSync = () => getJson<{ at: number; ok: boolean; message: string }>(KEYS.lastSync);
export const setLastSync = (v: { at: number; ok: boolean; message: string }) => setJson(KEYS.lastSync, v);

export async function resetCollectionState(): Promise<void> {
  await clearQueue();
  await AsyncStorage.removeItem(KEYS.cursor);
}
