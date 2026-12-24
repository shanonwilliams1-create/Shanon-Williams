// Only these calls are exposed to the Permission window.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jaxProof', {
  get: () => ipcRenderer.invoke('proof-get'),
  copy: (text) => ipcRenderer.send('proof-copy', text),
});
