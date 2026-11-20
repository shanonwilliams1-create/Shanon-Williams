// "What the AI noted": shows the AI's notes about this computer's own data
// (one-line description and verdict for each recording, and what the analysis
// agents worked out). Never the recordings or transcripts.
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
  const area = screen.getPrimaryDisplay().workArea; // fit small laptop screens
  win = new BrowserWindow({
    width: Math.min(760, area.width), height: Math.min(900, area.height), title: 'Brantvale Jax — What the AI noted',
    center: true, show: false,
    icon: path.join(__dirname, '..', 'assets', 'tray.png'),
    webPreferences: { preload: path.join(__dirname, '..', 'renderer', 'preload-notes.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, '..', 'renderer', 'notes.html'));
  win.once('ready-to-show', () => bringToFront(win));
  win.on('closed', () => (win = null));
}

function init(h) {
  hooks = h;
  ipcMain.handle('notes-get', async (e) => {
    if (!win || e.sender !== win.webContents || !hooks.hasConsent()) return { error: 'Not allowed' };
    try {
      const res = await fetch(`${API_BASE}/notes`, { headers: headers() });
      const j = await res.json().catch(() => ({}));
      return res.ok ? j : { error: j.error || `Server responded ${res.status}` };
    } catch (err) {
      return { error: err.message };
    }
  });
}

module.exports = { init, open };
