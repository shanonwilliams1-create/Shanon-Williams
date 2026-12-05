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

// Watermark: each Crockford character maps to a unique emoji/symbol.
// Same ID → same watermark every time. Fully reversible.
// Embed in outgoing data so the mark travels with the record.
const MARK_CHARS = ['★','◆','▲','●','■','◎','⊕','⊗','☀','☽','⚡','❄','🔥','💧','🌊','🌪','🌈','⚓','🔮','💎','🗝','🎭','🎯','🎲','🧿','🌀','🔯','⚜','🏵','🎪','🌸','🍀'];
function idToWatermark(id) {
  return [...(id || '').replace(/^BV-/, '').toUpperCase()]
    .map(ch => { const i = ALPHABET.indexOf(ch); return i >= 0 ? MARK_CHARS[i] : ch; })
    .join('');
}
function watermarkToId(mark) {
  const payload = [...(mark || '')]
    .map(ch => { const i = MARK_CHARS.indexOf(ch); return i >= 0 ? ALPHABET[i] : ch; })
    .join('');
  return payload ? 'BV-' + payload : '';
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

// The consent read-through record, until the server has it.
const getPendingConsentRecord = () => readJson('consentRecord.json', null);
const setPendingConsentRecord = (v) => writeJson('consentRecord.json', v);

const getLastSync = () => readJson('lastSync.json', null);
const setLastSync = (v) => writeJson('lastSync.json', v);

// 14. Topic settings — local cache of sensitive-topic on/off flags (server is source of truth).
const TOPIC_DEFAULTS = { religion: false, politics: false, health: false, race_ethnicity: false, sexual_orientation_gender: false, sex_life: false, ethics_values: false };
const getTopicSettings = () => ({ ...TOPIC_DEFAULTS, ...readJson('topicSettings.json', {}) });
const setTopicSettings = (v) => writeJson('topicSettings.json', { ...getTopicSettings(), ...v, updatedAt: Date.now() });

// 15. Question settings — pop-up cadence cached from /question-settings.
const QUESTION_SETTING_DEFAULTS = { everyMinutes: 30, fromHour: 9, toHour: 21 };
const getQuestionSettings = () => ({ ...QUESTION_SETTING_DEFAULTS, ...readJson('questionSettings.json', {}) });
const setQuestionSettings = (v) => writeJson('questionSettings.json', { ...getQuestionSettings(), ...v, updatedAt: Date.now() });

// 16. Notification log — rolling history of system notifications shown on this machine (capped at 500).
const MAX_NOTIFICATION_LOG = 500;
const getNotificationLog = () => readJson('notificationLog.json', []);
function appendNotification(entry) {
  const log = getNotificationLog();
  log.push(entry);
  writeJson('notificationLog.json', log.length > MAX_NOTIFICATION_LOG ? log.slice(-MAX_NOTIFICATION_LOG) : log);
}
function markNotificationClicked(id) {
  const log = getNotificationLog().map((n) => n.id === id ? { ...n, clickedAt: Date.now() } : n);
  writeJson('notificationLog.json', log);
}

// 17. App daily stats — per-day foreground-time totals by app name. Pruned after 90 days.
const APP_STATS_MAX_DAYS = 90;
const getAppDailyStats = () => readJson('appDailyStats.json', {});
function recordAppTime(appName, ms) {
  const today = new Date().toISOString().slice(0, 10);
  const stats = getAppDailyStats();
  if (!stats[today]) stats[today] = {};
  stats[today][appName] = (stats[today][appName] || 0) + ms;
  const cutoff = new Date(Date.now() - APP_STATS_MAX_DAYS * 86400000).toISOString().slice(0, 10);
  for (const day of Object.keys(stats)) { if (day < cutoff) delete stats[day]; }
  writeJson('appDailyStats.json', stats);
}

// 18. Screen time daily — per-day screen-on totals and session counts. Same 90-day window.
const getScreenTimeDaily = () => readJson('screenTimeDaily.json', {});
function recordScreenSession(onMs) {
  const today = new Date().toISOString().slice(0, 10);
  const stats = getScreenTimeDaily();
  if (!stats[today]) stats[today] = { onMs: 0, sessions: 0 };
  stats[today].onMs += onMs;
  stats[today].sessions += 1;
  const cutoff = new Date(Date.now() - APP_STATS_MAX_DAYS * 86400000).toISOString().slice(0, 10);
  for (const day of Object.keys(stats)) { if (day < cutoff) delete stats[day]; }
  writeJson('screenTimeDaily.json', stats);
}

// 19. Wellbeing log — check-in answers queued until the server confirms them (capped at 1 000).
const MAX_WELLBEING_LOG = 1000;
const getWellbeingLog = () => readJson('wellbeingLog.json', []);
function appendWellbeing(entry) {
  const log = getWellbeingLog();
  log.push(entry);
  writeJson('wellbeingLog.json', log.length > MAX_WELLBEING_LOG ? log.slice(-MAX_WELLBEING_LOG) : log);
}
function removeWellbeingIds(ids) {
  const set = new Set(ids);
  writeJson('wellbeingLog.json', getWellbeingLog().filter((e) => !set.has(e.id)));
}

// 20. Alert log — server-pushed admin alerts with read state.
const getAlertLog = () => readJson('alertLog.json', []);
function upsertAlerts(incoming) {
  const existing = getAlertLog();
  const map = new Map(existing.map((a) => [a.id, a]));
  for (const a of incoming) { if (!map.has(a.id)) map.set(a.id, { ...a, readAt: null }); }
  writeJson('alertLog.json', [...map.values()]);
}
function markAlertRead(id) {
  writeJson('alertLog.json', getAlertLog().map((a) => a.id === id ? { ...a, readAt: Date.now() } : a));
}
const unreadAlertCount = () => getAlertLog().filter((a) => !a.readAt).length;

// 21. Perfect run log — record of every system-check run; stands alone.
const MAX_PERFECT_RUN_LOG = 100;
const getPerfectRunLog = () => readJson('perfectRun.json', []);
function appendPerfectRun(result) {
  const log = getPerfectRunLog();
  log.push(result);
  writeJson('perfectRun.json', log.length > MAX_PERFECT_RUN_LOG ? log.slice(-MAX_PERFECT_RUN_LOG) : log);
}
const clearPerfectRunLog = () => writeJson('perfectRun.json', []);

module.exports = {
  dir, getParticipantId, newDeviceId, idToWatermark, watermarkToId, resetParticipant: () => {
    // New ID gets a new secret too.
    const id = newDeviceId();
    writeJson('participant.json', { id, createdAt: Date.now() });
    writeJson('secret.json', { secret: crypto.randomBytes(32).toString('hex') });
    return id;
  },
  getConsent, setConsent, getHeartbeat, setHeartbeat, getPaused, setPaused, getDeviceSecret, getRecording, setRecording, mediaDir, getMediaQueue, setMediaQueue, clearMedia, enqueue, getQueue, removeIds, clearAll, getLastSync, setLastSync, getFamily, setFamily, getPauseUntil, setPauseUntil, getImportedVideos, isVideoImported, markVideoImported, getPendingConsentRecord, setPendingConsentRecord,
  // datasets 14-20
  getTopicSettings, setTopicSettings,
  getQuestionSettings, setQuestionSettings,
  getNotificationLog, appendNotification, markNotificationClicked,
  getAppDailyStats, recordAppTime,
  getScreenTimeDaily, recordScreenSession,
  getWellbeingLog, appendWellbeing, removeWellbeingIds,
  getAlertLog, upsertAlerts, markAlertRead, unreadAlertCount,
  // dataset 21
  getPerfectRunLog, appendPerfectRun, clearPerfectRunLog,
};
