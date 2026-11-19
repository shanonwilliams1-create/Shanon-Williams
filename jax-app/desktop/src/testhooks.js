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
