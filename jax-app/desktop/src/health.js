// "My health / doctor visits" on the family computer: write down what the
// doctor said, and for whom (the computer is shared). Only with the Health
// topic on for this computer; locked on the server; deletable any time.
const path = require('path');
const { BrowserWindow, ipcMain, screen } = require('electron');
const { API_BASE } = require('./config');
const { headers } = require('./media');
const { bringToFront } = require('./family');

let win = null;
let hooks = null; // { hasConsent }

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
    width: Math.min(640, area.width), height: Math.min(900, area.height), title: 'Brantvale Jax — My health',
    center: true, show: false,
    icon: path.join(__dirname, '..', 'assets', 'tray.png'),
    webPreferences: { preload: path.join(__dirname, '..', 'renderer', 'preload-health.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, '..', 'renderer', 'health.html'));
  win.once('ready-to-show', () => bringToFront(win));
  win.on('closed', () => (win = null));
}

function init(h) {
  hooks = h;
  const guard = (fn) => async (e, ...a) => {
    if (!win || e.sender !== win.webContents || !hooks.hasConsent()) return { error: 'Not allowed' };
    try { return await fn(...a); } catch (err) { return { error: err.message }; }
  };
  ipcMain.handle('health-get', guard(async () => {
    const { topics } = await api('/topics');
    const letter = require('./why-health.json');
    if (!topics?.health) return { on: false, letter };
    const [{ entries }, checkin] = await Promise.all([api('/health'), api('/health/checkin')]);
    let family = [];
    try { family = ((await api('/family')).household?.members || []).filter((m) => !m.isChild).map((m) => m.name); } catch { /* no family yet */ }
    const { meds } = await api('/health/meds').catch(() => ({ meds: [] }));
    return { on: true, entries, meds, due: !!checkin.due, family, letter: require('./why-health.json') };
  }));
  ipcMain.handle('health-on', guard(() => api('/topics', 'PUT', { topics: { health: true } })));
  ipcMain.handle('health-add', guard((v) => api('/health', 'POST', {
    kind: String(v?.kind || 'other'), visitDate: v?.visitDate || undefined,
    text: `${v?.who ? `For ${String(v.who).slice(0, 40)}: ` : ''}${String(v?.text || '')}`.slice(0, 5000),
    photo: v?.photo || undefined,
  })));
  ipcMain.handle('health-delete', guard((id) => api(`/health/${encodeURIComponent(String(id))}`, 'DELETE')));
  // My medicines (whose, what, how, how often...). The label photo is blacked out
  // on the server (names, address, phone, Rx number) and only that copy is kept.
  const medFields = (v) => Object.fromEntries(['who', 'name', 'dose', 'how', 'often', 'why', 'started', 'notes', 'pharmacy', 'filled', 'quantity', 'refills', 'prescriber']
    .map((k) => [k, String(v?.[k] ?? '').slice(0, 1000)]));
  ipcMain.handle('meds-read-label', guard((photo) => api('/health/meds/read-label', 'POST', { photo: String(photo || '') })));
  ipcMain.handle('meds-add', guard((v) => api('/health/meds', 'POST', { ...medFields(v), photo: v?.photo || undefined })));
  ipcMain.handle('meds-stop', guard((id, stopped) => api(`/health/meds/${encodeURIComponent(String(id))}/stop`, 'POST', { stopped: stopped !== false })));
  ipcMain.handle('meds-delete', guard((id) => api(`/health/meds/${encodeURIComponent(String(id))}`, 'DELETE')));
  ipcMain.handle('health-nothing-new', guard(() => api('/health/checkin', 'POST', { answer: 'no' })));
}

module.exports = { init, open };
