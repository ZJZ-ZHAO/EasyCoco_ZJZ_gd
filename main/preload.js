const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  ensureToolchain: () => ipcRenderer.invoke('toolchain:ensure'),
  setToolchainPaths: (jdkHome, sdkHome) => ipcRenderer.invoke('toolchain:setPaths', jdkHome, sdkHome),
  selectJdk: () => ipcRenderer.invoke('toolchain:selectJdk'),
  selectSdk: () => ipcRenderer.invoke('toolchain:selectSdk'),
  build: payload => ipcRenderer.invoke('project:build', payload),
  saveDesign: (payload) => ipcRenderer.invoke('project:saveDesign', payload),
  loadDesign: () => ipcRenderer.invoke('project:loadDesign'),
  selectImage: () => ipcRenderer.invoke('project:selectImage'),
  onToolchainProgress: callback => {
    ipcRenderer.on('toolchain:progress', (_, data) => callback(data));
  },
  onBuildLog: callback => {
    ipcRenderer.on('build:log', (_, message) => callback(message));
  }
});
