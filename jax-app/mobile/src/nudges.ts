// Things the background task does besides collecting: ask a pop-up question
// at random times, remind about data types left paused, and alert about sale
// requests waiting for a Yes/No. All alerts are local notifications; tapping
// one opens the matching screen (see App.tsx).
import * as Notifications from 'expo-notifications';
import {
  PAUSE_REMINDER_MS,
  QUESTION_CHANCE_PER_RUN,
  QUESTION_HOURS,
  QUESTION_MIN_GAP_MS,
} from './config';
import {
  DATA_TYPES,
  getLastQuestionAt,
  getNotifiedSales,
  getNotifiedAiQuestions,
  setNotifiedAiQuestions,
  getPaused,
  getRemindedAt,
  getRemindersOn,
  getGalleryNudgedAt,
  setGalleryNudgedAt,
  isOn,
  setLastQuestionAt,
  setNotifiedSales,
  setRemindedAt,
} from './prefs';
import { hasActiveConsent } from './storage';
import { isDriving } from '../modules/usage-stats';
import { fetchQuestions, fetchSaleRequests, topicName } from './study';

export type Screen = 'home' | 'live' | 'question' | 'sensitive' | 'sale' | 'record' | 'camera' | 'sleep' | 'profile' | 'gallery';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function setupNotifications(): Promise<boolean> {
  await Notifications.setNotificationChannelAsync('jax', {
    name: 'Brantvale Jax',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

const notify = (title: string, body: string, screen: Screen) =>
  Notifications.scheduleNotificationAsync({
    content: { title, body, data: { screen } },
    trigger: { channelId: 'jax' },
  });

async function maybeAskQuestion(now: number) {
  if (!(await isOn('questions'))) return;
  if (isDriving()) return; // never while the car is moving
  const hour = new Date(now).getHours();
  if (hour < QUESTION_HOURS.from || hour >= QUESTION_HOURS.to) return;
  if (now - (await getLastQuestionAt()) < QUESTION_MIN_GAP_MS) return;
  if (Math.random() > QUESTION_CHANCE_PER_RUN) return;
  await setLastQuestionAt(now);
  await notify('Quick question', 'Tap to answer. It takes a few seconds, and you can skip.', 'question');
}

async function remindPaused(now: number) {
  if (!(await getRemindersOn())) return;
  const paused = await getPaused();
  const reminded = await getRemindedAt();
  for (const d of DATA_TYPES) {
    if (d.type === 'sleep_sounds') continue; // night-time only, never nagged
    const since = paused[d.type];
    if (since == null || now - since < PAUSE_REMINDER_MS) continue;
    if ((reminded[d.type] ?? 0) > now - PAUSE_REMINDER_MS) continue; // at most once a day each
    reminded[d.type] = now;
    await notify(`${d.name} is still paused`, 'It has been paused for over a day. Tap to turn it back on.', 'live');
  }
  await setRemindedAt(reminded);
}

const GALLERY_REMINDER_MS = 7 * 24 * 60 * 60 * 1000;
async function remindGalleryShare(now: number) {
  if (!(await getRemindersOn())) return;
  if (!(await isOn('gallery'))) return;
  if (now - (await getGalleryNudgedAt()) < GALLERY_REMINDER_MS) return;
  await setGalleryNudgedAt(now);
  await notify('Share more photos?', 'You can add more photos or videos any time. More shared means a higher payout.', 'gallery');
}

async function alertSaleRequests() {
  const requests = await fetchSaleRequests();
  const seen = await getNotifiedSales();
  const fresh = requests.filter((r) => !seen.includes(r.id));
  for (const r of fresh) {
    await notify(
      'A buyer wants your data',
      `${r.buyerType} wants your ${topicName(r.topic).toLowerCase()} data for $${(r.payCents / 100).toFixed(2)}. Tap to say Yes or No.`,
      'sale'
    );
  }
  if (fresh.length) await setNotifiedSales([...seen, ...fresh.map((r) => r.id)]);
}

// Questions the observer agents asked about something they noticed: one alert each.
async function alertAiQuestions() {
  if (!(await isOn('questions'))) return;
  if (isDriving()) return;
  const ai = (await fetchQuestions()).filter((q) => q.category === 'ai');
  const seen = await getNotifiedAiQuestions();
  const fresh = ai.filter((q) => !seen.includes(q.id));
  if (!fresh.length) return;
  await notify('Jax has a question for you', fresh[0].prompt, 'question');
  await setNotifiedAiQuestions([...seen, ...fresh.map((q) => q.id)]);
}

export async function runNudges(): Promise<void> {
  if (!(await hasActiveConsent())) return;
  const now = Date.now();
  // Each step is independent: one failing (e.g. no network) shouldn't stop the others.
  await alertAiQuestions().catch((e) => console.warn('[bvjax] AI question check', e));
  await maybeAskQuestion(now).catch((e) => console.warn('[bvjax] question nudge', e));
  await remindGalleryShare(now).catch((e) => console.warn('[bvjax] gallery nudge', e));
  await remindPaused(now).catch((e) => console.warn('[bvjax] pause reminder', e));
  await alertSaleRequests().catch((e) => console.warn('[bvjax] sale check', e));
}
