// "Sensitive topics" on the family computer: turn on (or off) the extra
// question topics like politics or religion. Off unless someone turns them on.
// Before any of this is sold, Jax asks first, every time.
const path = require('path');
const { BrowserWindow, ipcMain, screen } = require('electron');
const { API_BASE } = require('./config');
const { headers } = require('./media');
const { bringToFront } = require('./family');

const TOPICS = [
  ['religion', 'Religion or beliefs', 'Whether you have a faith and how it fits into your life.'],
  ['politics', 'Politics', 'Your political views and the news you follow.'],
  ['health', 'Health', 'How you feel, pain, exercise and health conditions.'],
  ['race_ethnicity', 'Race or ethnicity', 'How you describe your race or ethnic background.'],
  ['sexual_orientation_gender', 'Sexual orientation or gender identity', 'Who you are attracted to and how you describe your gender.'],
  ['sex_life', 'Sex life', 'Your sex life and how satisfied you are with it.'],
  ['ethics_values', 'Ethics or values', 'Your core values and what matters most to you.'],
];

let win = null;
let hooks = null; // { hasConsent, onChange }

async function api(p, method = 'GET', body) {
  const res = await fetch(`${API_BASE}${p}`, { method, headers: headers(body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || `Server responded ${res.status}`);
  return j;
}

function open() {
  if (!hooks.hasConsent()) return;
  if (win) return bringToFront(win);
  const area = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    width: Math.min(600, area.width), height: Math.min(820, area.height), title: 'Brantvale Jax — Sensitive topics',
    center: true, show: false,
    icon: path.join(__dirname, '..', 'assets', 'tray.png'),
    webPreferences: { preload: path.join(__dirname, '..', 'renderer', 'preload-topics.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, '..', 'renderer', 'topics.html'));
  win.once('ready-to-show', () => bringToFront(win));
  win.on('closed', () => (win = null));
}

function init(h) {
  hooks = h;
  const guard = (fn) => async (e, ...a) => {
    if (!win || e.sender !== win.webContents || !hooks.hasConsent()) return { error: 'Not allowed' };
    try { return await fn(...a); } catch (err) { return { error: err.message }; }
  };
  ipcMain.handle('topics-get', guard(async () => {
    const { topics } = await api('/topics');
    return { topics: TOPICS.map(([id, name, explain]) => ({ id, name, explain, on: !!topics?.[id] })) };
  }));
  ipcMain.handle('topics-set', guard(async (id, on) => {
    if (!TOPICS.some(([t]) => t === id)) return { error: 'Unknown topic' };
    await api('/topics', 'PUT', { topics: { [id]: on === true } });
    hooks.onChange?.();
    return { ok: true };
  }));
}

module.exports = { init, open };
