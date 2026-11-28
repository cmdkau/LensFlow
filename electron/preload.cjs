const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lensflowDesktop', {
  setPinned: (value) => ipcRenderer.send('window:set-pinned', value),
  hide: () => ipcRenderer.send('window:hide'),
  resizeToWidget: (width, height) => ipcRenderer.send('window:resize-to-widget', { width, height }),
  startSnip: () => ipcRenderer.send('screen-snip:start'),
  cancelSnip: () => ipcRenderer.send('screen-snip:cancel'),
  completeSnip: (imageDataUrl) => ipcRenderer.send('screen-snip:complete', imageDataUrl),
  onSnipBegin: (callback) => {
    const listener = (_event, capture) => callback(capture);
    ipcRenderer.on('screen-snip:begin', listener);
    return () => ipcRenderer.removeListener('screen-snip:begin', listener);
  },
  onSnipCancelled: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('screen-snip:cancelled', listener);
    return () => ipcRenderer.removeListener('screen-snip:cancelled', listener);
  },
  onSnipCompleted: (callback) => {
    const listener = (_event, image) => callback(image);
    ipcRenderer.on('screen-snip:completed', listener);
    return () => ipcRenderer.removeListener('screen-snip:completed', listener);
  },
  onSnipError: (callback) => {
    const listener = (_event, message) => callback(message);
    ipcRenderer.on('screen-snip:error', listener);
    return () => ipcRenderer.removeListener('screen-snip:error', listener);
  },
});
