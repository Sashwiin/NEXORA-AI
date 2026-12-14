// The only bridge between the page and the pipeline. Keep it small.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('gpc', {
  latest: () => ipcRenderer.invoke('prices:latest'),
  sample: () => ipcRenderer.invoke('prices:sample'),
  // opts: { paid: "live" (spends agent steps) | "replay" (saved agent run, free) | "off", product, card, pincode }
  runLookup: (opts = { paid: 'off' }) => ipcRenderer.invoke('prices:run', opts),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  openOutDir: () => ipcRenderer.invoke('open-out-dir'),
  onLog: (fn) => {
    const handler = (_e, line) => fn(line);
    ipcRenderer.on('lookup:log', handler);
    return () => ipcRenderer.removeListener('lookup:log', handler);
  },
});
