// Local state on disk (in Electron's userData folder): the participant ID,
// consent record, and the queue of events waiting to sync. No collected data
// ever lives anywhere else on the machine.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app } = require('electron');
const { MAX_QUEUED_EVENTS } = require('./config');

const dir = () => app.getPath('userData');
const file = (name) => path.join(dir(), name);
const readJson = (name, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(file(name), 'utf8'));
  } catch {
    return fallback;
  }
};
// Write to a temp file then rename, so a power cut mid-write can't corrupt
// the file and lose the unsent queue.
const writeJson = (name, value) => {
  try {
    const tmp = file(name) + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(value));
    fs.renameSync(tmp, file(name));
  } catch (e) {
    console.error('[jax] write failed', name, e.message);
  }
};

// Crockford base32 (no I, L, O, U): easy to read aloud. Same BV-XXXXXXXX shape
// as the phone app.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function newDeviceId() {
  const bytes = crypto.randomBytes(8);
  let id = 'BV-';
  for (const b of bytes) id += ALPHABET[b % 32];
  return id;
}

function getParticipantId() {
  const p = readJson('participant.json', null);
  if (p && p.id) return p.id;
  const id = newDeviceId();
  writeJson('participant.json', { id, createdAt: Date.now() });
  return id;
}

const getConsent = () => readJson('consent.json', null);
const setConsent = (granted, version) => writeJson('consent.json', { granted, version, updatedAt: Date.now() });

// Event queue -----------------------------------------------------------------
let queue = null;
const load = () => (queue ??= readJson('queue.json', []));
function enqueue(events) {
  if (!events.length) return;
  const q = load();
  q.push(...events);
  queue = q.length > MAX_QUEUED_EVENTS ? q.slice(-MAX_QUEUED_EVENTS) : q;
  writeJson('queue.json', queue);
}
const getQueue = () => load().slice();
function removeIds(ids) {
  const set = new Set(ids);
  queue = load().filter((e) => !set.has(e.id));
  writeJson('queue.json', queue);
}
function clearAll() {
  queue = [];
  writeJson('queue.json', []);
}

const getHeartbeat = () => readJson('heartbeat.json', null);
const setHeartbeat = (v) => writeJson('heartbeat.json', v);

const getPaused = () => !!readJson('paused.json', false);
const setPaused = (v) => writeJson('paused.json', !!v);

// Per-install secret sent with media uploads and settings (same scheme as the
// phone: the server ties the device ID to the first secret it sees).
function getDeviceSecret() {
  const s = readJson('secret.json', null);
  if (s && s.secret) return s.secret;
  const secret = crypto.randomBytes(32).toString('hex');
  writeJson('secret.json', { secret });
  return secret;
}

// Recording settings. All off by default.
//   microphone / camera: may the person make Start/Stop recordings
//   background: 'off' | 'audio' | 'video'
const RECORDING_DEFAULTS = { microphone: false, camera: false, background: 'off', until: null }; // until: "Record for…" timer end (ms), null = 24/7
const getRecording = () => ({ ...RECORDING_DEFAULTS, ...readJson('recording.json', {}) });
const setRecording = (v) => writeJson('recording.json', { ...getRecording(), ...v, updatedAt: Date.now() });

// Recordings waiting to upload: { id, kind, mime, file, recordedAt, background }
const mediaDir = () => {
  const d = path.join(dir(), 'media');
  fs.mkdirSync(d, { recursive: true });
  return d;
};
const getMediaQueue = () => readJson('media.json', []);
const setMediaQueue = (q) => writeJson('media.json', q);
function clearMedia() {
  for (const m of getMediaQueue()) { try { fs.unlinkSync(m.file); } catch {} }
  setMediaQueue([]);
}

// Family (local copy of what the server says): { on, members: [{ name, role }] }
const getFamily = () => readJson('family.json', { on: false, members: [] });
const setFamily = (v) => writeJson('family.json', { ...v, updatedAt: Date.now() });

// "We have company": collection paused until this time (ms), then resumes on its own.
const getPauseUntil = () => Number(readJson('pauseUntil.json', 0)) || 0;
const setPauseUntil = (v) => writeJson('pauseUntil.json', Number(v) || 0);

// Videos from the "Jax videos" folder that were sent but could not be moved
// to "Sent" (name|size), so they are never sent twice.
const getImportedVideos = () => readJson('importedVideos.json', []);
const isVideoImported = (key) => getImportedVideos().includes(key);
const markVideoImported = (key) => writeJson('importedVideos.json', [...getImportedVideos(), key].slice(-2000));

// Photo library folders: folders the person pointed Jax at to process in full.
// Files are never moved — just marked done so they are never sent twice.
// Uses a hash map (object) so it scales to tens of thousands of files.
const getLibraryFolders = () => readJson('libraryFolders.json', []);
const addLibraryFolder = (d) => { const f = getLibraryFolders(); if (!f.includes(d)) writeJson('libraryFolders.json', [...f, d]); };
const removeLibraryFolder = (d) => writeJson('libraryFolders.json', getLibraryFolders().filter(x => x !== d));
const getLibraryDone = () => readJson('libraryDone.json', {});
const isLibraryDone = (key) => !!getLibraryDone()[key];
const markLibraryDone = (key) => { const m = getLibraryDone(); m[key] = 1; writeJson('libraryDone.json', m); };

// The consent read-through record, until the server has it.
const getPendingConsentRecord = () => readJson('consentRecord.json', null);
const setPendingConsentRecord = (v) => writeJson('consentRecord.json', v);

const getLastSync = () => readJson('lastSync.json', null);
const setLastSync = (v) => writeJson('lastSync.json', v);

module.exports = {
  dir, getParticipantId, newDeviceId, resetParticipant: () => {
    // New ID gets a new secret too.
    const id = newDeviceId();
    writeJson('participant.json', { id, createdAt: Date.now() });
    writeJson('secret.json', { secret: crypto.randomBytes(32).toString('hex') });
    return id;
  },
  getConsent, setConsent, getHeartbeat, setHeartbeat, getPaused, setPaused, getDeviceSecret, getRecording, setRecording, mediaDir, getMediaQueue, setMediaQueue, clearMedia, enqueue, getQueue, removeIds, clearAll, getLastSync, setLastSync, getFamily, setFamily, getPauseUntil, setPauseUntil, isVideoImported, markVideoImported, getLibraryFolders, addLibraryFolder, removeLibraryFolder, isLibraryDone, markLibraryDone, getPendingConsentRecord, setPendingConsentRecord,
};
