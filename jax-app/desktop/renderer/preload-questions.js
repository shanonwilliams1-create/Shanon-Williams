// Only these calls are exposed to the Questions window.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jaxQuestions', {
  get: () => ipcRenderer.invoke('questions-get'),
  answer: (v) => ipcRenderer.invoke('questions-answer', v),
});
