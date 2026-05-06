const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  windowMinimize: () => ipcRenderer.send('window-minimize'),
  windowMaximize: () => ipcRenderer.send('window-maximize'),
  windowClose: () => ipcRenderer.send('window-close'),
  windowIsMaximized: () => ipcRenderer.invoke('window-is-maximized'),
  onWindowMaximize: (callback) => {
    const handler = (_event, isMaximized) => callback(isMaximized)
    ipcRenderer.on('window-maximize-changed', handler)
    return () => ipcRenderer.removeListener('window-maximize-changed', handler)
  },
  openEtableFile: () => ipcRenderer.invoke('open-etable-file'),
  saveEtableFile: (filePath, content) => ipcRenderer.invoke('save-etable-file', filePath, content),
  onOpenEtableFile: (callback) => {
    ipcRenderer.on('open-etable-file', (_event, data) => callback(data))
  },
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  onUpdateDownloadProgress: (callback) => {
    const handler = (_event, data) => callback(data)
    ipcRenderer.on('update-download-progress', handler)
    return () => ipcRenderer.removeListener('update-download-progress', handler)
  },
})
