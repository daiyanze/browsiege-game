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
  const { Sim, Bot, PLANS, HZ, PITS, FOES, LIVES } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  const rich = () => { const sim = new Sim(); sim.s.money = 9999; return sim; };
  const bug = (sim, kind, x, y, hp) => { const b = { id: sim.s.next++, kind, x, y, hp: hp ?? FOES[kind].hp, max: FOES[kind].hp, tx: x, ty: y, slow: 0, stun: 0, hot: false, lane: 0, walk: 0, litter: 5, air: null }; sim.s.bugs.push(b); return b; };
  const open = (sim) => { sim.s.phase = 'wave'; sim.s.queue = [{ at: 1e9, kind: 'popup', wave: 0 }]; };
  {
    const sim = rich();
    const n = sim.path().length - 1;
    check('a block can be dragged, and the road gets longer', sim.move(sim.s.blocks[5], 4, 9) && [[5, 3], [6, 3], [7, 6], [2, 6], [3, 6], [3, 9], [6, 9]].every(([x, y]) => sim.place('badger', x, y)) && sim.path().length - 1 > n, `${n} -> ${sim.path().length - 1}`);
    check('the last gap cannot be closed', sim.fits([[0, 6]]) === 'closed' && !sim.place('snail', 0, 6));
    check('nothing stands on a pit, the way in or the home page', sim.fits([PITS[0]]) === 'taken' && sim.fits([[4, 0]]) === 'taken' && sim.fits([[4, 13]]) === 'taken');
    const p = sim.s.pets[0];
    const m = sim.s.money;
    sim.sell(p);
    check('what was just bought goes back for the full price', sim.s.money === m + 60);
    sim.call();
    check('blocks are locked during a wave', !sim.move(sim.s.blocks[5], 4, 11));
  }
  {
    const sim = rich();
    const k = sim.place('kangaroo', 5, 3);
    check('a kangaroo looks at the pit across the road', k.dir === 1);
    open(sim);
    const b = bug(sim, 'popup', 6, 3);
    const pay = sim.s.money;
    for (let i = 0; i < HZ && sim.s.bugs.length; i++) sim.step();
    check('it knocks a popup into the pit, for half the pay', b.hp === 0 && sim.s.stats.fell === 1 && sim.s.money === pay + 2);
    const c = bug(sim, 'cookie', 6, 3);
    k.cd = 0;
    sim.step();
    check('a whole cookie is too heavy', !c.air && c.hp > 0);
    c.hp = c.max * 0.3; c.x = c.tx = 6; c.y = c.ty = 3; c.stun = 0; k.cd = 0;
    for (let i = 0; i < HZ && sim.s.bugs.includes(c); i++) sim.step();
    check('a broken one falls, and does not crumble', sim.s.stats.fell === 2 && !sim.s.bugs.length);
    const w = bug(sim, 'popup', 6, 3);
    sim.turn(k); sim.turn(k); sim.turn(k); sim.turn(k);
    check('four turns are a full turn', k.dir === 1);
    w.hp = 0; sim.step();
  }
  {
    const sim = rich();
    sim.place('fox', 6, 3);
    open(sim);
    bug(sim, 'popup', 8, 3);
    for (let i = 0; i < HZ && sim.s.bugs.length; i++) sim.step();
    check('a fox pulls a popup over a pit and it falls', sim.s.stats.fell === 1);
    const n = bug(sim, 'note', 6, 1);
    const hp = n.hp;
    sim.place('badger', 7, 1);
    for (let i = 0; i < HZ; i++) sim.step();
    check('a badger cannot reach what flies', n.hp === hp);
    sim.place('puffer', 5, 1);
    for (let i = 0; i < HZ; i++) sim.step();
    check('a puffer fish can', n.hp < hp);
  }
  {
    const sim = new Sim();
    sim.call();
    while (sim.s.phase === 'wave') sim.step();
    check('unhindered popups cost a life each', sim.s.lives === LIVES - 8 && sim.s.phase === 'build', `${sim.s.lives} left`);
  }
  for (const name of ['both', 'maze', 'pits']) {
    const sim = new Sim();
    const bot = new Bot(PLANS[name]);
    while (sim.s.phase === 'build' || sim.s.phase === 'wave') {
      if (sim.s.phase === 'build' || sim.s.tick % 90 === 0) while (!bot.act(sim));
      if (sim.s.phase === 'build') sim.call();
      sim.step();
    }
    check(`the plan "${name}" wins`, sim.s.phase === 'won', `${sim.s.lives} lives, ${(sim.s.tick / HZ).toFixed(0)} s`);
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
  page.cell = (x, y) => page.evaluate(([x, y]) => { const b = __siege.board; const r = document.getElementById('board').getBoundingClientRect(); return [r.left + (x + 0.5) * b.c, r.top + (y + 0.5 + __siege.HEAD) * b.c]; }, [x, y]);
  page.state = (f) => page.evaluate(`(${f})(__siege.sim.s, __siege)`);
  return page;
}
/** Plays on by hand, so that a wave takes no time. */
const run = (page, secs) => page.evaluate((secs) => { __siege.byHand(); for (let i = 0; i < secs * 30 && __siege.mode === 'play'; i++) __siege.tick(1 / 30); }, secs);

if (part('mouse')) {
  const page = await open({ viewport: { width: 1280, height: 800 } });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test/out/siege-title.png' });
  await page.click('#start');
  await page.click('[data-kind=badger]');
  await page.mouse.move(...(await page.cell(5, 3)));
  await page.waitForTimeout(80);
  await page.screenshot({ path: 'test/out/siege-ghost.png' });
  await page.mouse.down(); await page.mouse.up();
  check('a click in the shop and one on the map place an animal', await page.state((s) => s.pets.length === 1 && s.pets[0].kind === 'badger' && s.pets[0].x === 5 && s.money === 140));
  const drag = async (from, to) => { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 }); await page.mouse.move(...to, { steps: 4 }); await page.waitForTimeout(40); await page.mouse.up(); };
  await page.keyboard.press('Escape');
  await drag(await page.cell(1, 11), await page.cell(4, 9));
  check('a block can be dragged', await page.state((s) => s.blocks[5].x === 4 && s.blocks[5].y === 9));
  const card = await page.locator('[data-kind=kangaroo]').boundingBox();
  await drag([card.x + 40, card.y + 20], await page.cell(6, 9));
  check('an animal can be dragged out of the shop', await page.state((s) => s.pets.length === 2 && s.pets[1].kind === 'kangaroo' && s.pets[1].dir === 1));
  await page.click('#turn');
  check('a kangaroo can be turned', await page.state((s) => s.pets[1].dir !== 1));
  await page.click('#sell');
  check('and handed back', await page.state((s) => s.pets.length === 1 && s.money === 140));
  await page.keyboard.press('3');
  await page.mouse.click(...(await page.cell(6, 3)));
  await page.keyboard.press('Space');
  check('the space key begins the wave', await page.state((s) => s.phase === 'wave' && s.wave === 1));
  await page.waitForTimeout(500);
  await run(page, 60);
  check('the wave is held and paid', await page.state((s) => s.phase === 'build' && s.lives === 20 && s.money > 60), JSON.stringify(await page.state((s) => [s.lives, s.money])));
  await page.keyboard.press('KeyP');
  check('P pauses', await page.state((s, g) => g.mode) === 'pause');
  await page.click('#resume');
  // A late wave with a full board.
  await page.evaluate(() => {
    const { sim } = __siege;
    sim.s.money = 9999; sim.s.wave = 8;
    for (const [k, x, y, n] of [['flamingo', 7, 6, 1], ['kangaroo', 6, 10, 2], ['snail', 3, 6, 1], ['badger', 2, 6, 2], ['puffer', 3, 9, 1], ['badger', 6, 9, 0]]) { const p = sim.place(k, x, y); while (p && n > p.lv) sim.raise(p); }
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
  check('surviving the tenth wave wins', await page.textContent('#verdict') === '首页守住了');
  check('no errors with a mouse', !page.errors.length, page.errors.join(' | '));
}

if (part('touch')) for (const name of ['iPhone 14', 'iPhone SE']) {
  const page = await open({ ...devices[name], defaultBrowserType: undefined });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test/out/siege-${name.replace(' ', '-')}-title.png` });
  await page.tap('#start');
  await page.tap('[data-kind=badger]');
  await page.touchscreen.tap(...(await page.cell(5, 3)));
  check(`${name}: two taps place an animal`, await page.state((s) => s.pets.length === 1 && s.pets[0].x === 5 && s.pets[0].y === 3));
  const cdp = await page.context().newCDPSession(page);
  const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  const drag = async (from, to, shot) => { await send('touchStart', from); for (let i = 1; i <= 6; i++) await send('touchMove', [from[0] + ((to[0] - from[0]) * i) / 6, from[1] + ((to[1] - from[1]) * i) / 6]); await page.waitForTimeout(60); if (shot) await page.screenshot({ path: shot }); await send('touchEnd'); };
  // What a finger drags floats a little above it.
  const lifted = async (x, y) => { const p = await page.cell(x, y); return [p[0], p[1] + 1.1 * (await page.evaluate(() => __siege.board.c))]; };
  await drag(await page.cell(1.5, 11), await lifted(4.5, 9));
  check(`${name}: a finger drags a block`, await page.state((s) => s.blocks[5].x === 4 && s.blocks[5].y === 9));
  const card = await page.locator('[data-kind=kangaroo]').boundingBox();
  await drag([card.x + 25, card.y + 30], await lifted(6, 9), `test/out/siege-${name.replace(' ', '-')}-drag.png`);
  check(`${name}: and an animal out of the shop`, await page.state((s) => s.pets.length === 2 && s.pets[1].x === 6 && s.pets[1].y === 9));
  await page.waitForTimeout(80);
  await page.screenshot({ path: `test/out/siege-${name.replace(' ', '-')}-info.png` });
  await page.tap('#close');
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
