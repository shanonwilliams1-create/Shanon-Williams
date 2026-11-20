// Recordings: keep each file on disk until it uploads, then delete it.
// Uploads go to the same endpoint and AI filter as the phone's recordings
// (POST /api/jax/media). Nothing is usable until that filter has checked it:
// it deletes anything with a child, more than one person, or more than one voice.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { API_BASE, INGEST_KEY } = require('./config');
const store = require('./store');

const KINDS = { audio: { kind: 'microphone', mime: 'audio/mp4', ext: 'm4a' }, video: { kind: 'video', mime: 'video/mp4', ext: 'mp4' } };

function headers(extra = {}) {
  return {
    'X-Jax-Key': INGEST_KEY,
    'X-Jax-Device': store.getParticipantId(),
    'X-Jax-Secret': store.getDeviceSecret(),
    ...extra,
  };
}

// The server answers 403 "secret does not match" if another install already
// uses this ID. Take a fresh ID (and secret) once and try again.
async function secretClash(res) {
  if (res.status !== 403) return false;
  const j = await res.json().catch(() => ({}));
  return String(j.error || '').includes('secret does not match');
}

// type: 'audio' | 'video'. bytes: Buffer. background: true for background clips.
function saveRecording(type, bytes, recordedAt, background) {
  const k = KINDS[type];
  if (!k || !bytes?.length) return null;
  const id = `${k.kind}-${background ? 'bg-' : ''}${recordedAt}-${crypto.randomBytes(3).toString('hex')}`;
  const file = path.join(store.mediaDir(), `${id}.${k.ext}`);
  fs.writeFileSync(file, bytes);
  store.setMediaQueue([...store.getMediaQueue(), { id, kind: k.kind, mime: k.mime, file, recordedAt, background: !!background }]);
  void uploadMedia().catch(() => {});
  return id;
}

// Queue a file already on disk (used by the "Jax videos" folder).
function queueFile({ id, kind, mime, file, recordedAt }) {
  store.setMediaQueue([...store.getMediaQueue(), { id, kind, mime, file, recordedAt, background: false, imported: true }]);
}

let uploading = null;
function uploadMedia() {
  uploading ??= doUpload().finally(() => { uploading = null; });
  return uploading;
}

async function doUpload() {
  let sent = 0, reIded = false;
  for (const item of store.getMediaQueue()) {
    if (!fs.existsSync(item.file)) { drop(item.id); continue; }
    const res = await fetch(`${API_BASE}/media`, {
      method: 'POST',
      headers: headers({
        'Content-Type': item.mime,
        'X-Jax-Media-Kind': item.kind,
        'X-Jax-Media-Id': item.id,
        'X-Jax-Recorded-At': String(item.recordedAt),
      }),
      body: fs.readFileSync(item.file),
    });
    if (!res.ok) {
      if (!reIded && (await secretClash(res))) { store.resetParticipant(); reIded = true; return doUpload(); }
      throw new Error(`Upload failed: ${res.status}`);
    }
    try { fs.unlinkSync(item.file); } catch {}
    drop(item.id);
    sent++;
  }
  return sent;
}
const drop = (id) => store.setMediaQueue(store.getMediaQueue().filter((m) => m.id !== id));

// Tell the server which recording types are on, so it is logged with a date
// (same /settings call and type names as the phone).
async function sendSettings() {
  const r = store.getRecording();
  try {
    await fetch(`${API_BASE}/settings`, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ dataTypes: {
        microphone: r.microphone || r.background !== 'off',
        camera: r.camera || r.background === 'video',
      } }),
    });
  } catch {}
}

module.exports = { saveRecording, queueFile, uploadMedia, sendSettings, headers };
