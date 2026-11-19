// Returns the name of the app currently in focus (e.g. "chrome", "Code",
// "WINWORD") — the process name only, never the window title, so sites, page
// titles and document names are never collected.
// Uses a tiny bundled helper (native/jax-fg.exe, source in native/jax-fg.cs)
// that answers one line per request.
const { spawn } = require('child_process');
const path = require('path');
const { app } = require('electron');

const helperPath = () =>
  app.isPackaged ? path.join(process.resourcesPath, 'jax-fg.exe') : path.join(__dirname, '..', 'native', 'jax-fg.exe');

let child = null;
let pending = [];

function ensure() {
  if (child) return;
  child = spawn(helperPath(), [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  child.stdout.setEncoding('utf8');
  let buf = '';
  child.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      const resolve = pending.shift();
      if (resolve) resolve(line || null);
    }
  });
  const fail = () => {
    child = null;
    pending.forEach((r) => r(null));
    pending = [];
  };
  child.on('error', fail);
  child.on('close', fail);
  child.stdin.on('error', () => {});
}

// Resolves to the foreground process name, or null if it can't be read.
function foregroundApp() {
  return new Promise((resolve) => {
    try {
      ensure();
      if (!child) return resolve(null);
      let done = false;
      const finish = (v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } };
      const timer = setTimeout(() => {
        // Helper stuck: drop it and start fresh next time.
        pending = pending.filter((r) => r !== finish);
        stop();
        finish(null);
      }, 4000);
      pending.push(finish);
      child.stdin.write('go\n');
    } catch {
      resolve(null);
    }
  });
}

function stop() {
  const c = child;
  child = null;
  try { c?.stdin.end(); c?.kill(); } catch {}
}

module.exports = { foregroundApp, stop };
