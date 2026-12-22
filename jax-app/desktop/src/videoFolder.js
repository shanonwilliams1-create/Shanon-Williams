// "Jax videos" folder: videos saved there (for example from an iPhone through
// iCloud Drive) are sent to Jax like any other recording. Each video is shrunk
// on this computer first (720p-ish, 5-minute pieces) so it fits the server's
// size limit, then goes through the normal upload and AI filter (visitors held,
// kids only with a verified parent). The original is moved to "Sent" so the
// person can see it went in. Nothing happens without consent or while paused.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { app, dialog, shell, Notification } = require('electron');
const store = require('./store');
const media = require('./media');

const FFMPEG = require('ffmpeg-static').replace('app.asar', 'app.asar.unpacked');
const VIDEO_EXT = new Set(['.mp4', '.mov', '.m4v']);
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.heic', '.heif', '.webp']);
const MEDIA_EXT = new Set([...VIDEO_EXT, ...IMAGE_EXT]);
const PIECE_SEC = Number(process.env.JAX_TEST_PIECE_SEC) || 5 * 60; // ~40 MB per piece, under the server's 80 MB limit
const SCAN_MS = Number(process.env.JAX_TEST_SCAN_MS) || 60 * 1000;
const SETTLE_MS = Number(process.env.JAX_TEST_SETTLE_MS) || 10 * 1000; // file untouched this long = finished copying
const LIB_PER_SCAN = 20; // library files to process per scan pass (keeps the app responsive)

let opts = { hasConsent: () => false, onChange: () => {} };
let busy = false;
let timer = null;
const lastSize = new Map(); // name -> size seen on the previous scan
let lastResult = null; // { at, sent, failed }
const manualFiles = new Set(); // basenames of files the user explicitly picked (not library)

// iCloud for Windows puts iCloud Drive at %USERPROFILE%\iCloudDrive.
function defaultDir() {
  if (process.env.JAX_VIDEO_DIR) return process.env.JAX_VIDEO_DIR;
  const icloud = path.join(os.homedir(), 'iCloudDrive');
  const base = fs.existsSync(icloud) ? icloud : app.getPath('documents');
  return path.join(base, 'Jax videos');
}
function folder() {
  const d = defaultDir();
  for (const sub of ['', 'Sent', 'Not sent']) fs.mkdirSync(path.join(d, sub), { recursive: true });
  return d;
}

function run(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, args, { windowsHide: true });
    let err = '';
    p.stderr.on('data', (b) => { err += b; if (err.length > 200000) err = err.slice(-100000); });
    p.on('error', reject);
    p.on('close', (code) => resolve({ code, err }));
  });
}

// When the video was filmed: the phone writes it inside the file. Fall back
// to the file's own dates.
async function filmedAt(file, st) {
  const { err } = await run(['-hide_banner', '-i', file]);
  const m = /creation_time\s*:\s*(\S+)/.exec(err);
  const t = m ? Date.parse(m[1]) : NaN;
  if (Number.isFinite(t) && t > 946684800000) return t; // after year 2000
  return Math.round(Math.min(st.birthtimeMs || Infinity, st.mtimeMs)) || Date.now();
}

// Shrink and cut into pieces. Longest side at most 1280 px, H.264 + AAC MP4,
// phone rotation applied, all hidden data (GPS etc.) removed.
// Newer iPhones add a 3D sound track ("apac") ffmpeg can't read, next to a
// normal AAC track. Pick the first sound track that can be read. Also notice
// HDR video (iPhone default) so its colors can be turned into normal ones.
async function probe(file) {
  const { err } = await run(['-hide_banner', '-i', file]);
  const audio = [...err.matchAll(/Stream #0:(\d+)[^\n]*Audio: (\w+)/g)].find((m) => m[2] !== 'none');
  const hdr = /Video:[^\n]*(arib-std-b67|smpte2084|bt2020)/.test(err);
  return { audio: audio ? audio[1] : null, hdr };
}

async function shrink(file, outDir) {
  const { audio, hdr } = await probe(file);
  const scale = "scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))'";
  const toSdr = 'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,';
  const attempt = (vf) => {
    for (const f of fs.readdirSync(outDir)) fs.rmSync(path.join(outDir, f), { force: true });
    return run(['-hide_banner', '-loglevel', 'error', '-y', '-i', file,
      '-map', '0:v:0', ...(audio ? ['-map', `0:${audio}`] : []), '-vf', vf,
      '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', '1000k', '-maxrate', '1200k', '-bufsize', '2400k', '-pix_fmt', 'yuv420p',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
      '-force_key_frames', `expr:gte(t,n_forced*${PIECE_SEC})`,
      ...(audio ? ['-c:a', 'aac', '-b:a', '64k'] : ['-an']), '-map_metadata', '-1',
      '-f', 'segment', '-segment_time', String(PIECE_SEC), '-segment_time_delta', '0.05', '-reset_timestamps', '1',
      path.join(outDir, 'piece%03d.mp4')]);
  };
  // HDR: convert the colors; if this ffmpeg can't, send it as it is.
  let r = await attempt(hdr ? toSdr + scale : scale);
  if (r.code !== 0 && hdr) r = await attempt(scale);
  const pieces = fs.readdirSync(outDir).filter((f) => /^piece\d+\.mp4$/.test(f)).sort();
  if (r.code !== 0 || !pieces.length) throw new Error((r.err || `ffmpeg exit ${r.code}`).trim().split('\n').pop());
  return pieces.map((f) => path.join(outDir, f));
}

function moveTo(file, sub) {
  const dest = path.join(path.dirname(file), sub);
  let target = path.join(dest, path.basename(file));
  if (fs.existsSync(target)) {
    const { name, ext } = path.parse(file);
    target = path.join(dest, `${name} (${Date.now()})${ext}`);
  }
  try { fs.renameSync(file, target); return true; } catch { return false; }
}

async function takeIn(file) {
  const st = fs.statSync(file);
  const at = await filmedAt(file, st);
  const work = path.join(store.mediaDir(), `import-${crypto.randomBytes(4).toString('hex')}`);
  fs.mkdirSync(work, { recursive: true });
  try {
    const pieces = await shrink(file, work);
    pieces.forEach((p, i) => {
      const recordedAt = at + i * PIECE_SEC * 1000;
      const id = `video-import-${recordedAt}-${crypto.randomBytes(3).toString('hex')}`;
      const dest = path.join(store.mediaDir(), `${id}.mp4`);
      fs.renameSync(p, dest);
      media.queueFile({ id, kind: 'video', mime: 'video/mp4', file: dest, recordedAt });
    });
    return pieces.length;
  } finally {
    try { fs.rmSync(work, { recursive: true, force: true }); } catch {}
  }
}

// Shrink a photo: longest side at most 1280 px, re-encoded to JPEG, all hidden
// data (GPS, camera, date) removed. Sent as a gallery_photo, so it goes through
// the same camera-roll rules as the phone (visitors held, kids need a verified
// parent). HEIC may not decode with this ffmpeg; such files go to "Not sent".
async function shrinkImage(file, outDir) {
  const out = path.join(outDir, 'photo.jpg');
  const scale = "scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))'";
  const r = await run(['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-vf', scale, '-frames:v', '1', '-q:v', '3', '-map_metadata', '-1', out]);
  if (r.code !== 0 || !fs.existsSync(out)) throw new Error((r.err || `ffmpeg exit ${r.code}`).trim().split('\n').pop());
  return out;
}

async function takeInImage(file) {
  const st = fs.statSync(file);
  const at = Math.round(Math.min(st.birthtimeMs || Infinity, st.mtimeMs)) || Date.now();
  const work = path.join(store.mediaDir(), `import-${crypto.randomBytes(4).toString('hex')}`);
  fs.mkdirSync(work, { recursive: true });
  try {
    const out = await shrinkImage(file, work);
    const id = `photo-import-${at}-${crypto.randomBytes(3).toString('hex')}`;
    const dest = path.join(store.mediaDir(), `${id}.jpg`);
    fs.renameSync(out, dest);
    media.queueFile({ id, kind: 'gallery_photo', mime: 'image/jpeg', file: dest, recordedAt: at });
    return 1;
  } finally {
    try { fs.rmSync(work, { recursive: true, force: true }); } catch {}
  }
}

const active = () => opts.hasConsent() && !store.getPaused();

async function scan() {
  if (busy || !active()) return;
  busy = true;
  let sent = 0, failed = 0;
  let manualSent = 0, manualFailed = 0;
  try {
    const dir = folder();
    const now = Date.now();
    for (const name of fs.readdirSync(dir)) {
      if (!active()) break;
      const file = path.join(dir, name);
      const ext = path.extname(name).toLowerCase();
      if (!MEDIA_EXT.has(ext)) continue;
      let st;
      try { st = fs.statSync(file); } catch { continue; }
      if (!st.isFile() || alreadySent(name, st.size)) continue;
      // Still copying or downloading from iCloud? Wait for the next scan.
      const prev = lastSize.get(name);
      lastSize.set(name, st.size);
      if (!st.size || prev !== st.size || now - st.mtimeMs < SETTLE_MS) continue;
      const isManual = manualFiles.has(name);
      try {
        if (IMAGE_EXT.has(ext)) await takeInImage(file); else await takeIn(file);
        sent++;
        if (isManual) { manualSent++; manualFiles.delete(name); }
        if (!moveTo(file, 'Sent')) store.markVideoImported(`${name}|${st.size}`);
      } catch (e) {
        console.error('[jax] video import failed', name, e.message);
        failed++;
        if (isManual) { manualFailed++; manualFiles.delete(name); }
        moveTo(file, 'Not sent');
      }
      lastSize.delete(name);
    }
  } catch (e) {
    console.error('[jax] video folder', e.message);
  } finally {
    busy = false;
  }
  // Also work through library folders, up to LIB_PER_SCAN items per pass.
  const lib = await scanLibraries(LIB_PER_SCAN);
  sent += lib.sent; failed += lib.failed;

  if (sent || failed) {
    lastResult = { at: Date.now(), sent, failed, libRemaining: lib.remaining };
    // Show a specific result for files the user explicitly picked.
    if (manualSent || manualFailed) tellManual(manualSent, manualFailed);
    // Show background/library result separately (excludes the user's own files).
    const bgSent = sent - manualSent;
    const bgFailed = failed - manualFailed;
    if (bgSent || bgFailed || lib.remaining) tell(bgSent, bgFailed, lib.remaining);
    void media.uploadMedia().catch(() => {});
    opts.onChange();
  } else if (lib.remaining) {
    // Nothing sent this pass but library still has items — keep the remaining count fresh.
    lastResult = { ...(lastResult || {}), libRemaining: lib.remaining };
    opts.onChange();
  }
}

// A file that could not be moved to "Sent" (locked by iCloud) is remembered
// so it is never sent twice.
const alreadySent = (name, size) => store.isVideoImported(`${name}|${size}`);

// ── Library folder scanning ───────────────────────────────────────────────────
// Walk a folder (recursively) and collect all media file paths.
function collectMediaFiles(dir, out = []) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) collectMediaFiles(full, out);
    else if (e.isFile() && MEDIA_EXT.has(path.extname(e.name).toLowerCase())) out.push(full);
  }
  return out;
}

// Process up to `budget` unprocessed files from all library folders.
// Files are never moved — just marked done so they are not sent twice.
async function scanLibraries(budget) {
  const folders = store.getLibraryFolders();
  if (!folders.length) return { sent: 0, failed: 0, remaining: 0 };
  let sent = 0, failed = 0, remaining = 0;
  for (const libDir of folders) {
    if (!fs.existsSync(libDir)) continue;
    const files = collectMediaFiles(libDir);
    for (const file of files) {
      let st;
      try { st = fs.statSync(file); } catch { continue; }
      const key = `${file}|${st.size}`;
      if (store.isLibraryDone(key)) continue;
      remaining++;
      if (!active() || sent + failed >= budget) continue;
      const ext = path.extname(file).toLowerCase();
      try {
        if (IMAGE_EXT.has(ext)) await takeInImage(file); else await takeIn(file);
        store.markLibraryDone(key);
        sent++;
      } catch (e) {
        console.error('[jax] library import failed', path.basename(file), e.message);
        store.markLibraryDone(key); // skip bad files, never retry
        failed++;
      }
    }
  }
  return { sent, failed, remaining: Math.max(0, remaining - sent - failed) };
}

// Tray: pick a whole folder and add it to the library.
async function addLibraryFolder() {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Add a photo library folder to Jax',
    properties: ['openDirectory'],
  });
  if (canceled || !filePaths[0]) return;
  store.addLibraryFolder(filePaths[0]);
  void scan(); // kick off immediately
  if (Notification.isSupported()) new Notification({ title: 'Brantvale Jax', body: `Library folder added. Jax will work through it ${LIB_PER_SCAN} items at a time in the background.` }).show();
}

function tell(sent, failed, libRemaining = 0) {
  if (!Notification.isSupported()) return;
  const parts = [];
  if (sent) parts.push(`${sent} item${sent === 1 ? '' : 's'} sent to Jax. The AI checks ${sent === 1 ? 'it' : 'them'} next.`);
  if (failed) parts.push(`${failed} couldn't be read.`);
  if (libRemaining) parts.push(`${libRemaining.toLocaleString()} library items still to go.`);
  if (parts.length) new Notification({ title: 'Brantvale Jax', body: parts.join(' ') }).show();
}

function tellManual(sent, failed) {
  if (!Notification.isSupported()) return;
  let body;
  const total = sent + failed;
  if (sent && failed) body = `${sent} of your ${total} file${total === 1 ? '' : 's'} sent — ${failed} couldn't be read (moved to "Not sent").`;
  else if (sent) body = `Your ${sent} file${sent === 1 ? '' : 's'}: all sent ✓ — the AI will check ${sent === 1 ? 'it' : 'them'} next.`;
  else body = `Your ${failed} file${failed === 1 ? '' : 's'} couldn't be read — moved to "Not sent".`;
  new Notification({ title: 'Brantvale Jax', body }).show();
}

// Tray: pick videos from anywhere; they are copied into the folder and sent.
async function addVideos() {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Add photos or videos to Jax',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'All photos & videos', extensions: ['jpg', 'jpeg', 'png', 'heic', 'heif', 'webp', 'mp4', 'mov', 'm4v'] },
      { name: 'Phone photos (iPhone / HEIC)', extensions: ['heic', 'heif'] },
      { name: 'Computer photos (JPG, PNG)', extensions: ['jpg', 'jpeg', 'png', 'webp'] },
      { name: 'Videos (MP4, MOV)', extensions: ['mp4', 'mov', 'm4v'] },
    ],
  });
  if (canceled || !filePaths.length) return;
  const dir = folder();
  for (const f of filePaths) {
    let target = path.join(dir, path.basename(f));
    if (fs.existsSync(target)) { const { name, ext } = path.parse(f); target = path.join(dir, `${name} (${Date.now()})${ext}`); }
    fs.copyFileSync(f, target);
    // Copied by us, so it is complete: mark its size as already seen.
    const base = path.basename(target);
    lastSize.set(base, fs.statSync(target).size);
    fs.utimesSync(target, new Date(), new Date(Date.now() - SETTLE_MS - 1000));
    manualFiles.add(base);
  }
  // Immediate confirmation so you don't have to wonder if anything happened.
  if (Notification.isSupported()) {
    const photos = filePaths.filter((f) => IMAGE_EXT.has(path.extname(f).toLowerCase())).length;
    const videos = filePaths.length - photos;
    const what = [photos && `${photos} photo${photos > 1 ? 's' : ''}`, videos && `${videos} video${videos > 1 ? 's' : ''}`].filter(Boolean).join(' and ');
    new Notification({ title: 'Brantvale Jax', body: `${what} added — checking now…` }).show();
  }
  void scan();
}

const openFolder = () => shell.openPath(folder());
const status = () => lastResult;
const libraryFolders = () => store.getLibraryFolders();

function init(o) {
  opts = { ...opts, ...o };
  clearInterval(timer);
  timer = setInterval(() => void scan(), SCAN_MS);
  setTimeout(() => void scan(), 5000);
}

module.exports = { init, scan, addVideos, addLibraryFolder, openFolder, folder, status, libraryFolders, alreadySent, _shrink: shrink, _filmedAt: filmedAt };
