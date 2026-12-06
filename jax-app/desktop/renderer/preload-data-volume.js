const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('dataVol', {
  getVolume: () => ipcRenderer.invoke('data-volume-get'),
});
