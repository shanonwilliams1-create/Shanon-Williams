// 10 agent lenses — each processes every data window and produces a labeled
// observation. Observations are queued locally and synced to the server where
// they form the structured dataset sold to researchers and buyers.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getBig, setBig } from './bigStorage';
import * as Crypto from 'expo-crypto';
import type { BehavioralEvent } from './types';
import type { Sample } from './samples';

export type AgentLens =
  | 'health' | 'sleep' | 'mood' | 'movement'
  | 'focus' | 'body' | 'social' | 'family'
  | 'finance' | 'goals';

export type AgentObservation = {
  id: string;
  lens: AgentLens;
  at: number;           // epoch ms when observation was produced
  windowStart: number;
  windowEnd: number;
  signals: Record<string, unknown>; // structured labels for buyers
  confidence: number;   // 0–1
  needsQuestion: boolean;
  question?: string;    // asked to user to enrich the label
};

type DataWindow = {
  windowStart: number;
  windowEnd: number;
  samples: Sample[];
  events: BehavioralEvent[];
};

function uid(): string { return Crypto.randomUUID(); }

function obs(
  lens: AgentLens,
  w: DataWindow,
  signals: Record<string, unknown>,
  confidence: number,
  question?: string,
): AgentObservation {
  return {
    id: uid(), lens, at: Date.now(),
    windowStart: w.windowStart, windowEnd: w.windowEnd,
    signals, confidence,
    needsQuestion: !!question, question,
  };
}

// ─── Health ──────────────────────────────────────────────────────────────────
function healthAgent(w: DataWindow): AgentObservation | null {
  const hr = w.samples.filter(s => s.kind === 'wearable_heart_rate');
  const steps = w.samples.filter(s => s.kind === 'steps' || s.kind === 'wearable_steps');
  if (!hr.length && !steps.length) return null;

  const bpms = hr.map(s => Number((s.data as Record<string, unknown>).bpm)).filter(v => v > 0);
  const stepTotal = steps.reduce((n, s) => n + Number((s.data as Record<string, unknown>).count ?? 0), 0);

  const signals: Record<string, unknown> = { steps_total: stepTotal, hr_samples: bpms.length };
  if (bpms.length) {
    const avg = bpms.reduce((a, b) => a + b) / bpms.length;
    signals.hr_avg = Math.round(avg);
    signals.hr_max = Math.max(...bpms);
    signals.hr_min = Math.min(...bpms);
    signals.hr_elevated_pct = Math.round((bpms.filter(v => v > 100).length / bpms.length) * 100);
  }

  const q = bpms.some(v => v > 120) && stepTotal < 100
    ? 'Your heart rate was elevated while you were still. Were you stressed or anxious?'
    : undefined;

  return obs('health', w, signals, bpms.length > 3 ? 0.9 : 0.6, q);
}

// ─── Sleep ───────────────────────────────────────────────────────────────────
function sleepAgent(w: DataWindow): AgentObservation | null {
  const sleep = w.samples.filter(s => s.kind === 'wearable_sleep');
  if (!sleep.length) return null;

  const stages = sleep.map(s => String((s.data as Record<string, unknown>).stage ?? ''));
  const count = (stage: string) => stages.filter(s => s === stage).length;
  const totalMin = sleep.length * 5; // 5-min intervals assumed

  return obs('sleep', w, {
    duration_minutes: totalMin,
    deep_minutes: count('deep') * 5,
    rem_minutes: count('rem') * 5,
    light_minutes: count('light') * 5,
    awake_minutes: count('awake') * 5,
    quality_score: stages.length
      ? Math.round(((count('deep') + count('rem')) / stages.length) * 100)
      : 0,
  }, 0.85);
}

// ─── Mood ────────────────────────────────────────────────────────────────────
function moodAgent(w: DataWindow): AgentObservation | null {
  if (!w.events.length) return null;
  const hour = new Date(w.windowStart).getHours();
  const socialPkgs = ['instagram', 'tiktok', 'snapchat', 'twitter', 'facebook'];
  const social = w.events.filter(e => socialPkgs.some(p => (e.packageName ?? '').includes(p)));

  const q = hour >= 23 && social.length > 10
    ? 'You were on social media late tonight. How are you feeling?'
    : undefined;

  return obs('mood', w, {
    hour_of_day: hour,
    is_night: hour < 6 || hour >= 22,
    social_events: social.length,
    total_events: w.events.length,
  }, 0.5, q);
}

// ─── Movement ────────────────────────────────────────────────────────────────
function movementAgent(w: DataWindow): AgentObservation | null {
  const locs = w.samples.filter(s => s.kind === 'location');
  const motion = w.samples.filter(s => s.kind === 'motion');
  if (!locs.length && !motion.length) return null;

  const speeds = locs.map(s => Number((s.data as Record<string, unknown>).speed ?? 0));
  const maxSpeed = speeds.length ? Math.max(...speeds) : 0;
  const avgSpeed = speeds.length ? speeds.reduce((a, b) => a + b) / speeds.length : 0;

  return obs('movement', w, {
    location_samples: locs.length,
    motion_samples: motion.length,
    max_speed_ms: Math.round(maxSpeed * 10) / 10,
    avg_speed_ms: Math.round(avgSpeed * 10) / 10,
    is_driving: maxSpeed > 10,
    is_walking: avgSpeed > 0.5 && avgSpeed < 2,
    is_stationary: avgSpeed < 0.2,
  }, 0.8);
}

// ─── Focus ───────────────────────────────────────────────────────────────────
function focusAgent(w: DataWindow): AgentObservation | null {
  if (!w.events.length) return null;

  const apps = new Set(w.events.map(e => e.packageName).filter(Boolean));
  const prodKeywords = ['docs', 'sheets', 'notion', 'calendar', 'email', 'gmail', 'outlook'];
  const prodApps = [...apps].filter(a => prodKeywords.some(k => (a ?? '').includes(k)));

  return obs('focus', w, {
    unique_apps: apps.size,
    app_switches: w.events.length,
    productivity_apps: prodApps.length,
    focus_score: Math.max(0, 100 - Math.round((w.events.length / 10) * 20)),
  }, 0.7);
}

// ─── Body ────────────────────────────────────────────────────────────────────
function bodyAgent(w: DataWindow): AgentObservation | null {
  const steps = w.samples.filter(s => s.kind === 'steps' || s.kind === 'wearable_steps');
  const stepTotal = steps.reduce((n, s) => n + Number((s.data as Record<string, unknown>).count ?? 0), 0);
  if (!stepTotal) return null;

  return obs('body', w, {
    steps: stepTotal,
    active: stepTotal > 500,
    sedentary: stepTotal < 100,
  }, 0.75);
}

// ─── Social ──────────────────────────────────────────────────────────────────
function socialAgent(w: DataWindow): AgentObservation | null {
  if (!w.events.length) return null;
  const pkgs = ['instagram', 'tiktok', 'snapchat', 'twitter', 'facebook', 'messenger', 'whatsapp', 'telegram', 'discord'];
  const social = w.events.filter(e => pkgs.some(p => (e.packageName ?? '').includes(p)));
  if (!social.length) return null;

  const apps = new Set(social.map(e => e.packageName));
  return obs('social', w, {
    social_events: social.length,
    apps_used: apps.size,
    apps: [...apps],
    social_pct: Math.round((social.length / w.events.length) * 100),
  }, 0.8);
}

// ─── Family ──────────────────────────────────────────────────────────────────
function familyAgent(w: DataWindow): AgentObservation | null {
  const phone = w.events.filter(e => ['phone', 'dialer', 'contacts'].some(k => (e.packageName ?? '').includes(k)));
  const msg = w.events.filter(e => ['messages', 'sms', 'whatsapp', 'messenger'].some(k => (e.packageName ?? '').includes(k)));
  if (!phone.length && !msg.length) return null;

  const hour = new Date(w.windowStart).getHours();
  return obs('family', w, {
    phone_events: phone.length,
    messaging_events: msg.length,
    evening_contact: hour >= 17 && hour <= 21,
    weekend: [0, 6].includes(new Date(w.windowStart).getDay()),
  }, 0.65);
}

// ─── Finance ─────────────────────────────────────────────────────────────────
function financeAgent(w: DataWindow): AgentObservation | null {
  const keywords = ['paypal', 'venmo', 'cashapp', 'amazon', 'bank', 'wallet', 'shop', 'store'];
  const finance = w.events.filter(e => keywords.some(k => (e.packageName ?? '').includes(k)));
  if (!finance.length) return null;

  return obs('finance', w, {
    finance_events: finance.length,
    apps: [...new Set(finance.map(e => e.packageName))],
    hour: new Date(w.windowStart).getHours(),
  }, 0.7);
}

// ─── Goals ───────────────────────────────────────────────────────────────────
function goalsAgent(w: DataWindow): AgentObservation | null {
  if (!w.samples.length && !w.events.length) return null;

  const stepTotal = w.samples
    .filter(s => s.kind === 'steps' || s.kind === 'wearable_steps')
    .reduce((n, s) => n + Number((s.data as Record<string, unknown>).count ?? 0), 0);

  return obs('goals', w, {
    data_richness: w.samples.length + w.events.length,
    has_health: w.samples.some(s => s.kind === 'wearable_heart_rate'),
    has_sleep: w.samples.some(s => s.kind === 'wearable_sleep'),
    has_location: w.samples.some(s => s.kind === 'location'),
    steps: stepTotal,
    app_events: w.events.length,
  }, 0.9);
}

// ─── Pipeline ────────────────────────────────────────────────────────────────

const AGENTS = [
  healthAgent, sleepAgent, moodAgent, movementAgent, focusAgent,
  bodyAgent, socialAgent, familyAgent, financeAgent, goalsAgent,
];

const KEY = 'bvjax:agentObs';
const MAX_OBS = 5_000;

let lock: Promise<unknown> = Promise.resolve();
const locked = <T>(fn: () => Promise<T>): Promise<T> => {
  const run = lock.then(fn, fn);
  lock = run.catch(() => undefined);
  return run;
};

export const getQueuedObservations = async (): Promise<AgentObservation[]> =>
  JSON.parse((await getBig(KEY)) ?? '[]');

export function queueObservations(list: AgentObservation[]): Promise<void> {
  return locked(async () => {
    const existing = await getQueuedObservations();
    const merged = [...existing, ...list].slice(-MAX_OBS);
    await setBig(KEY, JSON.stringify(merged));
  });
}

export function removeObservations(ids: Set<string>): Promise<void> {
  return locked(async () => {
    const existing = await getQueuedObservations();
    await setBig(KEY, JSON.stringify(existing.filter(o => !ids.has(o.id))));
  });
}

export async function runAgents(samples: Sample[], events: BehavioralEvent[]): Promise<AgentObservation[]> {
  const now = Date.now();
  const w: DataWindow = {
    windowStart: now - 15 * 60 * 1000,
    windowEnd: now,
    samples,
    events,
  };

  const results: AgentObservation[] = [];
  for (const agent of AGENTS) {
    try {
      const result = agent(w);
      if (result) results.push(result);
    } catch (e) {
      console.warn('[bvjax] agent error', e);
    }
  }

  if (results.length) await queueObservations(results);
  return results;
}
