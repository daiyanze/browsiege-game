// The climb: the rules on their own, then the page with keys, a gamepad and thumbs.
// Needs `bun build.mjs --climb` first. `rules`, `floors` or `page` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/climb/src/sim';export * from './games/climb/src/tower';export * from './games/climb/src/data';export * from './games/climb/src/online'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, Tower, PLANS, HZ, FLOOR, LIMIT, CRUMBLE, STOMP, W, online } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const setup = (more = {}) => ({ seed: 7, racers: 2, floors: 30, level: 1, limit: true, hero: 'badger', ...more });
const none = { x: 0, y: 0, jump: false };

/** The player alone on something of the kind asked for, the other one out of the way. */
function on(find, more) {
  for (let seed = 1; seed < 60; seed++) {
    const sim = new Sim(setup({ seed, ...more }));
    const p = sim.tower.pieces.find((q) => find(q, sim.tower));
    if (!p) continue;
    sim.s.phase = 'race';
    const [me, other] = sim.s.racers;
    Object.assign(me, { x: p.x + p.w / 2, y: p.y, on: p.id, safe: 0 });
    other.mind = null; other.x = 30;
    return { sim, me, other, p };
  }
  throw new Error('no such piece');
}
const press = (sim, input, ticks = 1, other = none) => { const all = []; for (let i = 0; i < ticks; i++) { sim.step({ 0: { ...none, ...input }, 1: { ...none, ...other } }); all.push(...sim.events); } return all; };

if (part('rules')) {
  {
    const { sim, me } = on((p) => p.id === 0);
    const y = me.y;
    let top = y;
    const hop = (n) => { for (let i = 0; i < n; i++) { press(sim, {}); top = Math.min(top, me.y); } };
    press(sim, { jump: true }); hop(19); press(sim, { jump: true }); hop(12); press(sim, { jump: true });
    const third = sim.events.some((e) => e.e === 'again' || e.e === 'jump'); hop(60);
    check('two jumps and no third', !third && y - top > 220 && y - top < FLOOR, `${Math.round(y - top)} high`);
  }
  {
    const { sim, me, p } = on((q, t) => q.kind === 'plain' && q.look !== 'rest' && t.ropes.some((r) => r.piece === q.id));
    const rope = sim.tower.ropes.find((r) => r.piece === p.id);
    Object.assign(me, { x: rope.x + 15, y: rope.bottom, on: -1, vy: 0 });
    press(sim, { y: 1 });
    const hung = me.rope === rope.id;
    press(sim, {}, 60);
    check('up takes hold of a rope, and nobody falls off by waiting', hung && me.rope === rope.id);
    const secs = (() => { let n = 0; while (me.rope >= 0 && n++ < 600) press(sim, { y: 1 }); return n / HZ; })();
    check('climbing ends on the ground above', me.on === p.id && me.y === p.y, `${secs.toFixed(1)} s`);
  }
  {
    const { sim, me, p } = on((q) => q.kind === 'crumble');
    me.on = -1; me.y -= 4; press(sim, {}, 3);
    const stood = me.on === p.id;
    press(sim, {}, HZ * CRUMBLE.hold + 2);
    const gone = !sim.whole(p.id) && me.on !== p.id;
    press(sim, {}, HZ * CRUMBLE.gone + 2);
    check('it crumbles after a second and comes back', stood && gone && sim.whole(p.id));
  }
  {
    const { sim, me, p } = on((q) => q.spring >= 0);
    me.x = p.spring; let top = me.y; const y = me.y;
    for (let i = 0; i < 60; i++) { press(sim, {}); top = Math.min(top, me.y); }
    check('"expand" throws one up a floor and a half', y - top > FLOOR * 1.4, `${Math.round(y - top)}`);
  }
  {
    const { sim, me, p } = on((q) => q.kind === 'slide');
    const at = me.x - sim.tower.at(p, 0).x; me.x = sim.tower.at(p, 0).x + p.w / 2; press(sim, {}, 90);
    check('what slides takes one along', me.on === p.id && Math.abs(me.x - sim.tower.at(p, sim.s.tick).x - p.w / 2) < 3, `${at.toFixed(0)}`);
  }
  {
    const { sim, me, other } = on((p) => p.id === 0);
    Object.assign(other, { x: me.x, safe: 0 }); Object.assign(me, { on: -1, y: me.y - 160 });
    const seen = press(sim, {}, 30);
    check('a head throws one up and stuns whose it is', seen.some((e) => e.e === 'stomp' && e.id === 1 && e.by === 0) && other.stun > 0 && me.y < other.y - 100);
    press(sim, {}, HZ * STOMP.stun); const x = other.x; press(sim, {}, 10, { x: 1 });
    check('and they are off again soon', other.x > x);
  }
  {
    const { sim, me } = on((p) => p.id === 0, {}); me.x = W / 2;
    Object.assign(me, { y: sim.tower.y(9), on: -1, vy: 0 });
    // With everything else gone.
    for (const p of sim.tower.pieces) if (p.look !== 'rest') sim.s.worn[p.id] = -1e6;
    press(sim, {}, 200);
    check('a fall ends at the last full floor', me.y === sim.tower.y(5), `floor ${sim.tower.floorAt(me.y).toFixed(1)}`);
  }
  for (const limit of [true, false]) {
    const sim = new Sim(setup({ racers: 24, limit, floors: 10 }));
    while (sim.s.phase !== 'over' && sim.s.tick < 400 * HZ && (limit || sim.s.racers.some((r) => r.id && !r.done))) sim.step();
    const up = sim.s.racers.filter((r) => r.done);
    const first = Math.min(...up.map((r) => r.done));
    if (limit) check('with the limit the race ends 10 s after the first', sim.s.phase === 'over' && sim.s.tick - first === LIMIT * HZ && !sim.s.racers[0].done, `${up.length} up`);
    else { check('without it everybody gets up, and it waits for the player', sim.s.phase === 'race' && up.length === 23); sim.stop(); check('who may also end it', sim.s.phase === 'over'); }
    const order = sim.ranking();
    check('the ranking is by time, then by height', order.every((r, i) => sim.rankOf(r.id) === i + 1 && (!i || (order[i - 1].done && (!r.done || r.done >= order[i - 1].done)) || (!r.done && !order[i - 1].done && r.y >= order[i - 1].y))));
  }
  // Opened from the hall, also by one person alone. Up at once, so everybody else is the computer.
  for (const people of [1, 2]) for (const limit of [true, false]) {
    const { sim } = online.start(7, Array(people).fill('badger'), { racers: 6, floors: 30, level: 1, limit });
    while (sim.s.phase === 'count') online.step(sim, {});
    for (let i = 0; i < people; i++) Object.assign(sim.s.racers[i], { y: sim.tower.y(30) - 1, on: -1, vy: 0 });
    let n = 0;
    while (sim.s.phase !== 'over' && n < 60 * HZ) { online.step(sim, {}); n++; }
    const secs = (sim.s.tick - Math.min(...sim.s.racers.filter((r) => r.done).map((r) => r.done))) / HZ;
    check(`from the hall, ${people} up: ${limit ? 'the computer still has its 10 s' : 'without the limit nobody waits for the computer'}`, limit ? Math.abs(secs - LIMIT) < 0.1 : secs < 0.1, `${secs.toFixed(2)} s`);
  }
  {
    const run = () => { const sim = new Sim(setup({ racers: 24, seed: 99 }), 0.5); for (let i = 0; i < 30 * HZ; i++) sim.step(); return JSON.stringify(sim.s); };
    check('the same seed gives the same race', run() === run());
    const n = [2, 13, 24].map((racers) => new Sim(setup({ racers })).s.racers);
    check('from 2 to 24, and nobody twice', n.every((l, i) => l.length === [2, 13, 24][i] && new Set(l.map((r) => r.hero)).size === l.length));
  }
}

if (part('floors')) {
  // Every floor on top of every other, both ways round, low down and where the pieces are narrowest.
  const wrong = [];
  let tried = 0;
  for (const base of [0, 45]) for (let a = 0; a < PLANS.length; a++) for (let b = 0; b < PLANS.length; b++) for (const ma of [false, true]) for (const mb of [false, true]) {
    const list = Array.from({ length: base + 4 }, () => ({ plan: PLANS[0], mirror: false }));
    list[base] = { plan: PLANS[a], mirror: ma }; list[base + 1] = { plan: PLANS[b], mirror: mb };
    const t = new Tower(1, base + 4, list);
    for (const p of t.pieces.filter((q) => q.floor === base && Math.round(t.y(base) - q.y) === FLOOR)) {
      tried++;
      const seen = new Set([p.id]), todo = [p.id];
      let ok = false;
      while (todo.length && !ok) for (const e of t.edges[todo.pop()]) { const q = t.pieces[e.to]; if (q.y <= t.y(base + 2) + 1) ok = true; else if (!seen.has(q.id) && q.y <= p.y + 1) { seen.add(q.id); todo.push(q.id); } }
      if (!ok) wrong.push(`${b}${mb ? 'm' : ''} on ${a}${ma ? 'm' : ''} at ${Math.round(p.x)}`);
    }
  }
  check('from every landing the next floor can be reached without going down', !wrong.length, `${tried} tried ${wrong.slice(0, 5).join(', ')}`);
  let lost = 0, single = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const t = new Tower(seed, 50);
    if (t.toTop().some((c) => !Number.isFinite(c))) lost++;
    // Two ways: take any one piece or rope away between two floors, and there is still another.
    for (let f = 0; f < 50; f += 5) for (const gone of t.edges[t.pieces.find((p) => p.look === 'rest' && p.floor === f).id]) {
      const from = t.pieces.find((p) => p.look === 'rest' && p.floor === f).id;
      const rest = t.edges[from].filter((e) => e !== gone);
      if (!rest.some((e) => t.pieces[e.to].y < t.y(f))) single++;
    }
  }
  check('in 60 whole towers there is always a way up', !lost && !single, `${lost} ${single}`);
}

if (part('page')) {
  const browser = await chromium.launch();
  const url = pathToFileURL('dist/climb/index.html').href;
  const wrong = [];
  const open = async (options) => { const c = await browser.newContext(options); const page = await c.newPage(); page.on('pageerror', (e) => wrong.push(String(e))); return [c, page]; };
  const me = (page) => page.evaluate(() => { const { x, y, on, rope, done } = climb.sim.s.racers[0]; return { x, y, on, rope, done, n: climb.sim.s.racers.length, floors: climb.sim.set.floors, level: climb.sim.set.level, limit: climb.sim.set.limit, hero: climb.sim.set.hero, mode: climb.mode }; });
  /** As many racers as that, by pulling the bar. */
  const pull = async (page, n) => { const r = await page.locator('#racers output').boundingBox(); await page.mouse.click(r.x + (r.width * (n - 2)) / 22, r.y + r.height / 2); };
  const ready = (page) => page.waitForFunction(() => climb.sim?.s.phase === 'race');
  {
    const [c, page] = await open({ viewport: { width: 1280, height: 760 } });
    await page.goto(url); await page.waitForSelector('#start');
    await page.click('[aria-label="青蛙"]'); await page.click('#levels [role=radio]:nth-child(3)'); await page.click('#title [role=tab]:nth-child(2)'); await pull(page, 9); await page.click('#racers button:first-child'); await page.click('#floors [role=radio]:nth-child(1)'); await page.click('#limit [role=radio]:nth-child(2)');
    await page.screenshot({ path: 'dist/out/climb-title.png' });
    await page.click('#start');
    let s = await me(page);
    check('the settings are what is played', s.n === 8 && s.floors === 10 && s.level === 2 && s.limit === false && s.hero === 'frog', JSON.stringify(s));
    await ready(page); const at = (await me(page)).x;
    const way = at > 450 ? 'a' : 'd';
    await page.keyboard.down(way); await page.waitForTimeout(400); await page.keyboard.press('Space'); await page.waitForTimeout(120); s = await me(page); await page.keyboard.up(way);
    check('keys walk and jump', Math.abs(s.x - at) > 60 && s.on < 0, `${Math.round(s.x - at)}`);
    await page.keyboard.press('Escape'); check('Escape pauses', (await me(page)).mode === 'paused');
    await page.keyboard.press('Escape'); check('and goes on', (await me(page)).mode === 'play');
    await page.evaluate(() => { const r = climb.sim.s.racers[0]; r.y = climb.sim.tower.y(10) - 20; r.on = -1; r.vy = 0; });
    await page.waitForSelector('#skip:visible');
    await page.click('#skip'); await page.waitForFunction(() => climb.mode === 'done');
    { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'climb' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
    check('up first, and the result says so', /第一个到顶/.test(await page.textContent('#result')) && (await page.locator('#list li').count()) === 8);
    await page.click('#other'); await page.evaluate(() => { if (!document.querySelector('#floors')) document.querySelector('#title [role=tab]:nth-child(2)').click(); });
    check('settings and best time are kept', /你的最快/.test(await page.textContent('#floors small')) && (await page.evaluate(() => JSON.parse(localStorage.climb).racers)) === 8);
    await c.close();
  }
  {
    const [c, page] = await open({ viewport: { width: 1280, height: 760 } });
    const pad = await plug(page, 'playstation');
    await page.goto(url); await page.waitForSelector('#start');
    await pad.press('up'); await page.evaluate(() => document.querySelector('#start').focus());
    check('the names of the buttons are on the title', (await page.textContent('#title [data-kind=next] kbd')) === '✕' && (await page.textContent('#title [data-gm-hot=settings] kbd')) !== '');
    await pad.press('south'); await ready(page);
    const at = await me(page); await pad.press('south'); const s = await me(page);
    check('a gamepad starts and jumps', s.mode === 'play' && s.y < at.y, `${Math.round(at.y - s.y)}`);
    await pad.press('menu'); check('and pauses', (await me(page)).mode === 'paused');
    // Whoever comes up still presses jump: that must not end the race under the ten seconds.
    await pad.press('menu'); await page.evaluate(() => { const r = climb.sim.s.racers[0]; r.y = climb.sim.tower.y(climb.sim.set.floors) - 20; r.on = -1; r.vy = 0; });
    await page.waitForSelector('#skip:visible'); for (let i = 0; i < 4; i++) await pad.press('south');
    const wait = await page.evaluate(() => [climb.sim.s.phase, document.querySelector('#news').textContent, document.querySelector('#skip').textContent]);
    check('up, and pressing jump on: the countdown goes on', wait[0] === 'race' && /还剩 \d+ 秒/.test(wait[1]) && /△/.test(wait[2]), wait.join(' | '));
    await page.screenshot({ path: 'dist/out/climb-hurry.png' });
    await pad.press('north'); await page.waitForFunction(() => climb.mode === 'done', null, { timeout: 5000 }).then(() => check('and the button named there ends it', true), () => check('and the button named there ends it', false));
    await pad.press('south', 'south'); check('jumping on as it ends does not begin the next one', (await me(page)).mode === 'done');
    await page.waitForTimeout(800); await pad.press('south'); check('a moment later it does', (await me(page)).mode === 'play');
    await c.close();
  }
  for (const [name, device] of [['upright', 'iPhone 13'], ['lying', 'iPhone 13 landscape']]) {
    const [c, page] = await open({ ...devices[device], defaultBrowserType: undefined });
    await page.goto(url); await page.waitForSelector('#start');
    const over = await page.evaluate(() => { const t = document.querySelector('#title'); return [t.scrollWidth - t.clientWidth, t.scrollHeight - t.clientHeight]; });
    await page.screenshot({ path: `dist/out/climb-${name}-title.png` });
    await page.tap('[aria-label="小猪"]'); await page.tap('#start'); await ready(page);
    const cdp = await c.newCDPSession(page);
    const spot = async (b) => { const r = await page.locator(`#b-${b}`).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    const at = await me(page); const way = at.x > 450 ? 'left' : 'right';
    const [a, b] = [{ ...(await spot(way)), id: 1 }, { ...(await spot('jump')), id: 2 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] }); await page.waitForTimeout(350);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a, b] }); await page.waitForTimeout(120);
    const s = await me(page); await page.screenshot({ path: `dist/out/climb-${name}.png` });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check(`${name}: two thumbs run and jump, and nothing hangs over`, s.hero === 'pig' && Math.abs(s.x - at.x) > 40 && s.on < 0 && over[0] <= 0, `${Math.round(s.x - at.x)} ${over}`);
    await c.close();
  }
  {
    // Climbing with a thumb: one short press on the way, then by itself, and the jump lets go.
    const [c, page] = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined });
    await page.addInitScript(() => { const add = HTMLBodyElement.prototype.addEventListener; window.heard = []; HTMLBodyElement.prototype.addEventListener = function (t, ...a) { if (this === document.body) window.heard.push(t); return add.call(this, t, ...a); }; });
    await page.goto(url); await page.waitForSelector('#start');
    check('the body listens for touches, without which an iPhone sends none into a frame', await page.evaluate(() => heard.includes('touchstart')));
    await page.tap('#title [role=tab]:nth-child(2)'); await pull(page, 2); await page.tap('#start'); await ready(page);
    const top = await page.evaluate(() => { const { sim } = climb; const r = sim.s.racers[0]; const rope = sim.tower.ropes.filter((l) => l.bottom - l.top > 120).at(-1); Object.assign(r, { x: rope.x, y: rope.bottom - 6, on: -1, vx: 0, vy: 0 }); return rope.top; });
    await page.tap('#pad', { position: await page.evaluate(() => { const p = document.querySelector('#pad').getBoundingClientRect(), b = document.querySelector('#b-up').getBoundingClientRect(); return { x: b.x + b.width / 2 - p.x, y: b.y + b.height / 2 - p.y }; }) });
    await page.waitForTimeout(60);
    const hung = await me(page), lit = await page.evaluate(() => document.querySelector('#b-up').classList.contains('near'));
    await page.waitForTimeout(350); const s = await me(page);
    check('one press climbs on by itself, and the button is lit', hung.rope >= 0 && lit && s.y < hung.y - 30, `${Math.round(hung.y - s.y)}`);
    await page.waitForFunction((y) => climb.sim.s.racers[0].y <= y + 1, top, { timeout: 5000 }).then(() => check('up to the top', true), () => check('up to the top', false));
    await c.close();
  }
  // Every size on which it is played by touch, in every language: what one needs is on the screen, all of it.
  const html = readFileSync('dist/climb/index.html', 'utf8');
  await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt-BR'].map(async (lang) => {
    const file = `dist/climb/test-${lang}.html`;
    writeFileSync(file, html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    const cut = [];
    for (const [width, height] of [[320, 568], [375, 553], [390, 664], [430, 820], [568, 290], [750, 342], [820, 1106], [1106, 750]]) {
    const [c, page] = await open({ viewport: { width, height }, isMobile: true, hasTouch: true });
    await page.goto(pathToFileURL(file).href); await page.waitForSelector('#start');
    const see = async (where, what) => cut.push(...await page.evaluate(([where, what]) => [...document.querySelectorAll(what)].filter((e) => e.offsetParent).flatMap((e) => { const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.bottom - 3); return r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || !(e.contains(top) || top?.contains(e) && where === 'race') ? [`${innerWidth} ${where}: ${e.id || e.getAttribute('aria-label') || e.textContent}`] : []; }), [where, what]));
    await page.touchscreen.tap(3, 3); await see('title', '#title button,#title a');
    await page.tap('#heroes button');
    await page.tap('#start'); await ready(page); await see('race', '#pad [data-b],#hold');
    const apart = await page.evaluate(() => { const [l, r, u, j] = ['left', 'right', 'up', 'jump'].map((b) => { const e = document.querySelector(`#b-${b}`).getBoundingClientRect(); return { x: e.x + e.width / 2, y: e.y + e.height / 2, w: e.width }; }); return Math.min(Math.hypot(r.x - j.x, r.y - j.y), Math.hypot(r.x - u.x, r.y - u.y), Math.hypot(u.x - j.x, u.y - j.y)); });
    if (apart < 88) cut.push(`thumbs too close: ${Math.round(apart)}`);
    await page.tap('#hold'); await see('pause', '#pause button,#pause a'); await page.tap('#on');
    await page.evaluate(() => { const { sim } = climb; for (let i = 0; i < 1e5 && sim.s.phase !== 'over'; i++) sim.step(); });
    await page.waitForFunction(() => climb.mode === 'done' && !document.querySelector('#done').inert); await see('done', '#done button,#done a'); await see('done', '#list .mine');
    if (lang !== 'zh-CN' && await page.evaluate(() => /[\u3000-\u9fff\uff00-\uffef]/.test(document.body.textContent))) cut.push(`${width}: Chinese`);
    if (await page.evaluate(() => [...document.querySelectorAll('a.hall')].some((a) => a.hidden || a.getAttribute('href') !== 'games.html'))) cut.push('no way back');
    await c.close();
    }
    rmSync(file);
    check(`${lang}: all in its language and on the screen, on eight sizes`, !cut.length, cut.join(', '));
  }));
  {
    // What a picture costs in the thick of it, on this computer.
    const [c, page] = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined });
    await page.goto(url); await page.waitForSelector('#start'); await page.tap('#start');
    const ms = await page.evaluate(() => { const { sim, stage } = climb; for (let i = 0; i < 25 * 60; i++) sim.step(); sim.s.racers[0].y = sim.s.racers[5].y; const g = document.querySelector('#stage').getContext('2d'); const t = performance.now(); for (let i = 0; i < 120; i++) { stage.remember(sim); sim.step(); stage.events(sim, 0); stage.draw(sim, 0, 1, 1 / 60); } g.getImageData(0, 0, 1, 1); return (performance.now() - t) / 120; });
    check('a picture and a step take less than 8 ms here', ms < 8, `${ms.toFixed(2)} ms`);
    await c.close();
  }
  check('nothing went wrong', !wrong.length, wrong.join(' | '));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
