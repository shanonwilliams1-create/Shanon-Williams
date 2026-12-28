// Client for the server's study endpoints: pop-up questions, sensitive topics
// and ask-before-sale. Every call carries the device ID + this install's secret.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE, INGEST_KEY } from './config';
import { getDeviceSecret } from './prefs';
import { getParticipant, resetDeviceId } from './storage';

export type Question = {
  id: string;
  topic: string | null;
  kind: 'true_false' | 'multiple_choice' | 'text';
  prompt: string;
  choices: string[] | null;
  /** 'ai' for questions the observer agents asked about something they noticed. */
  category?: string | null;
  /** What Jax noticed that made it ask (AI questions only). */
  about?: string | null;
  /** Set when a shared device asks for one family member. */
  forName?: string | null;
};

export type SaleRequest = {
  id: string;
  topic: string;
  groupSize: number | null;
  buyerType: string;
  purpose: string;
  payCents: number;
  expiresAt: string;
};

export const TOPICS = [
  { id: 'religion', name: 'Religion or beliefs', explain: 'Questions about whether you have a faith and how it fits into your life.' },
  { id: 'sexual_orientation_gender', name: 'Sexual orientation or gender identity', explain: 'Questions about who you are attracted to and how you describe your gender.' },
  { id: 'health', name: 'Health', explain: 'Questions about how you feel, pain, exercise and health conditions.' },
  { id: 'politics', name: 'Politics', explain: 'Questions about your political views and the news you follow.' },
  { id: 'race_ethnicity', name: 'Race or ethnicity', explain: 'Questions about how you describe your race or ethnic background.' },
  { id: 'sex_life', name: 'Sex life', explain: 'Questions about your sex life and how satisfied you are with it.' },
  { id: 'ethics_values', name: 'Ethics or values', explain: 'Questions about your core values and what matters most to you.' },
] as const;
export type TopicId = (typeof TOPICS)[number]['id'];
const DATA_NAMES: Record<string, string> = { route: 'Driving routes', precise_location: 'Precise location' };
export const topicName = (id: string) => TOPICS.find((t) => t.id === id)?.name ?? DATA_NAMES[id] ?? id;

export async function call<T>(method: string, path: string, body?: unknown, retried = false): Promise<T> {
  if (!API_BASE) throw new Error('EXPO_PUBLIC_API_URL is not set');
  const [{ id }, secret] = await Promise.all([getParticipant(), getDeviceSecret()]);
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Jax-Key': INGEST_KEY,
      'X-Jax-Device': id,
      'X-Jax-Secret': secret,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    // This ID belongs to another phone: take a fresh ID and try once more.
    if (res.status === 403 && !retried && String(json.error ?? '').includes('secret does not match')) {
      await resetDeviceId();
      return call<T>(method, path, body, true);
    }
    throw new Error(json.error ?? `Server responded ${res.status}`);
  }
  return json as T;
}

// The consent read-through record (proof each part was read or listened to).
// Kept until the server has it; sent again at every background run if needed.
const PENDING_CONSENT = 'bvjax:pendingConsentRecord';
export async function queueConsentRecord(record: unknown): Promise<void> {
  await AsyncStorage.setItem(PENDING_CONSENT, JSON.stringify(record));
  await sendPendingConsentRecord();
}
export async function sendPendingConsentRecord(): Promise<void> {
  const raw = await AsyncStorage.getItem(PENDING_CONSENT);
  if (!raw) return;
  try {
    await call('POST', '/consent-record', { kind: 'phone', record: JSON.parse(raw) });
    await AsyncStorage.removeItem(PENDING_CONSENT);
  } catch (e) {
    // Refused (e.g. an old agreement version): don't retry forever. Offline: try again later.
    if (!String((e as Error).message).startsWith('Server responded') && !String((e as Error).message).includes('Network')) await AsyncStorage.removeItem(PENDING_CONSENT);
  }
}

export const fetchQuestions = async () => (await call<{ questions: Question[] }>('GET', '/questions')).questions;

// How often to pop up a question; the owner can change these on the server.
export type QuestionSettings = { everyMinutes: number; fromHour: number; toHour: number };
export const fetchQuestionSettings = () => call<QuestionSettings>('GET', '/question-settings');

// answer: the ticked choice (or null for a write-in only); note: optional
// write-in under any answer, worth more.
export const answerQuestion = (questionId: string, answer: boolean | string | null, note?: string) =>
  call<{ ok: boolean; weight: number }>('POST', '/answers', {
    questionId,
    ...(answer === null ? {} : { answer }),
    ...(note && note.trim() ? { note: note.trim() } : {}),
    answeredAt: Date.now(),
  });

export const skipQuestion = (questionId: string) =>
  call('POST', '/answers', { questionId, skipped: true, answeredAt: Date.now() });

// My health / doctor visits (only with the Health topic on).
export type HealthEntry = { id: string; kind: string; visitDate: string | null; text: string; hasPhoto: boolean; createdAt: string };
export const fetchHealth = async () => (await call<{ entries: HealthEntry[] }>('GET', '/health')).entries;
export const addHealth = (e: { kind: string; visitDate?: string; text: string; photo?: string }) => call<{ ok: boolean; id: string }>('POST', '/health', e);
export const deleteHealth = (id: string) => call('DELETE', `/health/${encodeURIComponent(id)}`);
// Ideas & problems -> the owner.
export const sendFeedback = (f: { kind: string; text: string; canReply: boolean }) => call('POST', '/feedback', { ...f, app: 'phone' });
// About me: how to reach and pay this person. Private: never in anything sold.
export type Me = { fullName: string; phone: string; email: string; street: string; city: string; state: string; zip: string; birthDate: string; payMethod: string; payHandle: string; nameOnData?: boolean };
export const fetchMe = async () => (await call<{ me: Me | null }>('GET', '/me')).me;
export const saveMe = (me: Me) => call('PUT', '/me', me);

export type Workup = {
  estimate: { cents: number; dollars: number; note: string };
  paidSoFarCents: number;
  completion: { percent: number; items: { key: string; label: string; done: boolean; hint: string }[] };
  counts: { events: number; answered: number; skipped: number; photos: number; clips: number; held: number; highValue: number; lowValue: number; samples: number; trips: number; healthEntries: number; medicines: number };
};
export const fetchWorkup = () => call<Workup>('GET', '/me/workup');
// Permission and chain of custody for this device.
export type Proof = {
  allowed: boolean; code: string | null; notice: string | null; checkUrl: string | null;
  messages: { title: string; subject: string; body: string }[];
  consent: null | { version: string; kind: string; agreedAt: string; receivedAt: string; withdrawnAt: string | null;
    parts: { title: string; seconds: number; listened: boolean }[] };
  received: { what: string; count: number }[];
  log: { at: string; who: string; did: string; what: string; records: number }[];
};
export const fetchProof = () => call<Proof>('GET', '/me/proof');
export const sendWithdraw = () => call<{ ok: boolean }>('POST', '/consent-withdraw');
// My medicines (Health topic on). Fields are all plain text; started is YYYY-MM-DD or ''.
export type MedFields = { name: string; dose: string; how: string; often: string; why: string; started: string; notes: string;
  pharmacy: string; filled: string; quantity: string; refills: string; prescriber: string };
export type Med = MedFields & { id: string; hasPhoto: boolean; stoppedAt: string | null; createdAt: string };
export const fetchMeds = async () => (await call<{ meds: Med[] }>('GET', '/health/meds')).meds;
export const addMed = (m: MedFields, photo?: string) => call<{ ok: boolean; id: string; photoKept: boolean | null }>('POST', '/health/meds', { ...m, photo });
export const updateMed = (id: string, m: MedFields, photo?: string) => call<{ ok: boolean; photoKept: boolean | null }>('PUT', `/health/meds/${encodeURIComponent(id)}`, { ...m, photo });
export const stopMed = (id: string, stopped: boolean) => call('POST', `/health/meds/${encodeURIComponent(id)}/stop`, { stopped });
export const deleteMed = (id: string) => call('DELETE', `/health/meds/${encodeURIComponent(id)}`);
export const readMedLabel = async (photo: string) =>
  (await call<{ med: Partial<MedFields> & { readable: boolean } }>('POST', '/health/meds/read-label', { photo })).med;
export const healthCheckin = () => call<{ due: boolean; healthOn: boolean }>('GET', '/health/checkin');
export const answerHealthCheckin = (answer: 'no' | 'later') => call('POST', '/health/checkin', { answer });

export const fetchTopics = async () =>
  (await call<{ topics: Record<TopicId, boolean> }>('GET', '/topics')).topics;

export const setTopic = (topic: TopicId, enabled: boolean) => call('PUT', '/topics', { topics: { [topic]: enabled } });

export const deleteTopicAnswers = async (topic: TopicId) =>
  (await call<{ deleted: number }>('DELETE', `/topics/${topic}/answers`)).deleted;

export const syncSettings = (dataTypes: Record<string, boolean>) => call('POST', '/settings', { dataTypes });

export type ProfileQuestion = Question & { category: 'lifestyle' | 'routine' | 'health' | 'views'; answer: boolean | string | null };
export const fetchProfile = async () => (await call<{ questions: ProfileQuestion[] }>('GET', '/profile')).questions;

export type DataValue = { estimate: true; monthlyNowCents: number; monthlyIfAllAnsweredCents: number; perQuestionCents: Record<string, number> };
export const fetchValue = () => call<DataValue>('GET', '/value');
export const dollars = (cents: number) => '$' + (cents / 100).toFixed(2);

export const fetchSaleRequests = async () =>
  (await call<{ requests: SaleRequest[] }>('GET', '/sale-requests')).requests;

export const answerSaleRequest = (id: string, answer: 'yes' | 'no') =>
  call('POST', `/sale-requests/${id}/response`, { answer });
