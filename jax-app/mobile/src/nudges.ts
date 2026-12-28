// Things the background task does besides collecting: keep the question
// reminders scheduled (every 30 minutes by default, set on the server), remind about data types left paused, and alert about sale
// requests waiting for a Yes/No. All alerts are local notifications; tapping
// one opens the matching screen (see App.tsx).
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { PAUSE_REMINDER_MS, QUESTION_HOURS } from './config';
import {
  DATA_TYPES,
  getNotifiedSales,
  getNotifiedAiQuestions,
  setNotifiedAiQuestions,
  getPaused,
  getRemindedAt,
  getRemindersOn,
  getGalleryNudgedAt,
  setGalleryNudgedAt,
  isHeld,
  isOn,
  setNotifiedSales,
  setRemindedAt,
} from './prefs';
import { hasActiveConsent } from './storage';
import { isDriving } from '../modules/usage-stats';
import { fetchQuestionSettings, fetchQuestions, healthCheckin, sendPendingConsentRecord, fetchSaleRequests, topicName, type QuestionSettings } from './study';

export type Screen = 'home' | 'live' | 'question' | 'sensitive' | 'sale' | 'record' | 'camera' | 'sleep' | 'profile' | 'gallery' | 'consent' | 'health' | 'start' | 'me' | 'feedback' | 'workup' | 'proof' | 'referral';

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

// Question reminders: one every `everyMinutes` between fromHour and toHour,
// scheduled as daily repeating alarms so they come on time even when Android
// holds the background task back. Re-scheduled only when the settings change.
const SLOT_PREFIX = 'jax-q-slot-';
const SLOTS_KEY = 'bvjax:questionSlots';
const DEFAULT_SETTINGS: QuestionSettings = { everyMinutes: 30, fromHour: QUESTION_HOURS.from, toHour: QUESTION_HOURS.to };

export async function scheduleQuestionReminders(): Promise<void> {
  const on = (await hasActiveConsent()) && (await isOn('questions')) && !(await isHeld());
  let st = DEFAULT_SETTINGS;
  try {
    st = { ...DEFAULT_SETTINGS, ...(await fetchQuestionSettings()) };
  } catch {
    const saved = await AsyncStorage.getItem(SLOTS_KEY);
    if (saved) st = { ...DEFAULT_SETTINGS, ...JSON.parse(saved).st };
  }
  const key = JSON.stringify({ on, st });
  const prev = await AsyncStorage.getItem(SLOTS_KEY);
  if (prev && JSON.parse(prev).key === key) return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled.filter((n) => n.identifier.startsWith(SLOT_PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (on) {
    const every = Math.max(10, st.everyMinutes);
    for (let m = st.fromHour * 60; m < st.toHour * 60; m += every) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${SLOT_PREFIX}${m}`,
        content: { title: 'Quick question', body: 'Tap to answer. It takes a few seconds, and you can skip.', data: { screen: 'question' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: Math.floor(m / 60), minute: m % 60, channelId: 'jax' },
      });
    }
  }
  await AsyncStorage.setItem(SLOTS_KEY, JSON.stringify({ key, st }));
}

// Once a month: "Did you see a doctor this month? Anything new?" (Health topic only).
const HEALTH_NUDGE_KEY = 'bvjax:healthNudgedAt';
async function remindHealthCheckin(now: number) {
  if (now - Number((await AsyncStorage.getItem(HEALTH_NUDGE_KEY)) ?? 0) < 24 * 60 * 60 * 1000) return;
  const r = await healthCheckin();
  if (!r.due) return;
  await AsyncStorage.setItem(HEALTH_NUDGE_KEY, String(now));
  await notify('Did you see a doctor this month?', 'Anything new? Tap to add it, or to say nothing new. It takes a minute.', 'health');
}

// While driving, clear any question reminder that's showing.
async function clearQuestionsWhileDriving() {
  if (!isDriving()) return;
  const shown = await Notifications.getPresentedNotificationsAsync();
  await Promise.all(shown.filter((n) => n.request.content.data?.screen === 'question').map((n) => Notifications.dismissNotificationAsync(n.request.identifier)));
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
  await scheduleQuestionReminders().catch((e) => console.warn('[bvjax] question reminders', e));
  if (!(await hasActiveConsent())) return;
  await sendPendingConsentRecord().catch(() => {});
  const now = Date.now();
  // Each step is independent: one failing (e.g. no network) shouldn't stop the others.
  await alertAiQuestions().catch((e) => console.warn('[bvjax] AI question check', e));
  await clearQuestionsWhileDriving().catch((e) => console.warn('[bvjax] driving check', e));
  await remindGalleryShare(now).catch((e) => console.warn('[bvjax] gallery nudge', e));
  if (!(await isHeld())) await remindHealthCheckin(now).catch((e) => console.warn('[bvjax] health check-in', e));
  await remindPaused(now).catch((e) => console.warn('[bvjax] pause reminder', e));
  await alertSaleRequests().catch((e) => console.warn('[bvjax] sale check', e));
}
