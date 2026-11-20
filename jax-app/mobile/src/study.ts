// Client for the server's study endpoints: pop-up questions, sensitive topics
// and ask-before-sale. Every call carries the device ID + this install's secret.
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
] as const;
export type TopicId = (typeof TOPICS)[number]['id'];
const DATA_NAMES: Record<string, string> = { route: 'Driving routes', precise_location: 'Precise location' };
export const topicName = (id: string) => TOPICS.find((t) => t.id === id)?.name ?? DATA_NAMES[id] ?? id;

async function call<T>(method: string, path: string, body?: unknown, retried = false): Promise<T> {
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
