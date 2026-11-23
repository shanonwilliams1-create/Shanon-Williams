// Local testing only (loaded when JAX_TEST_UI is set): opens the Record and
// Recording settings windows and clicks through them, using the fake camera.
const { BrowserWindow } = require('electron');
const recording = require('./recording');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[test]', ...a);

module.exports = async function run() {
  await wait(1500);
  // 1. Settings: turn background clips to "sound only" (needs the tick box).
  recording.openSettings();
  await wait(2000);
  let w = BrowserWindow.getAllWindows().find((x) => x.getTitle().includes('Recording settings'));
  const js = (win, code) => win.webContents.executeJavaScript(code);
  // Saved setting is "audio": going up to "video" needs a fresh tick.
  log('audio->video, save disabled (want true):', await js(w, `document.querySelector('input[value=video]').click(); document.getElementById('save').disabled`));
  log('after tick, save disabled (want false):', await js(w, `document.getElementById('ack').click(); document.getElementById('save').disabled`));
  log('back to off, save disabled (want false):', await js(w, `document.getElementById('ack').click(); document.querySelector('input[value=off]').click(); document.getElementById('save').disabled`));
  await js(w, `document.querySelector('input[value=audio]').click(); document.getElementById('save').click()`);
  await wait(1000);
  log('settings window closed:', w.isDestroyed());

  // 2. Record: a 4-second video, then a 3-second sound recording.
  recording.openRecord();
  await wait(2500);
  w = BrowserWindow.getAllWindows().find((x) => x.getTitle().includes('Record') && !x.getTitle().includes('settings'));
  log('tabs visible (sound, video):', await js(w, `[!document.getElementById('tabAudio').hidden, !document.getElementById('tabVideo').hidden]`));
  await js(w, `document.getElementById('tabVideo').click()`);
  await wait(1500);
  await js(w, `document.getElementById('start').click()`);
  await wait(4000);
  log('tray red while recording (want true):', recording.isRecording(), '| timer:', JSON.stringify(await js(w, `document.getElementById('time').textContent`)));
  await js(w, `document.getElementById('stop').click()`);
  await wait(2000);
  log('after stop:', await js(w, `document.getElementById('msg').innerText`), '| tray red:', recording.isRecording());
  await js(w, `document.getElementById('tabAudio').click()`);
  await wait(800);
  await js(w, `document.getElementById('start').click()`);
  await wait(3000);
  await js(w, `document.getElementById('stop').click()`);
  await wait(2000);
  log('sound after stop:', await js(w, `document.getElementById('msg').innerText`));
  w.close();
  log('done');
};

// JAX_TEST_STOPCLIP: wait for a background clip to start, then stop it the way
// the tray item does. The clip must be thrown away.
module.exports.stopClipTest = async function () {
  while (!recording.clipRunning()) await wait(200);
  log('clip started, tray red:', recording.isRecording());
  await wait(2000);
  recording.stopClip();
  await wait(2000);
  log('after stop, still recording:', recording.isRecording());
};

// JAX_TEST_FAMILY: start a family in the Family window, have "Mama" join with
// a code (as her phone would), then check a background clip runs while nobody
// is at the keyboard, shows the red sign, and that its Stop button throws the
// clip away. The next clip is left to finish and upload.
module.exports.familyTest = async function () {
  if (process.env.JAX_TEST_PRELOAD) require('electron').session.defaultSession.setPreloads([process.env.JAX_TEST_PRELOAD]);
  const family = require('./family');
  const { API_BASE } = require('./config');
  const js = (win, code) => win.webContents.executeJavaScript(code);
  const find = (t) => BrowserWindow.getAllWindows().find((x) => !x.isDestroyed() && x.getTitle().includes(t));
  await wait(1500);
  family.open();
  await wait(2000);
  const w = find('Family');
  log('start screen shown (want true):', await js(w, `!document.getElementById('start').hidden`));
  log('start disabled before ticks (want true):', await js(w, `document.getElementById('startBtn').disabled`));
  await js(w, `const n=document.getElementById('name'); n.value='Shanon'; n.oninput(); document.getElementById('adult').click(); document.getElementById('agree').click(); document.getElementById('startBtn').click()`);
  await wait(1500);
  log('family shown (want true):', await js(w, `!document.getElementById('fam').hidden`), '| people:', await js(w, `document.getElementById('people').innerText`));
  await js(w, `document.getElementById('codeBtn').click()`);
  await wait(1000);
  const code = await js(w, `document.getElementById('code').textContent`);
  log('code:', code);
  const r = await fetch(`${API_BASE}/family/join`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, name: 'Mama', adult: true, agree: true }) });
  log('Mama joined:', r.status);
  await wait(11000);
  log('people after refresh:', JSON.stringify(await js(w, `document.getElementById('people').innerText`)));
  await w.capturePage().then((img) => require('fs').writeFileSync(process.env.JAX_TEST_SHOTS + '/family.png', img.toPNG()));
  w.close();
  log('family on (want true):', family.isOn());

  require('electron').ipcMain.on('clip-done', (_e, r) => log('clip-done:', JSON.stringify(r)));
  while (!recording.clipRunning()) await wait(200);
  log('clip started with nobody at keyboard; tray red:', recording.isRecording());
  await wait(1500);
  log('still recording:', recording.isRecording());
  log('windows:', JSON.stringify(BrowserWindow.getAllWindows().map((x) => [x.getTitle(), x.isVisible(), x.webContents.getURL().split('/').pop()])));
  const sign = find('recording');
  log('red sign shown (want true):', !!sign && sign.isVisible(), '| on top:', sign?.isAlwaysOnTop());
  await sign.capturePage().then((img) => require('fs').writeFileSync(process.env.JAX_TEST_SHOTS + '/sign.png', img.toPNG()));
  await js(sign, `document.getElementById('stop').click()`);
  await wait(2000);
  log('after Stop: recording (want false):', recording.isRecording(), '| sign gone (want true):', !find('recording'));
  log('queued uploads after Stop (want 0):', require('./store').getMediaQueue().length);
};

// JAX_TEST_NOTES: open "What the AI noted" and save a screenshot.
module.exports.notesTest = async function () {
  await wait(1500);
  require('./notes').open();
  await wait(3000);
  const w = BrowserWindow.getAllWindows().find((x) => x.getTitle().includes('AI noted'));
  log('notes window open:', !!w);
  const img = await w.capturePage();
  require('fs').writeFileSync(process.env.JAX_TEST_SHOTS + '/notes.png', img.toPNG());
  log('cards:', await w.webContents.executeJavaScript(`document.querySelectorAll('.card').length`));
};

// JAX_TEST_SHOTS_ALL: open Questions, Family and "What the AI noted", answer
// one question with a write-in, and save screenshots.
module.exports.allWindowsTest = async function () {
  const fs = require('fs');
  const shot = async (title, file) => {
    const w = BrowserWindow.getAllWindows().find((x) => !x.isDestroyed() && x.getTitle().includes(title));
    if (!w) return log('no window', title);
    fs.writeFileSync(`${process.env.JAX_TEST_SHOTS}/${file}`, (await w.capturePage()).toPNG());
    return w;
  };
  await wait(2500);
  log('ai questions waiting:', require('./questions').aiCount());
  require('./questions').open();
  await wait(2500);
  const qw = await shot('Questions', 'questions.png');
  await qw.webContents.executeJavaScript(`document.querySelector('.choice').click(); document.querySelector('textarea').value='The heater broke so I bundled up.'; document.querySelector('textarea').oninput(); document.querySelector('button.send').click()`);
  await wait(1500);
  log('after send:', await qw.webContents.executeJavaScript(`document.querySelector('.card').innerText`));
  qw.close();
  require('./family').open();
  await wait(2500);
  await shot('Family', 'family2.png');
  require('./notes').open();
  await wait(3000);
  const nw = await shot('AI noted', 'notes2.png');
  log('notes text sample:', (await nw.webContents.executeJavaScript(`document.getElementById('aiq').innerText`)).slice(0, 200));
};

// JAX_TEST_HELD: open Held clips and save a screenshot; print the tray labels.
module.exports.heldTest = async function () {
  await wait(3000);
  require('./held').open();
  await wait(4000);
  const w = BrowserWindow.getAllWindows().find((x) => !x.isDestroyed() && x.getTitle().includes('Held'));
  require('fs').writeFileSync(`${process.env.JAX_TEST_SHOTS}/held.png`, (await w.capturePage()).toPNG());
  log('held text:', (await w.webContents.executeJavaScript(`document.body.innerText`)).slice(0, 300).replace(/\n+/g, ' | '));
  await w.webContents.executeJavaScript(`window.scrollTo(0, document.body.scrollHeight)`);
  await wait(500);
  require('fs').writeFileSync(`${process.env.JAX_TEST_SHOTS}/held-bottom.png`, (await w.capturePage()).toPNG());
  // Send a note: the clip goes back to "checking again".
  log('note result:', await w.webContents.executeJavaScript(`(async () => { document.querySelector('textarea').value = 'Nobody else was there. That was the TV.'; [...document.querySelectorAll('button')].find(b => b.textContent.startsWith('Send my note')).click(); await new Promise(r => setTimeout(r, 1500)); return document.querySelector('.ok')?.textContent || document.body.innerText.slice(-200); })()`));
};

// JAX_TEST_VIDEOS: a video is waiting in JAX_VIDEO_DIR. Check it is shrunk,
// queued, uploaded, and moved to "Sent".
module.exports.videoFolderTest = async function () {
  const fs = require('fs');
  const path = require('path');
  const videoFolder = require('./videoFolder');
  const dir = videoFolder.folder();
  log('folder:', dir, '| waiting:', fs.readdirSync(dir).filter((f) => /\.(mov|mp4|m4v)$/i.test(f)));
  for (let i = 0; i < 60 && !videoFolder.status(); i++) await wait(1000);
  log('result:', JSON.stringify(videoFolder.status()));
  log('Sent folder:', fs.readdirSync(path.join(dir, 'Sent')), '| Not sent:', fs.readdirSync(path.join(dir, 'Not sent')));
  await wait(3000);
  log('still queued to upload (want 0):', require('./store').getMediaQueue().length);
};

// JAX_TEST_CONSENT: go through the read-through on a fresh computer (wait shortened).
module.exports.consentTest = async function () {
  await wait(2500);
  const w = BrowserWindow.getAllWindows().find((x) => !x.isDestroyed() && x.isVisible() && x.getTitle().includes('Brantvale Jax'));
  const js = (code) => w.webContents.executeJavaScript(code);
  require('fs').writeFileSync(`${process.env.JAX_TEST_SHOTS}/consent1.png`, (await w.capturePage()).toPNG());
  log('first part:', await js(`document.querySelector('h2').textContent + ' | next: ' + document.getElementById('next').textContent`));
  await js(`pace = () => 0; true`);
  for (let k = 0; k < 7; k++) {
    await js(`document.querySelector('label.tick input').click()`); await wait(700);
    await js(`document.getElementById('next').click()`); await wait(300);
  }
  log('last step:', await js(`document.querySelector('h2').textContent`));
  await js(`log.forEach((l) => { l.seconds = 300; }); true`); // as if each part was read at a normal pace
  await js(`document.querySelector('label.tick input').click()`); await wait(300);
  require('fs').writeFileSync(`${process.env.JAX_TEST_SHOTS}/consent2.png`, (await w.capturePage()).toPNG());
  await js(`[...document.querySelectorAll('button')].find(b => b.textContent === 'I agree').click()`);
  await wait(2000);
  const store = require('./store');
  log('consent saved:', JSON.stringify(store.getConsent()), '| record still pending (want null):', JSON.stringify(store.getPendingConsentRecord()));
};

// JAX_TEST_TIMER: background clips on with a 2-second "Record for…" timer; they must turn off by themselves.
module.exports.timerTest = async function () {
  const store = require('./store');
  const rec = require('./recording');
  await wait(1500);
  store.setRecording({ background: 'audio' });
  log('set timer ok:', rec.setRecordFor(2000), '| until set:', !!rec.recordUntil());
  await wait(4000);
  log('after timer, background (want off):', store.getRecording().background, '| until:', store.getRecording().until);
  store.setRecording({ background: 'audio' });
  rec.setRecordFor(null);
  log('24/7 until (want null):', rec.recordUntil(), '| background:', store.getRecording().background);
};

// JAX_TEST_HEALTH: open My health, turn Health on, add a note, screenshot.
module.exports.healthTest = async function () {
  await wait(2000);
  require('./health').open();
  await wait(2500);
  const w = BrowserWindow.getAllWindows().find((x) => !x.isDestroyed() && x.getTitle().includes('My health'));
  const js = (c) => w.webContents.executeJavaScript(c);
  log('off screen:', (await js(`document.body.innerText`)).slice(0, 80).replace(/\n+/g, ' | '));
  log('letter:', await js(`(() => { const d = document.querySelector('details'); d.open = true; return d.innerText.slice(0, 160).replace(/\\n+/g, ' | '); })()`));
  await js(`window.confirm = () => true; document.querySelector('button.go').click(); true`); await wait(2000);
  await js(`document.querySelector('textarea').value = 'Eye doctor said dry eye. Drops twice a day.'; [...document.querySelectorAll('button')].find(b => b.textContent === 'Save').click(); true`); await wait(2000);
  require('fs').writeFileSync(`${process.env.JAX_TEST_SHOTS}/health.png`, (await w.capturePage()).toPNG());
  log('after save:', (await js(`[...document.querySelectorAll('.card h2, .card p')].map(e => e.textContent).join(' | ')`)).slice(0, 400));
  // Medicines: fill one in by hand and save it.
  await js(`(() => { const ins = [...document.querySelectorAll('.card')].find(c => c.textContent.includes('Medicines')).querySelectorAll('input:not([type=file])');
    ins[0].value = 'Metformin 500 mg'; ins[1].value = '1 tablet'; ins[3].value = 'Twice a day'; ins[6].value = 'Walgreens';
    [...document.querySelectorAll('button')].find(b => b.textContent === 'Save medicine').click(); return true; })()`); await wait(2000);
  log('medicines:', (await js(`[...document.querySelectorAll('.card h2, .card p')].map(e => e.textContent).filter(t => /Metformin|Walgreens|Twice/.test(t)).join(' | ')`)).slice(0, 300));
  await js(`[...document.querySelectorAll('button')].find(b => b.textContent === 'Stopped taking it').click(); true`); await wait(1500);
  log('after stop:', (await js(`[...document.querySelectorAll('.card h2')].map(e => e.textContent).filter(t => /Metformin/.test(t)).join(' | ')`)));
  require('fs').writeFileSync(`${process.env.JAX_TEST_SHOTS}/health-meds.png`, (await w.capturePage()).toPNG());
};

module.exports.feedbackTest = async function () {
  await wait(2000);
  require('./feedback').open();
  await wait(2500);
  const w = BrowserWindow.getAllWindows().find((x) => !x.isDestroyed() && x.getTitle().includes('Ideas'));
  const js = (c) => w.webContents.executeJavaScript(c);
  await js(`document.getElementById('text').value = 'Please add Zelle'; document.getElementById('send').click(); true`); await wait(1500);
  log('feedback:', await js(`document.getElementById('msg').textContent`));
};

// JAX_TEST_QNEXT: answer a question and check the next one comes up by itself.
module.exports.questionsNextTest = async function () {
  await wait(2000);
  require('./questions').open();
  await wait(3000);
  const w = BrowserWindow.getAllWindows().find((x) => !x.isDestroyed() && x.getTitle().includes('Questions'));
  const js = (c) => w.webContents.executeJavaScript(c);
  const prompt = () => js(`(document.querySelector('.prompt') || {}).textContent || document.getElementById('list').innerText`);
  const first = await prompt();
  log('q1:', first);
  for (let i = 0; i < 4; i++) {
    await js(`(() => { const c = document.querySelector('.choice'); if (c) c.click(); else { const t = document.querySelector('textarea'); if (t) { t.value = 'test'; t.oninput(); } } const s = document.querySelector('button.send'); if (s) s.click(); return true; })()`);
    await wait(2500);
    log(`after answer ${i + 1}:`, (await prompt()).slice(0, 90), '| window still open:', !w.isDestroyed());
  }
};

// JAX_TEST_TOPICS: turn on Politics in the Sensitive topics window, then check
// that politics questions come up.
module.exports.topicsTest = async function () {
  await wait(2000);
  require('./topics').open();
  await wait(2500);
  const w = BrowserWindow.getAllWindows().find((x) => !x.isDestroyed() && x.getTitle().includes('Sensitive'));
  const js = (c) => w.webContents.executeJavaScript(c);
  log('topics:', (await js(`[...document.querySelectorAll('.card')].map(c => c.querySelector('b').textContent + '=' + c.querySelector('button').textContent).join(' | ')`)));
  await js(`window.confirm = () => true; [...document.querySelectorAll('.card')].find(c => c.textContent.includes('Politics')).querySelector('button').click(); true`);
  await wait(2000);
  log('after turn on:', (await js(`[...document.querySelectorAll('.card')].find(c => c.textContent.includes('Politics')).querySelector('button').textContent`)));
  require('fs').writeFileSync(`${process.env.JAX_TEST_SHOTS}/topics.png`, (await w.capturePage()).toPNG());
};
