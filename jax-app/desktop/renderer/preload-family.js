// Only these calls are exposed to the Family window.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jaxFamily', {
  get: () => ipcRenderer.invoke('family-get'),
  start: (v) => ipcRenderer.invoke('family-start', v),
  code: () => ipcRenderer.invoke('family-code'),
  remove: (id) => ipcRenderer.invoke('family-remove', id),
  end: () => ipcRenderer.invoke('family-end'),
  look: (id, look) => ipcRenderer.invoke('family-look', id, look),
  openPage: () => ipcRenderer.send('family-open-page'),
});
