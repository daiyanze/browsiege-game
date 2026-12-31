// The tower defence: the rules on their own, then the page with a mouse and on an emulated phone.
// Needs `bun build.mjs --siege` first. `rules`, `mouse`, `touch`, `mods` or `words` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { padIn, plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`);
};

if (part('rules')) {
  const res = await build({ stdin: { contents: "export * from './games/siege/src/sim';export * from './games/siege/src/bots';export * from './games/siege/src/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, Bot, STYLES, HZ, FOES, LIVES, LEVELS, KINDS, ANIMALS, cells } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  const rich = () => { const sim = new Sim(); sim.s.money = 9999; return sim; };
  const bug = (sim, kind, x, y, hp) => { const b = { id: sim.s.next++, kind, x, y, hp: hp ?? FOES[kind].hp, max: FOES[kind].hp, tx: x, ty: y, slow: 0, stun: 0, lag: 0, lagBy: 1, calm: 0, sting: 0, stung: 0, bee: 0, glass: 0, seen: 0, back: false, from: 0, hot: false, lane: 0, walk: 0, litter: 5, air: null }; sim.s.bugs.push(b); return b; };
  const open = (sim) => { sim.s.phase = 'wave'; sim.s.queue = [{ at: 1e9, kind: 'popup', wave: 0 }]; };
  for (const map of LEVELS) {
    const sim = new Sim(map);
    const all = [...map.starts, map.home, ...map.pits, ...map.walls.flatMap((w) => cells(...w)), ...map.blocks.flatMap(([, ...r]) => cells(...r))];
    check(`${map.id}: nothing overlaps or sticks out, and every entrance has a road`, new Set(all.map(String)).size === all.length && all.every(([x, y]) => sim.inside(x, y)) && sim.paths().every((r) => r.length > 1), `${map.cols} x ${map.rows}`);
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
  // Every animal at (14, 4), with a foe right below it, or one that flies past.
  {
    const lame = [];
    const blind = [];
    for (const kind of KINDS) for (const foe of ['cookie', 'note']) {
      const sim = rich();
      const p = sim.place(kind, 14, 4, 0);
      open(sim);
      const b = bug(sim, foe, foe === 'note' ? 13 : 14, foe === 'note' ? 4 : 5, 4000);
      if (foe === 'note') [b.tx, b.ty] = sim.map.home; else if (kind === 'fox' || kind === 'elephant' || kind === 'beaver' || kind === 'spider' || kind === 'duck') { b.x = b.tx = 13; b.y = b.ty = 5; }
      b.max = 4000 * (foe === 'cookie' ? 4 : 1);
      if (kind === 'fox') { b.x = b.tx = 14; b.y = b.ty = 6; }
      for (let i = 0; i < HZ * 3.5; i++) sim.step();
      const did = b.hp < 4000;
      if (foe === 'cookie' && !did && kind !== 'capybara' && kind !== 'fox' && kind !== 'elephant') lame.push(kind);
      if (foe === 'note' && did !== !!ANIMALS[kind].air) blind.push(kind);
      if (!p) lame.push(`${kind} not placed`);
    }
    check('every animal hurts who comes by', !lame.length, lame.join(' '));
    check('what flies is hit by those said to reach it, and by no other', !blind.length, blind.join(' '));
  }
  {
    const after = (kind, foe, at, secs, change = () => {}) => { const sim = rich(); const p = sim.place(kind, 14, 4); open(sim); const b = bug(sim, foe, ...at, 4000); change(sim, b, p); for (let i = 0; i < HZ * secs; i++) sim.step(); return { sim, b, p }; };
    for (const [kind, what] of [['beaver', 'a dam stops'], ['spider', 'a web slows'], ['rooster', 'a crow stops'], ['sloth', 'a lash slows'], ['bat', 'a cry slows'], ['lion', 'a pin holds']]) { const x = after(kind, 'popup', [12, 4], 2.5).b; const y = after('capybara', 'popup', [12, 4], 2.5).b; const gone = (b) => Math.hypot(b.x - 12, b.y - 4); check(what, gone(x) < gone(y) - 0.3, `${gone(x).toFixed(1)} < ${gone(y).toFixed(1)}`); }
    const r = after('rabbit', 'video', [13, 4], 0.5);
    check('a rabbit sends one back to the way in, once', r.b.back && r.b.x < 1.5, r.b.x.toFixed(1));
    check('and never the boss', !after('rabbit', 'boss', [13, 4], 0.5).b.back);
    const t = after('turtle', 'popup', [16, 5], 2);
    check('a turtle keeps the first one out', t.sim.s.lives === LIVES && t.sim.s.kept === 1);
    const e = after('elephant', 'popup', [15, 5], 0.6, (sim, b) => { b.max = 4000 * 9; });
    check('an elephant takes back who has got past', e.b.calm > 0, `${e.b.x.toFixed(1)}, ${e.b.y.toFixed(1)}`);
    const sim = rich();
    const [a, b2] = [sim.place('flamingo', 14, 4), sim.place('capybara', 14, 3)];
    open(sim); bug(sim, 'popup', 2, 3); sim.step();
    check('a capybara hurries its neighbours', a.haste > 0 && !b2.haste);
    const rich2 = after('pig', 'popup', [13, 4], 0.6).b.hp;
    const poor = after('pig', 'popup', [13, 4], 0.6, (s) => { s.s.money = 0; }).b.hp;
    check('a pig hits harder with money saved', rich2 < poor, `${(4000 - rich2).toFixed(0)} > ${(4000 - poor).toFixed(0)}`);
  }
  // Teams of all sorts, twice the same way: nothing may hang, and the same game goes the same way.
  {
    const play = (wants) => { const sim = new Sim(LEVELS[8]); const bot = new Bot({ drags: true, maze: 1.5, wants, first: 5 }); while (sim.s.phase === 'build' || sim.s.phase === 'wave') { if (sim.s.phase === 'build' || sim.s.tick % 90 === 0) while (!bot.act(sim)); if (sim.s.phase === 'build') sim.call(); sim.step(); if (sim.s.tick > 3600 * HZ) return 'never ended'; } return JSON.stringify(sim.s); };
    const teams = [0, 1, 2, 3, 4, 5].map((i) => KINDS.filter((_, k) => k % 6 === i));
    check('six other teams play to an end, the same each time', teams.every((t) => { const a = play(t); return a !== 'never ended' && a === play(t); }));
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
    check(`${map.id} can be won (${style})`, sim.s.phase === 'won', `${sim.s.lives} lives, ${(sim.s.tick / HZ).toFixed(0)} s`);
  }
}

const url = pathToFileURL(resolve('dist/siege/index.html')).href;
const browser = part('mouse') || part('touch') || part('mods') || part('words') ? await chromium.launch() : null;
async function open(options, at = url) {
  const page = await (await browser.newContext(options)).newPage();
  page.setDefaultTimeout(5000);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  await page.goto(at);
  await page.waitForFunction('window.__siege');
  /** Middle of a cell, on the screen. */
  page.cell = (x, y) => page.evaluate(([x, y]) => { const r = document.getElementById('board').getBoundingClientRect(); const [u, v] = __siege.board.toPicture(x, y); return [r.left + u, r.top + v]; }, [x, y]);
  page.state = (f, x = null) => page.evaluate(`(${f})(__siege.sim.s, __siege, ${JSON.stringify(x)})`);
  return page;
}
/** Plays on by hand, so that a wave takes no time. */
const run = (page, secs) => page.evaluate((secs) => { __siege.byHand(); for (let i = 0; i < secs * 30 && __siege.mode === 'play'; i++) __siege.tick(1 / 30); }, secs);

if (part('mouse')) {
  const page = await open({ viewport: { width: 1280, height: 800 } });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'dist/out/siege-title.png' });
  await page.click('#swap');
  check('all 36 fit on the screen', await page.evaluate(() => { const c = [...document.querySelectorAll('#all button')].map((e) => e.getBoundingClientRect()); const f = document.getElementById('foot').getBoundingClientRect(); return c.length === 36 && c.every((r) => r.top >= 0 && r.bottom <= f.top) && f.bottom <= innerHeight; }));
  await page.click('#all [data-kind=lion]');
  check('a seventh has no room', (await page.textContent('#told')).includes('满了') && await page.evaluate(() => !__siege.team.includes('lion')));
  await page.click('#all [data-kind=snail]');
  await page.click('#all [data-kind=lion]');
  await page.screenshot({ path: 'dist/out/siege-team.png' });
  await page.click('#ready');
  check('the bar shows the new team', await page.evaluate(() => [...document.querySelectorAll('#shop [data-kind]')].map((e) => e.dataset.kind).join()) === 'badger,kangaroo,fox,flamingo,puffer,lion');
  await page.reload();
  await page.waitForFunction('window.__siege');
  check('and it is kept', await page.evaluate(() => __siege.team[5] === 'lion' && !__siege.team.includes('snail')));
  await page.evaluate(() => { __siege.team = __siege.KINDS.slice(0, 6); });
  await page.click('[data-level=shop]');
  await page.click('#shop [data-kind=badger]');
  await page.mouse.move(...(await page.cell(5, 3)));
  await page.waitForTimeout(80);
  await page.screenshot({ path: 'dist/out/siege-ghost.png' });
  await page.mouse.down(); await page.mouse.up();
  check('a click in the shop and one on the map place an animal', await page.state((s) => s.pets.length === 1 && s.pets[0].kind === 'badger' && s.pets[0].x === 5 && s.money === 160));
  const drag = async (from, to) => { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 }); await page.mouse.move(...to, { steps: 4 }); await page.waitForTimeout(40); await page.mouse.up(); };
  await page.keyboard.press('Escape');
  await drag(await page.cell(4, 6), await page.cell(4, 5));
  check('a block can be dragged', await page.state((s) => s.blocks[1].x === 4 && s.blocks[1].y === 4));
  const card = await page.locator('#shop [data-kind=kangaroo]').boundingBox();
  await drag([card.x + 40, card.y + 20], await page.cell(10, 8));
  check('an animal can be dragged out of the shop', await page.state((s) => s.pets.length === 2 && s.pets[1].kind === 'kangaroo' && s.pets[1].dir === 1));
  await page.click('#turn');
  check('a kangaroo can be turned', await page.state((s) => s.pets[1].dir !== 1));
  await page.click('#sell');
  check('and handed back', await page.state((s) => s.pets.length === 1 && s.money === 160));
  // The same without a mouse: the frame begins in the middle.
  const keys = async (...all) => { for (const k of all) { await page.keyboard.press(k); await page.waitForTimeout(40); } };
  const from = await page.evaluate(() => { const m = __siege.sim.map; return [m.cols >> 1, m.rows >> 1]; });
  await page.evaluate(() => { __siege.sim.s.money = 999; });
  await keys('1', 'ArrowRight', 'ArrowRight', 'Enter');
  check('keyboard: an animal is placed in the frame', await page.state((s, g, [x, y]) => s.pets.length === 2 && s.pets[1].x === x + 1 && s.pets[1].y === y, from), JSON.stringify(from));
  await page.screenshot({ path: 'dist/out/siege-keys.png' });
  await keys('Escape', 'Enter', 'Enter', 'ArrowDown', 'Enter');
  check('keyboard: and carried on', await page.state((s, g, [x, y]) => s.pets[1].x === x + 1 && s.pets[1].y === y + 1, from));
  await keys('Enter', 'x');
  check('keyboard: and handed back', await page.state((s, g) => s.pets.length === 1 && g.mode === 'play'));
  await page.evaluate(() => { __siege.sim.s.money = 160; });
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
  await page.screenshot({ path: 'dist/out/siege-late.png' });
  const slow = await page.evaluate(() => { const t = performance.now(); for (let i = 0; i < 60; i++) __siege.tick(1 / 60); return (performance.now() - t) / 60; });
  check('a crowded frame is quick', slow < 8, `${slow.toFixed(1)} ms`);
  await page.evaluate(() => { __siege.sim.s.lives = 1; __siege.sim.s.pets = []; __siege.sim.dist = __siege.sim.field(); });
  await run(page, 60);
  check('losing the last life ends the round', await page.state((s, g) => g.mode === 'done' && s.phase === 'lost') && await page.isVisible('#again'));
  { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'siege' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
  await page.click('#again');
  check('another round starts afresh', await page.state((s, g) => g.mode === 'play' && s.lives === 20 && !s.pets.length));
  await page.evaluate(() => { __siege.sim.s.wave = 9; __siege.sim.s.money = 0; __siege.sim.call(); __siege.sim.s.queue = []; });
  await run(page, 4);
  await page.screenshot({ path: 'dist/out/siege-won.png' });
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
  await page.screenshot({ path: `dist/out/siege-${name.replace(' ', '-')}-title.png` });
  const cdp = await page.context().newCDPSession(page);
  const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  // Upright and on its side, on this phone and on a smaller one, nobody has to scroll to a level.
  const whole = () => page.evaluate(() => { const t = document.getElementById('title'), all = [...t.querySelectorAll('button')].filter((e) => e.offsetWidth).map((e) => e.getBoundingClientRect()); return t.scrollHeight <= t.clientHeight + 1 && all.length >= 11 && all.every((r) => r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && r.height >= 40) ? '' : `${innerWidth}x${innerHeight}: ${t.scrollHeight} of ${t.clientHeight}`; });
  const was = page.viewportSize(), cut = [await whole()];
  for (const [width, height] of [[was.height, was.width], [667, 325], [375, 547], [360, 560]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(100); cut.push(await whole()); }
  await page.setViewportSize(was); await page.waitForTimeout(100);
  check(`${name}: all nine levels are there without scrolling, however it is held`, !cut.some(Boolean), cut.filter(Boolean).join(' | '));
  await page.tap('#swap');
  await send('touchStart', [160, 400]);
  for (let i = 1; i <= 10; i++) await send('touchMove', [160, 400 - i * 30]);
  await send('touchEnd');
  await page.waitForTimeout(500);
  check(`${name}: a finger scrolls the roster`, await page.evaluate(() => document.getElementById('all').scrollTop > 100));
  await page.tap('#chosen button:nth-child(5)');
  await page.tap('#all [data-kind=owl]');
  check(`${name}: the roster keeps within the screen`, await page.evaluate(() => [...document.querySelectorAll('#chosen button,#ready,#foot')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })));
  await page.tap('#ready');
  check(`${name}: and changes the team`, await page.evaluate(() => __siege.team.join()) === 'badger,kangaroo,fox,flamingo,puffer,owl');
  await page.evaluate(() => { __siege.team = __siege.KINDS.slice(0, 6); });
  await page.tap('[data-level=trends]');
  await page.waitForTimeout(80);
  check(`${name}: the last level can be reached`, await page.state((s, g) => g.mode === 'play' && g.sim.map.id === 'trends'));
  await page.evaluate(() => { __siege.sim.s.money = 1234; __siege.sim.s.wave = 11; });
  await page.waitForTimeout(80);
  check(`${name}: the longest top bar has room`, await page.evaluate(() => { const c = [...document.querySelectorAll('#top > *')].map((e) => [e.getBoundingClientRect(), e]).filter(([r]) => r.width); return c.every(([r, e], i) => e.scrollWidth <= e.clientWidth + 1 && (!i || r.left >= c[i - 1][0].right)); }));
  await page.screenshot({ path: `dist/out/siege-${name.replace(' ', '-')}-nine.png` });
  await page.tap('#pause');
  await page.tap('#list');
  await page.tap('[data-level=shop]');
  await page.tap('#shop [data-kind=badger]');
  await page.touchscreen.tap(...(await page.cell(5, 3)));
  check(`${name}: two taps place an animal`, await page.state((s) => s.pets.length === 1 && s.pets[0].x === 5 && s.pets[0].y === 3));
  const drag = async (from, to, shot) => { await send('touchStart', from); for (let i = 1; i <= 6; i++) await send('touchMove', [from[0] + ((to[0] - from[0]) * i) / 6, from[1] + ((to[1] - from[1]) * i) / 6]); await page.waitForTimeout(60); if (shot) await page.screenshot({ path: shot }); await send('touchEnd'); };
  // What a finger drags floats a little above it.
  const lifted = async (x, y) => { const p = await page.cell(x, y); return [p[0], p[1] + 1.1 * (await page.evaluate(() => __siege.board.c))]; };
  await drag(await page.cell(4, 5), await lifted(4, 4));
  check(`${name}: a finger drags a block`, await page.state((s) => s.blocks[1].x === 4 && s.blocks[1].y === 4));
  const card = await page.locator('#shop [data-kind=kangaroo]').boundingBox();
  await drag([card.x + 25, card.y + 30], await lifted(3, 6), `dist/out/siege-${name.replace(' ', '-')}-drag.png`);
  check(`${name}: and an animal out of the shop`, await page.state((s) => s.pets.length === 2 && s.pets[1].x === 3 && s.pets[1].y === 6));
  await page.waitForTimeout(80);
  await page.screenshot({ path: `dist/out/siege-${name.replace(' ', '-')}-info.png` });
  await page.tap('#close');
  const slack = await page.evaluate(() => __siege.board.slack);
  const from = await page.cell(7, 1);
  await drag(from, [from[0], from[1] - 160]);
  check(`${name}: empty ground scrolls the map`, slack > 0 && await page.evaluate(() => __siege.board.cam) > Math.min(100, slack - 5) && await page.state((s) => s.pets.length === 2), `${slack} px more than fit`);
  await page.waitForTimeout(80);
  await page.screenshot({ path: `dist/out/siege-${name.replace(' ', '-')}-down.png` });
  await page.tap('#go');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `dist/out/siege-${name.replace(' ', '-')}.png` });
  check(`${name}: the wave runs`, await page.state((s) => s.phase === 'wave' && s.bugs.length > 0));
  check(`${name}: nothing sticks out`, await page.evaluate(() => { const b = document.getElementById('board').getBoundingClientRect(); const d = document.getElementById('dock').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.bottom <= d.top + 6 && d.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth; }), `${await page.evaluate(() => __siege.board.c)} px a cell`);
  check(`${name}: no errors`, !page.errors.length, page.errors.join(' | '));
}
// With a mod: the same game in a frame, by mouse, keyboard, gamepad and finger, and what is told when a mod is wrong.
if (part('mods')) {
  const { fresh, look } = await import('./tools/mod.mjs');
  const mod = (more) => ({ api: 1, id: 'mine', version: '1.0.0', name: 'Mine', ...more });
  {
    const { SIEGE, ANIMALS, LEVELS, Sim, ModRules, apply } = fresh();
    const waves = [[{ foe: 'popup', n: 3 }]], level = (map) => mod({ levels: { mine: { name: 'Mine', map, waves } } });
    const wrong = (m) => SIEGE.check(m).map((f) => `${f.at} ${f.text}`).join(' | ');
    const row = '..........', good = ['>.........', row, '....ii....', row, '.........H'];
    check('mods: a level drawn with letters is fine', wrong(level(good)) === '', wrong(level(good)));
    const maps = { 'the first has 10': [...good.slice(0, 4), '........H'], 'row 2 has "x"': [good[0], 'x.........', ...good.slice(2)], 'needs one H': [...good.slice(0, 4), row], 'needs 1 to 4 ways in': [row, ...good.slice(1)], 'not at the edge': [row, '...>......', ...good.slice(2)], 'no way from the > in row 1': [good[0], '##########', ...good.slice(2)] };
    for (const [what, map] of Object.entries(maps)) check(`mods: a bad map is told, "${what}"`, wrong(level(map)).startsWith('levels.mine.map') && wrong(level(map)).includes(what), wrong(level(map)));
    check('mods: a number nothing looks at is not taken', /animals.badger.power is not known/.test(wrong(mod({ animals: { badger: { power: [1, 1, 1] } } }))));
    check('mods: a JSON mod cannot say what is not a number', /foes.popup.hp needs a number/.test(wrong(mod({ foes: { popup: { hp: 'lots' } } }))));
    const was = JSON.stringify(ANIMALS.fox), heard = [], T = { animals: { badger: ['', ''] }, foes: {}, levels: {}, tips: {} };
    const m = mod({ lives: 7, animals: { badger: { cost: 5 } }, on: { wave: (g, n) => { heard.push(n); g.give(NaN); g.give(50); g.heal(-1000); g.send('timer', 2); g.send('nobody'); }, died: (g) => g.hit(1e9) } });
    apply(m, T, 'en');
    check('mods: only what the mod names is changed', ANIMALS.badger.cost === 5 && ANIMALS.badger.dmg[0] === 15 && JSON.stringify(ANIMALS.fox) === was);
    const sim = new Sim(LEVELS[0]), rules = new ModRules(m, (at, fn) => fn(), () => {}, 'en'), had = sim.s.money, lives = sim.s.lives;
    sim.call(); const queue = sim.s.queue.length; rules.heard(sim);
    check('mods: its rules give, take and send, within limits', lives === 7 && heard.join() === '1' && sim.s.money === had + 50 && sim.s.lives === 1 && sim.s.queue.length === queue + 2);
    for (let i = 0; i < 200; i++) { sim.step(); rules.heard(sim); }
    const there = sim.s.bugs.length; sim.strike(1e9); rules.heard(sim); sim.step();
    check('mods: a rule that sets itself off comes to an end', there > 0 && sim.s.stats.killed >= there);
    const r = look('games/siege/mods/signup.json');
    check('mods: the new level of the sample can be won, but not by everybody', !r.faults.length && r.rounds.filter((x) => x.won).length === 2, r.rounds.map((x) => `${x.style} ${x.won ? x.lives : 'lost'}`).join(', '));
    for (const f of ['rush.json', 'streak.js']) { const x = look(`games/siege/mods/${f}`, 'forum'); check(`mods: ${f} can be won too`, !x.faults.length && x.rounds.some((y) => y.won), x.faults.map((y) => y.text).join()); }
  }
  const inside = async (page) => { const f = await (await page.waitForSelector('#modframe iframe')).contentFrame(); await f.waitForFunction(() => window.__siege); return f; };
  const gone = (page) => page.waitForFunction(() => !__siege.mods.playing && !document.querySelector('#mods').hidden && document.querySelector('#modbox').hidden);
  const bring = (page, name, text) => page.setInputFiles('#modfile', { name, mimeType: 'text/plain', buffer: Buffer.from(text) });
  const told = async (page) => { await gone(page); return page.innerText('#modbad'); };
  // An endless loop first, and in a browser of its own: the next frame could land where it still runs.
  const stuck = (async () => {
    const own = await chromium.launch({ args: ['--site-per-process'] }), page = await own.newPage();
    await page.goto(url); await page.waitForFunction('window.__siege');
    await page.click('#modgo'); await bring(page, 'loop.js', 'for (;;);');
    await page.waitForFunction(() => !__siege.mods.playing && !document.querySelector('#modbad').hidden, null, { timeout: 20000 });
    const s = await page.innerText('#modbad'); await own.close(); return s;
  })();
  {
    const page = await open({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
    await page.click('#modgo');
    await page.screenshot({ path: 'dist/out/siege-mods.png' });
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#modlist div:first-child .more')]);
    check('mods: a sample can be saved to begin with', file.suggestedFilename() === 'signup.json');
    await page.click('[data-mod="signup.json"]');
    let f = await inside(page);
    check('mods: its level is the first, and the page itself has none of it', await f.evaluate(() => __siege.LEVELS.length === 10 && __siege.LEVELS[0].id === 'signup') && await page.evaluate(() => __siege.LEVELS.length === 9));
    await f.click('[data-level=signup]');
    for (const k of ['1', 'ArrowDown', 'ArrowLeft', 'Enter']) { await page.keyboard.press(k); await page.waitForTimeout(40); }
    check('mods: the keyboard plays it at once', await f.evaluate(() => __siege.sim.s.pets.length === 1), JSON.stringify(await f.evaluate(() => [__siege.mode, __siege.cell, __siege.sim.s.pets.length])));
    await page.evaluate(() => document.getElementById('pause').click());
    await f.waitForFunction(() => __siege.mode === 'pause');
    check('mods: the pause button of the page holds it', await page.evaluate(() => !document.body.classList.contains('playing')));
    await f.click('#resume');
    await f.evaluate(() => { __siege.byHand(); const { sim } = __siege; sim.s.wave = 7; sim.call(); sim.s.queue = []; for (let i = 0; i < 120; i++) __siege.tick(1 / 30); });
    await page.waitForFunction(() => JSON.parse(localStorage.siege_mod_best || '{}')['signup.json']?.signup === 120);
    check('mods: the page keeps the result, but no score and no coins', await page.evaluate(() => !localStorage.scores && !localStorage.coins && !localStorage.siege_levels) && !(await f.$('.coins-got')));
    await page.screenshot({ path: 'dist/out/siege-mods-won.png' });
    await f.click('#list2'); await f.click('#modgo'); await gone(page);
    await page.click('[data-mod="signup.json"]'); f = await inside(page);
    check('mods: and gives it back the next time', (await f.textContent('#best0')).includes('20'));
    await f.click('#modgo'); await gone(page);
    for (const [name, text, what] of [
      ['comma.json', '{\n  "api": 1,\n  "id": "x1",,\n}', /comma.json 第 3 行/], ['old.json', JSON.stringify(mod({ api: 9 })), /game is too old/],
      ['typo.js', 'Siege.mod({\n  api: 1,\n  oops oops\n});', /typo.js 第 3 行/], ['hp.json', JSON.stringify(mod({ foes: { popup: { hp: -5 } } })), /foes.popup.hp needs a number/], ['a.txt', 'hello', /\.js/], ['empty.js', '  ', /空/],
    ]) { await bring(page, name, text); await page.waitForFunction(() => !document.querySelector('#modbad').hidden); const s = await told(page); check(`mods: ${name} is refused, and why`, what.test(s), s); }
    await page.screenshot({ path: 'dist/out/siege-mods-bad.png' });
    await bring(page, 'mine.js', `Siege.mod({ api: 1, id: 'mine', version: '1.0.0', name: 'My <b>own</b>', on: {\n  wave(game) {\n    game.nothing();\n  },\n} });`);
    f = await inside(page);
    await f.click('[data-level=shop]'); await f.click('#go');
    await page.waitForSelector('#modoops:visible');
    check('mods: a rule that fails is told with its line, and the game goes on', /mine.js 第 3 行.*on.wave/.test(await page.textContent('#modoops')) && await f.evaluate(() => __siege.mode === 'play' && __siege.sim.s.phase === 'wave'), await page.textContent('#modoops'));
    await page.reload(); await page.waitForFunction('window.__siege'); await page.click('#modgo');
    check('mods: what was opened stays in the list, its name as plain text', await page.innerText('[data-mod="mine.js"] b') === 'My <b>own</b>');
    const n = await page.locator('#modlist > div').count();
    await page.locator('#modlist > div', { has: page.locator('[data-mod="mine.js"]') }).locator('.more').click();
    check('mods: and can be removed', await page.locator('#modlist > div').count() === n - 1 && !(await page.$('[data-mod="mine.js"]')));
    await page.keyboard.press('Escape');
    check('mods: Escape goes back to the title', await page.isVisible('#title') && !(await page.isVisible('#mods')));
    await page.click('[data-level=shop]');
    check('mods: the game itself is as it was', await page.state((s, g) => s.lives === 20 && s.money === 220 && g.mode === 'play'));
    check('mods: no errors with a mouse', !page.errors.filter((e) => !/syndroo-mod|SyntaxError|Unexpected/.test(e)).length, page.errors.join(' | '));
  }
  {
    // The gamepad is one of numbers, and each frame has its own.
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(), pad = await plug(page), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // What a test runs on the page counts as a hand on it, and a gamepad does not.
    await page.addInitScript(() => Object.defineProperty(navigator, 'userActivation', { value: { isActive: false } }));
    // Whoever starts a mod with a button still holds it when the frame opens.
    await page.addInitScript(() => { if (parent !== self) { gamepad.buttons[0] = { pressed: true, value: 1 }; setTimeout(() => { gamepad.buttons[0] = { pressed: false, value: 0 }; }, 500); } });
    await page.goto(url); await page.waitForFunction('window.__siege');
    const walk = async (p, at, id) => { for (let i = 0; i < 80; i++) { if (await at.evaluate((id) => document.activeElement?.matches(id), id)) return true; await p.press(i % 5 === 3 ? 'right' : i % 5 === 4 ? 'left' : i % 40 < 20 ? 'down' : 'up'); } return false; };
    await pad.press('down');
    check('mods: a gamepad finds the button', await walk(pad, page, '#modgo'));
    await pad.press('south'); await pad.press('down');
    await walk(pad, page, '#modopen'); await page.waitForTimeout(100); await pad.press('south');
    check('mods: it is told that it cannot choose files', /手柄/.test(await page.innerText('#modbad')), await page.innerText('#modbad'));
    await walk(pad, page, '[data-mod="rush.json"]'); await pad.press('south');
    const f = await inside(page), in2 = padIn(f);
    await page.waitForTimeout(700);
    check('mods: the button that chose the mod does nothing inside', await f.evaluate(() => __siege.mode === 'title'));
    await in2.press('down'); await walk(in2, f, '[data-level=shop]'); await in2.press('south');
    check('mods: a gamepad begins a level', await f.evaluate(() => __siege.mode === 'play' && __siege.sim.s.lives === 10));
    await in2.press('r1', 'right', 'right', 'south');
    check('mods: and places an animal', await f.evaluate(() => __siege.sim.s.pets.length === 1));
    await in2.press('menu'); await walk(in2, f, '#list'); await in2.press('south'); await walk(in2, f, '#modgo'); await in2.press('south').catch(() => { /* The frame is gone before the button is let go. */ });
    await gone(page);
    await pad.press('east');
    check('mods: and gets out again', await page.isVisible('#title') && !errors.length, errors.join(' | '));
  }
  for (const name of ['iPhone 14', 'iPhone SE']) {
    const page = await open({ ...devices[name], defaultBrowserType: undefined });
    await page.tap('#modgo');
    await page.screenshot({ path: `dist/out/siege-${name.replace(' ', '-')}-mods.png` });
    check(`mods, ${name}: every button is big enough and on the screen`, await page.evaluate(() => [...document.querySelectorAll('#mods button')].every((e) => { const r = e.getBoundingClientRect(); return r.width >= 42 && r.height >= 42 && r.left >= 0 && r.right <= innerWidth; })));
    await page.tap('[data-mod="signup.json"]');
    const f = await inside(page);
    await f.tap('[data-level=signup]');
    await f.tap('#shop [data-kind=badger]');
    const box = await (await page.$('#modframe iframe')).boundingBox(), at = await f.evaluate(() => { const r = document.getElementById('board').getBoundingClientRect(), [u, v] = __siege.board.toPicture(3, 1); return [r.left + u, r.top + v]; });
    await page.touchscreen.tap(box.x + at[0], box.y + at[1]);
    check(`mods, ${name}: a finger places an animal`, await f.evaluate(() => __siege.sim.s.pets.length === 1));
    await page.screenshot({ path: `dist/out/siege-${name.replace(' ', '-')}-mods-play.png` });
    await f.tap('#pause'); await f.tap('#list'); await f.tap('#modgo'); await gone(page);
    check(`mods, ${name}: no errors`, !page.errors.length, page.errors.join(' | '));
  }
  check('mods: one that never ends is closed', /停住/.test(await stuck), await stuck);
}
// Every language: nothing is missing, cut off or left in Chinese.
if (part('words')) {
  const { readFileSync, rmSync, writeFileSync } = await import('node:fs');
  for (const lang of ['zh-CN', 'en', 'fr', 'de', 'pt-BR']) {
    const file = resolve(`dist/siege/test-${lang}.html`);
    writeFileSync(file, readFileSync('dist/siege/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    for (const [size, options] of [['wide', { viewport: { width: 1280, height: 800 } }], ['iPhone-14', { ...devices['iPhone 14'], defaultBrowserType: undefined }], ['iPhone-SE', { ...devices['iPhone SE'], defaultBrowserType: undefined }]]) {
      const page = await open(options, pathToFileURL(file).href);
      const bad = [];
      const look = async (what) => {
        await page.waitForTimeout(60);
        await page.screenshot({ path: `dist/out/siege-${lang}-${size}-${what}.png` });
        bad.push(...(await page.evaluate(([what, zh]) => {
          const out = [];
          for (const e of document.querySelectorAll('button,a,b,i,span,p,h1,h2,li,#toast,#tip')) {
            const r = e.getBoundingClientRect();
            if (!r.width || getComputedStyle(e).visibility === 'hidden' || !e.textContent.trim() || e.closest('#levels,#all') && (r.top > innerHeight || r.bottom < 0)) continue;
            const s = e.textContent.trim().slice(0, 30);
            if (r.left < -1 || r.right > innerWidth + 1) out.push(`${what}: ${e.id || e.tagName} sticks out (${s})`);
            if (getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1) out.push(`${what}: ${e.id || e.tagName} is cut off (${s})`);
            const box = e.parentElement.getBoundingClientRect();
            if (e.parentElement.tagName === 'BUTTON' && (r.right > box.right + 1 || r.left < box.left - 1)) out.push(`${what}: ${e.id || e.tagName} leaves its button (${s})`);
            if (!zh && /[\u3000-\u9fff\uff00-\uffef]|undefined/.test(e.textContent)) out.push(`${what}: ${e.id || e.tagName} is not translated (${s})`);
          }
          return out;
        }, [what, lang === 'zh-CN']))); 
      };
      await look('title');
      await page.click('#modgo');
      await page.evaluate(() => { const b = document.getElementById('modbad'); b.innerHTML = '<li>signup.json : levels.signup.map has no way from the > in row 1 to the H</li>'; b.hidden = false; });
      await look('mods');
      await page.click('#modback');
      await page.evaluate(() => document.getElementById('swap').click());
      // The longest line about an animal, and the longest line about the team.
      for (const k of ['llama', 'croc']) { await page.evaluate((k) => { document.querySelector(`#all [data-kind=${k}]`).focus(); }, k); await look(`team-${k}`); }
      await page.evaluate(() => { for (const b of [...document.querySelectorAll('#all [aria-pressed=true]')]) b.click(); for (const k of ['goat', 'croc', 'crab', 'duck', 'turtle', 'raccoon']) document.querySelector(`#all [data-kind=${k}]`).click(); });
      await look('team-ground');
      await page.evaluate(() => { document.getElementById('ready').click(); __siege.start(8); __siege.sim.s.money = 1234; });
      await look('play');
      await page.evaluate(() => { const { sim } = __siege; const c = sim.place('goat', 5, 5) ?? sim.place('goat', 6, 7); const g = __siege; g.pick(c.id); });
      await look('info');
      await page.evaluate(() => { const g = __siege; g.sim.s.pets[0].fresh = false; g.pick(0); g.byHand(); g.sim.s.wave = 14; g.sim.call(); g.sim.s.queue = []; for (let i = 0; i < 3; i++) g.tick(1 / 60); });
      await look('clear');
      await page.evaluate(() => { const g = __siege; g.sim.s.lives = 0; g.sim.s.phase = 'wave'; for (let i = 0; i < 90; i++) g.tick(1 / 30); });
      await look('done');
      check(`${lang}, ${size}: all words fit`, !bad.length && !page.errors.length, [...new Set([...bad, ...page.errors])].slice(0, 12).join(' | '));
      await page.context().close();
    }
    rmSync(file);
  }
}
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
