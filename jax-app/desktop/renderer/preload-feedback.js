// Only these calls are exposed to the Ideas & problems window.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jaxFeedback', {
  send: (v) => ipcRenderer.invoke('feedback-send', v),
  close: () => ipcRenderer.invoke('feedback-close'),
});
