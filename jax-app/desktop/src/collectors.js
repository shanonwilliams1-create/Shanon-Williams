// Turns what's happening on the computer into the same events the phone sends,
// so the same 5-agent pipeline reads both without changes:
//   - which app is in focus, and for how long  -> APP_FOREGROUND / APP_BACKGROUND
//   - at the keyboard vs away, asleep or off    -> SCREEN_ON / SCREEN_OFF
//   - screen locked / unlocked                  -> KEYGUARD_SHOWN / KEYGUARD_HIDDEN
//
// The server only accepts those six types. Desktop detail goes in `className`,
// which the server already stores (encrypted) and the agents ignore:
//   SCREEN_ON  className: startup | wake | unlock | active | collector_start
//   SCREEN_OFF className: shutdown | shutdown_unclean | sleep | lock | idle | collector_stop
//   APP_*      className: "browser" when the app is a web browser, else null
//
// Nothing else is read: no keystrokes, no screen contents, no files, no window
// titles, no site addresses.
const os = require('os');
const { powerMonitor } = require('electron');
const { APP_POLL_MS, IDLE_THRESHOLD_S, HEARTBEAT_MS } = require('./config');
const store = require('./store');
const { foregroundApp } = require('./foreground');

// Process names of common browsers (lower case). Only time in the browser is
// recorded, never which sites.
const BROWSERS = new Set([
  'chrome', 'msedge', 'firefox', 'brave', 'opera', 'vivaldi', 'iexplore', 'arc',
  'chromium', 'waterfox', 'librewolf', 'floorp', 'zen', 'thorium', 'yandex', 'duckduckgo',
]);
const isBrowser = (name) => !!name && BROWSERS.has(name.toLowerCase());

let active = false; // at the keyboard, awake, not locked
let locked = false;
let asleep = false;
let currentApp = null;
let appTimer = null;
let idleTimer = null;
let beatTimer = null;
let seq = 0;

function emit(type, { app = null, tag = null, at = Date.now() } = {}) {
  const id = store.getParticipantId();
  const now = Date.now();
  store.enqueue([
    {
      id: `${id}:${at}:${type}:${app ?? '-'}:${now}-${seq++}`,
      participantId: id,
      type,
      timestamp: at,
      packageName: app, // process name only (e.g. "chrome"); never a title
      className: app ? (isBrowser(app) ? 'browser' : null) : tag,
      collectedAt: now,
    },
  ]);
}

function heartbeat(clean = false) {
  store.setHeartbeat({ at: Date.now(), active, app: currentApp, clean });
}

function closeApp(at) {
  if (currentApp) emit('APP_BACKGROUND', { app: currentApp, at });
  currentApp = null;
}

function setApp(name) {
  if (name === currentApp) return;
  closeApp();
  currentApp = name || null;
  if (currentApp) emit('APP_FOREGROUND', { app: currentApp });
  heartbeat();
}

// Screen session ends. Only emits if a session is open, so every SCREEN_OFF
// has a matching SCREEN_ON (the agents flag orphan offs as a data problem).
function goAway(tag, at = Date.now()) {
  if (!active) return;
  closeApp(at);
  active = false;
  emit('SCREEN_OFF', { tag, at });
  heartbeat();
}

function goActive(tag) {
  if (active || locked || asleep) return;
  active = true;
  emit('SCREEN_ON', { tag });
  heartbeat();
  void pollApp();
}

async function pollApp() {
  if (!active) return;
  const name = await foregroundApp();
  if (active && name) setApp(name);
}

function pollIdle() {
  if (locked || asleep) return;
  const idle = powerMonitor.getSystemIdleTime(); // seconds since last keyboard/mouse input
  if (idle >= IDLE_THRESHOLD_S) goAway('idle', Date.now() - idle * 1000); // back-dated to last input
  else goActive('active');
}

function onLock() {
  if (locked) return;
  goAway('lock');
  locked = true;
  emit('KEYGUARD_SHOWN', { tag: 'lock' });
}
function onUnlock() {
  if (!locked) return;
  locked = false;
  emit('KEYGUARD_HIDDEN', { tag: 'unlock' });
  goActive('unlock');
}
function onSuspend() {
  goAway('sleep');
  asleep = true;
  heartbeat();
}
function onResume() {
  asleep = false;
  goActive('wake');
}

// On start, close out the last run if the computer was shut down or the app
// was killed without a clean stop, and record when the computer booted.
function recoverPreviousRun() {
  const prev = store.getHeartbeat();
  const bootAt = Date.now() - os.uptime() * 1000;
  if (prev && !prev.clean) {
    if (prev.app) emit('APP_BACKGROUND', { app: prev.app, at: prev.at });
    if (prev.active) emit('SCREEN_OFF', { tag: bootAt > prev.at ? 'shutdown' : 'shutdown_unclean', at: prev.at });
  }
  // Booted since we last saw the computer (or first run, freshly booted).
  const freshBoot = prev ? bootAt > prev.at : os.uptime() < 10 * 60;
  return freshBoot ? bootAt : null;
}

function start() {
  const bootAt = recoverPreviousRun();
  locked = false;
  asleep = false;
  active = true;
  emit('SCREEN_ON', bootAt ? { tag: 'startup', at: bootAt } : { tag: 'collector_start' });
  heartbeat();

  powerMonitor.on('lock-screen', onLock);
  powerMonitor.on('unlock-screen', onUnlock);
  powerMonitor.on('suspend', onSuspend);
  powerMonitor.on('resume', onResume);
  appTimer = setInterval(pollApp, APP_POLL_MS);
  idleTimer = setInterval(pollIdle, APP_POLL_MS);
  beatTimer = setInterval(() => heartbeat(), HEARTBEAT_MS);
  void pollApp();
}

// tag: why collection stopped ("shutdown", "collector_stop"). Pass null to stop
// without writing anything (used when consent is withdrawn).
function stop(tag = 'collector_stop') {
  clearInterval(appTimer);
  clearInterval(idleTimer);
  clearInterval(beatTimer);
  appTimer = idleTimer = beatTimer = null;
  powerMonitor.removeListener('lock-screen', onLock);
  powerMonitor.removeListener('unlock-screen', onUnlock);
  powerMonitor.removeListener('suspend', onSuspend);
  powerMonitor.removeListener('resume', onResume);
  if (tag) goAway(tag);
  active = false;
  currentApp = null;
  heartbeat(true);
}

const isRunning = () => !!appTimer;
// At the keyboard right now: awake, unlocked, used in the last 5 minutes.
const isActive = () => isRunning() && active && !locked && !asleep;
// Awake and unlocked, whether or not anyone is at the keyboard (family room mode).
const isAwake = () => isRunning() && !locked && !asleep;

module.exports = { start, stop, isRunning, isActive, isAwake, isBrowser };
