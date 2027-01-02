// Joining pairs: the rules on their own, then the page with mouse and keys, on an emulated phone and with a gamepad.
// Needs `bun build.mjs --pairs` first. `rules`, `keys`, `look`, `touch`, `pad` or `words` runs one part.
import { pick, rules, settings, shut } from '../../test/menu-way.mjs';
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

let failures = 0;
const only = process.argv[2], part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };

if (part('rules')) {
  const res = await build({ stdin: { contents: ['sim', 'bot', 'data', 'coins', 'icons'].map((f) => `export * from './games/pairs/src/${f}'`).join(';'), resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, Bot, GOOD, LEVELS, HARDS, ICONS, COUNT, PAGE, HZ, MOVES, ROW, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  /** A board from a drawing: letters are pictures, small ones still load, `*` before one pins it, `#` is blocked. */
  const board = (text, move = 'none', hard = 'normal') => {
    const rows = text.trim().split('\n').map((r) => r.trim().split(/\s+/)), w = rows[0].length, h = rows.length, sim = new Sim(1, 1, hard);
    let id = 0;
    const at = rows.flat().map((c) => { if (c === '.' || c === '#') return null; const l = c.replace('*', ''); return { id: ++id, k: l.toUpperCase().charCodeAt(0) - 65, cover: l !== l.toUpperCase(), pin: c.startsWith('*') }; });
    Object.assign(sim.s, { w, h, at, walls: rows.flat().flatMap((c, i) => (c === '#' ? [i] : [])), all: id, left: id });
    Object.defineProperty(sim, 'move', { value: move });
    return sim;
  };
  const show = (sim) => Array.from({ length: sim.s.h }, (_, y) => sim.s.at.slice(y * sim.s.w, (y + 1) * sim.s.w).map((t) => (t ? String.fromCharCode((t.cover ? 97 : 65) + t.k) : '.')).join('')).join(' ');
  const way = (text) => { const sim = board(text), [p, q] = sim.s.at.flatMap((t, i) => (t?.k === 0 ? [i] : [])); return sim.way(p, q)?.map((s) => s.join()).join(' ') ?? null; };
  check('side by side', way('A A') === '0,0 1,0');
  check('straight, over what is free', way('A . . A') === '0,0 3,0' && way('A\n.\nA') === '0,0 0,2');
  check('around one corner', way('A .\nB A') === '0,0 1,0 1,1', way('A .\nB A'));
  check('around two corners', way('A B .\n. . .\nB B A') === '0,0 0,1 2,1 2,2', way('A B .\n. . .\nB B A'));
  check('around the outside', way('A B A') === '0,0 0,-1 2,-1 2,0', way('A B A'));
  check('not around three', way('B B B B\nB A B B\nB B A B\nB B B B') === null && way('A B\nB A') === null);
  check('what is loading is in the way and cannot go', way('B B B\nA b A\nB B B') === null && !board('A a').pair());
  check('what is blocked is in the way, and one can go around it', way('A # A') === '0,0 0,-1 2,-1 2,0' && way('B B B\nA # A\nB B B') === null, way('A # A'));
  {
    // Against a slow search that tries every line with two corners.
    let wrong = 0, looked = 0;
    for (let seed = 1; seed < 40; seed++) {
      const sim = new Sim(seed, 8), { w, h, at } = sim.s;
      for (let i = 0; i < at.length; i++) if ((i * 7 + seed * 13) % 5 < 2) { at[i] = null; if (i % 4 === 1) sim.s.walls.push(i); }
      const free = (x, y) => x < 0 || y < 0 || x >= w || y >= h || (!at[y * w + x] && !sim.s.walls.includes(y * w + x));
      const slow = (p, q) => { const seen = new Set(), todo = [[p % w, Math.floor(p / w), -1, 0]]; while (todo.length) { const [x, y, d, n] = todo.shift(); for (const [i, [dx, dy]] of [[1, 0], [0, 1], [-1, 0], [0, -1]].entries()) { const t = d < 0 || d === i ? n : n + 1, X = x + dx, Y = y + dy, key = [X, Y, i, t].join(); if (t > 2 || X < -1 || Y < -1 || X > w || Y > h || seen.has(key)) continue; seen.add(key); if (Y * w + X === q && X >= 0 && X < w && Y >= 0) return true; if (free(X, Y)) todo.push([X, Y, i, t]); } } return false; };
      const all = at.flatMap((t, i) => (t ? [i] : []));
      for (let i = 0; i < 60; i++) { const p = all[(i * 31) % all.length], q = all[(i * 17 + 5) % all.length]; if (p === q) continue; looked++; const line = sim.way(p, q); if (!!line !== slow(p, q) || (line && (line.length > 4 || line.slice(1).some(([x, y], j) => x !== line[j][0] && y !== line[j][1])))) wrong++; }
    }
    check('finds a line exactly where there is one', !wrong && looked > 1500, `${wrong} of ${looked}`);
  }
  // `Q` and `Q` go, and the rest moves.
  const after = (text, move) => { const sim = board(text, move), ids = sim.s.at.filter((t) => t?.k === 16).map((t) => t.id); sim.step({ pair: ids }); return show(sim); };
  const V = 'A B\nQ Q\nC D\nA B', H = 'A Q B A\nC Q D C';
  for (const [move, text, want] of [['none', V, 'AB .. CD AB'], ['down', V, '.. AB CD AB'], ['up', V, 'AB CD AB ..'], ['left', H, 'ABA. CDC.'], ['right', H, '.ABA .CDC'], ['apartX', 'A Q Q A\nB C C B', 'A..A BCCB'], ['inX', 'A Q Q A\nB C C B', '.AA. BCCB'], ['apartY', 'A B\nQ C\nQ C\nA B', 'AB .C .C AB'], ['inY', 'A B\nQ C\nQ C\nA B', '.B AC AC .B']]) check(`the rest goes: ${move}`, after(text, move) === want, after(text, move));
  check('a pin holds, and what is above rests on it', after('A B\n*C B\nQ Q\nA C', 'down') === 'A. CB .B AC', after('A B\n*C B\nQ Q\nA C', 'down'));
  check('nothing passes what is blocked', after('A B\n# C\nQ Q\nA C', 'down') === 'A. .B .C AC', after('A B\n# C\nQ Q\nA C', 'down'));
  for (const [level, ways] of [[37, 'left right left'], [39, 'inX apartX inY apartY inX'], [19, 'down left up right down']]) { const sim = new Sim(4, level), seen = ways.split(' ').map(() => { const { move } = sim; sim.step({ pair: sim.pair().map((t) => t.id) }); return move; }); check(`level ${level} changes its mind`, seen.join(' ') === ways, seen.join(' ')); }
  check('what is beside a pair comes up', after('Q a\nQ a\nB b', 'none') === '.A .A Bb', after('Q a\nQ a\nB b', 'none'));
  {
    const sim = board('Q Q A B\n. . B A'); sim.step({ pair: [1, 2] });
    check('when nothing goes any more it is dealt anew for free', sim.events.some((e) => e.e === 'shuffled' && e.free) && !!sim.pair() && sim.s.shuffles === 2);
    const shut = board('Q Q a b\n. . b a'); shut.s.at[2].cover = shut.s.at[3].cover = true; shut.step({ pair: [1, 2] }); check('also when all of it is still loading', !!shut.pair());
    const walled = board('Q Q . . .\n# # # # #\n# A # A #\n# # # # #'); walled.step({ pair: [1, 2] }); check('blocked places go when nothing could ever be joined past them, and only then', !!walled.pair() && !walled.s.walls.length && walled.events.some((e) => e.e === 'shuffled'));
    const no = board('A B\nB A\nC C'); no.step({ pair: [1, 4] }); check('two that cannot be joined stay', no.events[0].e === 'wrong' && no.s.left === 6);
    no.step({ pair: [1, 2] }); no.step({ pair: [1, 99] }); no.step({ pair: [1, 1] }); check('and so do others', no.s.left === 6);
  }
  check('there are as many pictures as the levels ask for', COUNT === ICONS && LEVELS.every((l) => l.kinds + 3 <= ICONS && MOVES.includes(l.move)));
  {
    check('there are 60 levels, and blocked places lie in twos away from the rim', LEVELS.length === 60 && LEVELS.length % PAGE === 0 && LEVELS.every((l, i) => { const { walls, at, w, h } = new Sim(i, i + 1).s; return walls.length === l.walls && walls.every((p) => !at[p] && walls.includes(w * h - 1 - p) && p % w && p % w < w - 1 && p > w && p < w * (h - 1)); }));
    let odd = 0, stuck = 0, open = 0, same = true;
    for (let level = 1; level <= LEVELS.length; level++) for (const hard of HARDS) {
      const sim = new Sim(level * 7, level, hard), twin = new Sim(level * 7, level, hard), bot = new Bot(GOOD, 3), by = {};
      same &&= JSON.stringify(sim.s) === JSON.stringify(twin.s);
      for (const t of sim.s.at) if (t) by[t.k] = (by[t.k] ?? 0) + 1;
      if (Object.values(by).some((n) => n % 2)) odd++;
      sim.s.time = sim.s.rest = 1e6;
      while (sim.s.phase === 'play' && sim.s.tick < 60 * 1200) { sim.step(bot.think(sim)); if (sim.s.phase === 'play' && sim.events.length && !sim.pair()) stuck++; }
      if (sim.s.phase !== 'won') open++;
    }
    check('every level can be played to its end on every difficulty', !odd && !stuck && !open, `${odd} ${stuck} ${open}`);
    check('the same seed is the same level', same);
    const a = new Sim(5, 60), p = new Bot(GOOD, 1), q = new Bot(GOOD, 1); for (let i = 0; i < 900; i++) a.step(p.think(a));
    const b = Sim.from(JSON.parse(JSON.stringify(a.s))), c = new Sim(5, 60); for (let i = 0; i < 900; i++) c.step(q.think(c));
    b.step({ shuffle: true }); a.step({ shuffle: true }); check('a kept round goes on the same', JSON.stringify(a.s) === JSON.stringify(b.s) && a.s.shuffles === 1);
  }
  {
    const sim = board('A A B B C C D D'), go = () => { const p = sim.pair(); sim.step({ pair: p.map((t) => t.id) }); };
    sim.s.time = 6000; sim.s.rest = 1000; go(); go(); const before = sim.s.rest; go();
    check('three in a row give a second', sim.s.row === ROW.from && sim.s.rest === before + HZ - 1); for (let i = 0; i < ROW.secs * HZ + 2; i++) sim.step(); go();
    check('a row ends after a while, and the round is won', sim.s.row === 1 && sim.s.best === 3 && sim.s.phase === 'won' && made(sim.s) === 18 && prize(sim.s) === 16, `${sim.s.row} ${made(sim.s)} ${prize(sim.s)}`);
    const late = new Sim(3, 1); while (late.s.phase === 'play' && late.s.tick < 1e5) late.step(); check('and lost when the time is up', late.s.phase === 'lost' && late.s.tick === late.s.time && prize(late.s) === 0);
    const help = new Sim(3, 1); let hints = 0; for (let i = 0; i < 6; i++) { help.step({ hint: true }); hints += help.events.filter((e) => e.e === 'hint').length; } check('there are three hints', hints === 3 && help.s.hints === 0);
  }
}

const URL0 = pathToFileURL(resolve('dist/pairs/index.html')).href;
const browser = only === 'rules' ? null : await chromium.launch();
const open = async (opts, url = URL0, kind) => {
  const page = await (await browser.newContext(opts)).newPage(), errors = [], pad = kind ? await plug(page, kind) : null;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForSelector('#title:not([hidden])');
  return { page, errors, pad };
};
/** Where a pair is in the window that can go now. */
const ends = (page) => page.evaluate(() => pairs.sim.pair().map((t) => { const p = pairs.sim.find(t.id), { w } = pairs.sim.s; return pairs.view.spot(p % w, Math.floor(p / w)); }));
const left = (page) => page.evaluate(() => pairs.sim.s.left), picked = (page) => page.evaluate(() => pairs.view.picked);
/** Leaves one pair, side by side in the first corner. */
const last = (page) => page.evaluate(() => { const { s } = pairs.sim, [a, b] = pairs.sim.pair(); s.at.fill(null); s.at[0] = a; s.at[1] = b; s.left = 2; pairs.view.reset(pairs.sim); });
const over = (page) => page.waitForSelector('#done:not([hidden])', { timeout: 5000 });
/** Goes to a tile with the arrows or the cross, as somebody would who sees it. */
const walk = async (page, id, press) => { for (let i = 0; i < 40; i++) { const d = await page.evaluate((id) => { const v = pairs.view, { w } = pairs.sim.s, at = v.cursor, p = pairs.sim.find(id); if (at === null) return 'down'; if (at === p) return ''; const [x, y] = v.spot(at % w, Math.floor(at / w)), [X, Y] = v.spot(p % w, Math.floor(p / w)); return Math.abs(Y - y) > 1 ? (Y > y ? 'down' : 'up') : X > x ? 'right' : 'left'; }, id); if (!d) return true; await press(d); } return false; };
const pair = (page) => page.evaluate(() => pairs.sim.pair().map((t) => t.id));

if (part('keys')) {
  const { page, errors } = await open({ viewport: { width: 1100, height: 700 } });
  check('only the first level is open', await page.locator('#levels button:enabled').count() === 1);
  await page.click('#after'); const far5 = await page.locator('#levels button:visible').allInnerTexts(); await page.click('#before'); check('the other levels are a page further', far5[0] === '13' && far5.length === 12 && await page.locator('#levels button:visible').first().innerText().then((t) => t.startsWith('1')));
  await page.click('#start'); await page.waitForTimeout(700);
  const n = await left(page), [a, b] = await ends(page);
  await page.mouse.click(...a); check('a click picks one', (await picked(page)) !== null);
  await page.mouse.click(...a); check('and lets go of it', (await picked(page)) === null);
  await page.mouse.click(...a); await page.mouse.click(...b); await page.waitForTimeout(80); check('two clicks close a pair', (await left(page)) === n - 2 && (await picked(page)) === null);
  const far = await page.evaluate(() => { const { sim, view } = pairs, { w, at } = sim.s; for (let p = 0; p < at.length; p++) for (let q = p + 1; q < at.length; q++) if (at[p] && at[q] && at[p].k === at[q].k && !sim.way(p, q)) return [p, q].map((o) => view.spot(o % w, Math.floor(o / w))); return null; });
  if (far) { await page.mouse.click(...far[0]); await page.mouse.click(...far[1]); await page.waitForTimeout(60); check('two that match but cannot be joined: it says why', (await left(page)) === n - 2 && /拐弯/.test(await page.locator('#say').innerText())); await page.keyboard.press('Backspace'); await page.waitForTimeout(60); check('Backspace lets go', (await picked(page)) === null); }
  const press = (d) => page.keyboard.press({ up: 'ArrowUp', down: 'KeyS', left: 'ArrowLeft', right: 'KeyD' }[d], { delay: 40 });
  { const [p, q] = await pair(page), was = await left(page), one = await walk(page, p, press); await page.keyboard.press('Enter', { delay: 40 }); const two = await walk(page, q, press); await page.keyboard.press('Space', { delay: 40 }); await page.waitForTimeout(80); check('arrows, letters, Enter and Space close a pair', one && two && (await left(page)) === was - 2); }
  await page.keyboard.press('KeyH'); await page.waitForTimeout(60); check('H shows a pair', await page.evaluate(() => pairs.view.hinted?.length === 2 && pairs.sim.s.hints === 2));
  await page.keyboard.press('KeyR'); await page.waitForTimeout(60); check('R shuffles', await page.evaluate(() => pairs.sim.s.shuffles === 1));
  await page.click('#hint'); await page.waitForTimeout(60); await page.keyboard.press('Enter', { delay: 40 }); await page.waitForTimeout(60); check('Enter does not press the button again', await page.evaluate(() => pairs.sim.s.hints === 1));
  await page.keyboard.press('Escape'); const t = await page.evaluate(() => pairs.sim.s.tick); await page.waitForTimeout(150); check('Escape stops the clock and hides the tabs', await page.evaluate((k) => pairs.mode === 'paused' && pairs.sim.s.tick === k && document.querySelector('#stage').hidden, t));
  await page.keyboard.press('Enter'); await page.waitForTimeout(60); check('Enter goes on', await page.evaluate(() => pairs.mode === 'play'));
  await last(page); { const [p, q] = await ends(page); await page.mouse.click(...p); await page.mouse.click(...q); } await over(page);
  const kept = await page.evaluate(() => ({ r: JSON.parse(localStorage.scores).rounds.at(-1), s: JSON.parse(localStorage.pairs), coins: document.querySelector('.coins-got b')?.textContent, stars: document.querySelectorAll('#stars .on').length }));
  check('won: stars, coins and the scoreboard', kept.r.g === 'pairs' && kept.r.r === 'won' && kept.s.stars[1] === 3 && kept.stars === 3 && /\d/.test(kept.coins), JSON.stringify(kept));
  await page.keyboard.press('Enter'); await page.waitForTimeout(80); check('Enter goes to the next level', await page.evaluate(() => pairs.mode === 'play' && pairs.sim.s.level === 2));
  await page.evaluate(() => { pairs.sim.s.rest = 3; }); await over(page); check('lost: no next level', await page.isHidden('#next') && await page.isHidden('#stars') && await page.evaluate(() => JSON.parse(localStorage.scores).rounds.at(-1).r === 'lost'));
  await page.reload(); await page.waitForSelector('#title:not([hidden])'); check('what is open is kept', await page.locator('#levels button:enabled').count() === 2 && await page.locator('#levels [aria-pressed=true]').getAttribute('data-value') === '2');
  await page.evaluate(() => pairs.play(19)); await page.waitForTimeout(200);
  check('what is new stands there before the clock runs', await page.isVisible('#tell') && await page.evaluate(() => pairs.sim.s.tick === 0)); const first = await page.locator('#rule path').getAttribute('d');
  { const [p, q] = await ends(page); await page.mouse.click(...p); await page.mouse.click(...q); } await page.waitForTimeout(100); check('and goes with the first click; the way changes with each pair', await page.isHidden('#tell') && await page.locator('#rule path').getAttribute('d') !== first);
  await page.keyboard.press('Escape'); await settings(page); await page.locator('#settings [data-ask=hint]:not([data-on])').click(); await page.keyboard.press('KeyG'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('KeyG'); await page.waitForTimeout(80);
  check('keys can be changed, and the button says so', await page.evaluate(() => pairs.sim.s.hints === 2 && document.querySelector('#hint [data-act]').textContent === 'G'));
  check('no errors', !errors.length, errors.join(' | ')); await page.context().close();
}
if (part('look')) {
  const { page, errors } = await open({ viewport: { width: 1100, height: 700 }, colorScheme: 'dark' }), now = () => page.evaluate(() => [document.documentElement.dataset.look, pairs.view.dark].join());
  const was = [await now()]; await page.emulateMedia({ colorScheme: 'light' }); await page.waitForTimeout(100); was.push(await now()); check('it is as dark as the system, also when that changes', was.join(' ') === 'dark,true light,false', was.join(' '));
  await pick(page, '#looks [data-value=dark]'); await page.keyboard.press('Escape'); check('and can be set', await now() === 'dark,true');
  await page.reload(); await page.waitForSelector('#title:not([hidden])'); check('which is kept', await now() === 'dark,true');
  /** The colour of the first tile that shows its picture, near its lower left corner. */
  const face = () => page.evaluate(() => new Promise((ok) => setTimeout(() => { const { sim, view } = pairs, p = sim.s.at.findIndex((t) => t && !t.cover), [x, y] = view.spot(p % sim.s.w, Math.floor(p / sim.s.w)), c = document.querySelector('#stage'), k = c.width / innerWidth; ok([...c.getContext('2d').getImageData((x - view.cell * 0.38) * k, y * k, 1, 1).data].slice(0, 3).join()); }, 900)));
  await page.evaluate(() => pairs.play(1)); const dark = await face(); await page.keyboard.press('Escape'); await pick(page, '#looks [data-value=light]'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); const light = await face();
  await page.keyboard.press('Escape'); await page.setViewportSize({ width: 800, height: 600 }); await page.keyboard.press('Escape'); await page.waitForTimeout(100); const sits = await page.evaluate(() => { const { view, sim } = pairs, [x, y] = view.spot(0, 0), [X, Y] = view.spot(sim.s.w - 1, sim.s.h - 1); return x > 0 && y > 50 && X < 800 && Y < 550 && view.cell > 40; }); check('a window that changes during a pause is no trouble', sits);
  check('the tabs change too, in the middle of a round', dark === '47,51,94' && light === '255,250,240', `${dark} ${light}`);
  const thin = []; for (const look of ['light', 'dark']) { await page.evaluate((l) => { document.querySelector(`#looks [data-value=${l}]`).click(); }, look); thin.push(...await page.evaluate((look) => {
    const lum = (c) => { const v = c.map((x) => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }, rgb = (s) => s.match(/[\d.]+/g).map(Number);
    const back = (e) => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3] !== 0) return c.slice(0, 3); } return [255, 255, 255]; };
    const out = []; for (const id of ['title', 'paused', 'game']) { const el = document.getElementById(id), hid = el.hidden; el.hidden = false; document.body.classList.toggle('ingame', id === 'game'); for (const e of el.querySelectorAll('*')) { if (!e.getClientRects().length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || e.closest(':disabled,#levels i')) continue; const a = lum(rgb(getComputedStyle(e).color).slice(0, 3)), b = lum(back(e)), r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (r < (parseFloat(getComputedStyle(e).fontSize) >= 24 ? 3 : 4)) out.push(`${look} ${e.id || e.textContent.slice(0, 12)} ${r.toFixed(1)}`); } el.hidden = hid; } document.body.classList.remove('ingame'); return out; }, look)); }
  check('all words can be read in both', !thin.length, thin.join(' | ')); check('no errors', !errors.length, errors.join(' | ')); await page.context().close();
}
if (part('touch')) for (const [name, device] of [['upright', 'iPhone 13'], ['on its side', 'iPhone SE landscape']]) {
  const { page, errors } = await open({ ...devices[device] });
  await page.tap('#start'); await page.waitForTimeout(700);
  check(`${name}: no words about keys`, !(await page.locator('kbd:visible').count()));
  const n = await left(page), [a, b] = await ends(page); await page.touchscreen.tap(...a); await page.touchscreen.tap(...b); await page.waitForTimeout(80); check(`${name}: two taps close a pair`, (await left(page)) === n - 2);
  await page.tap('#hint'); await page.tap('#shuffle'); await page.waitForTimeout(80); check(`${name}: the buttons help`, await page.evaluate(() => pairs.sim.s.hints === 2 && pairs.sim.s.shuffles === 1));
  for (const level of [1, 60]) {
    await page.evaluate((l) => pairs.play(l), level); await page.waitForTimeout(100);
    const r = await page.evaluate(() => { const { sim, view } = pairs, { w, h } = sim.s, box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, [x1, y1] = view.spot(0, 0), [x2, y2] = view.spot(w - 1, h - 1), n = view.cell / 2, b = [x1 - n, y1 - n, x2 + n, y2 + n], all = [...document.querySelectorAll('#top,#tools>:not([hidden])')].map(box); return { cell: view.cell, turned: view.turned, hit: all.some((r) => r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1]), out: [b, ...all].some((r) => r[0] < 0 || r[1] < 0 || r[2] > innerWidth || r[3] > innerHeight), small: [...document.querySelectorAll('#game button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width < 42 || r.height < 42; }).length }; });
    check(`${name}: level ${level} is all there, and nothing lies on it`, r.cell >= 30 && r.turned === (name === 'upright') && !r.hit && !r.out && !r.small, JSON.stringify(r));
  }
  await page.tap('#pause'); check(`${name}: the button pauses`, await page.isVisible('#paused')); await page.tap('#on'); await page.evaluate(() => pairs.play(1)); await last(page);
  { const [p, q] = await ends(page); await page.waitForTimeout(60); await page.touchscreen.tap(...p); await page.touchscreen.tap(...q); } await over(page); await page.tap('#next'); await page.waitForTimeout(100); check(`${name}: on to the next`, await page.evaluate(() => pairs.mode === 'play' && pairs.sim.s.level === 2));
  if (name === 'upright') { await page.setViewportSize({ width: 740, height: 360 }); await page.waitForTimeout(150); check('turned while playing, the board turns too', await page.evaluate(() => !pairs.view.turned && pairs.mode === 'play')); }
  check(`${name}: no errors`, !errors.length, errors.join(' | ')); await page.context().close();
}
if (part('pad')) {
  const { page, errors, pad } = await open({ viewport: { width: 1100, height: 700 } }, URL0, 'playstation');
  await pad.press('down'); await pad.press('menu'); check('the menu button starts', await page.evaluate(() => pairs.mode === 'play'));
  const [p, q] = await pair(page), n = await left(page), one = await walk(page, p, (d) => pad.press(d)); await pad.press('south'); const two = await walk(page, q, (d) => pad.press(d)); await pad.press('south'); await page.waitForTimeout(80);
  check('cross and south close a pair', one && two && (await left(page)) === n - 2);
  const at = () => page.evaluate(() => pairs.view.cursor), was = await at(); await pad.stick(1, 0, false, 3); await pad.stick(0, 0); const x = await at(); await pad.stick(-1, 0, false, 3); await pad.stick(0, 0); check('so does the stick', x !== was || (await at()) !== was);
  await pad.press('west'); await pad.press('north'); check('west and north help', await page.evaluate(() => pairs.sim.s.hints === 2 && pairs.sim.s.shuffles === 1));
  await pad.press('south'); const has = await picked(page); await pad.press('east'); check('east lets go', has !== null && (await picked(page)) === null);
  await pad.press('menu'); const said = await page.evaluate(() => [...document.querySelectorAll('#paused [data-mn-hint]')].map((e) => e.dataset.mnHint).join(' ')); check('paused, and no names stand on the list', await page.isVisible('#paused') && !said, said);
  await pad.press('south'); await last(page); await page.waitForTimeout(60); { const [a, b] = await pair(page); await walk(page, a, (d) => pad.press(d)); await pad.press('south'); await walk(page, b, (d) => pad.press(d)); await pad.press('south'); } await over(page);
  await pad.press('south'); await page.waitForTimeout(80); check('and on to the next level', await page.evaluate(() => pairs.mode === 'play' && pairs.sim.s.level === 2));
  await pad.unplug(); check('pulled out, it waits', await page.evaluate(() => pairs.mode === 'paused'));
  check('no errors', !errors.length, errors.join(' | ')); await page.context().close();
}
if (part('words')) {
  const html = readFileSync('dist/pairs/index.html', 'utf8');
  const tight = (page) => page.evaluate(() => [...document.querySelectorAll('.mn-panel:not([hidden]),.mn-panel:not([hidden]) :is(button,a,h1,h2),#game :is(button,#rule,#rule span,#top,#level,#score,#tell,#say,#tools)')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1 || r.top < -1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || e.scrollHeight > e.clientHeight + 2 && e.matches('.mn-panel,button,#rule,#say,#tell')); }).map((e) => e.id || e.textContent));
  await Promise.all(['zh', 'en', 'fr', 'de', 'pt'].map(async (lang) => {
    const file = resolve(`dist/pairs/words-${lang}.html`), bad = [];
    writeFileSync(file, html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    for (const [kind, opts] of [['pc', { viewport: { width: 1000, height: 640 } }], ['upright', { ...devices['iPhone SE'], deviceScaleFactor: 1 }], ['side', { ...devices['iPhone SE landscape'], deviceScaleFactor: 1 }]]) {
      const { page, errors } = await open(opts, pathToFileURL(file).href), look = async (at) => { for (const w of await tight(page)) bad.push(`${kind} ${at}: ${w}`); };
      await page.waitForTimeout(150); await look('title'); if (await page.getAttribute('#title a.hall', 'href') !== 'games.html') bad.push('no way back');
      const news = await page.evaluate(() => { const seen = new Set(); return pairs.LEVELS.flatMap((l, i) => { const k = [l.move, !!l.cover, !!l.pins, !!l.walls].join(); if (i && seen.has(k)) return []; seen.add(k); return [i + 1]; }); });
      for (const level of news) { await page.evaluate((l) => { pairs.play(l); pairs.sim.s.score = 1800; }, level); await page.waitForTimeout(40); await look(`level ${level}`); await page.evaluate(() => document.querySelector('#pause').click()); await look(`paused ${level}`); await page.evaluate(() => document.querySelector('#on').click()); }
      for (const w of ['free', 'far', 'late']) { await page.evaluate((w) => { document.querySelector('#tell').hidden = true; document.querySelector('#say').textContent = pairs.words[w]; }, w); await look(w); }
      await page.evaluate(() => { pairs.sim.s.rest = 2; pairs.byHand(() => ({})); }); await over(page); await look('lost'); await page.evaluate(() => { pairs.play(60); }); await last(page); await page.evaluate(() => pairs.byHand((s) => ({ pair: s.pair()?.map((t) => t.id) ?? undefined }))); await over(page); await look('won');
      if (lang !== 'zh' && /[\u4e00-\u9fff]/.test(await page.evaluate(() => document.body.textContent))) bad.push('Chinese left over');
      bad.push(...errors); await page.context().close();
    }
    rmSync(file); check(`${lang}: everything is said and fits`, !bad.length, [...new Set(bad)].slice(0, 12).join(' | '));
  }));
}
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
