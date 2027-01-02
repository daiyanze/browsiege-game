// The program for the computer: opens the real one and goes into every game and back. On Linux, after `bun run package linux`.
// Without a screen: xvfb-run -a bun test/desktop.mjs. `server` runs only the room that needs nobody in it.
import { _electron } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Nearby } from 'syndroo/lan';
import { makeNear } from '../desktop/near.js';
import { makeWires } from '../desktop/wires.js';
import { around } from '../shared/online/near.ts';
import { ROOM } from '../shared/online/room.ts';
import { meetWires } from '../shared/online/wires.ts';

let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const GAMES = JSON.parse(readFileSync('app/games.json', 'utf8')), { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const home = mkdtempSync(join(tmpdir(), 'desktop-'));
const errors = [];
async function start() {
  const app = await _electron.launch({ executablePath: 'dist/desktop/linux-unpacked/browsiege-desktop', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], env: { ...process.env, XDG_CONFIG_HOME: home } });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => errors.push(`${page.url()} ${e.message}`));
  await page.waitForSelector('.up');
  return { app, page };
}
let { app, page } = await start();
check('the list has every game', (await page.locator('main a:not(#hall)').count()) === GAMES.length);
check('and the version', (await page.textContent('#note')) === version, await page.textContent('#note'));
check('the pages cannot reach the computer', await page.evaluate(() => !('require' in globalThis) && !('process' in globalThis)));
for (const { id } of process.argv[2] === 'server' ? [] : GAMES) {
  await page.click(`#${id}`);
  await page.waitForURL(`**/${id}.html`);
  if (id === 'tide') {
    await page.waitForFunction(() => document.querySelector('iframe').contentWindow.__browsiege?.debug().tide?.phase === 'pick');
    check('tide opens, on the wide level', await page.evaluate(() => document.querySelector('iframe').contentWindow.location.pathname.endsWith('/wide.html')));
  } else {
    const ready = await page.waitForFunction(() => document.querySelector('button#start:enabled:not([hidden]),#start [data-look],[data-level],#games button,#practice')?.getClientRects().length, null, { timeout: 15000 }).catch(() => null);
    check(`${id} opens`, !!ready);
  }
  await page.evaluate(() => location.assign('index.html'));
  await page.waitForSelector('.up');
}
// What a game saves stays, and nothing makes copies of it that grow.
await page.evaluate(() => localStorage.setItem('probe', 'kept'));
await page.waitForTimeout(4500);
const keys = await page.evaluate(() => Object.keys(localStorage));
check('no copy of the saves next to them', !keys.some((k) => k.startsWith('CapacitorStorage')), keys.join());
await app.close();
({ app, page } = await start());
check('saves are there after the next start', (await page.evaluate(() => localStorage.getItem('probe'))) === 'kept');
// A room that needs nobody in it. Somebody else finds it, and it outlives the window.
await page.evaluate(() => location.assign('lobby/index.html'));
await page.waitForFunction(() => !!window.lobbyServer && !!document.querySelector('#serve'));
check('a server is only for our own pages', await page.evaluate(() => { const f = document.createElement('iframe'); f.src = 'about:blank'; document.body.append(f); const none = !f.contentWindow.lobbyServer; f.remove(); return none; }));
const room = await page.evaluate(() => window.lobbyServer.start({ name: 'Ann', room: '{code} {n}', open: 'Open', stop: 'Stop', quit: 'Quit' }));
if (room.no) console.log(`SKIP  this computer is in no local network: ${room.no}`);
else {
  check('a server starts and has a code', /^[A-Z0-9]{4}$/.test(room.code) && room.people === 0, JSON.stringify(room));
  // Others see it in their list, and this program sees theirs.
  const airs = new Set(), near = makeNear((e) => { for (const f of [...airs]) f(e); }), list = new Nearby(around({ show: (n, p) => near.show('page', n, p), look: near.look, on(f) { airs.add(f); return () => airs.delete(f); } }), ROOM);
  const listed = async (n) => { for (let i = 0; i < 100 && list.rooms.length !== n; i++) await new Promise((f) => setTimeout(f, 50)); return list.rooms.length === n; };
  check('others see it without the code', await listed(1) && list.rooms[0].code === room.code && list.rooms[0].name === 'Ann' && list.rooms[0].served, JSON.stringify(list.rooms));
  await page.evaluate(() => window.lobbyServer.lock(true)); for (let i = 0; i < 60 && !list.rooms[0]?.data?.lock; i++) await new Promise((f) => setTimeout(f, 50));
  check('a server can be locked, and everybody hears of it', list.rooms[0]?.data?.lock === true && await page.evaluate(() => window.lobbyServer.now().then((n) => n.lock)), JSON.stringify(list.rooms));
  await page.evaluate(() => { window.heard = []; window.lobbyNear.on((e) => window.heard.push(e)); window.lobbyNear.look(true); });
  near.show('page', 'other-1', ['hello']);
  check('the page sees what others show, but not what is its own', await page.waitForFunction(() => window.heard.some((e) => e.from === 'other-1' && e.parts.join() === 'hello') && window.heard.length === 1, null, { timeout: 5000 }).then(() => true, () => false), await page.evaluate(() => JSON.stringify(window.heard)));
  near.show('page', '', null);
  /** Goes to the door and says who it is. `said` is what came back. */
  const guest = async () => {
    const said = [], ears = new Set(), wires = makeWires((e) => { for (const f of [...ears]) f(e); }), on = { heard: (d) => said.push(d), lost: () => said.push('lost') };
    const way = await meetWires({ ...wires, on(f) { ears.add(f); return () => ears.delete(f); } }).join(room.code, on);
    way.tell({ line: 1, game: ROOM.game, version: ROOM.version }); way.tell({ n: { k: 'hello', name: 'Guest' } });
    for (let i = 0; i < 100 && !said.some((m) => m.n?.k === 'hello'); i++) await new Promise((r) => setTimeout(r, 30));
    return { way, said };
  };
  const one = await guest();
  check('somebody else finds it, and it is a server', one.way.server === true && one.said.find((m) => m.n?.k === 'hello')?.n.lead === undefined && one.said.find((m) => m.n?.k === 'hello')?.n.server === true, JSON.stringify(one.said).slice(0, 300));
  check('the page hears that somebody came', await page.waitForFunction(() => window.lobbyServer.now().then((n) => n?.people === 1)).then(() => true, () => false));
  const windows = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
  await app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].close(); });
  await new Promise((r) => setTimeout(r, 1500));
  const two = await guest();
  check('without a window it goes on', (await windows()) === 0 && !one.said.includes('lost') && two.said.some((m) => m.n?.k === 'hello' && m.n.seats.length === 2), JSON.stringify(two.said).slice(0, 200));
  // Opening the program again brings the window back, with the same server.
  const next = app.waitForEvent('window');
  await app.evaluate(({ app: a }) => { a.emit('second-instance'); });
  page = await next; await page.waitForSelector('.up');
  check('and the window comes back to it', await page.evaluate(() => window.lobbyServer.now().then((n) => `${n?.code} ${n?.people}`)) === `${room.code} 2`);
  await page.evaluate(() => window.lobbyServer.stop());
  for (let i = 0; i < 50 && !one.said.includes('lost'); i++) await new Promise((r) => setTimeout(r, 30));
  check('when it is stopped, everybody hears of it', one.said.some((m) => m.n?.k === 'bye') && one.said.includes('lost') && await page.evaluate(() => window.lobbyServer.now()) === null);
  check('and it is in no list any more', await listed(0), JSON.stringify(list.rooms)); list.close();
  await page.evaluate(() => window.lobbyServer.start({}));
  const last = await guest(), gone = app.waitForEvent('close').then(() => true);
  await app.evaluate(({ app: a }) => { setTimeout(() => a.quit(), 50); });
  check('leaving the program ends it, and tells them', await gone && last.said.some((m) => m.n?.k === 'bye'), JSON.stringify(last.said.at(-1)));
}
await app.close().catch(() => {});
rmSync(home, { recursive: true, force: true });
check('no errors', !errors.length, errors.join('\n'));
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
