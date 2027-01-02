// The slot machines: the rules, the chances and the computer players on their own, then the page with a mouse, keys, a gamepad and fingers.
// Needs `bun build.mjs --slots` first. `rules`, `page`, `coins`, `keys`, `pad`, `touch` or `words` runs one part.
import { pick, rules, shut, to } from '../../test/menu-way.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/slots/src/rules'; export * from './games/slots/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, HOUSE, COST, STRIPS, SIZE, PAY, hits, times, refreshed, chance, advice, returns, decide, SKILLS } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const idle = { pins: 0, force: false };

if (part('rules')) {
  check('every reel is whole', STRIPS.every((s) => s.length === SIZE && [...'WLFGCPDR'].every((x) => s.includes(x))));
  check('nobody can run out', COST <= HOUSE.stack, `${COST}`);
  check('a win is never less than the bet', Math.min(...Object.values(PAY)) >= 1);
  // Two lions pinned in the middle, as in the first sketch.
  const lions = [11, 12, 2];
  check('two lions are no win', !hits(lions).length);
  const c = chance(lions, 3);
  check('a third one or a badger comes in 2 of 24, and a refresh is no help', Math.abs(c.some - 2 / 24) < 1e-9 && c.most === 12, JSON.stringify(c));
  const third = [...STRIPS[2]].indexOf('L') - 1; check('three lions pay 12', hits([11, 12, third]).some((h) => h.sym === 'L' && h.line === 1 && h.times === 12));
  const wild = [...STRIPS[2]].indexOf('W') - 1; check('a badger stands in for it', hits([11, 12, wild]).some((h) => h.sym === 'L'));
  const R = STRIPS.map((s) => s.indexOf('R')); check('refresh counts in any row', refreshed(R) && refreshed([R[0] - 1, R[1] - 2, R[2]]) && !refreshed([R[0] + 1, R[1], R[2]]) );
  // Count by hand what the table says.
  let n = 0, sum = 0; for (let a = 0; a < 24; a++) for (let b = 0; b < 24; b++) { const s = [a, 12, b]; if (times(s) || refreshed(s)) n++; sum += times(s); }
  check('the chances are counted right', Math.abs(chance([0, 12, 0], 2).some - n / 576) < 1e-9);
  const g = Game.start(5), four = () => Array(4).fill(idle);
  check('nothing to pin at first', !g.may(0, { pins: 1, force: false }) && !times(g.s.seats[0].stops));
  while (!g.s.seats[0].can) g.pull(four());
  const before = g.s.seats[0].stops, cash = g.s.seats[0].cash;
  check('all three may not be pinned', !g.may(0, { pins: 7, force: false }));
  const [r] = g.pull([{ pins: 5, force: true }, idle, idle, idle]);
  check('pinned reels stay', r.stops[0] === before[0] && r.stops[2] === before[2]);
  check('a forced one costs and pays five times', r.bet === 10 && g.s.seats[0].cash === cash - 10 + r.all && g.s.seats[0].forces === 7);
  check('not twice running', !g.may(0, { pins: 1, force: false }));
  let threw = false; try { g.pull([{ pins: 1, force: false }, idle, idle, idle]); } catch { threw = true; } check('and it cannot be done', threw);
  // The same choices bring the same, also after coming back.
  const copy = new Game(JSON.parse(JSON.stringify(g.s))); check('coming back changes nothing', JSON.stringify(copy.pull(four())) === JSON.stringify(g.pull(four())));
  // Frees.
  let free; for (let s = 1; !free; s++) { const x = Game.start(s); while (!x.over && !free) { const at = x.s.seats[0].cash, y = x.pull(four())[0]; if (y.free.length) free = { y, at, now: x.s.seats[0] }; } }
  check('free pulls: five, double, for nothing', free.y.free.length === 5 && free.y.free.every((f) => f.won === times(f.stops) * 4) && free.now.cash === free.at - 2 + free.y.all && !free.now.can);
  for (const [i, k] of SKILLS.entries()) { let bad = 0, fair = true; for (let s = 1; s <= 200; s++) { const x = Game.start(s); while (!x.over) { const m = x.s.seats.map((q, p) => decide(q, k, s, p, x.s.pull)); if (!m.every((a, p) => x.may(p, a))) { bad++; break; } x.pull(m); } if (x.s.seats.some((q) => q.forces)) fair = false; } check(`level ${i} keeps to the rules and uses every forced one`, !bad && fair); }
  const b = returns(); check('what comes back is as the page says', b.plain > 0.7 && b.plain < 0.76 && b.best > 0.92 && b.best < 0.96, JSON.stringify(b));
  check('advice is worth it', chance(lions, advice(lions)).mean >= c.mean);
}

if (['page', 'coins', 'keys', 'pad', 'touch', 'words'].some(part)) {
  const { chromium, devices } = await import('../../shared/tools/browser.mjs');
  const browser = await chromium.launch();
  const url = pathToFileURL('dist/slots/index.html').href;
  const open = async (opts, address = url) => { const page = await (await browser.newContext({ locale: 'zh-CN', ...opts })).newPage(); page.wrong = []; page.on('pageerror', (e) => page.wrong.push(e.message)); await page.goto(address); await page.waitForSelector('#start', { state: 'visible' }); return page; };
  const now = (page) => page.evaluate(() => { const g = slots.game; return g && { pull: g.s.pull, can: g.s.seats[0].can, forces: g.s.seats[0].forces, cash: g.s.seats[0].cash, shown: slots.machines[0].cash, busy: slots.machines[0].busy, pins: slots.pins, paused: slots.paused }; });
  /** On to a pull after which reels can be pinned. */
  const miss = (page) => page.evaluate(() => { for (let i = 0; i < 30; i++) { slots.pull(); slots.hurry(); if (slots.game.s.seats[0].can) return; } });
  const calm = (page) => page.waitForFunction(() => !slots.machines[0].busy, null, { timeout: 20000 });

  if (part('page')) {
    const page = await open({ viewport: { width: 1280, height: 800 } });
    await page.click('#heroes button:nth-child(3)'); await page.click('#start');
    check('a match begins', (await page.evaluate(() => document.body.classList.contains('playing'))) && (await now(page)).cash === 150);
    await page.click('#b-pull'); let s = await now(page);
    check('the reels turn, and the end is not given away', s.busy && s.shown === 148 && s.pull === 1);
    await page.waitForTimeout(150); await page.screenshot({ path: 'dist/out/slots-turning.png' });
    await calm(page); s = await now(page); check('then it is shown', s.shown === s.cash);
    await miss(page); await page.click('#tabs button:nth-child(1)'); await page.click('#tabs button:nth-child(2)'); s = await now(page);
    check('two reels pinned, the third cannot be', s.pins === 3 && (await page.isDisabled('#tabs button:nth-child(3)')));
    const here = await page.evaluate(() => slots.machines[0].reels.map((e) => e.style.backgroundPositionY));
    await page.click('#b-force'); await page.waitForTimeout(200);
    const there = await page.evaluate(() => slots.machines[0].reels.map((e) => e.style.backgroundPositionY));
    check('only the third turns', here[0] === there[0] && here[1] === there[1] && here[2] !== there[2] && (await now(page)).forces === 7);
    await page.click('#b-pull'); await page.waitForTimeout(50); check('pressing again stops them', (await now(page)).pull === s.pull + 1);
    await calm(page); await miss(page);
    const r = await page.locator('#reels').boundingBox(), l = await page.locator('#thumb').boundingBox();
    await page.mouse.click(r.x + 20, r.y + 40); check('a click on a reel pins it', (await now(page)).pins === 1);
    s = await now(page); await page.mouse.move(l.x + 10, l.y + 20); await page.mouse.down(); await page.mouse.move(l.x + 10, l.y + 90, { steps: 5 }); await page.mouse.up();
    check('the lever pulls', (await now(page)).pull === s.pull + 1);
    await page.evaluate(() => slots.hurry());
    // Free pulls, seen to the end.
    const seed = await page.evaluate(() => { for (let s = 1; ; s++) { const g = slots.Game.start(s); const x = g.pull(Array(4).fill({ pins: 0, force: false }))[0]; if (x.free.length && x.all) return s; } });
    await page.evaluate((s) => { slots.begin(s); slots.pull(); }, seed);
    await page.waitForFunction(() => /1 \/ 5|2 \/ 5/.test(document.getElementById('say').textContent), null, { timeout: 9000 }); await page.screenshot({ path: 'dist/out/slots-free.png' });
    await calm(page); s = await now(page); check('free pulls add up to what was won', s.shown === s.cash && s.cash > 148, `${s.shown} ${s.cash}`);
    // Grant 2026-12-30: nothing may look coarser than the animals. Every picture has details of a single dot, and none is off the grid.
    const dots = await page.evaluate(async () => {
      const i = new Image(); i.src = /url\("(.*)"\)/.exec(getComputedStyle(slots.machines[0].reels[0]).backgroundImage)[1]; await i.decode();
      const c = document.createElement('canvas'), k = c.getContext('2d'), size = i.width, one = size / 72; c.width = size; c.height = i.height; k.drawImage(i, 0, 0);
      const d = new Uint32Array(k.getImageData(0, 0, size, i.height).data.buffer), bad = [];
      for (let p = 0; p < 24; p++) { let single = 0, off = 0; for (let y = p * size; y < (p + 1) * size; y += one) for (let x = 1, n = 1; x < size; x++) { if (d[y * size + x] === d[y * size + x - 1]) n++; else { if (n === one) single++; if (n % one) off++; n = 1; } } if (single < 40 || off) bad.push(`${p}: ${single} ${off}`); }
      return bad;
    });
    check('all pictures are equally fine', !dots.length, dots.join('; '));
    const back = () => page.evaluate(() => [document.documentElement.dataset.scene, getComputedStyle(document.body).backgroundColor].join());
    await page.click('#pause'); const seen = [await back()]; for (let i = 2; i < 6; i++) { await pick(page, `#scenes button:nth-child(${i})`); seen.push(await back()); }
    check('five backgrounds, the calm one first', new Set(seen).size === 5 && seen[0].startsWith('slate'), seen.join(' '));
    // Words that stand on the background itself have to be read on every one that is not the old orange.
    const read = await page.evaluate(() => { const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }; const root = document.documentElement, was = root.dataset.scene, low = []; for (const s of ['slate', 'pine', 'sand', 'night']) { root.dataset.scene = s; const b = lum(getComputedStyle(document.body).backgroundColor); for (const id of ['note', 'bar']) { const t = lum(getComputedStyle(document.getElementById(id)).color), c = (Math.max(t, b) + 0.05) / (Math.min(t, b) + 0.05); if (c < 4.5) low.push(`${s} ${id} ${c.toFixed(1)}`); } } root.dataset.scene = was; return low; });
    check('and words can be read on them', !read.length, read.join('; '));
    await page.click('#scenes button:nth-child(2)'); await shut(page); await page.click('#back');
    await page.click('#b-odds'); check('the odds', (await page.locator('#odds tr').count()) === 9 && /73/.test(await page.textContent('#list'))); await shut(page);
    await page.click('#pause'); await pick(page, '#helps [aria-pressed=false]'); await shut(page); await page.click('#back'); check('no chances when switched off', !(await page.locator('#say b').count()));
    await page.reload(); await page.waitForSelector('#resume', { state: 'visible' }); await page.click('#resume'); check('the background is remembered', (await back()).startsWith('pine')); check('goes on after a reload', (await now(page)).cash === s.cash && (await now(page)).pull === 1);
    await page.evaluate(() => { while (slots.game.s.pull < 39) { slots.pull(); slots.hurry(); } }); await page.click('#b-pull');
    await page.waitForSelector('#done', { state: 'visible', timeout: 30000 }); check('forty pulls and the result', (await page.locator('.end').count()) === 4 && !(await page.evaluate(() => document.body.classList.contains('playing'))));
    { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'slots' && ['won', 'lost', 'draw'].includes(r.r) && !!r.n?.length, JSON.stringify(r)); }
    await page.screenshot({ path: 'dist/out/slots-done.png' });
    await page.reload(); await page.waitForSelector('#start', { state: 'visible' }); check('nothing to go on with then', await page.isHidden('#resume'));
    await page.evaluate(() => localStorage.clear()); check('no errors', !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }
  // Byte coins into cookies and back. The purse itself is tested by test/coins.mjs.
  if (part('coins')) {
    const page = await open({ viewport: { width: 1280, height: 800 } }), purse = () => page.evaluate(() => { const p = JSON.parse(localStorage.getItem('byte-purse')); return { n: p.n, c: p.c, seat: p.seats.slots ?? null }; });
    const give = async (n) => { await page.evaluate((n) => localStorage.setItem('byte-purse', JSON.stringify({ n, c: 0, day: '', net: 0, next: 1, seats: {} })), n); await page.reload(); await page.waitForSelector('#start', { state: 'visible' }); };
    const coin = '#table button:nth-child(1)', free = '#table button:nth-child(2)', chosen = (q) => page.getAttribute(q, 'aria-pressed');
    const play = () => page.evaluate(() => { while (!slots.game.over) { slots.pull(); slots.hurry(); } });
    check('coins: 30 are not enough, so it is the practice table', (await page.isDisabled(coin)) && (await chosen(free)) === 'true' && /120/.test(await page.textContent('#purse')));
    await page.click('#start'); await play(); await page.waitForSelector('#done', { state: 'visible' });
    check('coins: practice leaves the purse alone', (await purse()).n === 30 && !(await purse()).seat && /练习桌/.test(await page.textContent('#got')));
    await give(200); check('coins: with 200 they are offered, and it says what is changed', (await chosen(coin)) === 'true' && /150 块现在用字节币换/.test(await page.textContent('#purse')));
    await page.click('#start'); let p = await purse(); check('coins: 150 are changed', p.n === 50 && p.c === 0 && p.seat.put === 150);
    // A pull may win back just what it cost.
    let s; for (let i = 0; i < 4 && (!s || s.cash === 150); i++) { await page.click('#b-pull'); await page.evaluate(() => slots.hurry()); s = await now(page); } check('coins: the purse knows what is left after a pull', (await purse()).seat.left === s.cash && s.cash !== 150, `${(await purse()).seat.left} ${s.cash}`);
    await page.click('#pause'); await page.click('#m-quit'); check('coins: leaving keeps the match', (await page.isVisible('#resume')) && (await purse()).seat.left === s.cash);
    await page.reload(); await page.click('#resume'); check('coins: going on changes nothing twice', (await now(page)).cash === s.cash && (await purse()).n === 50 && (await purse()).seat.id === p.seat.id);
    await play(); s = await now(page); await page.waitForSelector('#done', { state: 'visible' }); await page.screenshot({ path: 'dist/out/slots-coins.png' });
    p = await purse(); check('coins: all that is left comes back', p.n === 50 && p.c === s.cash && !p.seat && (await page.textContent('#got')).includes(s.cash.toLocaleString('zh-CN')), `${JSON.stringify(p)} ${s.cash}`);
    await page.click('#swap'); p = await purse(); check('coins: and is changed into byte coins, once', p.n === 50 + s.cash && p.c === 0 && (await page.isHidden('#swap')));
    // A match left behind, then another.
    await give(150); await page.click('#start'); await page.click('#b-pull'); await page.evaluate(() => slots.hurry()); s = await now(page); await page.click('#pause'); await page.click('#m-quit');
    await pick(page, free); await page.click('#start'); p = await purse(); check('coins: another match gives back what the old one left', p.n === 0 && p.c === s.cash && !p.seat);
    // Changed back elsewhere while this page still shows the old match.
    await give(150); await pick(page, coin); await page.click('#start'); await page.click('#b-pull'); await page.evaluate(() => slots.hurry()); await page.click('#pause'); await page.click('#m-quit');
    await page.evaluate(() => { const v = JSON.parse(localStorage.getItem('byte-purse')); v.c += v.seats.slots.left; v.seats = {}; localStorage.setItem('byte-purse', JSON.stringify(v)); });
    await page.click('#resume'); check('coins: what was given back cannot be played again', (await page.isVisible('#title')) && (await page.isHidden('#resume')));
    // More than a day may bring.
    await page.evaluate(() => { const d = new Date(); localStorage.setItem('byte-purse', JSON.stringify({ n: 0, c: 150, day: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, net: 1000, next: 9, seats: {} })); });
    const seed = await page.evaluate(() => { for (let s = 1; ; s++) { const g = slots.Game.start(s); while (!g.over) g.pull(Array(4).fill({ pins: 0, force: false })); if (g.s.seats[0].cash > 150) return s; } });
    await page.evaluate((s) => slots.begin(s), seed); await play(); await page.waitForSelector('#done', { state: 'visible' }); check('coins: own cookies come first, and beyond the limit it only counts', (await purse()).n === 0 && (await purse()).c === 150 && /上限/.test(await page.textContent('#got')) && !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }
  if (part('keys')) {
    const page = await open({ viewport: { width: 1280, height: 720 } });
    await page.focus('#start'); await page.keyboard.press('Enter'); check('keys: begins', !!(await now(page)));
    await page.keyboard.press('Space'); check('keys: space pulls', (await now(page)).pull === 1); await calm(page);
    await miss(page); await page.keyboard.press('2'); check('keys: 2 pins', (await now(page)).pins === 2);
    let s = await now(page); await page.keyboard.press('r'); await page.waitForTimeout(100); check('keys: a tap on R does nothing', (await now(page)).pull === s.pull);
    await page.keyboard.down('r'); await page.waitForTimeout(800); await page.keyboard.up('r'); check('keys: held, it forces once', (await now(page)).pull === s.pull + 1 && (await now(page)).forces === 7);
    await calm(page); s = await now(page); await page.keyboard.press('ArrowDown'); check('keys: down pulls', (await now(page)).pull === s.pull + 1);
    await page.keyboard.press('t'); check('keys: the odds', await page.isVisible('.mn-rules')); await page.keyboard.press('Escape');
    await page.keyboard.press('Escape'); check('keys: the menu', (await now(page)).paused); await page.keyboard.press('Escape'); check('keys: and back', !(await now(page)).paused && !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }
  if (part('pad')) {
    const page = await open({ viewport: { width: 1280, height: 720 } }), pad = await plug(page); await page.reload(); await page.waitForSelector('#start', { state: 'visible' });
    await pad.press('south'); await pad.press('menu'); check('pad: begins', !!(await now(page)));
    check('pad: its names on the buttons', (await page.locator('#acts kbd').allTextContents()).join() === 'A,Y');
    await pad.press('south'); check('pad: A pulls', (await now(page)).pull === 1); await calm(page); await miss(page);
    await pad.press('right'); await pad.press('west'); check('pad: the second reel', (await now(page)).pins === 2);
    let s = await now(page); await pad.stick(0, 1, true); await page.waitForTimeout(400); await pad.stick(0, 0, true); check('pad: the stick is a lever, once', (await now(page)).pull === s.pull + 1);
    await calm(page); s = await now(page); await pad.hold('north'); await page.waitForTimeout(800); await pad.hold('north', false); check('pad: Y held forces', (await now(page)).forces === s.forces - 1 && (await now(page)).pull === s.pull + 1);
    await pad.press('up'); check('pad: the odds', await page.isVisible('.mn-rules')); await pad.press('east'); check('pad: B shuts them', await page.isHidden('.mn-rules'));
    await pad.press('menu'); check('pad: the menu', (await now(page)).paused); await pad.press('east'); check('pad: and back', !(await now(page)).paused);
    await page.evaluate(() => { while (!slots.game.over) { slots.hurry(); slots.pull(); } slots.hurry(); }); await page.waitForSelector('#done', { state: 'visible' }); await page.waitForTimeout(100); await pad.press('south'); check('pad: again', (await now(page)).pull === 0 && !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }
  if (part('touch')) for (const name of ['iPhone 13', 'iPhone 13 landscape']) {
    const page = await open(devices[name]), cdp = await page.context().newCDPSession(page);
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
    check(`${name}: no words about keys`, !(await page.locator('#title [data-mn-hint]').count()));
    await page.tap('#start'); await page.tap('#b-pull'); check(`${name}: a finger pulls`, (await now(page)).pull === 1); await calm(page); await miss(page);
    await page.tap('#tabs button:nth-child(3)'); check(`${name}: and pins`, (await now(page)).pins === 4);
    const s = await now(page), r = await page.locator('#reels').boundingBox(), x = r.x + r.width / 2;
    await touch('touchStart', [x, r.y + 30]); for (let i = 1; i <= 6; i++) await touch('touchMove', [x, r.y + 30 + i * 15]); await touch('touchEnd');
    check(`${name}: pulls down on the reels`, (await now(page)).pull === s.pull + 1 && (await now(page)).pins === 0);
    await page.evaluate(() => slots.hurry()); await miss(page); const t = await now(page);
    await touch('touchStart', [x, r.y + 90]); await touch('touchMove', [x, r.y + 70]); await touch('touchMove', [x, r.y + 30]); await touch('touchEnd'); check(`${name}: upwards is nothing`, (await now(page)).pull === t.pull && (await now(page)).pins === 0);
    await page.tap('#b-force'); { const f = await now(page); check(`${name}: forces`, f.forces === t.forces - 1, JSON.stringify([t, f])); }
    await page.tap('#pause'); await page.tap('#back'); check(`${name}: the menu`, !(await now(page)).paused && !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }
  // Every language on the website's own page, on every kind of screen: nothing cut off, off the screen, too small or on top of something else.
  const wrong = (page, finger) => page.evaluate((finger) => {
    const bad = [], box = (e) => e.getBoundingClientRect(), name = (e) => `${e.id || (typeof e.className === 'string' && e.className) || e.tagName}(${e.textContent.slice(0, 24)})`;
    const seen = (q) => [...document.querySelectorAll(q)].filter((e) => { const r = box(e); return r.width && r.height; });
    for (const e of seen('#bar>*,#win,#note,#pay,.mm,.riv .who,.riv em,#acts button,#rank')) { const r = box(e); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(`${name(e)} is off the screen`); }
    for (const e of seen('#tabs button,#say,#say *,.who,.who b,#acts button,#acts strong,#note,#pay,#rank,#bar>*')) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) bad.push(`${name(e)} is cut off`);
    for (const q of ['#tabs button', '#acts button']) for (const e of seen(q)) { const r = box(e); for (const c of e.children) { const b = box(c); if (b.width && (b.left < r.left - 1 || b.right > r.right + 1)) bad.push(`${name(c)} leaves its button`); } }
    { const r = box(document.getElementById('say')); for (const c of document.getElementById('say').children) { const b = box(c); if (b.left < r.left || b.right > r.right) bad.push(`${name(c)} leaves the line`); } }
    if (finger) for (const e of seen('#acts button,#tabs button,#pause,#b-odds,#lever')) { const r = box(e); if (r.width < 42 || r.height < 42) bad.push(`${name(e)} is small: ${r.width.toFixed()} by ${r.height.toFixed()}`); }
    const parts = seen('#bar,#win,#note,#pay,.riv,#acts,#rank');
    for (let i = 0; i < parts.length; i++) for (let j = 0; j < i; j++) { const a = box(parts[i]), b = box(parts[j]), w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 2 && h > 2) bad.push(`${name(parts[i])} is on ${name(parts[j])} by ${w.toFixed()} by ${h.toFixed()}`); }
    const u = box(document.getElementById('reels')).height / 3; if (u < 44) bad.push(`the pictures are small: ${u.toFixed()}`);
    return bad;
  }, finger);
  if (part('words')) await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt'].filter((l) => !process.argv[3] || l === process.argv[3]).map(async (lang) => {
    const file = `dist/slots/test-${lang}.html`;
    writeFileSync(file, readFileSync('dist/slots/index.html', 'utf8').replace('<html lang="zh-CN">', `<html lang="${lang}" data-hall="games.html">`));
    for (const [size, opts] of Object.entries({ desk: { viewport: { width: 1280, height: 720 } }, wide: { viewport: { width: 1920, height: 1080 } }, small: { viewport: { width: 1024, height: 640 } }, tablet: { viewport: { width: 768, height: 1024 } }, 'iPhone SE': devices['iPhone SE'], 'iPhone SE landscape': devices['iPhone SE landscape'], 'iPhone 13': devices['iPhone 13'], 'iPhone 13 landscape': devices['iPhone 13 landscape'] })) {
      const page = await open({ ...opts, locale: 'ja-JP' }, pathToFileURL(file).href), finger = !!opts.hasTouch, bad = [];
      const shot = (what) => page.screenshot({ path: `dist/out/slots-${lang}-${size.replaceAll(' ', '')}-${what}.png` });
      const look = async (what) => { bad.push(...(await wrong(page, finger)).map((x) => `${what}: ${x}`)); await shot(what); };
      const wide = async (what) => { if (await page.evaluate(() => [...document.querySelectorAll('.mn-panel,.mn-sheet')].filter((e) => e.checkVisibility()).some((e) => e.scrollWidth > e.clientWidth))) bad.push(`${what} is too wide`); await shot(what); };
      if (await page.evaluate(() => document.querySelector('a.hall').getAttribute('href') !== 'games.html' || document.getElementById('lang').checkVisibility() || document.body.innerText.includes('undefined'))) bad.push('not the page of the website');
      await wide('poor'); await page.evaluate(() => { localStorage.setItem('byte-purse', JSON.stringify({ n: 123456, c: 1000, day: '', net: 0, next: 1, seats: {} })); }); await page.reload(); await page.waitForSelector('#start', { state: 'visible' }); await wide('title'); await to(page, '#purse'); await wide('match'); if (await page.evaluate(() => { const b = document.getElementById('start').getBoundingClientRect(); return b.bottom > innerHeight || b.height < 42; })) bad.push('Start is out of sight'); if (await page.evaluate(() => document.getElementById('purse').getBoundingClientRect().bottom > document.querySelector('.mn-deck').getBoundingClientRect().top + 1)) bad.push('Start hides what it costs'); await rules(page); await wide('rules'); await shut(page);
      // The longest names, large sums, and everything that the line below the reels can say.
      await page.evaluate(() => { slots.film(); slots.sit(slots.Game.start(5), ['badger', 'chameleon', 'capybara', 'flamingo'], 1); }); await look('first');
      await miss(page); await page.evaluate(() => { slots.game.s.seats.forEach((s, p) => { s.cash = [12340, 12460, 10380, 9980][p]; slots.machines[p].cash = s.cash; }); slots.frame(0); }); await look('miss');
      await page.click('#tabs button:nth-child(1)'); await page.click('#tabs button:nth-child(2)'); await look('pins');
      const seed = await page.evaluate(() => { for (let s = 1; ; s++) { const g = slots.Game.start(s); const x = g.pull(Array(4).fill({ pins: 0, force: false }))[0]; if (x.free.length && x.all > 100) return s; } });
      await page.evaluate((s) => { slots.sit(slots.Game.start(s), ['badger', 'chameleon', 'capybara', 'flamingo'], 2); slots.pull(); slots.frame(3); }, seed); await look('open');
      await page.evaluate(() => { slots.frame(2); slots.frame(0.01); }); await look('free');
      await page.evaluate(() => { for (let i = 0; i < 60; i++) slots.frame(1); }); await look('sum');
      await page.click('#pause'); await wide('menu'); await page.click('#back');
      await page.evaluate(() => { slots.begin(7); while (!slots.game.over) { slots.pull(); slots.hurry(); } slots.frame(9); }); await wide('done');
      check(`${lang}, ${size}: everything fits`, !bad.length && !page.wrong.length, [...new Set([...bad, ...page.wrong])].slice(0, 6).join('; '));
      await page.context().close();
    }
    rmSync(file);
  }));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
