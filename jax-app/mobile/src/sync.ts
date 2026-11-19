import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { API_URL, EVENTS_ENDPOINT, INGEST_KEY, SYNC_BATCH_SIZE } from './config';
import { getParticipant, getQueuedEvents, hasActiveConsent, removeEvents, setLastSync } from './storage';

export type SyncResult = { ok: boolean; sent: number; remaining: number; message: string };

let inFlight: Promise<SyncResult> | null = null;

/**
 * POSTs queued events to `${EXPO_PUBLIC_API_URL}/events` in batches.
 * Events are removed locally only after a 2xx response, so a failed sync is
 * retried next time. Payload:
 *   { participantId, device: {...}, sentAt, events: BehavioralEvent[] }
 */
export function syncEvents(): Promise<SyncResult> {
  inFlight ??= doSync().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function doSync(): Promise<SyncResult> {
  const finish = async (r: SyncResult) => {
    await setLastSync({ at: Date.now(), ok: r.ok, message: r.message });
    return r;
  };

  if (!(await hasActiveConsent())) {
    return finish({ ok: false, sent: 0, remaining: 0, message: 'No active consent' });
  }
  if (!API_URL) {
    const remaining = (await getQueuedEvents()).length;
    return finish({ ok: false, sent: 0, remaining, message: 'EXPO_PUBLIC_API_URL is not set' });
  }

  const participant = await getParticipant();
  const device = {
    platform: Platform.OS,
    osVersion: String(Platform.Version),
    appVersion: Constants.expoConfig?.version ?? null,
    appBuild: Application.nativeBuildVersion ?? null,
  };

  let sent = 0;
  while (true) {
    const batch = (await getQueuedEvents()).slice(0, SYNC_BATCH_SIZE);
    if (batch.length === 0) break;

    let res: Response;
    try {
      res = await fetch(EVENTS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Jax-Key': INGEST_KEY },
        body: JSON.stringify({
          participantId: participant.id,
          device,
          sentAt: Date.now(),
          events: batch,
        }),
      });
    } catch (err) {
      const remaining = (await getQueuedEvents()).length;
      return finish({ ok: false, sent, remaining, message: `Network error: ${String(err)}` });
    }

    if (!res.ok) {
      const remaining = (await getQueuedEvents()).length;
      return finish({ ok: false, sent, remaining, message: `Server responded ${res.status}` });
    }

    await removeEvents(new Set(batch.map((e) => e.id)));
    sent += batch.length;
  }

  return finish({ ok: true, sent, remaining: 0, message: `Synced ${sent} events` });
}
