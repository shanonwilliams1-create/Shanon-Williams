// Only this call is exposed to the "What the AI noted" window.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jaxNotes', { get: () => ipcRenderer.invoke('notes-get') });
