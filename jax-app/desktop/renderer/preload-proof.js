// Only these calls are exposed to the Permission window.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jaxProof', {
  get: () => ipcRenderer.invoke('proof-get'),
  email: (i) => ipcRenderer.send('proof-email', i),
  copy: (text) => ipcRenderer.send('proof-copy', text),
});
