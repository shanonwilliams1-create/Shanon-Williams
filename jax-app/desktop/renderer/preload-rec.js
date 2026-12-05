// Calls the recording windows may make. Nothing else is exposed.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jaxRec', {
  info: () => ipcRenderer.invoke('rec-info'),
  save: (type, buffer, recordedAt, background) => ipcRenderer.invoke('rec-save', { type, buffer, recordedAt, background }),
  waitUpload: () => ipcRenderer.invoke('rec-upload-wait'),
  setSettings: (s) => ipcRenderer.invoke('rec-set-settings', s),
  recording: (on) => ipcRenderer.send('rec-active', !!on),
  close: () => ipcRenderer.send('rec-close'),
  onClip: (cb) => ipcRenderer.on('clip-start', (_e, a) => cb(a)),
  onStopClip: (cb) => ipcRenderer.on('clip-stop', () => cb()),
  clipDone: (r) => ipcRenderer.send('clip-done', r),
  stopClip: () => ipcRenderer.send('rec-stop-clip'),
});
