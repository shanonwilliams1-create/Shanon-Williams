// Sends queued events to the same backend the phone uses, every 15 minutes.
// Events are removed locally only after the server accepts them, so nothing is
// lost if the computer is offline.
const { app } = require('electron');
const { API_BASE, INGEST_KEY, SYNC_BATCH_SIZE } = require('./config');
const { getParticipantId, getQueue, removeIds, setLastSync, idToWatermark } = require('./store');

let inFlight = false;

async function sync() {
  if (inFlight) return;
  inFlight = true;
  try {
    const id = getParticipantId();
    const device = { platform: 'windows', osVersion: process.getSystemVersion?.() || process.platform, appVersion: app.getVersion(), appBuild: app.getVersion(), kind: 'desktop' };
    let sent = 0;
    while (true) {
      const batch = getQueue().slice(0, SYNC_BATCH_SIZE);
      if (!batch.length) break;
      let res;
      try {
        res = await fetch(`${API_BASE}/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Jax-Key': INGEST_KEY },
          body: JSON.stringify({ participantId: id, watermark: idToWatermark(id), device, sentAt: Date.now(), events: batch }),
        });
      } catch (e) {
        setLastSync({ at: Date.now(), ok: false, message: `Network error: ${e.message}` });
        return;
      }
      if (!res.ok) {
        setLastSync({ at: Date.now(), ok: false, message: `Server responded ${res.status}` });
        return;
      }
      removeIds(batch.map((e) => e.id));
      sent += batch.length;
    }
    setLastSync({ at: Date.now(), ok: true, message: `Synced ${sent} events` });
  } finally {
    inFlight = false;
  }
}

module.exports = { sync };
