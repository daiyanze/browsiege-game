// The brawl: the rules on their own, then the page with a keyboard and on emulated phones.
// Needs `bun build.mjs --brawl` first. `rules`, `keys`, `touch` or `words` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/brawl/src/sim'; export * from './games/brawl/src/data';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, idle, HEROES, STATS, PLATS, FLOOR, LIVES, HZ, SHIELD } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

const everybody = [...Array(12).keys()];
/** Two alone on the floor, `gap` apart, the others far out of the way; nobody moves on their own. */
function duel(hero, gap = 80, other = 'croc') {
  const sim = new Sim(3, everybody, { 0: hero, 6: other });
  sim.s.phase = 'play';
  sim.s.left = 200 * HZ;
  for (const f of sim.s.fighters) if (f.id % 6) f.out = 1e9;
  const [a, b] = [sim.s.fighters[0], sim.s.fighters[6]];
  Object.assign(a, { x: 900, y: FLOOR.y, on: 0, face: 1 });
  Object.assign(b, { x: 900 + gap, y: FLOOR.y, on: 0, face: -1 });
  return { sim, a, b };
}
const press = (sim, input, ticks = 1, other = {}) => { const events = []; for (let i = 0; i < ticks; i++) { sim.step({ 0: { ...idle(), ...input }, 6: { ...idle(), ...other } }); events.push(...sim.events); } return events; };
const flight = (sim, b) => { const x = b.x; for (let i = 0; i < 90 && !b.out; i++) press(sim, {}); return b.out ? Infinity : Math.abs(b.x - x); };

if (part('rules')) {
  {
    const { sim, a, b } = duel('badger');
    press(sim, { hit: true }, 2); press(sim, {}, 20);
    check('a tap hurts and pushes', b.pct > 5 && b.x > 990 && a.dealt === b.pct, `${b.pct.toFixed(1)}%`);
    const one = duel('badger'); press(one.sim, { hit: true }, 2); const near = flight(one.sim, one.b);
    const two = duel('badger'); two.b.pct = 90; press(two.sim, { hit: true }, 2); const far = flight(two.sim, two.b);
    check('the more hurt, the farther', far > near * 2, `${near.toFixed(0)} and ${far.toFixed(0)}`);
    const three = duel('badger'); three.b.pct = 130; press(three.sim, { hit: true }, 50); press(three.sim, {}, 160);
    check('a full charge at 130% sends somebody out', three.b.falls === 1 && three.a.kos === 1 && three.sim.s.lives[1] === LIVES - 1);
    press(three.sim, {}, 120);
    check('and they come back unhurt', !three.b.out && three.b.pct === 0 && three.b.safe >= 0);
  }
  {
    const { sim, b } = duel('badger'); b.team = 0;
    press(sim, { hit: true }, 2); press(sim, {}, 20);
    check('friends cannot be hit', b.pct === 0);
  }
  {
    const { sim, b } = duel('badger');
    press(sim, {}, 3, { guard: true }); press(sim, { hit: true }, 2, { guard: true }); press(sim, {}, 20, { guard: true });
    check('a shield stops a blow', b.pct === 0 && b.shield < SHIELD.hp - 5);
    b.shield = 6; b.x = 980; b.vx = 0; press(sim, { hit: true }, 2, { guard: true }); press(sim, {}, 14, { guard: true });
    check('a worn shield breaks', b.act.do === 'dazed');
    const long = duel('badger'); const seen = press(long.sim, {}, 60 * 6, { guard: true });
    check('so does one held for long', seen.some((e) => e.e === 'broken'));
  }
  {
    const up = duel('badger', 10); up.b.y -= 110; up.b.on = -1; up.b.lag = 12; press(up.sim, { hit: true, y: 1 }, 2); press(up.sim, {}, 14);
    check('up hits above', up.b.pct > 0 && up.b.vy < 0);
    const back = duel('badger', -70); press(back.sim, { hit: true, y: -1 }, 2); press(back.sim, {}, 14);
    check('down hits behind too', back.b.pct > 0 && back.b.x < 830);
  }
  {
    const { sim, a } = duel('badger'); a.x = 500;
    press(sim, { jump: true }, 2); press(sim, {}, 22); press(sim, { jump: true }, 2);
    const twice = a.jumps; press(sim, {}, 20); const v = a.vy; press(sim, { jump: true }, 1);
    check('two jumps, not three', twice === 2 && a.vy >= v);
    press(sim, {}, 80);
    check('two jumps reach the card', a.on === 1, String(a.on));
    press(sim, { y: -1 }, 40); press(sim, {}, 30);
    check('down drops through it', a.on === 0, String(a.on));
  }
  {
    const hurt = duel('badger'); Object.assign(hurt.b, { y: 700, on: -1, jumps: 2 }); Object.assign(hurt.a, { y: 700, on: -1 });
    press(hurt.sim, { hit: true }, 2); press(hurt.sim, {}, 12);
    check('a blow in the air gives no jump back', hurt.b.pct > 0 && hurt.b.jumps === 2);
    const frog = duel('frog', 200); Object.assign(frog.a, { y: 700, on: -1, jumps: 2 }); press(frog.sim, { trick: true }, 2);
    for (let i = 0; i < 90 && frog.a.act.do === 'trick'; i++) press(frog.sim, {});
    check("nor does the frog's trick", frog.b.pct > 0 && frog.a.jumps === 2, String(frog.a.jumps));
    // Whole rounds with somebody who keeps pressing jump, and nobody ever jumps three times without landing.
    let most = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = new Sim(seed, [0]); const n = Array(12).fill(0);
      for (let i = 0; i < 9000 && s.s.phase !== 'over'; i++) {
        s.step({ 0: { ...idle(), jump: i % 14 < 5, trick: i % 90 === 0, hit: i % 40 < 3, x: Math.floor(i / 70) % 3 - 1 } });
        for (const e of s.events) { if (['land', 'back', 'ko'].includes(e.e)) n[e.id] = 0; else if (e.e === 'jump') most = Math.max(most, ++n[e.id]); }
      }
    }
    check('never more than two jumps without landing', most === 2, String(most));
  }
  {
    const { sim, a, events } = { ...duel('badger', 400), events: [] };
    press(sim, { hit: true }, 2); events.push(...press(sim, {}, 17)); press(sim, { hit: true }, 1); events.push(...press(sim, {}, 14));
    check('a blow pressed a little early still comes', events.filter((e) => e.e === 'swing').length === 2 || a.act.do === 'swing');
  }
  for (const hero of HEROES) {
    // Off either side and below the floor's top, with the second jump gone.
    const back = [[170, 960], [1750, 960], [110, 820]].map(([x, y]) => {
      const { sim, a } = duel(hero, 80); sim.s.fighters[6].x = 960;
      Object.assign(a, { x, y, on: -1, jumps: 2, vy: 100 });
      const to = x < 960 ? 1 : -1;
      press(sim, { x: to, y: 1, trick: true }, 2);
      for (let i = 0; i < 90 && a.on < 0 && !a.out; i++) press(sim, { x: to });
      return a.on >= 0;
    });
    check(`${hero} gets back (${STATS[hero].rescue})`, back.every(Boolean), back.every(Boolean) ? '' : back.join(' '));
  }
  const trick = (hero, gap = 90, secs = 1.2, before) => { const d = duel(hero, gap); before?.(d); d.events = press(d.sim, { trick: true }, 2); d.mid = d.b.x; d.events.push(...press(d.sim, {}, Math.round(secs * HZ))); return d; };
  const hits = {
    badger: () => trick('badger').b.pct >= 14,
    kangaroo: () => { const d = trick('kangaroo', 200, 2); return d.b.pct >= 4 && d.sim.s.things.some((t) => t.kind === 'copy'); },
    bat: () => { const d = trick('bat', 200, 0.4); return d.b.pct > 0 && d.b.x > 1150; },
    shark: () => { const d = trick('shark', 250, 0.7); return d.b.pct > 0 && d.a.x > 1050; },
    rabbit: () => { const d = trick('rabbit', 90, 0.2, ({ sim, a }) => { press(sim, {}, 140); a.x = 1000; a.pct = 60; sim.s.fighters[6].x = 1080; }); return d.b.pct > 0 && d.a.pct < 20 && Math.abs(d.a.x - 900) < 5; },
    elephant: () => { const d = duel('elephant', 300); press(d.sim, { trick: true }, 30); const pulled = d.b.x < 1080; press(d.sim, {}, 40); return pulled && d.b.pct > 0; },
    croc: () => { const d = duel('croc', 170, 'badger'); press(d.sim, {}, 2, { guard: true }); press(d.sim, { trick: true }, 60, { guard: true }); return d.b.pct > 0; },
    gorilla: () => { const left = trick('gorilla', -150, 0.6); const right = trick('gorilla', 150, 0.6); return left.b.pct > 0 && right.b.pct > 0 && left.b.x < 750; },
    frog: () => { const d = trick('frog', 300, 1.6); return d.events.filter((e) => e.e === 'hit').length >= 2 && d.a.act.do === 'free'; },
    pig: () => { const d = trick('pig', 250, 1.6); return d.b.pct > 0 && d.a.coins > 0 && !d.sim.s.things.length; },
    armadillo: () => { const d = trick('armadillo', 330, 1.4); return d.sim.s.things.some((t) => t.kind === 'puddle') && d.b.slow > 0 && d.b.pct > 0; },
    lion: () => { const d = trick('lion', 300, 0.45); return d.b.pin > 0 && d.b.pct > 0; },
  };
  for (const hero of HEROES) check(`${hero}'s own trick`, hits[hero]());
  {
    const { sim } = duel('badger'); sim.s.lives = [5, 5]; sim.s.left = 2;
    press(sim, {}, 3);
    check('a tie at the end goes on', sim.s.phase === 'extra');
    sim.s.fighters[6].y = 2000; press(sim, {}, 1);
    check('until somebody is out', sim.s.phase === 'over' && sim.s.winner === 0);
    const last = duel('badger'); last.sim.s.lives = [1, 9]; last.a.y = 2000; press(last.sim, {}, 1);
    check('no lives left is lost', last.sim.s.phase === 'over' && last.sim.s.winner === 1);
  }
  {
    const run = (sim, n) => { for (let i = 0; i < n; i++) sim.step(); return JSON.stringify(sim.s); };
    const a = new Sim(11); run(a, 1500);
    const b = Sim.from(JSON.parse(JSON.stringify(a.s)));
    check('a saved round goes on exactly alike', run(a, 2500) === run(b, 2500));
    let wrong = '';
    for (let seed = 0; seed < 12; seed++) { const s = new Sim(seed * 91); for (let i = 0; i < 20000 && s.s.phase !== 'over'; i++) { s.step(); for (const f of s.s.fighters) if (![f.x, f.y, f.vx, f.vy, f.pct].every(Number.isFinite) || (!f.out && f.act.do === 'held' && f.act.t > 60)) wrong = `${seed} ${f.hero}`; } if (s.s.phase !== 'over') wrong = `${seed} never ends`; }
    check('twelve whole rounds of bots end well', !wrong, wrong);
  }
}

if (part('keys')) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(pathToFileURL('dist/brawl/index.html').href);
  await page.waitForSelector('#heroes button');
  check('twelve to choose from', (await page.locator('#heroes button').count()) === HEROES.length);
  check('all fits without scrolling', await page.evaluate(() => { const t = document.getElementById('title'); return t.scrollHeight <= t.clientHeight && t.scrollWidth <= t.clientWidth; }));
  await page.click('#heroes [data-value=frog]');
  await page.click('#start');
  // Alone on the page, and the wait is over.
  await page.evaluate(() => { const s = brawl.sim.s; s.phase = 'play'; s.left = 9999; for (const f of s.fighters) { f.human = true; if (f.id) f.out = 1e9; } Object.assign(s.fighters[0], { x: 500, y: 850, on: 0 }); });
  const me = (k) => page.evaluate((key) => brawl.sim.s.fighters[0][key], k);
  check('the chosen one plays', (await me('hero')) === 'frog');
  await page.keyboard.down('d'); await page.waitForTimeout(400); await page.keyboard.up('d');
  check('D walks right', (await me('x')) > 540, String(Math.round(await me('x'))));
  await page.waitForTimeout(200);
  await page.keyboard.press('Space'); await page.waitForFunction(() => brawl.sim.s.fighters[0].y < 800, null, { timeout: 3000 }).then(() => check('space jumps', true), () => check('space jumps', false));
  await page.waitForFunction(() => brawl.sim.s.fighters[0].on >= 0);
  await page.keyboard.down('j'); await page.waitForTimeout(300);
  check('J held charges', (await me('act')).do === 'charge');
  await page.keyboard.up('j'); await page.waitForFunction(() => brawl.sim.s.fighters[0].act.do === 'swing', null, { timeout: 2000 }).then(() => check('and strikes when let go', true), () => check('and strikes when let go', false));
  await page.waitForTimeout(500);
  await page.keyboard.down('l'); await page.waitForTimeout(150); check('L raises the shield', (await me('act')).do === 'guard'); await page.keyboard.up('l');
  await page.keyboard.press('Escape');
  const tick = await page.evaluate(() => brawl.sim.s.tick); await page.waitForTimeout(200);
  check('Esc stops the clock', tick === (await page.evaluate(() => brawl.sim.s.tick)) && (await page.locator('#pause').isVisible()));
  await page.keyboard.press('Escape');
  await page.evaluate(() => { const s = brawl.sim.s; s.lives = [3, 1]; Object.assign(s.fighters[6], { out: 0, y: 2000 }); });
  await page.waitForSelector('#done:not([hidden])', { timeout: 8000 });
  { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'brawl' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
  check('the end says who won', (await page.textContent('#result')) === '蓝队赢了' && (await page.locator('#table tr').count()) === 14);
  await page.click('#again');
  check('again starts anew', await page.evaluate(() => brawl.mode === 'play' && brawl.sim.s.phase === 'count'));
  check('no errors', !errors.length, errors.join(' | '));
  await browser.close();
}
/** One phone from the start to the end, with real touches of several fingers. */
async function phone(browser, device, name) {
  const context = await browser.newContext({ ...devices[device] });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(pathToFileURL('dist/brawl/index.html').href);
  await page.waitForSelector('#heroes button');
  const ok = (what, good, extra) => check(`${name}: ${what}`, good, extra);
  const inside = (sel) => page.evaluate((q) => [...document.querySelectorAll(q)].every((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), sel);
  ok('start and all heroes on one screen', (await inside('#start')) && (await inside('#heroes button')) && (await page.evaluate(() => document.getElementById('title').scrollWidth <= innerWidth)));
  await page.tap('#heroes [data-value=shark]');
  await page.tap('#start');
  await page.evaluate(() => { const s = brawl.sim.s; s.phase = 'play'; s.left = 9999; for (const f of s.fighters) { f.human = true; if (f.id) f.out = 1e9; } Object.assign(s.fighters[0], { x: 700, y: 850, on: 0 }); });
  ok('all buttons in reach, none on another', (await inside('#pad [data-b]')) && await page.evaluate(() => { const r = [...document.querySelectorAll('#pad [data-b]')].map((e) => e.getBoundingClientRect()); return r.every((a, i) => r.every((b, j) => i === j || Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2) > (a.width + b.width) / 2)); }));
  const cdp = await context.newCDPSession(page);
  const fingers = {};
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: Object.entries(fingers).map(([id, [x, y]]) => ({ id: +id, x, y })) });
  const put = (id, x, y) => { const had = fingers[id]; fingers[id] = [x, y]; return send(had ? 'touchMove' : 'touchStart'); };
  // An end names the fingers that are let go.
  const lift = (id) => { const [x, y] = fingers[id]; delete fingers[id]; return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ id, x, y }] }); };
  const at = async (b) => { const r = await page.locator(`#b-${b}`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const when = (what, f) => page.waitForFunction(f, null, { timeout: 4000 }).then(() => ok(what, true), async () => ok(what, false, JSON.stringify(await page.evaluate(() => { const { x, y, on, jumps, act } = brawl.sim.s.fighters[0]; return { x, y, on, jumps, act }; }))));
  const { width, height } = page.viewportSize();
  const [sx, sy] = [width * 0.2, height - 90];
  await put(1, sx, sy); await put(1, sx + 40, sy);
  await when('the stick walks', () => brawl.sim.s.fighters[0].x > 760);
  await put(2, ...(await at('hit')));
  await when('and the other thumb charges meanwhile', () => { const f = brawl.sim.s.fighters[0]; return f.act.do === 'charge' && f.act.t > 10; });
  await lift(2);
  await when('letting go strikes', () => brawl.sim.s.fighters[0].act.do === 'swing');
  await when('and it ends', () => brawl.sim.s.fighters[0].act.do === 'free');
  await put(1, sx + 4, sy - 44); await put(2, ...(await at('hit')));
  await when('stick up strikes upwards', () => brawl.sim.s.fighters[0].act.swing === 'up');
  await lift(2); await lift(1);
  await page.waitForFunction(() => brawl.sim.s.fighters[0].act.do === 'free');
  await put(3, ...(await at('guard')));
  await when('the shield goes up', () => brawl.sim.s.fighters[0].act.do === 'guard');
  await lift(3);
  await page.evaluate(() => Object.assign(brawl.sim.s.fighters[0], { x: 900, y: 300, on: -1, jumps: 2, vx: 0, vy: 0, act: { do: 'free' }, rescued: false }));
  await put(5, ...(await at('jump'))); await page.waitForTimeout(150); await lift(5);
  ok('over the page a third press does nothing', !(await page.evaluate(() => brawl.sim.s.fighters[0].rescued)));
  await page.evaluate(() => Object.assign(brawl.sim.s.fighters[0], { x: 150, y: 700, on: -1, jumps: 2, vx: 0, vy: 0, act: { do: 'free' }, rescued: false }));
  await page.waitForFunction(() => document.getElementById('b-jump').textContent === '回场').catch(() => {});
  await put(1, sx, sy); await put(1, sx + 44, sy); await put(4, ...(await at('jump')));
  await when('the third jump is the way back', () => brawl.sim.s.fighters[0].rescued || brawl.sim.s.fighters[0].on === 0);
  await lift(4);
  await when('and it gets there', () => brawl.sim.s.fighters[0].on === 0);
  await lift(1);
  const [w, h] = [height, width];
  await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(200);
  ok('turned round everything still fits', (await inside('#pad [data-b]')) && await page.evaluate(() => { const c = document.getElementById('stage'); return Math.abs(c.width / c.height - innerWidth / innerHeight) < 0.02; }));
  await page.setViewportSize({ width, height });
  await page.tap('#hold');
  ok('the pause button', await page.locator('#pause').isVisible());
  await page.tap('#on');
  await page.evaluate(() => { const s = brawl.sim.s; s.lives = [3, 1]; Object.assign(s.fighters[6], { out: 0, y: 2000 }); });
  await page.waitForSelector('#done:not([hidden])');
  await page.locator('#again').scrollIntoViewIfNeeded();
  await page.tap('#again');
  ok('the end and again', await page.evaluate(() => brawl.mode === 'play' && brawl.sim.s.phase === 'count'));
  ok('no errors', !errors.length, errors.join(' | '));
  await context.close();
}
if (part('touch')) {
  const browser = await chromium.launch();
  await Promise.all([phone(browser, 'iPhone 13', 'upright'), phone(browser, 'iPhone 13 landscape', 'lying'), phone(browser, 'iPhone SE', 'small'), phone(browser, 'Pixel 7 landscape', 'android')]);
  await browser.close();
}
/** One language as the website shows it, with a link back to the list, at several sizes. */
async function language(browser, lang) {
  const file = `dist/brawl/test-${lang}.html`;
  writeFileSync(file, readFileSync('dist/brawl/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
  const sizes = { wide: [1280, 720], low: [1024, 600], upright: [390, 664], small: [320, 568], lying: [750, 342], short: [568, 320] };
  for (const [name, [width, height]] of Object.entries(sizes)) {
    const touch = !['wide', 'low'].includes(name);
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(file).href);
    await page.waitForSelector('#heroes button');
    const wrong = [];
    // Everything that can be seen of a screen: nothing cut off at the sides, no word wider than its box, nothing on the link.
    const look = async (where, sel, all) => wrong.push(...(await page.evaluate(([q, everything]) => {
      const seen = [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length);
      const box = (e) => e.getBoundingClientRect();
      const bad = seen.filter((e) => box(e).left < -0.5 || box(e).right > innerWidth + 0.5 || (everything && (box(e).top < 0 || box(e).bottom > innerHeight + 0.5)) || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => `${e.id || e.className || e.tagName}: ${e.textContent.slice(0, 30)}`);
      const link = seen.find((e) => e.matches('#title>.hall'));
      if (link) for (const e of seen) if (e !== link && !e.contains(link) && !link.contains(e)) { const range = document.createRange(); range.selectNodeContents(e); const [a, b] = [box(link), range.getBoundingClientRect()]; if (b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) bad.push(`link on ${e.id || e.tagName}`); }
      return bad;
    }, [sel, all])).map((b) => `${where} ${b}`));
    await look('title', '#title>.hall, #title h1, #heroes button, #start, #levels button', true);
    await look('title', '#title *', false);
    let tall = 0;
    for (const h of HEROES) { await page.evaluate((id) => document.querySelector(`#heroes [data-value=${id}]`).click(), h); tall = Math.max(tall, await page.evaluate(() => { const t = document.getElementById('title'); return t.scrollHeight - t.clientHeight; })); }
    if (tall > 0 && name !== 'small') wrong.push(`title scrolls by ${tall}`);
    const shot = (what) => page.screenshot({ path: `dist/out/brawl-${lang}-${name}-${what}.jpg`, type: 'jpeg', quality: 80 });
    await shot('title');
    for (const h of HEROES) {
      await page.evaluate((id) => { document.querySelector(`#heroes [data-value=${id}]`).click(); document.getElementById('start').click(); }, h);
      if (touch) { await page.waitForFunction(() => document.getElementById('b-jump').textContent); await look(h, '#pad [data-b]', true); }
      await page.evaluate((touch) => (touch ? document.getElementById('hold').click() : document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }))), touch);
      if (h === 'badger') { await look('pause', '#pause *', false); await shot('pause'); }
      await page.click('#leave');
    }
    await page.evaluate(() => { document.getElementById('start').click(); const s = brawl.sim.s; s.phase = 'play'; s.fighters.forEach((f, i) => { f.pct = i * 13; }); Object.assign(s.fighters[7], { y: 2000 }); });
    await page.waitForTimeout(350);
    await look('play', '#help, #score-top', true);
    await shot('play');
    await page.evaluate(() => { const s = brawl.sim.s; s.lives = [3, 1]; Object.assign(s.fighters[6], { out: 0, y: 2000 }); });
    await page.waitForSelector('#done:not([hidden])');
    await look('done', '#done *', false);
    await shot('done');
    if ((await page.locator('a.hall:not([hidden])').count()) !== 3 || !(await page.locator('#done .hall').getAttribute('href')).endsWith('games.html')) wrong.push('no way back to the list');
    if (lang !== 'zh-CN' && /[\u3000-\u9fff]/.test(await page.evaluate(() => { const c = document.body.cloneNode(true); for (const e of c.querySelectorAll('script')) e.remove(); return c.textContent; }))) wrong.push('Chinese left over');
    check(`${lang} ${name}`, !wrong.length && !errors.length, [...new Set([...wrong, ...errors])].slice(0, 8).join(' | '));
    await context.close();
  }
}
if (part('words')) {
  const browser = await chromium.launch();
  await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt-BR'].map((lang) => language(browser, lang)));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
