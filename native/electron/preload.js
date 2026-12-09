"use strict";
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('TCLVNative', Object.freeze({
  platform: 'windows',
  stopExternal: () => ipcRenderer.invoke('stop-external-player'),
  openExternal: (player, url) => ipcRenderer.invoke('open-external-player', { player, url }),
  setAlwaysOnTop: enabled => ipcRenderer.invoke('set-always-on-top', enabled === true),
  getAlwaysOnTop: () => ipcRenderer.invoke('get-always-on-top'),
  openReleasePage: url => ipcRenderer.invoke('open-release-page', String(url)),
}));
