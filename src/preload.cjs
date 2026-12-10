// @ts-check
// Ponte mínima entre a interface e o processo principal (preload do Electron precisa ser CommonJS).
// Exposta como `window.api`: `window.frames` já é uma propriedade nativa do navegador.
const { contextBridge, ipcRenderer } = require('electron')

/** @param {string} channel */
const on = channel => (/** @type {(value: unknown) => void} */ callback) => {
  /** @param {unknown} _event @param {unknown} value */
  const handler = (_event, value) => callback(value)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

contextBridge.exposeInMainWorld('api', {
  boot: () => ipcRenderer.invoke('frames:boot'),
  generate: (/** @type {unknown} */ params) => ipcRenderer.invoke('frames:generate', params),
  cancel: () => ipcRenderer.invoke('frames:cancel'),
  showNodes: (/** @type {boolean} */ show) => ipcRenderer.invoke('frames:nodes', show),
  reveal: (/** @type {string} */ file) => ipcRenderer.invoke('frames:reveal', file),
  copy: (/** @type {string} */ file) => ipcRenderer.invoke('frames:copy', file),
  onPhase: on('frames:phase'),
  onLog: on('frames:log'),
  onProgress: on('frames:progress'),
})
