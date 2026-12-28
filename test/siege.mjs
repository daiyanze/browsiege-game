// The tower defence: the rules on their own, then the page with a mouse and on an emulated phone.
// Needs `node build.mjs --siege` first. `rules`, `mouse` or `touch` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

mkdirSync('test/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`);
};

if (part('rules')) {
  const res = await build({ stdin: { contents: "export * from './src/siege/sim';export * from './src/siege/bots';export * from './src/siege/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, Bot, STYLES, HZ, FOES, LIVES, LEVELS, cells } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  const rich = () => { const sim = new Sim(); sim.s.money = 9999; return sim; };
  const bug = (sim, kind, x, y, hp) => { const b = { id: sim.s.next++, kind, x, y, hp: hp ?? FOES[kind].hp, max: FOES[kind].hp, tx: x, ty: y, slow: 0, stun: 0, hot: false, lane: 0, walk: 0, litter: 5, air: null }; sim.s.bugs.push(b); return b; };
  const open = (sim) => { sim.s.phase = 'wave'; sim.s.queue = [{ at: 1e9, kind: 'popup', wave: 0 }]; };
  for (const map of LEVELS) {
    const sim = new Sim(map);
    const all = [...map.starts, map.home, ...map.pits, ...map.walls.flatMap((w) => cells(...w)), ...map.blocks.flatMap(([, ...r]) => cells(...r))];
    check(`${map.name}: nothing overlaps or sticks out, and every entrance has a road`, new Set(all.map(String)).size === all.length && all.every(([x, y]) => sim.inside(x, y)) && sim.paths().every((r) => r.length > 1), `${map.cols} x ${map.rows}`);
  }
  // The first level: a pit at (12, 8), a card at (8, 4) to (8, 6).
  {
    const sim = rich();
    const n = sim.path().length;
    check('a block can be dragged, and the road gets longer', sim.move(sim.s.blocks[1], 4, 3) && sim.path().length > n, `${n - 1} -> ${sim.path().length - 1}`);
    for (let y = 0; y < 9; y++) if (!sim.blockAt(10, y)) sim.place('badger', 10, y);
    check('the last gap cannot be closed', sim.fits([[10, 9]]) === 'closed' && !sim.place('snail', 10, 9));
    check('nothing stands on a pit, the way in or the home page', ['12,8', '0,4', '17,5'].every((c) => sim.fits([c.split(',').map(Number)]) === 'taken'));
    const m = sim.s.money;
    sim.sell(sim.s.pets[0]);
    check('what was just bought goes back for the full price', sim.s.money === m + 60);
    sim.call();
    check('blocks are locked during a wave', !sim.move(sim.s.blocks[1], 4, 5));
  }
  {
    const sim = rich();
    const k = sim.place('kangaroo', 10, 8);
    check('a kangaroo looks at the pit across the road', k.dir === 1);
    open(sim);
    const b = bug(sim, 'popup', 11, 8);
    const pay = sim.s.money;
    for (let i = 0; i < HZ && sim.s.bugs.length; i++) sim.step();
    check('it knocks a popup into the pit, for half the pay', b.hp === 0 && sim.s.stats.fell === 1 && sim.s.money === pay + 3);
    const c = bug(sim, 'cookie', 11, 8);
    k.cd = 0;
    sim.step();
    check('a whole cookie is too heavy', !c.air && c.hp > 0);
    c.hp = c.max * 0.3; c.x = c.tx = 11; c.y = c.ty = 8; c.stun = 0; k.cd = 0;
    for (let i = 0; i < HZ && sim.s.bugs.includes(c); i++) sim.step();
    check('a broken one falls, and does not crumble', sim.s.stats.fell === 2 && !sim.s.bugs.length);
    for (let i = 0; i < 4; i++) sim.turn(k);
    check('four turns are a full turn', k.dir === 1);
  }
  {
    const sim = rich();
    sim.place('fox', 11, 8);
    open(sim);
    bug(sim, 'popup', 13, 8);
    for (let i = 0; i < HZ && sim.s.bugs.length; i++) sim.step();
    check('a fox pulls a popup over a pit and it falls', sim.s.stats.fell === 1);
    const n = bug(sim, 'note', 2, 2);
    const hp = n.hp;
    sim.place('badger', 3, 2);
    for (let i = 0; i < HZ; i++) sim.step();
    check('a badger cannot reach what flies', n.hp === hp);
    sim.place('puffer', 3, 1);
    for (let i = 0; i < HZ; i++) sim.step();
    check('a puffer fish can', n.hp < hp);
  }
  {
    const sim = new Sim();
    sim.call();
    while (sim.s.phase === 'wave') sim.step();
    check('unhindered popups cost a life each', sim.s.lives === LIVES - 8 && sim.s.phase === 'build', `${sim.s.lives} left`);
  }
  // The big pictures of the album make a poor maze: there it takes guarding the road.
  for (const map of LEVELS) for (const style of map.id === 'album' ? ['road', 'pits'] : ['maze']) {
    const sim = new Sim(map);
    const bot = new Bot(STYLES[style]);
    while (sim.s.phase === 'build' || sim.s.phase === 'wave') {
      if (sim.s.phase === 'build' || sim.s.tick % 90 === 0) while (!bot.act(sim));
      if (sim.s.phase === 'build') sim.call();
      sim.step();
    }
    check(`${map.name} can be won (${style})`, sim.s.phase === 'won', `${sim.s.lives} lives, ${(sim.s.tick / HZ).toFixed(0)} s`);
  }
}

const url = pathToFileURL(resolve('dist-siege/index.html')).href;
const browser = part('mouse') || part('touch') ? await chromium.launch() : null;
async function open(options) {
  const page = await (await browser.newContext(options)).newPage();
  page.setDefaultTimeout(5000);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  await page.goto(url);
  await page.waitForFunction('window.__siege');
  /** Middle of a cell, on the screen. */
  page.cell = (x, y) => page.evaluate(([x, y]) => { const r = document.getElementById('board').getBoundingClientRect(); const [u, v] = __siege.board.toPicture(x, y); return [r.left + u, r.top + v]; }, [x, y]);
  page.state = (f) => page.evaluate(`(${f})(__siege.sim.s, __siege)`);
  return page;
}
/** Plays on by hand, so that a wave takes no time. */
const run = (page, secs) => page.evaluate((secs) => { __siege.byHand(); for (let i = 0; i < secs * 30 && __siege.mode === 'play'; i++) __siege.tick(1 / 30); }, secs);

if (part('mouse')) {
  const page = await open({ viewport: { width: 1280, height: 800 } });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test/out/siege-title.png' });
  await page.click('[data-level=shop]');
  await page.click('[data-kind=badger]');
  await page.mouse.move(...(await page.cell(5, 3)));
  await page.waitForTimeout(80);
  await page.screenshot({ path: 'test/out/siege-ghost.png' });
  await page.mouse.down(); await page.mouse.up();
  check('a click in the shop and one on the map place an animal', await page.state((s) => s.pets.length === 1 && s.pets[0].kind === 'badger' && s.pets[0].x === 5 && s.money === 160));
  const drag = async (from, to) => { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 }); await page.mouse.move(...to, { steps: 4 }); await page.waitForTimeout(40); await page.mouse.up(); };
  await page.keyboard.press('Escape');
  await drag(await page.cell(4, 6), await page.cell(4, 5));
  check('a block can be dragged', await page.state((s) => s.blocks[1].x === 4 && s.blocks[1].y === 4));
  const card = await page.locator('[data-kind=kangaroo]').boundingBox();
  await drag([card.x + 40, card.y + 20], await page.cell(10, 8));
  check('an animal can be dragged out of the shop', await page.state((s) => s.pets.length === 2 && s.pets[1].kind === 'kangaroo' && s.pets[1].dir === 1));
  await page.click('#turn');
  check('a kangaroo can be turned', await page.state((s) => s.pets[1].dir !== 1));
  await page.click('#sell');
  check('and handed back', await page.state((s) => s.pets.length === 1 && s.money === 160));
  await page.keyboard.press('4');
  await page.mouse.click(...(await page.cell(6, 5)));
  await page.keyboard.press('Space');
  check('the space key begins the wave', await page.state((s) => s.phase === 'wave' && s.wave === 1));
  await page.waitForTimeout(500);
  await run(page, 60);
  check('the wave is held and paid', await page.state((s) => s.phase === 'build' && s.lives > 12 && s.stats.killed > 0 && s.money > 120), JSON.stringify(await page.state((s) => [s.lives, s.money])));
  await page.keyboard.press('KeyP');
  check('P pauses', await page.state((s, g) => g.mode) === 'pause');
  await page.click('#resume');
  // A late wave with a full board.
  await page.evaluate(() => {
    const { sim } = __siege;
    sim.s.money = 9999; sim.s.wave = 8;
    for (const [k, x, y, n] of [['flamingo', 9, 3, 1], ['kangaroo', 10, 8, 2], ['snail', 6, 5, 1], ['badger', 3, 5, 2], ['puffer', 13, 4, 1], ['badger', 14, 4, 0]]) { const p = sim.place(k, x, y); while (p && n > p.lv) sim.raise(p); }
    sim.call();
    for (let i = 0; i < 60 * 15; i++) { sim.step(); __siege.board.take(sim, sim.events); }
  });
  await run(page, 0.1);
  await page.screenshot({ path: 'test/out/siege-late.png' });
  const slow = await page.evaluate(() => { const t = performance.now(); for (let i = 0; i < 60; i++) __siege.tick(1 / 60); return (performance.now() - t) / 60; });
  check('a crowded frame is quick', slow < 8, `${slow.toFixed(1)} ms`);
  await page.evaluate(() => { __siege.sim.s.lives = 1; __siege.sim.s.pets = []; __siege.sim.dist = __siege.sim.field(); });
  await run(page, 60);
  check('losing the last life ends the round', await page.state((s, g) => g.mode === 'done' && s.phase === 'lost') && await page.isVisible('#again'));
  await page.click('#again');
  check('another round starts afresh', await page.state((s, g) => g.mode === 'play' && s.lives === 20 && !s.pets.length));
  await page.evaluate(() => { __siege.sim.s.wave = 9; __siege.sim.s.money = 0; __siege.sim.call(); __siege.sim.s.queue = []; });
  await run(page, 4);
  await page.screenshot({ path: 'test/out/siege-won.png' });
  check('surviving the last wave wins', await page.textContent('#verdict') === '首页守住了');
  await page.click('#next');
  check('and the next level begins', await page.state((s, g) => g.level === 1 && g.mode === 'play' && !s.wave));
  await page.keyboard.press('KeyP');
  await page.click('#list');
  check('the list shows the best result', (await page.textContent('#best0')).includes('20'));
  check('all nine levels fit on the screen', await page.evaluate(() => { const c = [...document.querySelectorAll('[data-level]')].map((e) => e.getBoundingClientRect()); return c.length === 9 && c.every((r) => r.top >= 0 && r.bottom <= innerHeight); }));
  await page.click('[data-level=checkout]');
  await page.waitForTimeout(80);
  check('all six animals are in the bar under the map', await page.evaluate(() => { const m = document.getElementById('board').getBoundingClientRect(); const c = [...document.querySelectorAll('#shop [data-kind]')].map((e) => e.getBoundingClientRect()); return c.length === 6 && c.every((r) => r.top >= m.bottom && r.bottom <= innerHeight && r.right <= innerWidth); }));
  check('no errors with a mouse', !page.errors.length, page.errors.join(' | '));
}

if (part('touch')) for (const name of ['iPhone 14', 'iPhone SE']) {
  const page = await open({ ...devices[name], defaultBrowserType: undefined });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test/out/siege-${name.replace(' ', '-')}-title.png` });
  const cdp = await page.context().newCDPSession(page);
  const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  await send('touchStart', [190, 500]);
  for (let i = 1; i <= 10; i++) await send('touchMove', [190, 500 - i * 40]);
  await send('touchEnd');
  await page.waitForTimeout(500);
  check(`${name}: a finger scrolls the list of levels`, await page.evaluate(() => __siege.mode !== 'play' && document.getElementById('title').scrollTop > 200));
  await page.tap('[data-level=trends]');
  await page.waitForTimeout(80);
  check(`${name}: the last level can be reached`, await page.state((s, g) => g.mode === 'play' && g.sim.map.id === 'trends'));
  await page.evaluate(() => { __siege.sim.s.money = 1234; __siege.sim.s.wave = 11; });
  await page.waitForTimeout(80);
  check(`${name}: the longest top bar has room`, await page.evaluate(() => { const c = [...document.querySelectorAll('#top > *')].map((e) => [e.getBoundingClientRect(), e]).filter(([r]) => r.width); return c.every(([r, e], i) => e.scrollWidth <= e.clientWidth + 1 && (!i || r.left >= c[i - 1][0].right)); }));
  await page.screenshot({ path: `test/out/siege-${name.replace(' ', '-')}-nine.png` });
  await page.tap('#pause');
  await page.tap('#list');
  await page.tap('[data-level=shop]');
  await page.tap('[data-kind=badger]');
  await page.touchscreen.tap(...(await page.cell(5, 3)));
  check(`${name}: two taps place an animal`, await page.state((s) => s.pets.length === 1 && s.pets[0].x === 5 && s.pets[0].y === 3));
  const drag = async (from, to, shot) => { await send('touchStart', from); for (let i = 1; i <= 6; i++) await send('touchMove', [from[0] + ((to[0] - from[0]) * i) / 6, from[1] + ((to[1] - from[1]) * i) / 6]); await page.waitForTimeout(60); if (shot) await page.screenshot({ path: shot }); await send('touchEnd'); };
  // What a finger drags floats a little above it.
  const lifted = async (x, y) => { const p = await page.cell(x, y); return [p[0], p[1] + 1.1 * (await page.evaluate(() => __siege.board.c))]; };
  await drag(await page.cell(4, 5), await lifted(4, 4));
  check(`${name}: a finger drags a block`, await page.state((s) => s.blocks[1].x === 4 && s.blocks[1].y === 4));
  const card = await page.locator('[data-kind=kangaroo]').boundingBox();
  await drag([card.x + 25, card.y + 30], await lifted(3, 6), `test/out/siege-${name.replace(' ', '-')}-drag.png`);
  check(`${name}: and an animal out of the shop`, await page.state((s) => s.pets.length === 2 && s.pets[1].x === 3 && s.pets[1].y === 6));
  await page.waitForTimeout(80);
  await page.screenshot({ path: `test/out/siege-${name.replace(' ', '-')}-info.png` });
  await page.tap('#close');
  const slack = await page.evaluate(() => __siege.board.slack);
  const from = await page.cell(7, 1);
  await drag(from, [from[0], from[1] - 160]);
  check(`${name}: empty ground scrolls the map`, slack > 0 && await page.evaluate(() => __siege.board.cam) > Math.min(100, slack - 5) && await page.state((s) => s.pets.length === 2), `${slack} px more than fit`);
  await page.waitForTimeout(80);
  await page.screenshot({ path: `test/out/siege-${name.replace(' ', '-')}-down.png` });
  await page.tap('#go');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `test/out/siege-${name.replace(' ', '-')}.png` });
  check(`${name}: the wave runs`, await page.state((s) => s.phase === 'wave' && s.bugs.length > 0));
  check(`${name}: nothing sticks out`, await page.evaluate(() => { const b = document.getElementById('board').getBoundingClientRect(); const d = document.getElementById('dock').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.bottom <= d.top + 6 && d.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth; }), `${await page.evaluate(() => __siege.board.c)} px a cell`);
  check(`${name}: no errors`, !page.errors.length, page.errors.join(' | '));
}
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
