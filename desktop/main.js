// The games as a program for the computer: one window with the pages of dist/site/, which are in the package.
// They get an address of their own, so that what they save stays, whatever folder the program is in.
import { BrowserWindow, Menu, app, ipcMain, net, protocol, session, shell, systemPreferences } from 'electron';
import { join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeHouse } from './house.js';
import { makeNear } from './near.js';
import { makeWires } from './wires.js';

const SITE = fileURLToPath(new URL('site', import.meta.url));
const HOME = 'browsiege://games/index.html';
protocol.registerSchemesAsPrivileged([{ scheme: 'browsiege', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

let window = null;
/** Lines to other devices in the local network, for the room of the lobby. */
let wires = null;
const WIRES = new Set(['addresses', 'listen', 'dial', 'send', 'close']);
/** Only our own page, and none that is inside of it. */
const own = (e) => e.senderFrame === window?.webContents.mainFrame && e.senderFrame.url.startsWith('browsiege://games/');
ipcMain.handle('wires', (e, what, ...given) => {
  if (!WIRES.has(what) || !own(e)) throw new Error('not for this page');
  return wires[what](...given);
});
/** What others in the network show of their rooms, and what this computer shows of its own. */
const near = makeNear((e) => { if (window && !window.webContents.isDestroyed()) window.webContents.send('air', e); });
ipcMain.handle('near', (e, what, ...given) => {
  if (!own(e)) throw new Error('not for this page');
  if (what === 'show') near.show('page', ...given); else if (what === 'look') near.look(given[0]);
});
/** What belongs to a page goes with it. */
const drop = () => { wires?.drop(); near.show('page', '', null); near.look(false); };
/** A room that stays when the window is closed. */
const house = makeHouse({
  tell(now) {
    if (window && !window.webContents.isDestroyed()) window.webContents.send('server', now);
    // Without a window it was all that was left.
    if (!now && !window && process.platform !== 'darwin') app.quit();
  },
  near: (name, parts) => near.show('server', name, parts),
  open: () => show(), quit: () => app.quit(),
});
ipcMain.handle('server', (e, what, words) => {
  if (!own(e)) throw new Error('not for this page');
  return what === 'start' ? house.start(words) : what === 'stop' ? house.stop() : what === 'lock' ? house.lock(words === true) : house.now;
});
function show() { if (!window) return open(); if (window.isMinimized()) window.restore(); window.focus(); }
function open() {
  window = new BrowserWindow({ width: 1360, height: 860, minWidth: 480, minHeight: 480, show: false, backgroundColor: '#1d1a24', title: 'Browsiege', autoHideMenuBar: true, webPreferences: { spellcheck: false, preload: fileURLToPath(new URL('preload.cjs', import.meta.url)) } });
  window.once('ready-to-show', () => window.show());
  window.on('closed', () => { window = null; drop(); });
  const page = window.webContents;
  // A page that is left takes its room with it.
  drop();
  wires = makeWires((e) => { if (!page.isDestroyed()) page.send('wire', e); });
  page.on('did-start-navigation', (e) => { if (e.isMainFrame && !e.isSameDocument) drop(); });
  // Links to the outside belong in the browser.
  const ours = (url) => url.startsWith('browsiege://games/');
  const outside = (url) => { if (/^https:/.test(url)) void shell.openExternal(url); };
  page.setWindowOpenHandler(({ url }) => { outside(url); return { action: 'deny' }; });
  page.on('will-navigate', (e) => { if (!ours(e.url)) { e.preventDefault(); outside(e.url); } });
  // F11 is full screen everywhere. The other shortcuts of a browser would only get in the way of a game.
  page.on('before-input-event', (e, key) => {
    if (key.type !== 'keyDown' || key.isAutoRepeat || key.key !== 'F11') return;
    e.preventDefault();
    window.setFullScreen(!window.isFullScreen());
  });
  void window.loadURL(HOME);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', show);
  app.on('window-all-closed', () => { if (process.platform !== 'darwin' && !house.now) app.quit(); });
  // Those who are in the room hear that it is over.
  let ending = false;
  app.on('before-quit', (e) => { if (ending || !house.now) return; ending = true; e.preventDefault(); void house.stop().then(() => app.quit()); });
  app.on('activate', () => { if (!window) open(); });
  // Not awaited: Electron is only ready once this file has run to its end.
  void app.whenReady().then(() => {
    // On a Mac the menu has to be there for Cmd+Q. Elsewhere its keys, such as Ctrl+W and Ctrl+R, would end a game.
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'windowMenu' }]) : null);
    protocol.handle('browsiege', (request) => {
      const file = normalize(join(SITE, decodeURIComponent(new URL(request.url).pathname)));
      if (!file.startsWith(SITE + sep)) return new Response(null, { status: 404 });
      return net.fetch(pathToFileURL(file).href).catch(() => new Response(null, { status: 404 }));
    });
    // A game asks for the mouse and for full screen, and the room of the lobby for the microphone. Nothing asks for more.
    const allowed = new Set(['pointerLock', 'fullscreen', 'keyboardLock']);
    session.defaultSession.setPermissionRequestHandler((page, what, answer, asked) => {
      if (what !== 'media') return answer(allowed.has(what));
      if (page !== window?.webContents || !asked.isMainFrame || !asked.requestingUrl.startsWith('browsiege://games/') || asked.mediaTypes?.join() !== 'audio') return answer(false);
      // A Mac asks once by itself, and then it is up to its settings.
      if (process.platform === 'darwin') systemPreferences.askForMediaAccess('microphone').then(answer, () => answer(false)); else answer(true);
    });
    open();
  });
}
