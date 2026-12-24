// "Do you really have a yes?" — this computer's permission notice, consent
// record and chain of custody, with a proof code another company can check.
const path = require('path');
const { BrowserWindow, ipcMain, screen, clipboard } = require('electron');
const { API_BASE } = require('./config');
const { headers } = require('./media');
const { bringToFront } = require('./family');

let win = null;
let hooks = null; // { hasConsent }
const mine = (e) => win && e.sender === win.webContents && hooks.hasConsent();

function open() {
  if (!hooks.hasConsent()) return;
  if (win) return bringToFront(win);
  const area = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    width: Math.min(760, area.width), height: Math.min(900, area.height), title: 'Brantvale Jax — Permission',
    center: true, show: false,
    icon: path.join(__dirname, '..', 'assets', 'tray.png'),
    webPreferences: { preload: path.join(__dirname, '..', 'renderer', 'preload-proof.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, '..', 'renderer', 'proof.html'));
  win.once('ready-to-show', () => bringToFront(win));
  win.on('closed', () => (win = null));
}

// Tell the server the yes is taken back. Must run before local data is cleared.
async function withdraw() {
  try {
    const res = await fetch(`${API_BASE}/consent-withdraw`, { method: 'POST', headers: headers(), signal: AbortSignal.timeout(8000) });
    return res.ok;
  } catch {
    return false;
  }
}

function init(h) {
  hooks = h;
  ipcMain.handle('proof-get', async (e) => {
    if (!mine(e)) return { error: 'Not allowed' };
    try {
      const res = await fetch(`${API_BASE}/me/proof`, { headers: headers() });
      const j = await res.json().catch(() => ({}));
      return res.ok ? { ...j, checkUrl: j.code ? `${API_BASE}/permission/${j.code}` : null } : { error: j.error || `Server responded ${res.status}` };
    } catch (err) {
      return { error: err.message };
    }
  });
  ipcMain.on('proof-copy', (e, text) => { if (mine(e)) clipboard.writeText(String(text).slice(0, 5000)); });
}

module.exports = { init, open, withdraw };
