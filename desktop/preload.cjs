const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("repro", {
  call: (action, data) => ipcRenderer.invoke("lab", action, data),
  on: (fn) => {
    const listener = (_, kind, data) => fn(kind, data);
    ipcRenderer.on("update", listener);
    return () => ipcRenderer.removeListener("update", listener);
  },
});
