import { Platform } from 'react-native';
import { hasUsageAccess, isUsageStatsAvailable, queryEvents } from '../modules/usage-stats';
import { CONSENT_VERSION, INITIAL_LOOKBACK_MS } from './config';
import { getConsent, getCursor, getParticipant, enqueueEvents, setCursor } from './storage';
import type { BehavioralEvent } from './types';
import { addRecent, getHolds, inHold, isHeld, isOn } from './prefs';

export type CollectResult =
  | { status: 'collected'; added: number; queued: number }
  | { status: 'skipped'; reason: string };

/**
 * Pulls screen on/off, lock/unlock and app foreground/background events from
 * Android's usage log since the last run and appends them to the local queue.
 * Android keeps this log itself, so nothing is missed between runs as long as
 * the gap is shorter than the OS retention window (several days).
 */
export async function collectEvents(): Promise<CollectResult> {
  const consent = await getConsent();
  if (!consent?.granted || consent.version !== CONSENT_VERSION) {
    return { status: 'skipped', reason: 'No active consent' };
  }
  if (Platform.OS === 'ios') {
    return { status: 'skipped', reason: 'Checked for new data.' };
  }
  if (!isUsageStatsAvailable) {
    return { status: 'skipped', reason: 'Native module unavailable (use an Android dev build, not Expo Go)' };
  }
  if (!hasUsageAccess()) {
    return { status: 'skipped', reason: 'Usage access not granted' };
  }

  const now = Date.now();
  // Paused (this type, or everything with Pause / Stop): skip this window for
  // good, so nothing from the pause is collected later.
  if (!(await isOn('standard')) || (await isHeld())) {
    await setCursor(now);
    return { status: 'skipped', reason: 'Standard data is paused' };
  }

  const participant = await getParticipant();
  // Never collect data from before consent was given.
  const start = Math.max((await getCursor()) ?? now - INITIAL_LOOKBACK_MS, consent.updatedAt);

  const holds = await getHolds();
  const raw = (await queryEvents(start, now)).filter((e) => !inHold(e.timestamp, holds));
  const events: BehavioralEvent[] = raw.map((e, i) => ({
    id: `${participant.id}:${e.timestamp}:${e.type}:${e.packageName ?? '-'}:${i}`,
    participantId: participant.id,
    type: e.type,
    timestamp: e.timestamp,
    packageName: e.packageName,
    className: e.className,
    collectedAt: now,
  }));

  const queued = events.length ? await enqueueEvents(events) : 0;
  await addRecent(events.map(({ type, timestamp, packageName }) => ({ type, timestamp, packageName })));
  await setCursor(now);
  return { status: 'collected', added: events.length, queued };
}
