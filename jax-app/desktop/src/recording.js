// Camera / microphone recording. Everything is off until the person turns it
// on in Recording settings.
//   - Start/Stop: the person opens the Record window and starts and stops it
//     (up to 10 minutes), same as the phone.
//   - Background clips (separate opt-in): a 1-minute clip at most every 30
//     minutes, only while the person is at the keyboard. The tray icon is red
//     and a notice shows for every clip; the person can stop it (and it is
//     thrown away) from the tray.
//   - Family mode (family.js): when a family is set up, background clips may
//     also run while nobody is at the keyboard (the computer can face the
//     room), but never while it is locked or asleep.
//   - Every clip shows a red "Recording" sign on screen, on top of everything,
//     with a big Stop button anyone in the room can press.
// Files go through the same upload and AI filter as the phone (media.js).
const path = require('path');
const { BrowserWindow, ipcMain, session, Notification, powerMonitor } = require('electron');
const cfg = require('./config');
const store = require('./store');
const collectors = require('./collectors');
const media = require('./media');

const page = (name) => path.join(__dirname, '..', 'renderer', name);
const preload = page('preload-rec.js');

let hooks = null; // { hasConsent, isPaused, onChange, familyOn }
let recordWin = null, settingsWin = null, bgWin = null, signWin = null;
let manualRecording = false;
let clipRunning = false;
let nextClipAt = 0;
let scheduler = null;

const isRecording = () => manualRecording || clipRunning;
const allowed = () => hooks.hasConsent() && !hooks.isPaused();

function win(file, opts) {
  const [name, hash] = file.split('#');
  const w = new BrowserWindow({
    resizable: false, title: 'Brantvale Jax', icon: page('../assets/tray.png'),
    webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: true, ...(opts.web || {}) },
    ...opts.win,
  });
  w.setMenuBarVisibility(false);
  w.loadFile(page(name), hash ? { hash } : undefined);
  return w;
}

function openRecord() {
  const s = store.getRecording();
  if (!allowed() || !(s.microphone || s.camera)) return;
  if (recordWin) return recordWin.focus();
  recordWin = win('record.html', { win: { width: 600, height: 720 } });
  recordWin.on('closed', () => { recordWin = null; setManual(false); });
}

function openSettings() {
  if (!hooks.hasConsent()) return;
  if (settingsWin) return settingsWin.focus();
  settingsWin = win('recording-settings.html', { win: { width: 660, height: 860 } });
  settingsWin.on('closed', () => (settingsWin = null));
}

function setManual(on) {
  manualRecording = on;
  hooks.onChange();
}

// Camera / mic permission: only our own Record and background pages, and only
// for what the person has turned on.
function mediaAllowed(wc) {
  const s = store.getRecording();
  if (!allowed()) return false;
  if (recordWin && wc === recordWin.webContents) return s.microphone || s.camera;
  if (bgWin && wc === bgWin.webContents) return s.background !== 'off';
  return false;
}

// ── Background clips ─────────────────────────────────────────────────────────
function ensureBgWin() {
  if (bgWin) return bgWin;
  bgWin = win('background.html', { win: { show: false, skipTaskbar: true }, web: { backgroundThrottling: false } });
  bgWin.on('closed', () => { bgWin = null; clipRunning = false; hideSign(); hooks.onChange(); });
  return bgWin;
}

function scheduleFirst() {
  nextClipAt = Date.now() + cfg.BG_FIRST_DELAY_MS;
}

// "Record for…" timer: background clips stay on until this time, then turn
// off by themselves. until = null means 24/7 (until someone turns them off).
function setRecordFor(ms) {
  const s = store.getRecording();
  if (s.background === 'off') return false;
  store.setRecording({ until: ms === null ? null : Date.now() + ms });
  hooks.onChange();
  return true;
}
function timerEnded() {
  const s = store.getRecording();
  return s.background !== 'off' && s.until && Date.now() >= s.until;
}

function tick() {
  if (timerEnded()) {
    store.setRecording({ background: 'off', until: null });
    stopClip();
    void media.sendSettings();
    if (Notification.isSupported()) new Notification({ title: 'Brantvale Jax', body: 'The recording timer ran out, so background clips are off now. Turn them on again with Record for… in the tray.' }).show();
    hooks.onChange();
    return;
  }
  const s = store.getRecording();
  if (s.background === 'off' || !allowed() || isRecording()) return;
  // Only while the person is at the keyboard; in family mode, whenever the
  // computer is awake and unlocked.
  if (!(hooks.familyOn() ? collectors.isAwake() : collectors.isActive())) return;
  if (Date.now() < nextClipAt) return;
  startClip(s.background);
}

function startClip(type) {
  const w = ensureBgWin();
  const send = () => w.webContents.send('clip-start', { type, ms: cfg.BG_CLIP_MS, videoBits: cfg.VIDEO_BITS, audioBits: cfg.AUDIO_BITS });
  clipRunning = true;
  nextClipAt = Date.now() + cfg.BG_EVERY_MS;
  showSign(type);
  hooks.onChange();
  if (Notification.isSupported()) {
    new Notification({
      title: 'Brantvale Jax is recording',
      body: `A 1-minute ${type === 'video' ? 'video' : 'sound'} clip. To stop it, right-click the Jax tray icon and choose "Stop this clip".`,
      silent: true,
    }).show();
  }
  if (w.webContents.isLoading()) w.webContents.once('did-finish-load', send);
  else send();
}

function stopClip() {
  if (clipRunning && bgWin) bgWin.webContents.send('clip-stop');
}

// Red "Recording" sign with a Stop button, on top of everything, top-right.
function showSign(type) {
  if (signWin) return;
  const { screen } = require('electron');
  const { workArea } = screen.getPrimaryDisplay();
  const width = 340, height = 150;
  signWin = win(`sign.html#${type}`, { win: {
    width, height, x: workArea.x + workArea.width - width - 16, y: workArea.y + 16,
    frame: false, alwaysOnTop: true, skipTaskbar: true, focusable: true, show: false,
  } });
  signWin.setAlwaysOnTop(true, 'screen-saver');
  signWin.once('ready-to-show', () => signWin?.showInactive());
  signWin.on('closed', () => (signWin = null));
}
function hideSign() {
  signWin?.destroy();
  signWin = null;
}

// ── Setup ────────────────────────────────────────────────────────────────────
function init(h) {
  hooks = h;
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media' && mediaAllowed(wc)));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => perm === 'media' && !!wc && mediaAllowed(wc));

  ipcMain.handle('rec-info', () => ({
    settings: store.getRecording(), maxMs: cfg.RECORD_MAX_MS, videoBits: cfg.VIDEO_BITS, audioBits: cfg.AUDIO_BITS,
  }));
  ipcMain.handle('rec-upload-wait', async () => {
    try { const sent = await media.uploadMedia(); return { ok: true, sent }; }
    catch (e) { return { ok: false, error: e.message }; }
  });
  ipcMain.handle('rec-save', (e, { type, buffer, recordedAt, background }) => {
    const s = store.getRecording();
    const fromBg = bgWin && e.sender === bgWin.webContents;
    const ok = allowed() && (fromBg
      ? background && (s.background === type || (s.background === 'video' && type === 'audio'))
      : !background && recordWin && e.sender === recordWin.webContents && (type === 'audio' ? s.microphone : s.camera));
    if (!ok) return { ok: false };
    media.saveRecording(type, Buffer.from(buffer), Number(recordedAt) || Date.now(), !!background);
    return { ok: true };
  });
  ipcMain.handle('rec-set-settings', (_e, v) => {
    const bg = ['off', 'audio', 'video'].includes(v?.background) ? v.background : 'off';
    const before = store.getRecording();
    store.setRecording({ microphone: !!v?.microphone, camera: !!v?.camera, background: bg, ...(bg === 'off' ? { until: null } : {}) });
    if (bg !== before.background) {
      if (bg === 'off') stopClip();
      else scheduleFirst();
    }
    if (!v?.microphone && !v?.camera && recordWin) recordWin.close();
    void media.sendSettings();
    hooks.onChange();
    return { ok: true };
  });
  ipcMain.on('rec-active', (e, on) => { if (recordWin && e.sender === recordWin.webContents) setManual(on); });
  ipcMain.on('rec-close', (e) => BrowserWindow.fromWebContents(e.sender)?.close());
  ipcMain.on('clip-done', () => { clipRunning = false; hideSign(); hooks.onChange(); });
  ipcMain.on('rec-stop-clip', (e) => { if (signWin && e.sender === signWin.webContents) stopClip(); });

  // Never keep recording through a lock, sleep or shutdown.
  for (const ev of ['lock-screen', 'suspend', 'shutdown']) powerMonitor.on(ev, stopClip);

  scheduleFirst();
  scheduler = setInterval(tick, Number(process.env.JAX_TEST_TICK_MS) || 30 * 1000);
}

// Pausing collection, withdrawing or quitting stops any recording.
function stopAll() {
  stopClip();
  recordWin?.close();
}

// Withdrawing consent: everything off, unsent recordings deleted.
function withdraw() {
  stopAll();
  store.setRecording({ microphone: false, camera: false, background: 'off', until: null });
  void media.sendSettings();
  store.clearMedia();
  bgWin?.destroy();
}

module.exports = {
  init, openRecord, openSettings, stopClip, stopAll, withdraw, isRecording,
  clipRunning: () => clipRunning,
  canRecord: () => { const s = store.getRecording(); return s.microphone || s.camera; },
  background: () => store.getRecording().background,
  setRecordFor,
  recordUntil: () => store.getRecording().until || null,
};
