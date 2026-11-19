// Only these two calls are exposed to the consent page.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jax', {
  getInfo: () => ipcRenderer.invoke('get-info'),
  answer: (granted) => ipcRenderer.send('consent-result', !!granted),
});
