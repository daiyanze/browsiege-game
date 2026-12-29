// The four against four: the rules on their own, then the page with a mouse, a finger and a gamepad.
// Needs `node build.mjs --legion` first. `rules`, `mouse`, `touch` or `pad` runs one part.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plug } from './gamepad.mjs';

mkdirSync('test/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };

if (part('rules')) {
  const res = await build({ stdin: { contents: "export * from './src/legion/sim';export * from './src/legion/bots';export * from './src/legion/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, Bot, MINDS, SQUADS, SQUAD, KINDS, HZ, HIRES, FOES, WAVE, WAVES, START, INCOME, zoneOf, hallOf, rivalOf, worthOf, bandOf } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  const fresh = (squad = 'site') => { const sim = new Sim(5, Array.from({ length: 8 }, () => ({ squad, human: true }))); for (const p of sim.s.players) { p.bytes = 9999; p.band = 9999; } return sim; };
  const until = (sim, ok, most = HZ * 400) => { for (let i = 0; i < most && !ok(); i++) sim.step(); return ok(); };
  check('there are 30 waves of popups that exist, and each squad has six animals', WAVE.length === WAVES && WAVE.every(([, k]) => FOES[k]) && HIRES.every((h) => FOES[h.foe]) && SQUADS.every((k) => SQUAD[k].length === 6) && KINDS.length === 18);
  {
    const sim = fresh(), o = (x) => sim.order(1, x), p = sim.s.players[1];
    check('an animal is placed, and not twice in the same cell', o({ do: 'place', kind: 'pig', x: 2, y: 3 }) === null && o({ do: 'place', kind: 'pig', x: 2, y: 3 }) === 'taken');
    check('not outside of the yard, and not one of another squad', o({ do: 'place', kind: 'pig', x: 10, y: 0 }) === 'taken' && o({ do: 'place', kind: 'frog', x: 5, y: 0 }) === 'taken');
    const had = p.bytes;
    o({ do: 'raise', pet: p.pets[0].id });
    check('it is raised once', p.pets[0].lv === 1 && o({ do: 'raise', pet: p.pets[0].id }) === 'most' && p.bytes < had);
    o({ do: 'place', kind: 'goat', x: 4, y: 4 });
    o({ do: 'move', pet: p.pets[0].id, x: 4, y: 4 });
    check('moved onto another one they change places', p.pets[0].x === 4 && p.pets[1].x === 2 && p.pets[1].y === 3);
    const back = p.bytes, paid = p.pets[1].paid;
    o({ do: 'sell', pet: p.pets[1].id });
    check('what is new goes back for the full price', p.bytes === back + paid && p.pets.length === 1);
    for (let i = 0; i < 20; i++) o({ do: 'place', kind: 'pig', x: i % 10, y: i > 9 ? 1 : 0 });
    check('memory is a limit, and more can be bought', p.pets.length === START.ram && o({ do: 'place', kind: 'pig', x: 9, y: 6 }) === 'ram' && o({ do: 'ram' }) === null && o({ do: 'place', kind: 'pig', x: 9, y: 6 }) === null);
    check('a kind of popup has to wait for its wave', o({ do: 'hire', n: 7 }) === 'early');
    const rate = bandOf(p); o({ do: 'thread' }); const two = bandOf(p); o({ do: 'boost' });
    check('threads and boosts bring more bandwidth', two > rate && bandOf(p) > two);
    p.bytes = 0; check('without bytes nothing is sold', o({ do: 'thread' }) === 'poor');
    o({ do: 'hire', n: 2 }); o({ do: 'hire', n: 0 });
    check('hiring raises the income for good', p.income === INCOME + 4, `${p.income}`);
    until(sim, () => sim.s.phase === 'fight');
    const sent = (i) => sim.s.zones[zoneOf(i)].filter((b) => b.hired).length;
    check('the hired go to the same lane of the other team, and to no other', sent(rivalOf(1)) === 2 && [0, 1, 2, 3, 4, 6, 7].every((i) => !sent(i)));
    check('nobody changes the yard in a fight', o({ do: 'place', kind: 'pig', x: 8, y: 6 }) === 'locked' && o({ do: 'sell', pet: p.pets[0].id }) === 'locked');
    until(sim, () => sim.s.phase === 'break');
    check('the wave pays the income, and everybody stands again', p.bytes >= p.income && p.pets.length === START.ram + 1 && sim.s.wave === 2, `${Math.round(p.bytes)}`);
    check('lanes without anybody leak everything, and hurt their host', sim.s.players[0].leaks === 10 && sim.s.players[5].leaks === 12, `${sim.s.players[0].leaks} ${sim.s.players[5].leaks}`);
  }
  {
    const sim = fresh();
    for (const i of [0, 1, 2, 3]) for (let k = 0; k < 5; k++) sim.order(i, { do: 'place', kind: 'badger', x: 2, y: k + 1 });
    until(sim, () => sim.s.phase === 'fight');
    check('who has cleared a lane goes to help at the host', until(sim, () => sim.s.zones[hallOf(0)].some((b) => !b.foe) || sim.s.phase === 'break') && sim.s.players[1].leaks === 0);
    check('a team without anybody loses, and it ends', until(sim, () => sim.s.phase === 'over', HZ * 3000) && sim.s.won === 0, `wave ${sim.s.wave}`);
  }
  {
    // The same round twice, to its end, with every squad and level.
    const play = (seed) => {
      const sim = new Sim(seed, Array.from({ length: 8 }, (_, i) => ({ squad: SQUADS[(i + seed) % 3], human: true }))), bots = sim.s.players.map((_, i) => new Bot(i, MINDS[i < 4 ? 'normal' : 'easy'], seed));
      let bad = '', most = 0;
      while (sim.s.phase !== 'over' && sim.s.tick < HZ * 5400) {
        for (const b of bots) b.act(sim);
        sim.step(); sim.events.length = 0;
        if (sim.s.tick % 97 === 0) { let n = 0; for (const z of sim.s.zones) for (const b of z) { n++; if (![b.x, b.y, b.hp].every(Number.isFinite)) bad = `${b.kind} ${b.x} ${b.y} ${b.hp}`; } most = Math.max(most, n); for (const p of sim.s.players) if (p.bytes < 0 || p.band < 0 || !Number.isFinite(p.bytes)) bad = 'money'; }
      }
      return { bad, most, end: JSON.stringify([sim.s.wave, sim.s.won, sim.s.tick, sim.s.players.map((p) => [Math.round(p.bytes), worthOf(p), p.kills])]), over: sim.s.phase === 'over' };
    };
    const a = play(3), b = play(3), c = play(4);
    check('whole rounds end, with sound numbers all the way', a.over && c.over && !a.bad && !c.bad, `${a.bad}${c.bad} most at once ${Math.max(a.most, c.most)}`);
    check('the same round goes the same way twice', a.end === b.end && a.end !== c.end);
  }
}

const url = pathToFileURL(resolve('dist-legion/index.html')).href;
const browser = await chromium.launch();
async function open(o, before = async () => {}) {
  const context = await browser.newContext(o), page = await context.newPage(), wrong = [];
  page.on('pageerror', (e) => wrong.push(String(e)));
  const extra = await before(page);
  await page.goto(url);
  await page.waitForFunction('window.__legion');
  const now = () => page.evaluate(() => { const L = __legion, s = L.sim.s, p = s.players[L.ME]; return { mode: L.mode, shop: L.shop, picked: L.picked, place: L.place, tab: L.tab, cell: L.cell, drawer: L.drawer, phase: s.phase, wave: s.wave, left: s.left, squad: p.squad, bytes: p.bytes, band: p.band, threads: p.threads, queue: p.queue.length, pets: p.pets.map(({ kind, x, y, lv }) => ({ kind, x, y, lv })) }; });
  /** The middle of a cell of the own yard, on the screen. */
  const at = (x, y) => page.evaluate(([x, y]) => __legion.view.toScreen(__legion.YARD.x + x + 0.5, __legion.top(__legion.ME) + y + 0.5), [x, y]);
  const rich = () => page.evaluate(() => { const p = __legion.sim.s.players[__legion.ME]; p.bytes = p.band = 5000; });
  return { page, now, at, rich, extra, shot: (n) => page.screenshot({ path: `test/out/legion-${n}.png` }), done: async (name) => { check(`${name}: nothing went wrong`, !wrong.length, wrong.join(' | ')); await context.close(); } };
}
/** Everything that can be pressed is on the screen, and nothing lies over it. */
const reach = (page, list) => page.evaluate((list) => list.flatMap((sel) => Array.from(document.querySelectorAll(sel))).filter((el) => { const r = el.getBoundingClientRect(); if (!r.width) return true; const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.x < 0 || r.y < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || !el.contains(top); }).map((el) => el.id || el.textContent), list);

if (part('mouse')) {
  const { page, now, at, rich, shot, done } = await open({ viewport: { width: 1280, height: 720 } });
  await page.click('#squads [data-v=night]'); await page.click('#levels [data-v=normal]'); await page.click('#start');
  await page.waitForTimeout(250);
  let s = await now();
  check('mouse: a round starts with the squad that was picked', s.mode === 'play' && s.squad === 'night');
  check('mouse: every button can be reached', !(await reach(page, ['#shop button', '#hires button', '#eco button', '#go', '#pause', '#fast'])).length, (await reach(page, ['#shop button', '#hires button', '#eco button', '#go', '#pause', '#fast'])).join());
  await page.click('#shop button >> nth=0'); await page.mouse.move(...await at(2, 2)); await page.waitForTimeout(80); await page.mouse.click(...await at(2, 2)); await page.mouse.click(...await at(2, 4));
  s = await now();
  check('mouse: two animals from one press on the card', s.pets.length === 2 && s.pets[1].y === 4, JSON.stringify(s.pets));
  await page.keyboard.press('Escape'); await rich();
  await page.keyboard.press('3'); await page.mouse.click(...await at(6, 3)); await page.keyboard.press('Escape');
  await page.mouse.click(...await at(2, 2)); await page.waitForTimeout(80); await page.click('#raise');
  s = await now();
  check('mouse: the picked one is raised', s.pets[0].lv === 1 && s.pets.length === 3); await shot('mouse');
  await page.mouse.move(...await at(2, 4)); await page.mouse.down(); await page.mouse.move(...await at(4, 5), { steps: 4 }); await page.mouse.up();
  s = await now(); check('mouse: one is dragged elsewhere', s.pets[1].x === 4 && s.pets[1].y === 5);
  await page.mouse.click(...await at(4, 5)); await page.keyboard.press('x'); check('mouse: and sold with a key', (await now()).pets.length === 2);
  await page.click('#hires button >> nth=1'); await page.keyboard.press('q'); await page.keyboard.press('b');
  s = await now(); check('mouse: popups are hired and a thread bought', s.queue === 2 && s.threads === 2);
  await page.click('#map', { position: { x: 200, y: 60 } }); s = await now(); check('mouse: the small map leads to another lane', s.place.lane >= 4, JSON.stringify(s.place));
  await page.keyboard.press('z'); check('mouse: and a key back', (await now()).place.lane === 1);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => __legion.sim.s.phase === 'fight', null, { timeout: 15000 }); check('mouse: the rest of the break is skipped', true);
  await page.keyboard.press('p'); check('mouse: a pause shows all eight players', (await now()).mode === 'pause' && await page.locator('#table1 tr').count() === 9); await shot('pause');
  await page.click('#resume');
  await page.evaluate(() => { __legion.sim.s.teams[1].hp = -50; });
  await page.waitForFunction(() => __legion.mode === 'done', null, { timeout: 15000 });
  check('mouse: the end is told', (await page.textContent('#verdict')).length > 3); await shot('end');
  await page.click('#again'); check('mouse: and another round begins', (await now()).mode === 'play' && (await now()).wave === 1);
  await done('mouse');
}

if (part('touch')) for (const [name, size] of [['upright', { width: 390, height: 844 }], ['small', { width: 360, height: 640 }], ['lying', { width: 844, height: 390 }]]) {
  const { page, now, at, rich, shot, done } = await open({ viewport: size, hasTouch: true, isMobile: true });
  const tap = async (sel) => page.locator(sel).tap();
  await tap('#start'); await page.waitForTimeout(250);
  const lost = [];
  for (const [i, list] of [[0, '#shop button'], [1, '#hires button'], [2, '#eco button']]) { await tap(`#tabs button >> nth=${i}`); lost.push(...await reach(page, [list])); }
  lost.push(...await reach(page, ['#go', '#pause', '#fast', '#map', '#tabs button']));
  check(`${name}: every button can be reached`, !lost.length, lost.join());
  check(`${name}: the button to begin shares the first line`, await page.evaluate(() => Math.abs(document.querySelector('#go').getBoundingClientRect().y - document.querySelector('#pause').getBoundingClientRect().y) < 6));
  await tap('#tabs button >> nth=0'); await tap('#shop button >> nth=0');
  await page.touchscreen.tap(...await at(3, 3)); await page.waitForTimeout(60);
  let s = await now(); check(`${name}: a tap puts an animal down`, s.pets.length === 1 && s.pets[0].x === 3 && s.pets[0].y === 3, JSON.stringify(s.pets));
  await rich(); if (s.shop) await tap('#shop button >> nth=0');
  await page.touchscreen.tap(...await at(3, 3)); await page.waitForTimeout(80); await shot(`${name}-picked`); await tap('#raise');
  check(`${name}: and raises it`, (await now()).pets[0].lv === 1);
  await tap('#tabs button >> nth=1'); await tap('#hires button >> nth=0'); await shot(`${name}-hire`); await tap('#tabs button >> nth=2'); await tap('#eco button >> nth=0');
  s = await now(); check(`${name}: hires and buys`, s.queue === 1 && s.threads === 2); await shot(`${name}-eco`);
  await tap('#go'); await page.waitForFunction(() => __legion.sim.s.phase === 'fight', null, { timeout: 15000 });
  await tap('#pause'); check(`${name}: pauses`, (await now()).mode === 'pause'); await shot(`${name}-pause`);
  check(`${name}: the page does not get wider than the screen`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#paused').scrollWidth <= innerWidth));
  await done(name);
}

if (part('pad')) {
  const { page, now, rich, extra: pad, shot, done } = await open({ viewport: { width: 1280, height: 720 } }, (p) => plug(p, 'switch'));
  await pad.press('up');
  check('pad: the words on the title are for this gamepad', /L R .*A .*Y .*ZL .*X .*ZR/.test(await page.textContent('#keys')), await page.textContent('#keys'));
  await page.evaluate(() => document.querySelector('#start').focus()); await pad.press('east');
  check('pad: the button on the right starts', (await now()).mode === 'play'); await rich();
  await pad.press('r1'); await pad.press('right'); await pad.press('east');
  let s = await now(); check('pad: an animal is put into the frame', s.pets.length === 1 && s.pets[0].x === s.cell[0] && s.pets[0].y === s.cell[1], JSON.stringify([s.pets, s.cell]));
  await pad.press('west'); check('pad: raised', (await now()).pets[0].lv === 1);
  await pad.press('south'); await pad.press('east'); await pad.press('east'); await pad.press('down'); await pad.press('east');
  s = await now(); check('pad: carried a cell further', s.pets[0].y === s.cell[1] && s.pets[0].y === 4, JSON.stringify(s.pets)); await shot('pad');
  await pad.press('north'); await pad.press('east'); await pad.press('down'); await pad.press('down'); await pad.press('down'); await pad.press('down'); await pad.press('east'); await shot('pad-list');
  s = await now(); check('pad: the lists at the side are a menu', s.drawer && s.queue >= 1 && s.band < 5000 && (s.threads > 1 || s.bytes < 5000), JSON.stringify(s));
  await pad.press('south'); check('pad: and the lower button leaves them', !(await now()).drawer);
  await pad.press('l2'); check('pad: sold', !(await now()).pets.length);
  await pad.press('r2'); await page.waitForFunction(() => __legion.sim.s.phase === 'fight', null, { timeout: 15000 }); check('pad: the shoulder skips the rest of the break', true);
  await pad.press('menu'); check('pad: the menu button pauses', (await now()).mode === 'pause'); await pad.press('south'); check('pad: and the lower one goes on', (await now()).mode === 'play');
  await pad.unplug?.();
  await done('pad');
}
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
