"use strict";

const { contextBridge, ipcRenderer } = require("electron");

window.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

contextBridge.exposeInMainWorld("kurukshetraSettings", {
  platform: process.platform,
  loadSignalNames: () => ipcRenderer.invoke("signal-names:load"),
  saveSignalNames: (map) => ipcRenderer.invoke("signal-names:save", map),
  speakText: (text) => ipcRenderer.invoke("speech:speak", text),
  startMirrorServer: (port) => ipcRenderer.invoke("mirror:startServer", port),
  stopMirrorServer: () => ipcRenderer.invoke("mirror:stopServer"),
  getMirrorInfo: () => ipcRenderer.invoke("mirror:getInfo"),
  pushMirrorState: (payload) => ipcRenderer.invoke("mirror:pushState", payload)
});
