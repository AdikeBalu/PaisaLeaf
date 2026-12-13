const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('paisaleafDesktop', {
  isDriveConfigured: () => Boolean(ipcRenderer.sendSync('drive:is-configured')),
  requestDriveToken: (options) => ipcRenderer.invoke('drive:request-token', options ?? {}),
  disconnectDrive: () => ipcRenderer.invoke('drive:disconnect'),
})
