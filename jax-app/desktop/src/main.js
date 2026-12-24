// Brantvale Jax desktop collector — Electron main process.
// First launch shows a consent window. With consent, it runs in the tray,
// collects the non-invasive signals in collectors.js, and syncs to the same
// backend as the phone every 15 minutes.
const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, dialog, shell, Notification } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const { SYNC_INTERVAL_MS, CONSENT_VERSION, COMPANY_PAUSE_MS } = require('./config');
const store = require('./store');
const collectors = require('./collectors');
const { sync } = require('./sync');
const foreground = require('./foreground');
const recording = require('./recording');
const media = require('./media');
const family = require('./family');
const notes = require('./notes');
const proof = require('./proof');
const questions = require('./questions');
const held = require('./held');
const videoFolder = require('./videoFolder');
const health = require('./health');
const feedback = require('./feedback');
const topics = require('./topics');

let tray = null;
let consentWin = null;
let sessionWin = null;
let dataVolWin = null;
let syncTimer = null;
let quitting = false;
let cachedDone = {};
let updateReady = false; // an update has downloaded and is waiting for restart

app.setAppUserModelId('com.brantvale.jax.desktop');
// Local testing only: keep test data out of the real data folder.
if (process.env.JAX_USER_DATA) app.setPath('userData', process.env.JAX_USER_DATA);
// Local testing only: a fake camera and microphone (test pattern + tone), so
// tests never open the real ones.
if (process.env.JAX_FAKE_MEDIA) {
  app.commandLine.appendSwitch('use-fake-device-for-media-stream');
  app.commandLine.appendSwitch('use-fake-ui-for-media-stream');
}

// Single instance only: a second launch opens the info window instead of
// double-collecting.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showConsent());
  app.whenReady().then(init);
}

const hasConsent = () => {
  const c = store.getConsent();
  return !!(c && c.granted && c.version === CONSENT_VERSION);
};

function init() {
  buildTray();
  recording.init({ hasConsent, isPaused: () => store.getPaused(), onChange: refreshTray, familyOn: () => family.isOn() });
  family.init({ hasConsent, onChange: refreshTray });
  notes.init({ hasConsent });
  proof.init({ hasConsent });
  questions.init({ hasConsent, onChange: refreshTray, isPaused: () => store.getPaused() });
  held.init({ hasConsent, onChange: refreshTray });
  videoFolder.init({ hasConsent, onChange: refreshTray });
  health.init({ hasConsent });
  feedback.init({ hasConsent });
  topics.init({ hasConsent, onChange: () => questions.refresh({ notify: false }).catch(() => {}) });
  setInterval(checkCompanyPause, 60 * 1000);
  setInterval(refreshTray, 60 * 1000); // keeps "time left" fresh
  checkCompanyPause();
  if (hasConsent()) { void media.sendSettings(); void family.refresh(); void questions.refresh(); void held.refresh(); void fetchCompletion(); } // keep the server's record of what is on up to date
  if (process.env.JAX_TEST_UI) require('./testhooks')();
  if (process.env.JAX_TEST_STOPCLIP) require('./testhooks').stopClipTest();
  if (process.env.JAX_TEST_FAMILY) require('./testhooks').familyTest();
  if (process.env.JAX_TEST_NOTES) require('./testhooks').notesTest();
  if (process.env.JAX_TEST_SHOTS_ALL) require('./testhooks').allWindowsTest();
  if (process.env.JAX_TEST_HELD) require('./testhooks').heldTest();
  if (process.env.JAX_TEST_VIDEOS) require('./testhooks').videoFolderTest();
  if (process.env.JAX_TEST_CONSENT) require('./testhooks').consentTest();
  if (process.env.JAX_TEST_TIMER) require('./testhooks').timerTest();
  if (process.env.JAX_TEST_HEALTH) require('./testhooks').healthTest();
  if (process.env.JAX_TEST_FEEDBACK) require('./testhooks').feedbackTest();
  if (process.env.JAX_TEST_QNEXT) require('./testhooks').questionsNextTest();
  if (process.env.JAX_TEST_TOPICS) require('./testhooks').topicsTest();
  watchSessionEnd();
  if (hasConsent()) {
    setStartWithWindows(true);
    if (!store.getPaused()) startCollecting();
  } else {
    showConsent();
  }
  refreshTray();
  setupUpdater();
}

function setupUpdater() {
  if (!app.isPackaged) return; // skip in dev
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', () => {
    updateReady = true;
    refreshTray();
    if (Notification.isSupported()) {
      new Notification({ title: 'Brantvale Jax — update ready', body: 'A new version downloaded. Click "Restart to update" in the tray icon to apply it.' }).show();
    }
  });
  autoUpdater.checkForUpdates().catch(() => {});
  // Re-check every 4 hours.
  setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 4 * 60 * 60 * 1000);
}

// Keep running in the tray when windows close.
app.on('window-all-closed', () => {});

function setStartWithWindows(on) {
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: on });
}

// Windows tells top-level windows when the user signs out or shuts down.
// A hidden window lets us record the shutdown time exactly.
function watchSessionEnd() {
  sessionWin = new BrowserWindow({ show: false, skipTaskbar: true, width: 1, height: 1 });
  sessionWin.on('session-end', () => {
    if (collectors.isRunning()) collectors.stop('shutdown');
  });
}

function showConsent() {
  if (consentWin) return consentWin.focus();
  consentWin = new BrowserWindow({
    width: 700, height: 860, resizable: true, title: 'Brantvale Jax',
    icon: path.join(__dirname, '..', 'assets', 'tray.png'),
    webPreferences: { preload: path.join(__dirname, '..', 'renderer', 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  consentWin.setMenuBarVisibility(false);
  consentWin.loadFile(path.join(__dirname, '..', 'renderer', 'consent.html'));
  consentWin.on('closed', () => {
    consentWin = null;
    // Closed without answering on first launch counts as "not now".
    if (!hasConsent() && !quitting) app.quit();
  });
}

ipcMain.handle('get-info', () => ({ id: store.getParticipantId(), consented: hasConsent(), text: require('./consent-text.json') }));

function showDataVolume() {
  if (dataVolWin) return dataVolWin.focus();
  dataVolWin = new BrowserWindow({
    width: 580, height: 640, resizable: true, title: 'Brantvale Jax — Data Volume',
    icon: path.join(__dirname, '..', 'assets', 'tray.png'),
    webPreferences: { preload: path.join(__dirname, '..', 'renderer', 'preload-data-volume.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  dataVolWin.setMenuBarVisibility(false);
  dataVolWin.loadFile(path.join(__dirname, '..', 'renderer', 'data-volume.html'));
  dataVolWin.on('closed', () => { dataVolWin = null; });
}

ipcMain.handle('data-volume-get', () => {
  const fs = require('fs');
  const dataDir = store.dir();

  function sizeOf(p) {
    try {
      const st = fs.statSync(p);
      if (st.isDirectory()) {
        let total = 0;
        for (const f of fs.readdirSync(p)) {
          try { total += sizeOf(path.join(p, f)); } catch {}
        }
        return total;
      }
      return st.size;
    } catch { return 0; }
  }

  function fileSize(name) {
    return sizeOf(path.join(dataDir, name));
  }

  const queue  = fileSize('queue.json');
  const media  = fileSize('media.json') + sizeOf(path.join(dataDir, 'media'));
  const health = fileSize('health.json') + fileSize('healthQueue.json');
  const family = fileSize('family.json');
  const config = fileSize('consent.json') + fileSize('participant.json') + fileSize('secret.json') +
                 fileSize('paused.json') + fileSize('pauseUntil.json') + fileSize('recording.json') +
                 fileSize('heartbeat.json') + fileSize('lastSync.json');

  // All files in the directory to get total and "other"
  let allFiles = 0;
  const known = new Set(['queue.json', 'media.json', 'media', 'health.json', 'healthQueue.json',
    'family.json', 'consent.json', 'participant.json', 'secret.json', 'paused.json',
    'pauseUntil.json', 'recording.json', 'heartbeat.json', 'lastSync.json']);
  try {
    for (const f of fs.readdirSync(dataDir)) {
      const s = sizeOf(path.join(dataDir, f));
      allFiles += s;
    }
  } catch {}
  const accounted = queue + media + health + family + config;
  const other = Math.max(0, allFiles - accounted);

  return {
    total: allFiles || (queue + media + health + family + config + other),
    queue, media, health, family, config, other,
    path: dataDir,
    lastSync: store.getLastSync(),
  };
});
ipcMain.on('consent-close', () => { if (consentWin) consentWin.close(); });

// Send the read-through record (proof each part was read or listened to) to the
// server; kept on disk and retried at every sync until it goes through.
async function sendConsentRecord() {
  const rec = store.getPendingConsentRecord();
  if (!rec) return;
  try {
    const res = await fetch(`${require('./config').API_BASE}/consent-record`, {
      method: 'POST', headers: media.headers({ 'Content-Type': 'application/json' }), body: JSON.stringify({ kind: 'computer', record: rec }),
    });
    if (res.ok || res.status === 400) store.setPendingConsentRecord(null); // 400 = record refused; don't retry forever
  } catch { /* offline: try again at the next sync */ }
}

ipcMain.on('consent-result', (_e, granted, record) => {
  const already = hasConsent();
  if (granted && !already && !record) return; // the read-through has to be finished first
  if (granted && !already) {
    store.setPendingConsentRecord(record);
    void sendConsentRecord();
    store.setConsent(true, CONSENT_VERSION);
    store.setPaused(false);
    setStartWithWindows(true);
    startCollecting();
  }
  if (!granted && !already) {
    store.setConsent(false, CONSENT_VERSION);
    setStartWithWindows(false);
  }
  refreshTray();
  if (consentWin) consentWin.close();
});

function startCollecting() {
  if (collectors.isRunning()) return;
  collectors.start();
  void runSync();
  clearInterval(syncTimer);
  syncTimer = setInterval(runSync, SYNC_INTERVAL_MS);
  refreshTray();
}

function stopCollecting(tag) {
  if (collectors.isRunning()) collectors.stop(tag);
  clearInterval(syncTimer);
  syncTimer = null;
}

async function fetchCompletion() {
  try {
    const res = await fetch(`${require('./config').API_BASE}/me/workup`, { headers: media.headers() });
    if (!res.ok) return;
    const w = await res.json();
    cachedDone = Object.fromEntries((w.completion?.items || []).map((i) => [i.key, i.done]));
    refreshTray();
  } catch {}
}

async function runSync() {
  if (!hasConsent()) return;
  await sendConsentRecord();
  await sync();
  await media.uploadMedia().catch(() => {});
  await family.refresh();
  await questions.refresh();
  await held.refresh();
  void fetchCompletion();
  refreshTray();
}

// "3 h 20 min left" / "24/7" for the Record for… item.
function recordLeft() {
  const until = recording.recordUntil();
  if (!until) return '24/7';
  const min = Math.max(0, Math.round((until - Date.now()) / 60000));
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min left` : `${min} min left`;
}

function trayIcon(red = false) {
  const img = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', red ? 'tray-rec.png' : 'tray.png'));
  return img.isEmpty() ? nativeImage.createEmpty() : img.resize({ width: 16, height: 16 });
}

function buildTray() {
  tray = new Tray(trayIcon());
  tray.setToolTip('Brantvale Jax');
  tray.on('click', () => tray.popUpContextMenu());
}

function refreshTray() {
  if (!tray) return;
  const consented = hasConsent();
  const paused = store.getPaused();
  const last = store.getLastSync();
  const status = !consented ? 'not taking part' : paused ? 'paused' : 'collecting';
  const rec = recording.isRecording();
  const bg = recording.background();
  const fam = store.getFamily();
  tray.setImage(trayIcon(rec));
  tray.setToolTip(rec ? 'Brantvale Jax — RECORDING' : `Brantvale Jax — ${status}`);
  const until = store.getPauseUntil();
  tray.setContextMenu(Menu.buildFromTemplate([
    ...(updateReady ? [{ label: '🔄 Restart to update Brantvale Jax', click: () => autoUpdater.quitAndInstall() }, { type: 'separator' }] : []),
    ...(recording.clipRunning() ? [{ label: '● Recording a background clip — Stop this clip', click: () => recording.stopClip() }, { type: 'separator' }] : []),
    // Pause and Stop always come first.
    ...(consented && paused ? [
      { label: until ? `⏸ Paused until ${new Date(until).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : '■ Stopped', enabled: false },
      { label: '▶ Resume now', click: resume },
    ] : []),
    ...(consented && !paused ? [
      { label: '⏸ Pause 1 hour', click: () => pauseFor(60 * 60 * 1000) },
      { label: '⏸ Pause 3 hours (we have company)', click: companyPause },
      { label: '■ Stop recording (until I turn it back on)', click: stopAll },
    ] : []),
    { type: 'separator' },
    { label: `This computer's ID: ${store.getParticipantId()}`, enabled: false },
    { label: `Status: ${status}`, enabled: false },
    { label: last ? `Last sync: ${new Date(last.at).toLocaleString()} (${last.ok ? 'OK' : last.message})` : 'Last sync: not yet', enabled: false },
    { type: 'separator' },
    ...(!consented ? [{ label: 'Review and consent…', click: showConsent }] : []),
    ...(consented ? [{ label: held.count() ? `Held clips (${held.count()}) — invite them…` : 'Held clips & invite link…', click: () => held.open() }] : []),
    { label: 'Sync now', enabled: consented, click: runSync },
    { type: 'separator' },
    { label: 'Add photos or videos (pick files)…', enabled: consented && !paused, click: () => videoFolder.addVideos() },
    { label: 'Add a photo library folder (whole folder)…', enabled: consented, click: () => videoFolder.addLibraryFolder() },
    { label: 'Open the Jax folder (photos & videos)', enabled: consented, click: () => videoFolder.openFolder() },
    ...(videoFolder.status()?.libRemaining ? [{ label: `Library: ${videoFolder.status().libRemaining.toLocaleString()} items still to go — working through them in the background`, enabled: false }] : []),
    ...(videoFolder.status() ? [{ label: `Last added: ${videoFolder.status().sent} sent${videoFolder.status().failed ? `, ${videoFolder.status().failed} not sent` : ''} (${new Date(videoFolder.status().at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })})`, enabled: false }] : []),
    { label: 'Record sound or video…', enabled: consented && !paused && recording.canRecord(), click: () => recording.openRecord() },
    { label: `Recording settings… (background clips: ${bg === 'off' ? 'off' : bg === 'audio' ? 'sound' : 'sound and video'})`, enabled: consented, click: () => recording.openSettings() },
    {
      label: bg === 'off' ? 'Record for… (turn on background clips in Recording settings first)' : `Record for… (${recordLeft()})`,
      enabled: consented && !paused && bg !== 'off',
      submenu: [
        ...[1, 2, 4, 8, 12].map((h) => ({ label: `${h} hour${h === 1 ? '' : 's'}`, click: () => recording.setRecordFor(h * 60 * 60 * 1000) })),
        { label: '24/7 (until I turn it off)', click: () => recording.setRecordFor(null) },
        { type: 'separator' },
        { label: 'Turn background clips off now', click: () => { store.setRecording({ background: 'off', until: null }); recording.stopClip(); void media.sendSettings(); refreshTray(); } },
      ],
    },
    { label: fam.on ? `Family… (${fam.members.length} ${fam.members.length === 1 ? 'person' : 'people'})` : 'Family…', enabled: consented, click: () => family.open() },
    { type: 'separator' },
    { label: questions.count() ? `Answer questions (${questions.count()} waiting)…` : `Questions… ${cachedDone.questions ? '✅' : '⬜ not started'}`, enabled: consented, click: () => questions.open() },
    { label: 'What the AI noted…', enabled: consented, click: () => notes.open() },
    { label: 'Permission and chain of custody…', enabled: consented, click: () => proof.open() },
    { label: `My health / doctor visits… ${cachedDone.health ? '✅' : '⬜ not started'}`, enabled: consented, click: () => health.open() },
    { label: 'Sensitive topics (politics, religion…)…', enabled: consented, click: () => topics.open() },
    { label: 'Ideas & problems (tell Shanon)…', enabled: consented, click: () => feedback.open() },
    { label: 'What this collects…', click: showConsent },
    { label: 'Open data folder', click: () => shell.openPath(store.dir()) },
    { label: 'Data volume (how much is stored)…', click: showDataVolume },
    { type: 'separator' },
    { label: 'Withdraw consent…', enabled: consented, click: withdraw },
    { label: 'Quit', click: () => app.quit() },
  ]));
}

// "We have company": pause everything (and stop any clip) for 3 hours, then
// resume on its own so nobody has to remember.
function companyPause() { pauseFor(COMPANY_PAUSE_MS); }
// Pause everything (and stop any clip) for a while; it resumes on its own.
function pauseFor(ms) {
  store.setPauseUntil(Date.now() + ms);
  store.setPaused(true);
  recording.stopAll();
  stopCollecting('collector_stop');
  refreshTray();
}
function checkCompanyPause() {
  const until = store.getPauseUntil();
  if (!until || Date.now() < until) return;
  store.setPauseUntil(0);
  if (store.getPaused() && hasConsent()) { store.setPaused(false); startCollecting(); }
  refreshTray();
}

// Stop: everything off until someone turns it back on.
function stopAll() {
  store.setPaused(true);
  store.setPauseUntil(0);
  recording.stopAll();
  stopCollecting('collector_stop');
  refreshTray();
}
function resume() {
  store.setPauseUntil(0);
  store.setPaused(false);
  startCollecting();
  refreshTray();
}


async function withdraw() {
  const { response } = await dialog.showMessageBox({
    type: 'warning',
    buttons: ['Cancel', 'Withdraw'],
    defaultId: 0,
    cancelId: 0,
    title: 'Withdraw consent',
    message: 'Stop collecting and delete data not yet sent?',
    detail: 'Collection and any recording stop on this computer, anything not yet sent (including recordings) is deleted, and the family on this computer is ended. You can consent again later from the tray icon.',
  });
  if (response !== 1) return;
  // Tell the server first: clearing local data also removes this computer's key.
  if (!(await proof.withdraw())) {
    await dialog.showMessageBox({ type: 'warning', title: 'Withdraw consent', message: 'Brantvale could not be told right now.',
      detail: 'Collection is stopping on this computer. Please also email hello@brantvale.com so our record shows you withdrew.' });
  }
  recording.withdraw();
  void family.end();
  stopCollecting(null);
  store.clearAll();
  store.setConsent(false, CONSENT_VERSION);
  store.setPaused(false);
  setStartWithWindows(false);
  refreshTray();
}

// On quit: record the stop, try one last sync (max 4 seconds), then exit.
app.on('before-quit', (e) => {
  if (quitting) return;
  quitting = true;
  recording.stopAll();
  stopCollecting('collector_stop');
  foreground.stop();
  if (!hasConsent()) return;
  e.preventDefault();
  Promise.race([sync(), new Promise((r) => setTimeout(r, 4000))]).finally(() => app.exit(0));
});
