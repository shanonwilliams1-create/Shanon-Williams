// Only these calls are exposed to the My health window.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jaxHealth', {
  get: () => ipcRenderer.invoke('health-get'),
  turnOn: () => ipcRenderer.invoke('health-on'),
  add: (v) => ipcRenderer.invoke('health-add', v),
  remove: (id) => ipcRenderer.invoke('health-delete', id),
  nothingNew: () => ipcRenderer.invoke('health-nothing-new'),
  readLabel: (photo) => ipcRenderer.invoke('meds-read-label', photo),
  addMed: (v) => ipcRenderer.invoke('meds-add', v),
  stopMed: (id, stopped) => ipcRenderer.invoke('meds-stop', id, stopped),
  removeMed: (id) => ipcRenderer.invoke('meds-delete', id),
});
