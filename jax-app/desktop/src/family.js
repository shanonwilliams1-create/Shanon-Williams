// Family recording. The owner (at this computer) starts a family and agrees.
// Every other adult joins on their OWN phone: this computer shows a one-time
// code, they open the family page, type the code and agree for themselves.
// While a family is set up, background clips may run when nobody is at the
// keyboard (the computer can face the room), and the server's AI filter keeps
// clips with up to as many people as there are family members. Any child, or
// more people than that, and the clip is still deleted.
const path = require('path');
const { BrowserWindow, ipcMain, shell, screen } = require('electron');
const { API_BASE, FAMILY_PAGE_URL } = require('./config');
const store = require('./store');
const { headers } = require('./media');

let win = null;
let hooks = null; // { hasConsent, onChange }

async function api(p, method = 'GET', body) {
  const res = await fetch(`${API_BASE}/family${p}`, {
    method,
    headers: headers(body ? { 'Content-Type': 'application/json' } : {}),
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || `Server responded ${res.status}`);
  return j;
}

// Keep a local copy so recording can tell whether family mode is on while offline.
function remember(household) {
  store.setFamily(household ? { on: true, members: household.members.map((m) => ({ name: m.name, role: m.role })) } : { on: false, members: [] });
  hooks?.onChange();
  return household;
}

async function refresh() {
  if (!hooks?.hasConsent()) return null;
  try { return remember((await api('')).household); } catch { return null; }
}

// Ending the family (also used when consent is withdrawn).
async function end() {
  remember(null);
  try { await api('', 'DELETE'); } catch {}
}

function open() {
  if (!hooks.hasConsent()) return;
  if (win) return bringToFront(win);
  // Fit the screen: 880 tall is more than many laptop screens have, which hid
  // the Start button. The page scrolls if the window is shorter.
  const area = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    width: Math.min(640, area.width), height: Math.min(880, area.height), resizable: false, title: 'Brantvale Jax — Family',
    center: true, show: false,
    icon: path.join(__dirname, '..', 'assets', 'tray.png'),
    webPreferences: { preload: path.join(__dirname, '..', 'renderer', 'preload-family.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, '..', 'renderer', 'family.html'));
  win.once('ready-to-show', () => bringToFront(win));
  win.on('closed', () => (win = null));
}

// Windows often opens a window from the tray BEHIND whatever is in front, so
// it looked like the Family button did nothing. Pop it on top for a moment,
// then let it behave like a normal window again.
function bringToFront(w) {
  if (w.isMinimized()) w.restore();
  w.show();
  w.setAlwaysOnTop(true);
  w.focus();
  w.moveTop();
  setTimeout(() => { if (!w.isDestroyed()) w.setAlwaysOnTop(false); }, 300);
}

function init(h) {
  hooks = h;
  const fromWin = (e) => win && e.sender === win.webContents;
  const guard = (fn) => async (e, ...a) => {
    if (!fromWin(e) || !hooks.hasConsent()) return { error: 'Not allowed' };
    try { return await fn(...a); } catch (err) { return { error: err.message }; }
  };
  ipcMain.handle('family-get', guard(async () => ({ household: remember((await api('')).household), pageUrl: FAMILY_PAGE_URL })));
  ipcMain.handle('family-start', guard(async (v) => ({ household: remember((await api('', 'POST', { ownerName: String(v?.name || ''), adult: v?.adult === true, agree: v?.agree === true })).household) })));
  ipcMain.handle('family-code', guard(() => api('/code', 'POST')));
  ipcMain.handle('family-remove', guard(async (id) => ({ household: remember((await api(`/members/${encodeURIComponent(String(id))}`, 'DELETE')).household) })));
  ipcMain.handle('family-look', guard(async (id, look) => ({ household: remember((await api(`/members/${encodeURIComponent(String(id))}/look`, 'PUT', { look: String(look || '') })).household) })));
  ipcMain.handle('family-end', guard(async () => { await end(); return { household: null }; }));
  ipcMain.on('family-open-page', (e) => { if (fromWin(e)) shell.openExternal(FAMILY_PAGE_URL); });
}

module.exports = { init, open, refresh, end, bringToFront, isOn: () => !!store.getFamily().on };
