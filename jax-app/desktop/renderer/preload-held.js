// Only these calls are exposed to the Held clips window.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jaxHeld', {
  get: () => ipcRenderer.invoke('held-get'),
  release: (id) => ipcRenderer.invoke('held-release', id),
  redact: (id) => ipcRenderer.invoke('held-redact', id),
  wrong: (id, note) => ipcRenderer.invoke('held-wrong', id, note),
  copy: (text) => ipcRenderer.invoke('held-copy', text),
  email: (link) => ipcRenderer.send('held-email', link),
  openFamily: () => ipcRenderer.send('held-open-family'),
});
