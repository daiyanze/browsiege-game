// The server of the lobby on this computer, in a process of its own: lobby/src/server.ts. It goes on without a window. Then a
// small picture beside the clock says that it is there, and opens the window again or ends it.
import { Menu, Tray, nativeImage, powerSaveBlocker, utilityProcess } from 'electron';
import { fileURLToPath } from 'node:url';

const at = (file) => fileURLToPath(new URL(file, import.meta.url));
/** What the picture says, in the language of whoever started it. */
const WORDS = { room: 'Browsiege {code}', open: 'Open', stop: 'Stop the server', quit: 'Quit' };

/** `tell` hears of every change: `{ code, people, lock }`, or null when there is no server. `near` gets what others in the network are to see of it. */
export function makeHouse({ tell, near, open, quit }) {
  let child = null, now = null, tray = null, awake = 0, words = WORDS, starting = null;
  function draw() {
    if (!now) { tray?.destroy(); tray = null; return; }
    const room = words.room.replace('{code}', now.code).replace('{n}', String(now.people));
    // Some desktops have no place for such a picture. Then opening the program again brings the window back.
    try { tray ??= new Tray(nativeImage.createFromPath(at('icon.png')).resize({ width: process.platform === 'darwin' ? 18 : 24 })); } catch { return; }
    tray.removeAllListeners();
    tray.on('click', () => { if (process.platform !== 'darwin') open(); });
    tray.setToolTip(room);
    tray.setContextMenu(Menu.buildFromTemplate([{ label: room, enabled: false }, { type: 'separator' }, { label: words.open, click: open }, { label: words.stop, click: () => void house.stop() }, { type: 'separator' }, { label: words.quit, click: quit }]));
  }
  const set = (to) => { now = to; draw(); tell(now); };
  const house = {
    get now() { return now; },
    /** Gives `{ code, people }`, or `{ no }` with the reason. */
    start(said) {
      if (said && typeof said === 'object') words = Object.fromEntries(Object.entries(WORDS).map(([k, w]) => [k, typeof said[k] === 'string' ? said[k].slice(0, 80) : w]));
      if (now) { draw(); return now; }
      return (starting ??= new Promise((yes) => {
        const c = child = utilityProcess.fork(at('server.js'), [typeof said?.name === 'string' ? said.name.slice(0, 40) : ''], { serviceName: 'Browsiege server' });
        awake = powerSaveBlocker.start('prevent-app-suspension');
        c.on('message', (m) => { if (m?.near) near(m.near.name, m.near.parts); else if (m?.no) yes({ no: String(m.no) }); else if (typeof m?.code === 'string') { set({ code: m.code, people: Number(m.people), lock: m.lock === true }); yes(now); } });
        c.on('exit', () => { child = starting = null; powerSaveBlocker.stop(awake); near('', null); yes({ no: 'offline' }); if (now) set(null); });
      }));
    },
    /** Others still see it, but need the code. */
    lock(on) { child?.postMessage(on ? 'lock' : 'unlock'); },
    /** Those who are in it are told. */
    stop() {
      const c = child;
      if (!c) return Promise.resolve();
      return new Promise((yes) => { const late = setTimeout(() => c.kill(), 1500); c.once('exit', () => { clearTimeout(late); yes(); }); c.postMessage('stop'); });
    },
  };
  return house;
}
