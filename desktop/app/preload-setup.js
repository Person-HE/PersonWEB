/** 设置窗 preload：只暴露登录所需的最小接口 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  login: (payload) => ipcRenderer.invoke('setup:login', payload),
  cancel: () => ipcRenderer.invoke('setup:cancel'),
  onPrefill: (cb) => ipcRenderer.on('setup:prefill', (_e, data) => cb(data)),
});
