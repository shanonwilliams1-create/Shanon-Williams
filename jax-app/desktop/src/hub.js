// Brantvale Jax desktop — unified data hub.
//
// All 20 datasets live here as a named registry. Any module can:
//
//   const hub = require('./hub');
//
//   hub.get('topicSettings')          // read one dataset by name
//   hub.set('topicSettings', { ... }) // write one dataset by name
//   hub.snapshot()                    // read all 20 at once
//   hub.related('topicSettings')      // read that dataset + every dataset it links to
//   hub.names()                       // ['participant', 'consent', ...]
//   hub.meta('topicSettings')         // { description, file, links }
//
// Order doesn't matter — call them in whatever order you need.
// Every dataset is independent; connections are listed in `links` for reference.
//
// Connection map (what each dataset depends on or feeds into):
//
//   participant ──► all (ID embedded in every queued event)
//   consent ──────► queue, topicSettings, questionSettings, family, recording, wellbeingLog
//   secret ───────► mediaQueue (sent with every upload)
//   heartbeat ────► appDailyStats, screenTimeDaily (tracks active state)
//   queue ────────► lastSync (drains on sync), appDailyStats, screenTimeDaily
//   paused ───────► queue (no events while paused)
//   pauseUntil ───► paused (auto-clears when time passes)
//   family ───────► wellbeingLog (member IDs referenced in check-ins)
//   recording ────► mediaQueue (settings gate what gets recorded)
//   topicSettings ► questionSettings, wellbeingLog (topics open new questions + check-ins)
//   questionSettings ► notificationLog (pops notifications on schedule)
//   alertLog ─────► notificationLog (admin alerts shown as notifications)
//   appDailyStats ◄─ queue (APP_FOREGROUND / APP_BACKGROUND events feed it)
//   screenTimeDaily ◄ queue (SCREEN_ON / SCREEN_OFF events feed it)

const store = require('./store');

// ---------------------------------------------------------------------------
// Registry — one entry per dataset.
//   file:  the JSON file in Electron userData this writes to
//   links: other dataset names this one connects to (read or write direction)
//   get:   reads and returns the current value
//   set:   writes a new value (omitted when the dataset is managed internally)
// ---------------------------------------------------------------------------
const REGISTRY = {
  // 1
  participant: {
    file: 'participant.json',
    description: 'Permanent BV-XXXXXXXX device identity',
    links: ['consent', 'queue', 'heartbeat', 'secret', 'wellbeingLog'],
    get: () => ({ id: store.getParticipantId() }),
  },
  // 2
  consent: {
    file: 'consent.json',
    description: 'Whether data collection is agreed to, and which version',
    links: ['participant', 'consentRecord', 'queue', 'topicSettings', 'questionSettings', 'family', 'recording', 'wellbeingLog'],
    get: store.getConsent,
    set: (v) => store.setConsent(v.granted, v.version),
  },
  // 3
  consentRecord: {
    file: 'consentRecord.json',
    description: 'Pending read-through record waiting for server confirmation',
    links: ['consent', 'participant'],
    get: store.getPendingConsentRecord,
    set: store.setPendingConsentRecord,
  },
  // 4
  secret: {
    file: 'secret.json',
    description: 'Per-install hex secret sent with uploads and settings calls',
    links: ['participant', 'mediaQueue'],
    get: () => ({ secret: store.getDeviceSecret() }),
  },
  // 5
  heartbeat: {
    file: 'heartbeat.json',
    description: 'Last known app state; used to close out a killed or crashed run',
    links: ['participant', 'appDailyStats', 'screenTimeDaily'],
    get: store.getHeartbeat,
    set: store.setHeartbeat,
  },
  // 6
  queue: {
    file: 'queue.json',
    description: 'Ring buffer of APP/SCREEN/KEYGUARD events waiting to sync',
    links: ['participant', 'consent', 'paused', 'lastSync', 'appDailyStats', 'screenTimeDaily'],
    get: store.getQueue,
  },
  // 7
  paused: {
    file: 'paused.json',
    description: 'Manual pause flag — collection stops while true',
    links: ['queue', 'pauseUntil'],
    get: store.getPaused,
    set: store.setPaused,
  },
  // 8
  pauseUntil: {
    file: 'pauseUntil.json',
    description: '"We have company" timed pause — auto-clears at this epoch-ms time',
    links: ['paused'],
    get: store.getPauseUntil,
    set: store.setPauseUntil,
  },
  // 9
  family: {
    file: 'family.json',
    description: 'Household member list (local copy from server)',
    links: ['consent', 'wellbeingLog'],
    get: store.getFamily,
    set: store.setFamily,
  },
  // 10
  recording: {
    file: 'recording.json',
    description: 'What the person has allowed Jax to record (mic, camera, background)',
    links: ['consent', 'mediaQueue'],
    get: store.getRecording,
    set: store.setRecording,
  },
  // 11
  mediaQueue: {
    file: 'media.json',
    description: 'Completed recordings waiting to upload',
    links: ['recording', 'secret', 'participant'],
    get: store.getMediaQueue,
    set: store.setMediaQueue,
  },
  // 12
  importedVideos: {
    file: 'importedVideos.json',
    description: 'Dedup fingerprints for videos already imported from the Jax folder',
    links: ['mediaQueue'],
    get: store.getImportedVideos ?? (() => []),
  },
  // 13
  lastSync: {
    file: 'lastSync.json',
    description: 'Timestamp and counters from the most recent successful sync',
    links: ['queue'],
    get: store.getLastSync,
    set: store.setLastSync,
  },
  // 14
  topicSettings: {
    file: 'topicSettings.json',
    description: 'Local cache of sensitive-topic on/off flags (server is source of truth)',
    links: ['consent', 'questionSettings', 'wellbeingLog'],
    get: store.getTopicSettings,
    set: store.setTopicSettings,
  },
  // 15
  questionSettings: {
    file: 'questionSettings.json',
    description: 'Pop-up question schedule cached from /question-settings',
    links: ['topicSettings', 'notificationLog'],
    get: store.getQuestionSettings,
    set: store.setQuestionSettings,
  },
  // 16
  notificationLog: {
    file: 'notificationLog.json',
    description: 'Rolling history of system notifications shown on this machine',
    links: ['questionSettings', 'alertLog'],
    get: store.getNotificationLog,
  },
  // 17
  appDailyStats: {
    file: 'appDailyStats.json',
    description: 'Per-day foreground-time totals by app name (90-day window)',
    links: ['queue', 'heartbeat'],
    get: store.getAppDailyStats,
  },
  // 18
  screenTimeDaily: {
    file: 'screenTimeDaily.json',
    description: 'Per-day screen-on totals and session counts (90-day window)',
    links: ['queue', 'heartbeat'],
    get: store.getScreenTimeDaily,
  },
  // 19
  wellbeingLog: {
    file: 'wellbeingLog.json',
    description: 'Wellbeing check-in answers queued until server confirms them',
    links: ['consent', 'family', 'topicSettings', 'participant'],
    get: store.getWellbeingLog,
  },
  // 20
  alertLog: {
    file: 'alertLog.json',
    description: 'Server-pushed admin alerts and their read state',
    links: ['notificationLog'],
    get: store.getAlertLog,
  },
  // 21
  perfectRun: {
    file: 'perfectRun.json',
    description: 'Log of every perfect-run system check — stands alone, no cross-links',
    links: [],
    get: store.getPerfectRunLog,
  },

  // Brantvale Max Series — content datasets. Stand alone. Never part of the run.
  DS1: {
    file: 'src/max-series/DS1.json',
    description: 'Brantvale Max Series — DS1: The Sculptor (Chemistry / Atmospheric Synthesizer)',
    links: [],
    get: () => require('./max-series/DS1.json'),
  },
  DS2: {
    file: 'src/max-series/DS2.json',
    description: 'Brantvale Max Series — DS2: The Forge (Extreme heat / Chalk / Signal decoding / Huffman corruption)',
    links: [],
    get: () => require('./max-series/DS2.json'),
  },
  DS3: {
    file: 'src/max-series/DS3.json',
    description: 'Brantvale Max Series — DS3: The Garden (Biology / Life-condition engine / Field Medic hidden trade)',
    links: [],
    get: () => require('./max-series/DS3.json'),
  },
  DS4: {
    file: 'src/max-series/DS4.json',
    description: 'Brantvale Max Series — DS4: The Pressure Well (92atm / Charcoal / Cooking problem / Quicksort corruption)',
    links: [],
    get: () => require('./max-series/DS4.json'),
  },
  DS5: {
    file: 'src/max-series/DS5.json',
    description: 'Brantvale Max Series — DS5: The Dealership Salesman (Social Science / Watercolor / Rigger hidden trade)',
    links: [],
    get: () => require('./max-series/DS5.json'),
  },
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

// All 20 dataset names in definition order.
function names() {
  return Object.keys(REGISTRY);
}

// Metadata for one dataset: description, file, links — but not the data itself.
function meta(name) {
  const r = REGISTRY[name];
  if (!r) throw new Error(`[hub] Unknown dataset: "${name}". Valid names: ${names().join(', ')}`);
  return { name, description: r.description, file: r.file, links: r.links, writable: !!r.set };
}

// Read one dataset by name. Returns the current value from disk.
function get(name) {
  const r = REGISTRY[name];
  if (!r) throw new Error(`[hub] Unknown dataset: "${name}". Valid names: ${names().join(', ')}`);
  return r.get();
}

// Write one dataset by name. Throws if the dataset has no setter.
function set(name, value) {
  const r = REGISTRY[name];
  if (!r) throw new Error(`[hub] Unknown dataset: "${name}". Valid names: ${names().join(', ')}`);
  if (!r.set) throw new Error(`[hub] Dataset "${name}" is managed internally and cannot be set directly`);
  return r.set(value);
}

// Read all 20 datasets at once. Returns { name: value } for every entry.
function snapshot() {
  return Object.fromEntries(names().map((n) => [n, get(n)]));
}

// Read one dataset plus every dataset it links to.
// Useful for a settings panel that needs context — e.g. topicSettings also
// returns questionSettings, wellbeingLog, and consent without extra calls.
function related(name) {
  const r = REGISTRY[name];
  if (!r) throw new Error(`[hub] Unknown dataset: "${name}". Valid names: ${names().join(', ')}`);
  const result = { [name]: get(name) };
  for (const linked of r.links) {
    if (REGISTRY[linked]) result[linked] = get(linked);
  }
  return result;
}

// List which datasets can be written to.
function writableNames() {
  return names().filter((n) => !!REGISTRY[n].set);
}

module.exports = { names, meta, get, set, snapshot, related, writableNames };
