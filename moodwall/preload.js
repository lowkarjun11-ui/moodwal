const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  getState: () => ipcRenderer.invoke('state:get'),
  saveState: (s) => ipcRenderer.invoke('state:save', s),
  search: (q) => ipcRenderer.invoke('wall:search', q),
  download: (item) => ipcRenderer.invoke('wall:download', item),
  apply: (item, style) => ipcRenderer.invoke('wall:apply', item, style),
  restore: () => ipcRenderer.invoke('wall:restore'),
  open: (url) => ipcRenderer.invoke('open:url', url)
});
