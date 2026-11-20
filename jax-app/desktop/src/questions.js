// Questions on the computer: the observer agents' "why" questions (and the
// usual pop-up questions). Every question can take a write-in, which is worth
// more. Checks for new questions at every sync and shows a notice when the AI
// has asked something.
const path = require('path');
const { BrowserWindow, ipcMain, Notification, screen, powerMonitor } = require('electron');
const { API_BASE } = require('./config');
const { headers } = require('./media');
const { bringToFront } = require('./family');

let win = null;
let hooks = null; // { hasConsent, onChange }
let pending = []; // last fetched questions
const seen = new Set();
// How often to pop up a question; the owner can change these on the server.
let settings = { everyMinutes: 30, fromHour: 9, toHour: 21 };
let lastAskAt = 0;
let ticker = null;

async function api(p, method = 'GET', body) {
  const res = await fetch(`${API_BASE}${p}`, { method, headers: headers(body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || `Server responded ${res.status}`);
  return j;
}

async function loadSettings() {
  try { settings = { ...settings, ...(await api('/question-settings')) }; } catch { /* keep last known */ }
}

// Every minute: if it's time (and someone is at the computer, it's daytime,
// and Jax isn't paused), pop up the next question.
async function tick() {
  if (!hooks?.hasConsent() || hooks.isPaused?.()) return;
  const hour = new Date().getHours();
  if (hour < settings.fromHour || hour >= settings.toHour) return;
  if (Date.now() - lastAskAt < settings.everyMinutes * 60 * 1000) return;
  if (powerMonitor.getSystemIdleTime() > 300) return; // nobody at the keyboard: wait until they're back
  lastAskAt = Date.now();
  if (win) return; // already answering
  const qs = await refresh({ notify: false });
  if (!qs.length) return;
  const q = qs[0];
  console.log('[jax] question popped up:', q.prompt);
  if (!Notification.isSupported()) return;
  const n = new Notification({
    title: q.category === 'ai' ? 'Jax has a question' : 'Quick question from Jax',
    body: `${q.forName ? `For ${q.forName}: ` : ''}${q.prompt}\nClick to answer. You can skip.`,
    silent: false,
  });
  n.on('click', open);
  n.show();
}

async function refresh({ notify = true } = {}) {
  if (!hooks?.hasConsent()) return pending;
  void loadSettings();
  try {
    pending = (await api('/questions')).questions || [];
  } catch {
    return pending;
  }
  const fresh = pending.filter((q) => q.category === 'ai' && !seen.has(q.id));
  fresh.forEach((q) => seen.add(q.id));
  if (notify && fresh.length && Notification.isSupported()) {
    const n = new Notification({
      title: 'Jax has a question',
      body: fresh[0].forName ? `For ${fresh[0].forName}: ${fresh[0].prompt}` : fresh[0].prompt,
      silent: false,
    });
    n.on('click', open);
    n.show();
  }
  hooks.onChange();
  return pending;
}

function open() {
  if (!hooks.hasConsent()) return;
  if (win) return bringToFront(win);
  const area = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    width: Math.min(640, area.width), height: Math.min(860, area.height), title: 'Brantvale Jax — Questions',
    center: true, show: false,
    icon: path.join(__dirname, '..', 'assets', 'tray.png'),
    webPreferences: { preload: path.join(__dirname, '..', 'renderer', 'preload-questions.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, '..', 'renderer', 'questions.html'));
  win.once('ready-to-show', () => bringToFront(win));
  win.on('closed', () => (win = null));
}

function init(h) {
  hooks = h;
  // First question about 5 minutes after start-up, then every settings.everyMinutes.
  lastAskAt = process.env.JAX_TEST_TICK_MS ? 0 : Date.now() - Math.max(0, settings.everyMinutes - 5) * 60 * 1000;
  clearInterval(ticker);
  ticker = setInterval(() => void tick().catch(() => {}), Number(process.env.JAX_TEST_TICK_MS) || 60 * 1000);
  const guard = (fn) => async (e, ...a) => {
    if (!win || e.sender !== win.webContents || !hooks.hasConsent()) return { error: 'Not allowed' };
    try { return await fn(...a); } catch (err) { return { error: err.message }; }
  };
  ipcMain.handle('questions-get', guard(async () => ({ questions: await refresh({ notify: false }) })));
  ipcMain.handle('questions-answer', guard(async (v) => {
    const body = { questionId: String(v?.id || ''), answeredAt: Date.now() };
    if (v?.skip) body.skipped = true;
    else {
      if (v?.answer !== undefined && v?.answer !== null) body.answer = v.answer;
      if (typeof v?.note === 'string' && v.note.trim()) body.note = v.note.trim();
    }
    const r = await api('/answers', 'POST', body);
    pending = pending.filter((q) => q.id !== body.questionId);
    hooks.onChange();
    return r;
  }));
}

module.exports = { init, open, refresh, tick, aiCount: () => pending.filter((q) => q.category === 'ai').length, count: () => pending.length };
