const { contextBridge, ipcRenderer } = require('electron'); contextBridge.exposeInMainWorld('scan', { on: f => ipcRenderer.on('scan', (e, c) => f(c)) });
