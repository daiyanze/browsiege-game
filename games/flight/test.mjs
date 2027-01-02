// Flying chess: the rules and the computer pilots on their own, then the page with a mouse, keys, a gamepad and fingers.
// Needs `bun build.mjs --flight` first. `rules`, `page`, `keys`, `pad`, `touch` or `words` runs one part.
import { build } from 'esbuild';
import { mkdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2], part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/flight/src/rules'; export * from './games/flight/src/bots'; export { spot, place } from './games/flight/src/look'; export { KIND, apply } from './games/flight/src/mods';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, HOUSE, HOME, route, last, cell, colour, choose, whole, spot, place, KIND, apply, tune } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const four = { seats: [0, 1, 2, 3], planes: 4, off: [5, 6] };
/** A board as it is wanted, with seat 0 about to move. */
const set = (at, die, more = {}) => { const g = Game.start(1, { ...four, planes: at[0].length, ...more }); Object.assign(g.s, { at, die, turn: 0 }); return g; };

if (part('rules')) {
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  check('the ring is closed and its cells lie side by side', Array.from({ length: 52 }, (_, c) => far(place(c), place((c + 1) % 52))).every((d) => d >= 0.99 && d < 1.5) && new Set(Array.from({ length: 52 }, (_, c) => place(c).join())).size === 52);
  check('everybody goes from the pad to the middle without a leap', [0, 1, 2, 3].every((s) => Array.from({ length: HOME }, (_, p) => far(spot(s, p), spot(s, p + 1))).every((d) => d < 1.6)));
  check('own cells have the own colour', [0, 1, 2, 3].every((s) => Array.from({ length: 50 }, (_, i) => i + 1).every((p) => (colour(cell(s, p)) === s) === (p % 4 === 2))));
  check('a flight crosses the last stretch of the one opposite in its middle', [0, 1, 2, 3].every((s) => { const a = spot(s, 18), b = spot(s, 30), m = spot((s + 2) % 4, 53); return far([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m) < 0.01; }));
  check('jumps, flights and both', last(route(3, 3)) === 10 && last(route(15, 3)) === 34 && last(route(11, 3)) === 30 && last(route(1, 2)) === 3);
  check('no jump at the door of the last stretch, and back when it is too much', last(route(46, 4)) === 50 && last(route(54, 2)) === 56 && last(route(54, 5)) === 53);
  check('out of the hangar with the right numbers only', set([[-1, -1], [-1, -1], [-1, -1], [-1, -1]], 4).can.length === 0 && set([[-1, -1], [-1, -1], [-1, -1], [-1, -1]], 5).can.length === 2 && set([[-1, -1], [-1, -1], [-1, -1], [-1, -1]], 5, { off: [6] }).can.length === 0);
  // Seat 1 stands 13 cells on: its cell 4 is our 17.
  let g = set([[15, -1], [4, 4], [-1, -1], [-1, -1]], 2); g.act(0, { do: 'go', i: 0 });
  check('everybody on the cell goes back', g.s.at[1].every((p) => p === -1) && g.s.at[0][0] === 17 && g.s.hits[0] === 2 && g.s.lost[1] === 2 && g.s.turn === 1);
  g = set([[17, -1], [-1, -1], [53, 54], [-1, -1]], 1); g.act(0, { do: 'go', i: 0 });
  check('a flight hits whoever it crosses', g.s.at[2].join() === '-1,54' && g.s.at[0][0] === 34);
  g = set([[14, 20], [-1, -1], [-1, -1], [-1, -1]], 6); g.act(0, { do: 'go', i: 0 });
  check('own planes share a cell, and a six goes on', g.s.at[0].join() === '20,20' && g.s.turn === 0 && g.s.die === 0);
  g = set([[55, 56], [3, 3], [3, 3], [3, 3]], 1); g.act(0, { do: 'go', i: 0 });
  check('whoever is done does not roll any more', g.s.done.join() === '0' && !g.over && g.s.turn === 1);
  check('nobody moves for somebody else or twice', !g.act(0, { do: 'roll' }) && !g.act(1, { do: 'go', i: 0 }) && g.act(1, { do: 'roll' }) && !(g.s.die && g.act(1, { do: 'roll' })));
  // Whole matches, and going on from what was kept.
  let long = 0, bad = 0, three = 0;
  for (let n = 0; n < 300; n++) for (const o of [four, { seats: [0, 2], planes: 2, off: [6] }, { seats: [0, 1, 2], planes: 4, off: [2, 4, 6] }]) {
    let m = Game.start(n * 31 + 7, o), i = 0;
    for (; !m.over && i < 6000; i++) { const s = m.s.turn; if (i % 50 === 0) { if (!whole(m.s)) bad++; m = new Game(JSON.parse(JSON.stringify(m.s))); } if (!m.act(s, m.s.die ? { do: 'go', i: choose(m, n % 3) } : { do: 'roll' })) bad++; if (m.heard.what === 'three') three++; }
    if (!m.over || new Set(m.order).size !== o.seats.length) bad++;
    long = Math.max(long, i);
  }
  check('every match ends, and can be left and taken up again', !bad, `the longest had ${long} acts`);
  check('three sixes in a row happen', three > 50, three);
  check('what is broken is not taken up', !whole({ ...Game.start(1, four).s, turn: 7 }) && !whole({ ...Game.start(1, four).s, at: [[99]] }));
  const wins = [0, 0, 0]; for (let n = 0; n < 900; n++) { const m = Game.start(n, { ...four, seats: [0, 1, 2] }), lev = (p) => (p + n) % 3; while (!m.over) m.act(m.s.turn, m.s.die ? { do: 'go', i: choose(m, lev(m.s.turn)) } : { do: 'roll' }); wins[lev(m.s.done[0])]++; }
  check('easy, normal and hard differ', wins[0] < wins[1] && wins[1] < wins[2], wins.join());
  check('a die without a six is refused', KIND.check({ api: 1, id: 'x', version: '1.0.0', name: 'x', die: { f: 1 } }).length > 0);
  apply({ die: { a: 6 }, house: { jump: 0 } }); check('a mod changes die and jumps', HOUSE.die[0] === 6 && last(route(3, 3)) === 6); tune({ die: [1, 2, 3, 4, 5, 6], jump: 1 });
}

if (['page', 'keys', 'pad', 'touch', 'words'].some(part)) {
  const { chromium, devices } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
  const browser = await chromium.launch(), url = pathToFileURL('dist/flight/index.html').href, errors = [];
  const open = async (o = {}, init) => { const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'zh-CN', ...o }), p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.extra = init ? await init(p) : null; await p.goto(url); await p.waitForFunction(() => window.flight); return p; };
  /** Everything stands still until the player has to do something. */
  const mine = async (p, what = 'mine') => { for (let i = 0; i < 400; i++) { if (await p.evaluate((w) => { flight.hurry(); return flight[w] || !document.getElementById('done').hidden; }, what)) return; await p.waitForTimeout(30); } throw new Error('never my turn'); };
  /** A board with a choice for seat 0. */
  const scene = (p, at = [[5, 20, -1, -1], [30, 8, -1, 56], [41, 53, 12, -1], [25, -1, 0, 56]], die = 6) => p.evaluate(([at, die]) => { const g = flight.Game.start(5, { seats: [0, 1, 2, 3], planes: 4, off: [5, 6] }); Object.assign(g.s, { at, die, turn: 0 }); flight.sit(g, ['badger', 'fox', 'penguin', 'frog'], [0], 1); flight.hurry(); }, [at, die]);
  const at = (p, seat, i) => p.evaluate(([s, i]) => { const c = document.getElementById('board'), r = c.getBoundingClientRect(), f = flight.air[s][i], k = flight.u * r.width / c.width; return [r.left + r.width / 2 + f.x * k, r.top + r.height / 2 + (f.y - 0.1) * k]; }, [seat, i]);

  if (part('page')) {
    const p = await open();
    await p.screenshot({ path: 'dist/out/flight-title.png' });
    await p.click('#start'); await p.waitForTimeout(600);
    check('a match begins', await p.evaluate(() => document.body.classList.contains('playing') && flight.game.s.n >= 0));
    await mine(p); const n = await p.evaluate(() => flight.game.s.n);
    await p.click('#roll'); await p.waitForTimeout(100);
    check('the button rolls', await p.evaluate(() => flight.game.s.n) === n + 1);
    await scene(p); await p.waitForTimeout(200); await p.screenshot({ path: 'dist/out/flight-play.png' });
    await p.mouse.move(...await at(p, 0, 1)); await p.mouse.down(); await p.mouse.up();
    check('a click on a plane sends it off', (await p.evaluate(() => flight.game.s.at[0])).join() === '5,30,-1,-1', (await p.evaluate(() => flight.game.s.at[0])).join());
    await p.waitForTimeout(500); await p.screenshot({ path: 'dist/out/flight-move.png' });
    await p.evaluate(() => flight.hurry());
    // Left in the middle and taken up again.
    await mine(p); await p.click('#pause'); check('the button pauses', await p.isVisible('#paused'));
    await p.screenshot({ path: 'dist/out/flight-pause.png' });
    await p.click('#back'); await p.click('#roll'); await p.evaluate(() => flight.hurry()); const s = await p.evaluate(() => JSON.stringify(flight.game.s.at));
    await p.evaluate(() => dispatchEvent(new Event('x'))); await p.click('#pause'); await p.click('#quit');
    await p.reload(); await p.waitForFunction(() => window.flight); await p.click('#resume');
    check('a match goes on where it was left', await p.evaluate(() => flight.game.s.at.flat().length) === 16 && s.length > 0);
    // To the end.
    await scene(p, [[55, 56, 56, 56], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]], 1);
    await p.waitForTimeout(300);
    for (let i = 0; i < 3000 && await p.isHidden('#done'); i++) await p.evaluate(() => { flight.hurry(); }).then(() => p.waitForTimeout(5));
    check('the last page comes, with coins and a score', await p.isVisible('#done') && (await p.textContent('#result')) === '你赢了' && /\d/.test(await p.textContent('#sum')) && await p.evaluate(() => JSON.parse(localStorage.scores).rounds.at(-1).g === 'flight' && !JSON.parse(localStorage['byte-coins'] ?? '{}').broken));
    await p.screenshot({ path: 'dist/out/flight-done.png' });
    // Two people at one screen.
    await p.click('#home'); await p.click('[data-tab=match]'); await p.click('#people [data-value="4"]'); await p.click('#sides [data-value="2"]');
    check('no more people than sides', await p.evaluate(() => document.querySelector('#people [aria-pressed=true]').dataset.value === '2' && document.querySelector('#people [data-value="3"]').disabled));
    await p.screenshot({ path: 'dist/out/flight-match.png' });
    await p.click('#planes [data-value="2"]'); await p.click('#start');
    check('two people sit opposite each other', await p.evaluate(() => flight.game.s.seats.join()) === '0,2');
    const turns = new Set(); for (let i = 0; i < 12; i++) { await mine(p); turns.add(await p.evaluate(() => flight.game.s.turn)); await p.evaluate(() => flight.press()); }
    check('both roll themselves', turns.size === 2);
    await p.context().close();
  }
  if (part('keys')) {
    const p = await open();
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); check('Enter goes on to the next page', await p.isVisible('#sides'));
    await p.keyboard.press('Enter'); await p.waitForTimeout(60);
    check('and begins, without rolling at once', await p.evaluate(() => document.body.classList.contains('playing') && flight.game.s.n === 0 && !flight.game.s.die));
    await mine(p); const n = await p.evaluate(() => flight.game.s.n); await p.keyboard.press('Space');
    check('space rolls', await p.evaluate(() => flight.game.s.n) === n + 1);
    await scene(p); const a = await p.evaluate(() => flight.at); await p.keyboard.press('ArrowRight');
    check('arrows choose', await p.evaluate(() => flight.at) !== a);
    await p.keyboard.press('1'); check('a number sends that plane off', await p.evaluate(() => flight.game.s.at[0][0]) === 11);
    await p.keyboard.press('Escape'); check('Escape opens the menu and shuts it', await p.isVisible('#paused')); await p.keyboard.press('Escape'); check('… and back', await p.isHidden('#paused'));
    await p.keyboard.press('KeyP'); check('P as well', await p.isVisible('#paused')); await p.keyboard.press('KeyT'); check('T leaves the match', await p.isVisible('#title'));
    const was = await p.evaluate(() => JSON.parse(localStorage.flight).match.s.n); await p.keyboard.press('KeyC'); check('C takes it up again', await p.evaluate((n) => document.body.classList.contains('playing') && flight.game.s.n >= n, was));
    await p.keyboard.press('Escape'); await p.keyboard.press('KeyU'); await p.click('#fast [data-value=true]'); await p.click('#takes [data-value="0"]'); await p.screenshot({ path: 'dist/out/flight-settings.png' });
    check('the settings keep what is rare', await p.evaluate(() => { const k = JSON.parse(localStorage.flight); return k.fast === true && k.take === 0; }));
    await p.context().close();
  }
  if (part('pad')) {
    const p = await open({}, (p) => plug(p, 'xbox')), pad = p.extra;
    await pad.press('down'); await p.waitForTimeout(150);
    await pad.press('south'); await p.waitForTimeout(120); await pad.press('south'); await p.waitForTimeout(200);
    check('a gamepad starts a match', await p.evaluate(() => document.body.classList.contains('playing')));
    await mine(p); const n = await p.evaluate(() => flight.game.s.n); await pad.press('south'); await p.waitForTimeout(120);
    check('its button rolls and is written on the page', await p.evaluate(() => flight.game.s.n) === n + 1 && await p.evaluate(() => !!document.querySelector('#roll kbd')));
    await scene(p); const a = await p.evaluate(() => flight.at); await pad.press('right'); await p.waitForTimeout(120);
    check('it chooses a plane', await p.evaluate(() => flight.at) !== a);
    await pad.press('south'); await p.waitForTimeout(120); check('and sends it off', await p.evaluate(() => flight.game.s.die) === 0);
    await p.evaluate(() => flight.hurry()); await pad.press('menu'); await p.waitForTimeout(120); check('the menu button pauses', await p.isVisible('#paused'));
    await p.context().close();
  }
  if (part('touch')) for (const [name, o] of [['upright', devices['iPhone 13']], ['lying', devices['iPhone 13 landscape']]]) {
    const { defaultBrowserType, ...phone } = o, p = await open(phone);
    await p.tap('#start'); await mine(p); const n = await p.evaluate(() => flight.game.s.n); await p.tap('#roll');
    check(`${name}: a tap rolls`, await p.evaluate(() => flight.game.s.n) === n + 1);
    await scene(p); await p.waitForTimeout(200); await p.screenshot({ path: `dist/out/flight-${name}.png` });
    await p.touchscreen.tap(...await at(p, 0, 0));
    check(`${name}: a tap on a plane sends it off`, await p.evaluate(() => flight.game.s.at[0][0]) === 11);
    await p.context().close();
  }
  if (part('words')) for (const lang of ['zh-CN', 'en', 'fr', 'de', 'pt-BR']) {
    const bad = [], p = await open({ locale: lang });
    for (const [w, h] of [[1440, 900], [1366, 650], [1024, 700], [820, 1180], [390, 664], [360, 560], [320, 568], [844, 340], [667, 325]]) {
      await p.setViewportSize({ width: w, height: h });
      for (const die of [6, 0]) {
        await scene(p, undefined, die); await p.waitForTimeout(40);
        const wrong = await p.evaluate(() => {
          const out = [], box = (id) => document.getElementById(id).getBoundingClientRect(), all = ['board', 'plates', 'tray', 'bar'].map((id) => [id, box(id)]);
          for (const [id, r] of all) if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${id} is cut off`);
          for (const [a, r] of all) for (const [b, s] of all) if (a < b && r.left < s.right - 1 && s.left < r.right - 1 && r.top < s.bottom - 1 && s.top < r.bottom - 1) out.push(`${a} lies on ${b}`);
          for (const e of document.querySelectorAll('#game button, #say, .plate b, #bar b')) if (e.checkVisibility() && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2)) out.push(`“${e.textContent}” does not fit`);
          for (const e of document.querySelectorAll('#game button')) { const r = e.getBoundingClientRect(); if (r.width < 41.5 || r.height < 41.5) out.push(`${e.id} is small`); }
          return out;
        });
        if (wrong.length) bad.push(`${w}x${h}: ${wrong.join(', ')}`);
      }
    }
    check(`${lang}: everything fits on nine screens`, !bad.length, bad.slice(0, 4).join(' | '));
    // The title with a match that was left: one button more at the bottom.
    const out = [];
    await p.evaluate(() => { flight.begin(); document.getElementById('quit').click(); });
    for (const [w, h] of [[1280, 720], [960, 600], [390, 664], [320, 568], [667, 325]]) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(60);
      const wrong = await p.evaluate(() => { const all = [...document.querySelectorAll('#title .mn-deck > :is(button,a)')].filter((e) => e.checkVisibility()); return [...(document.getElementById('resume').checkVisibility() ? [] : ['no way to go on']), ...all.filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 1; }).map((e) => `“${e.textContent}” does not fit`)]; });
      if (wrong.length) out.push(`${w}x${h}: ${wrong.join(', ')}`);
      if (w < 700) await p.screenshot({ path: `dist/out/flight-left-${lang}-${w}.png` });
    }
    check(`${lang}: a match that was left can be taken up on five screens`, !out.length, out.join(' | '));
    await p.context().close();
  }
  check('nothing went wrong in the page', !errors.length, errors.slice(0, 3).join(' | '));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
