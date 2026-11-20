// Held clips: recordings with someone in them who hasn't agreed (a visitor).
// They stay locked for 7 days. From here the family can see a still, send the
// visitor the family's permanent invite link, release the clip once the visitor
// has joined ("Yes, that's them"), or black the visitor out now. After 7 days the
// server blacks out anyone who didn't agree and removes the sound.
const path = require('path');
const { BrowserWindow, ipcMain, Notification, clipboard, screen, shell } = require('electron');
const { API_BASE, FAMILY_PAGE_URL } = require('./config');
const { headers } = require('./media');
const { bringToFront } = require('./family');

let win = null;
let hooks = null; // { hasConsent, onChange }
let count = 0;
const seen = new Set();

async function api(p, method = 'GET', body) {
  const res = await fetch(`${API_BASE}${p}`, { method, headers: headers(body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || `Server responded ${res.status}`);
  return j;
}

async function refresh() {
  if (!hooks?.hasConsent()) return;
  let held;
  try { held = (await api('/held?stills=0')).held || []; } catch { return; }
  count = held.length;
  const fresh = held.filter((h) => !seen.has(h.id));
  fresh.forEach((h) => seen.add(h.id));
  if (fresh.length && Notification.isSupported()) {
    const n = new Notification({
      title: 'Someone who isn\'t signed up was in a clip',
      body: `At ${new Date(fresh[0].recordedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. Tap to see it and invite them, so you keep the clip.`,
    });
    n.on('click', open);
    n.show();
  }
  hooks.onChange();
}

function open() {
  if (!hooks.hasConsent()) return;
  if (win) return bringToFront(win);
  const area = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    width: Math.min(660, area.width), height: Math.min(880, area.height), title: 'Brantvale Jax — Held clips',
    center: true, show: false,
    icon: path.join(__dirname, '..', 'assets', 'tray.png'),
    webPreferences: { preload: path.join(__dirname, '..', 'renderer', 'preload-held.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, '..', 'renderer', 'held.html'));
  win.once('ready-to-show', () => bringToFront(win));
  win.on('closed', () => (win = null));
}

function init(h) {
  hooks = h;
  const guard = (fn) => async (e, ...a) => {
    if (!win || e.sender !== win.webContents || !hooks.hasConsent()) return { error: 'Not allowed' };
    try { return await fn(...a); } catch (err) { return { error: err.message }; }
  };
  ipcMain.handle('held-get', guard(async () => {
    const { held } = await api('/held');
    let invite = null;
    try {
      const i = await api('/family/invite');
      invite = { ...i, link: `${FAMILY_PAGE_URL}?invite=${i.code}` };
    } catch { /* no family yet */ }
    count = held.length; hooks.onChange();
    return { held, invite };
  }));
  ipcMain.handle('held-release', guard((id) => api(`/held/${encodeURIComponent(String(id))}/release`, 'POST')));
  ipcMain.handle('held-wrong', guard((id, note) => api(`/held/${encodeURIComponent(String(id))}/wrong`, 'POST', { note: String(note || '').slice(0, 1000) })));
  ipcMain.handle('held-redact', guard((id) => api(`/held/${encodeURIComponent(String(id))}/redact`, 'POST')));
  ipcMain.handle('held-copy', guard((text) => { clipboard.writeText(String(text || '')); return { ok: true }; }));
  ipcMain.on('held-open-family', (e) => { if (win && e.sender === win.webContents) require('./family').open(); });
  ipcMain.on('held-email', (e, link) => {
    if (!win || e.sender !== win.webContents) return;
    const body = `Hi! I'm using Brantvale Jax at home. It records short clips and we get paid for our data. You were in one of our clips. If you'd like to be part of it (and earn too), sign up here: ${link}`;
    shell.openExternal(`mailto:?subject=${encodeURIComponent('Join our Jax family')}&body=${encodeURIComponent(body)}`);
  });
}

module.exports = { init, open, refresh, count: () => count };
