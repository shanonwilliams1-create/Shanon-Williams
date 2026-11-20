// Questions on the computer: the observer agents' "why" questions (and the
// usual pop-up questions). Every question can take a write-in, which is worth
// more. Checks for new questions at every sync and shows a notice when the AI
// has asked something.
const path = require('path');
const { BrowserWindow, ipcMain, Notification, screen } = require('electron');
const { API_BASE } = require('./config');
const { headers } = require('./media');
const { bringToFront } = require('./family');

let win = null;
let hooks = null; // { hasConsent, onChange }
let pending = []; // last fetched questions
const seen = new Set();

async function api(p, method = 'GET', body) {
  const res = await fetch(`${API_BASE}${p}`, { method, headers: headers(body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || `Server responded ${res.status}`);
  return j;
}

async function refresh({ notify = true } = {}) {
  if (!hooks?.hasConsent()) return pending;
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

module.exports = { init, open, refresh, aiCount: () => pending.filter((q) => q.category === 'ai').length };
