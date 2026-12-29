// The side-scroller: the rules on their own, then the page with a keyboard and on an emulated phone.
// Needs `node build.mjs --closeall` first. `rules`, `keys`, `touch` or `words` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

mkdirSync('test/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './src/closeall/sim'; export * from './src/closeall/data';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, idle, HEROES, ENERGY, HZ, STRETCHES, TRIES, STATS, left } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

/** The player alone with one foe that only stands there, `gap` in front and `deep` nearer to the camera. */
function duel(hero = 'badger', gap = 80, deep = 0, kind = 'video') {
  const sim = new Sim(3, [hero]);
  sim.s.bodies = sim.s.bodies.filter((b) => b.kind !== 'box');
  const a = sim.me;
  Object.assign(a, { x: 1000, y: 150, energy: 100 });
  Object.assign(sim.s, { locked: true, wave: 0, wait: 1e9 });
  const b = sim.body(1, kind, 1000 + gap, 150 + deep);
  Object.assign(b, { inside: true, hp: 500, max: 500 });
  return { sim, a, b };
}
/** Holds something for some ticks. Foes are kept from acting unless `alive`. */
function press(sim, input = {}, ticks = 1, alive = false) {
  const events = [];
  for (let i = 0; i < ticks; i++) {
    if (!alive) for (const f of sim.foes()) if (f.act.do === 'free') f.lag = Math.max(f.lag, 2);
    sim.step({ ...idle(), ...input });
    events.push(...sim.events);
  }
  return events;
}
const tap = (sim, input, rest = 12) => [...press(sim, input, 2), ...press(sim, {}, rest)];

if (part('rules')) {
  {
    const { sim, b } = duel();
    tap(sim, { hit: true });
    check('a blow hurts', b.hp < 500 && b.act.do !== 'thrown', `${(500 - b.hp).toFixed(1)}`);
    const seen = [];
    for (let i = 0; i < 100; i++) seen.push(...press(sim, { hit: i % 6 < 3 }, 1));
    check('the fourth in a row throws', seen.some((e) => e.e === 'hit' && e.big) && seen.some((e) => e.e === 'fell'));
    check('and all count as one combo', sim.s.best >= 4, sim.s.best);
  }
  {
    const near = duel('badger', 80, 30); tap(near.sim, { hit: true });
    const far = duel('badger', 80, 130); tap(far.sim, { hit: true });
    check('depth counts: beside hits, far behind does not', near.b.hp < 500 && far.b.hp === 500);
    const behind = duel('badger', -90); tap(behind.sim, { hit: true });
    check('nobody hits backwards', behind.b.hp === 500);
  }
  for (const hero of HEROES) {
    const { sim, a, b } = duel(hero, 110);
    const seen = tap(sim, { trick: true }, 90);
    check(`${hero}: the trick hits`, seen.some((e) => e.e === 'hit' && e.id === b.id), `${(500 - b.hp).toFixed(0)}`);
    const key = 100 - Math.min(...[a.energy]);
    const by = duel(hero, 110);
    press(by.sim, { y: 1 }, 4); press(by.sim, { x: 1 }, 3);
    const moved = press(by.sim, { x: 1, hit: true }, 2);
    check(`${hero}: down, forward, blow is the same trick for half`, moved.some((e) => e.e === 'move' && e.trick === 'forward') && 100 - by.a.energy <= ENERGY.cost.forward * ENERGY.move + 1 && key > 0, `${(100 - by.a.energy).toFixed(0)} energy`);
  }
  {
    const up = duel(); press(up.sim, { y: -1, trick: true }, 2); const a = press(up.sim, {}, 30);
    const down = duel(); press(down.sim, { y: 1, trick: true }, 2); const b = press(down.sim, {}, 50);
    check('up throws into the air, down shakes the ground', a.some((e) => e.e === 'hit' && e.big) && b.some((e) => e.e === 'boom' && e.what === 'slam'));
    const none = duel(); none.a.energy = 0; const c = tap(none.sim, { trick: true });
    check('no energy, no trick', c.some((e) => e.e === 'empty') && none.b.hp === 500);
    const both = duel('badger', -70); const hp = both.a.hp; press(both.sim, { hit: true, jump: true }, 2); press(both.sim, {}, 20);
    check('blow and jump together push all around away', both.b.hp < 500 && both.a.hp < hp);
    const late = duel('badger', -70); press(late.sim, { hit: true }, 4); press(late.sim, { hit: true, jump: true }, 2);
    check('also when jump comes a moment later', late.a.act.do === 'burst');
  }
  {
    const { sim, a } = duel('badger', 400);
    sim.s.bag = ['coffee', 'lag', 'cut']; a.hp = 40;
    press(sim, { swap: true }, 2); press(sim, {}, 2);
    check('items can be changed round', sim.s.bag.join() === 'lag,cut,coffee');
    press(sim, { item: true }, 2); press(sim, {}, 20);
    check('lag slows', sim.s.laggy > 0 && sim.s.bag.length === 2);
    press(sim, { item: true }, 2); press(sim, {}, 20);
    check('a cut hits everybody', sim.foes()[0].hp < 500);
    press(sim, { item: true }, 2); press(sim, {}, 20);
    check('coffee heals', a.hp > 60 && !sim.s.bag.length);
  }
  {
    const { sim, b } = duel('badger', 300, 0, 'popup');
    const seen = press(sim, {}, 60 * 8, true);
    const at = (n) => seen.findIndex((e) => e.e === n);
    check('foes show what is coming before it comes', at('wind') >= 0 && seen.findIndex((e) => e.e === 'hit' && e.by === b.id) > at('wind'));
  }
  {
    const sim = new Sim(5, ['fox', 'badger', 'gorilla'], 1, 0.6);
    const locked = [];
    while (!sim.s.over && sim.s.tick < 15 * 60 * HZ) { sim.step(); if (sim.events.some((e) => e.e === 'locked')) locked.push(sim.s.at); const [l, r] = [left(sim.s.at), left(sim.s.at) + 1600]; if (sim.s.locked && (sim.me.x < l || sim.me.x > r)) { check('stays inside', false); break; } }
    check('the computer plays all stretches and wins', sim.s.over === 'won' && locked.length === STRETCHES.length, `${(sim.s.tick / HZ).toFixed(0)} s, ${sim.s.kills} closed`);
  }
  {
    const sim = new Sim(5, ['badger'], 2);
    let ticks = 0;
    while (!sim.s.over && ticks++ < 60 * 60 * 12) sim.step({ ...idle(), x: sim.s.locked ? 0 : 1 });
    check('standing still loses, after all tries', sim.s.over === 'lost' && sim.s.tries === 0 && TRIES === 3, `${(ticks / HZ).toFixed(0)} s`);
  }
  {
    const a = new Sim(9, ['gorilla', 'fox', 'badger'], 1, 0.6);
    for (let i = 0; i < 2500; i++) a.step();
    const b = Sim.from(JSON.parse(JSON.stringify(a.s)));
    let same = true;
    for (let i = 0; i < 2500 && same; i++) { a.step(); b.step(); if (i % 100 === 0) same = JSON.stringify(a.s) === JSON.stringify(b.s); }
    check('saved and read again it goes on the same', same && JSON.stringify(a.s) === JSON.stringify(b.s));
  }
  check('every hero has all numbers', HEROES.every((h) => Object.values(STATS[h]).every((v) => v > 0)));
}

const url = pathToFileURL('dist-closeall/index.html').href;
const browser = part('keys') || part('touch') || part('words') ? await chromium.launch() : null;
async function open(opts, at = url) {
  const page = await (await browser.newContext(opts)).newPage();
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) wrong.push(`asks for ${r.url()}`); });
  await page.goto(at);
  await page.waitForFunction(() => window.closeall && !document.getElementById('title').hidden);
  return { page, wrong };
}
const state = (page) => page.evaluate(() => { const { sim, mode } = closeall; const m = sim.me; return { mode, x: m.x, y: m.y, z: m.z, do: m.act.do, energy: m.energy, tick: sim.s.tick, over: sim.s.over }; });

if (part('keys')) {
  const { page, wrong } = await open({ viewport: { width: 1280, height: 720 } });
  await page.click('#heroes button:nth-child(2)');
  await page.click('#start');
  await page.waitForTimeout(200);
  const a = await state(page);
  await page.keyboard.down('d'); await page.waitForTimeout(500); await page.keyboard.up('d');
  await page.keyboard.down('s'); await page.waitForTimeout(300); await page.keyboard.up('s');
  const b = await state(page);
  check('the keys walk to the right and nearer', a.mode === 'play' && b.x > a.x + 60 && b.y > a.y + 20 && b.z === 0, `${(b.x - a.x).toFixed(0)}, ${(b.y - a.y).toFixed(0)}`);
  await page.keyboard.press('Space'); await page.waitForTimeout(120);
  check('space jumps', (await state(page)).z > 10);
  await page.waitForTimeout(900);
  await page.keyboard.press('j'); await page.waitForTimeout(60);
  check('J hits', (await state(page)).do === 'chain');
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  const p = await state(page); await page.waitForTimeout(200);
  check('Escape stops the clock', p.mode === 'pause' && (await state(page)).tick === p.tick);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { closeall.begin(1000); const m = closeall.sim.me; m.human = false; m.mind.skill = 0.7; m.mind.leads = true; closeall.stop(); while (closeall.mode === 'play') closeall.tick(); });
  check('the end shows how it went', await page.isVisible('#done') && (await page.textContent('#result')) === '全部关闭！' && (await page.locator('#stats div').count()) === 6);
  await page.screenshot({ path: 'test/out/closeall-done.png' });
  await page.click('#again');
  check('and again', (await state(page)).tick < 60);
  // A picture has to be made well within a sixtieth of a second, also in a crowd.
  const ms = await page.evaluate(() => new Promise((done) => { closeall.begin(1000); const m = closeall.sim.me; m.human = false; m.mind.leads = true; closeall.stop(); while (closeall.sim.foes().length < 6 || closeall.sim.s.tick < 5000) closeall.tick(); closeall.go(); let n = 0; const from = performance.now(); const f = () => (++n < 60 ? requestAnimationFrame(f) : done((performance.now() - from) / 60)); requestAnimationFrame(f); }));
  check('keeps up in a crowd', ms < 34, `${ms.toFixed(1)} ms a picture here, without a graphics card`);
  check('nothing went wrong and nothing was loaded', !wrong.length, wrong.join('; '));
}

if (part('touch')) {
  const { page, wrong } = await open({ ...devices['iPhone 13 landscape'] });
  const cdp = await page.context().newCDPSession(page);
  const points = new Map();
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...points].map(([id, [x, y]]) => ({ id, x, y })) });
  const put = async (id, x, y) => { const had = points.has(id); points.set(id, [x, y]); await send(had ? 'touchMove' : 'touchStart'); };
  const lift = async (id) => { points.delete(id); await send('touchEnd'); };
  const middle = async (id) => { const r = await page.locator(id).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  check('all of the start page fits', await page.evaluate(() => { const t = document.getElementById('title'); return t.scrollHeight <= t.clientHeight + 1; }));
  await page.tap('#start');
  await page.waitForTimeout(200);
  const a = await state(page);
  await put(1, 120, 260); await put(1, 170, 262); await page.waitForTimeout(400);
  await put(1, 120, 320); await page.waitForTimeout(250); await lift(1);
  const b = await state(page);
  check('the stick walks', b.x > a.x + 60 && b.y > a.y + 15, `${(b.x - a.x).toFixed(0)}, ${(b.y - a.y).toFixed(0)}`);
  await page.waitForTimeout(200);
  // A quarter turn of the thumb and a blow.
  const before = (await state(page)).energy;
  const moves = await page.evaluate(() => closeall.sim.s.moves);
  await put(1, 120, 260); await put(1, 121, 300); await page.waitForTimeout(50); await put(1, 160, 290); await page.waitForTimeout(40); await put(1, 175, 262); await page.waitForTimeout(40);
  await put(2, ...(await middle('#b-hit'))); await page.waitForTimeout(60); await lift(2); await lift(1);
  check('down, forward, blow works with thumbs', (await page.evaluate(() => closeall.sim.s.moves)) === moves + 1, `energy ${before.toFixed(0)} to ${(await state(page)).energy.toFixed(0)}`);
  await page.waitForTimeout(900);
  const hp = await page.evaluate(() => closeall.sim.me.hp);
  await put(1, ...(await middle('#b-hit'))); await put(2, ...(await middle('#b-jump'))); await page.waitForTimeout(80);
  check('both buttons at once push away', (await state(page)).do === 'burst' && (await page.evaluate(() => closeall.sim.me.hp)) < hp);
  await lift(1); await lift(2);
  const overlap = await page.evaluate(() => { const r = [...document.querySelectorAll('#pad [data-b]')].filter((e) => e.offsetWidth).map((e) => e.getBoundingClientRect()); return r.some((p, i) => r.some((q, k) => k > i && Math.hypot(p.x + p.width / 2 - q.x - q.width / 2, p.y + p.height / 2 - q.y - q.height / 2) < (p.width + q.width) / 2 - 1)) || r.some((p) => p.right > innerWidth || p.bottom > innerHeight); });
  check('the buttons do not touch and are all on the screen', !overlap);
  await page.setViewportSize({ width: 390, height: 664 }); await page.waitForTimeout(200);
  check('upright it stops and asks to be turned', (await state(page)).mode === 'pause' && await page.isVisible('#turn'));
  check('nothing went wrong and nothing was loaded', !wrong.length, wrong.join('; '));
}
if (part('words')) {
  /** What is cut off, sticks out of the window or lies on something else that is written. */
  const wrong = () => {
    const out = [];
    const seen = [...document.querySelectorAll('h1,h2,p,b,button,a,#say,#who,#tries,#item-name,#ahead,#combo,#boss,#stats div,#meters div,#pad [data-b],kbd,#turn span')].filter((e) => e.offsetWidth && getComputedStyle(e).opacity !== '0');
    for (const e of seen) {
      const r = e.getBoundingClientRect();
      const name = `${e.id || e.className || e.tagName} "${e.textContent.trim().slice(0, 24)}"`;
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) out.push(`${name} sticks out`);
      if (!e.matches('#heroes button') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(`${name} is cut`);
    }
    // The letters on a thumb button have to stay inside of its circle.
    for (const e of document.querySelectorAll('#pad [data-t]')) if (e.offsetWidth) { const g = document.createRange(); g.selectNodeContents(e); if (g.getBoundingClientRect().width > e.offsetWidth - 12) out.push(`${e.id} is too long`); }
    const row = document.querySelector('#who').getBoundingClientRect(), tries = document.querySelector('#tries').getBoundingClientRect();
    if (row.width && row.right > tries.left) out.push('name and tries touch');
    const say = document.querySelector('#say').getBoundingClientRect();
    if (say.width) for (const id of ['mine', 'mates', 'hold', 'combo']) { const r = document.getElementById(id).getBoundingClientRect(); if (getComputedStyle(document.getElementById(id)).opacity !== '0' && r.width && r.left < say.right && r.right > say.left && r.top < say.bottom && r.bottom > say.top) out.push(`the line lies on ${id}`); }
    if (/undefined|null|\[|\]/.test(document.body.innerText)) out.push('something is missing');
    return out;
  };
  const sizes = { wide: { viewport: { width: 1280, height: 720 } }, phone: { ...devices['iPhone 13 landscape'] }, small: { ...devices['iPhone SE landscape'], viewport: { width: 568, height: 320 } } };
  await Promise.all(['zh', 'en', 'fr', 'de', 'pt'].map(async (lang) => {
    const file = `dist-closeall/test-${lang}.html`;
    writeFileSync(file, readFileSync('dist-closeall/index.html', 'utf8').replace('<html lang="zh-CN"', `<html data-hall="games.html" lang="${lang}"`));
    for (const [size, opts] of Object.entries(sizes)) {
      const { page, wrong: errors } = await open(opts, pathToFileURL(file).href);
      const found = [];
      const look = async (name) => { for (const w of await page.evaluate(wrong)) found.push(`${name}: ${w}`); if (size !== 'small') await page.screenshot({ path: `test/out/closeall-${lang}-${size}-${name}.png` }); };
      for (let i = 1; i <= 4; i++) { await page.click(`#heroes button:nth-child(${i})`); for (const w of await page.evaluate(wrong)) found.push(`hero ${i}: ${w}`); }
      await look('title');
      if (lang !== 'zh' && /[\u4e00-\u9fff]/.test(await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('[aria-label]')].map((e) => e.ariaLabel)))) found.push('Chinese is left');
      check(`${lang} ${size}: the way back to the games`, await page.locator('#title a.hall').getAttribute('href') === 'games.html' && await page.isVisible('#title a.hall'));
      await page.evaluate(() => { closeall.begin(1000); const m = closeall.sim.me; m.human = false; m.mind.skill = 0.7; m.mind.leads = true; closeall.stop(); });
      for (let i = 0; i < 5; i++) {
        await page.evaluate((i) => { while (!(closeall.sim.s.at === i && closeall.sim.s.locked) && closeall.mode === 'play') closeall.tick(); for (let k = 0; k < 200; k++) closeall.tick(); closeall.go(); }, i);
        await page.waitForTimeout(120);
        await look(`play${i}`);
        await page.evaluate(() => closeall.stop());
      }
      await page.evaluate(() => { while (closeall.mode === 'play') closeall.tick(); });
      await look('done');
      await page.click('#again'); await page.keyboard.press('Escape'); await page.waitForTimeout(50);
      await look('pause');
      if (size === 'phone') { await page.setViewportSize({ width: 390, height: 664 }); await page.waitForTimeout(100); if (!await page.isVisible('#turn')) found.push('no word on turning'); await page.screenshot({ path: `test/out/closeall-${lang}-turn.png` }); }
      check(`${lang} ${size}: every word fits`, !found.length && !errors.length, [...new Set([...found, ...errors])].join('; '));
      await page.context().close();
    }
    rmSync(file);
  }));
}
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
