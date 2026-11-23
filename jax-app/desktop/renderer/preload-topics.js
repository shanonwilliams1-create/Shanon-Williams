// Only these calls are exposed to the Sensitive topics window.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jaxTopics', {
  get: () => ipcRenderer.invoke('topics-get'),
  set: (id, on) => ipcRenderer.invoke('topics-set', id, on),
});
