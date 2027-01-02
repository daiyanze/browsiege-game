// Gives our own pages the lines to other devices in the network, see wires.js. Nothing else of the computer.
const { contextBridge, ipcRenderer } = require('electron');
if (location.href.startsWith('browsiege://games/')) contextBridge.exposeInMainWorld('lobbyWires', {
  addresses: () => ipcRenderer.invoke('wires', 'addresses'),
  listen: (ports) => ipcRenderer.invoke('wires', 'listen', ports),
  dial: (hosts, port) => ipcRenderer.invoke('wires', 'dial', hosts, port),
  send: (id, line) => { void ipcRenderer.invoke('wires', 'send', id, line); },
  close: (id) => { void ipcRenderer.invoke('wires', 'close', id); },
  on(fn) { const f = (_, e) => fn(e); ipcRenderer.on('wire', f); return () => { ipcRenderer.off('wire', f); }; },
});
// The rooms that others in the network show, see near.js.
if (location.href.startsWith('browsiege://games/')) contextBridge.exposeInMainWorld('lobbyNear', {
  show: (name, parts) => { void ipcRenderer.invoke('near', 'show', name, parts); },
  look: (on) => { void ipcRenderer.invoke('near', 'look', on); },
  on(fn) { const f = (_, e) => fn(e); ipcRenderer.on('air', f); return () => { ipcRenderer.off('air', f); }; },
});
// A room on this computer that needs nobody to play in it, see house.js.
if (location.href.startsWith('browsiege://games/')) contextBridge.exposeInMainWorld('lobbyServer', {
  now: () => ipcRenderer.invoke('server', 'now'),
  start: (words) => ipcRenderer.invoke('server', 'start', words),
  stop: () => ipcRenderer.invoke('server', 'stop'),
  lock: (on) => ipcRenderer.invoke('server', 'lock', on),
  on(fn) { const f = (_, now) => fn(now); ipcRenderer.on('server', f); return () => { ipcRenderer.off('server', f); }; },
});
