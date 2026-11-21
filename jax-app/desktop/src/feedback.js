// "Ideas & problems" window on the family computer: tell Shanon what to add or
// fix. Goes straight to the owner's members page.
const path = require('path');
const { BrowserWindow, ipcMain, screen } = require('electron');
const { API_BASE } = require('./config');
const { headers } = require('./media');
const { bringToFront } = require('./family');

let win = null;
let hooks = null; // { hasConsent }

function open() {
  if (!hooks.hasConsent()) return;
  if (win) return bringToFront(win);
  const area = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    width: Math.min(560, area.width), height: Math.min(700, area.height), title: 'Brantvale Jax — Ideas & problems',
    center: true, show: false,
    icon: path.join(__dirname, '..', 'assets', 'tray.png'),
    webPreferences: { preload: path.join(__dirname, '..', 'renderer', 'preload-feedback.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, '..', 'renderer', 'feedback.html'));
  win.once('ready-to-show', () => bringToFront(win));
  win.on('closed', () => (win = null));
}

function init(h) {
  hooks = h;
  ipcMain.handle('feedback-send', async (e, v) => {
    if (!win || e.sender !== win.webContents || !hooks.hasConsent()) return { error: 'Not allowed' };
    try {
      const body = { kind: String(v?.kind || 'other'), text: String(v?.text || '').slice(0, 5000), canReply: v?.canReply !== false, app: 'computer' };
      const res = await fetch(`${API_BASE}/feedback`, { method: 'POST', headers: headers({ 'Content-Type': 'application/json' }), body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) return { error: j.error || `Server responded ${res.status}` };
      return { ok: true };
    } catch (err) { return { error: err.message }; }
  });
  ipcMain.handle('feedback-close', (e) => { if (win && e.sender === win.webContents) win.close(); });
}

module.exports = { init, open };
