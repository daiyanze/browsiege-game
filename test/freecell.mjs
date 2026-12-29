// The patience with four spare places: the rules and the solver on their own, then the page.
// Needs `node build.mjs --freecell` first. `rules`, `mouse`, `keys`, `pad` or `touch` runs one part.
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from './gamepad.mjs';

mkdirSync('test/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './src/freecell/rules'; export * from './src/freecell/solve'; export * from './src/freecell/pool';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const R = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const { deal, legal, apply, taken, most, tidy, rest, best, stuck, won, copy, Search, GOOD, COUNT } = R;
const SIGNS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const card = (t) => 'hdsc'.indexOf(t.slice(-1)) * 13 + SIGNS.indexOf(t.slice(0, -1));
const cards = (t) => (t ? t.split(' ').map(card) : []);
const table = (cols, cells = '', home = [0, 0, 0, 0], spare = 4) => ({ cols: [...cols, ...Array(8).fill('')].slice(0, 8).map(cards), cells: [...cards(cells), -1, -1, -1, -1].slice(0, spare), home: [...home] });
const all = (s) => [...s.cols.flat(), ...s.cells.filter((c) => c >= 0), ...s.home.flatMap((n, i) => Array.from({ length: n }, (_, r) => i * 13 + r))].sort((a, b) => a - b).join();
const full = [...Array(52).keys()].join();
const solve = (s, cap) => { const x = new Search(s, cap); while (!x.look(1e4)); return x; };
const good = (n, spare) => !!((parseInt(GOOD[spare][(n - 1) >> 2], 16) >> ((n - 1) & 3)) & 1);

if (part('rules')) {
  const s = deal(7, 4);
  check('52 cards in four columns of 7 and four of 6', all(s) === full && s.cols.map((c) => c.length).join() === '7,7,7,7,6,6,6,6');
  check('the same number is the same deal', JSON.stringify(deal(7, 4)) === JSON.stringify(s) && JSON.stringify(deal(8, 4)) !== JSON.stringify(s));
  const t = table(['9s 8h', '9h', '9c', '7s']);
  check('down, and red on black', legal(t, card('8h'), 2) && !legal(t, card('8h'), 1) && legal(t, card('7s'), 0) && !legal(t, card('9c'), 0));
  check('only the end of a column can be taken, or what hangs together', taken(t, card('9s')) === 2 && taken(table(['9s 8s']), card('9s')) === 0);
  check('any card into an empty column', legal(t, card('7s'), 5));
  check('home from the ace up', legal(table(['As']), card('As'), 'home') && !legal(table(['2s']), card('2s'), 'home') && legal(table(['2s'], '', [0, 0, 1, 0]), card('2s'), 'home'));
  const n = (spare, empty, into = false) => most(table(Array(8 - empty).fill('Ks'), cards('').length ? '' : ['2h', '3h', '4h', '5h'].slice(0, 4 - spare).join(' ')), into);
  check('how many go together', [n(4, 0), n(2, 0), n(0, 0), n(2, 1), n(2, 2), n(0, 1)].join() === '5,3,1,6,12,2' && n(2, 1, true) === 3, [n(4, 0), n(2, 0), n(0, 0), n(2, 1), n(2, 2), n(0, 1)].join());
  const long = table(['Kh 9s 8h 7s', '10h', 'Ks', 'Kc', 'Kd', 'Qs', 'Qc', 'Jh'], '2h 3h 4h');
  check('too many are refused', !legal(long, card('9s'), 1) && legal({ ...long, cells: [card('2h'), card('3h'), -1, -1] }, card('9s'), 1));
  check('a full row of spare places takes no more', !legal(table(['Kh'], '2h 3h 4h 5h'), card('Kh'), 'cell') && !legal(table(['Kh'], '2h'), card('2h'), 'cell'));
  const u = table(['Ks 2s', 'As', 'Kh 3h', 'Ah'], '2h');
  check('what is safe goes home, and no more', tidy(u).length === 4 && u.home.join() === '2,0,2,0', u.home.join());
  const v = table(['Kc 4h'], '', [3, 3, 1, 3]);
  check('a card somebody may still need stays', tidy(v).length === 0);
  check('the rest goes by itself once every column falls', rest(table(['Kh Qh', 'Kd'], 'Ks', [11, 12, 12, 13]))?.length === 4 && rest(table(['Qh Kh', 'Kd', 'Ks'], '', [11, 12, 12, 13])) === null);
  check('pressed: home, then a column, then a spare place', best(table(['As', '2h']), 0 + card('As')).to === 'home' && best(table(['Kd 8h', '9s']), card('8h')).to === 1 && best(table(['Kd 8h', 'Kc']), card('8h')).to === 'cell');
  const locked = table(['Qh Kh', 'Qd Kd', 'Qs Ks', 'Qc Kc', 'Jh 10h', 'Jd 10d', 'Js 10s', 'Jc 10c'], '5h 5d 5s 5c');
  check('nothing can be done', stuck(locked) && !stuck(s) && solve(locked).can === false);
  // Every step of a way the solver finds is allowed, and it ends with everything home.
  let ok = 0, tried = 0;
  for (const spare of [4, 3, 2]) for (let no = 1; no <= 12; no++) {
    if (!good(no, spare)) continue;
    tried++;
    const g = deal(no, spare); tidy(g);
    let fine = true;
    for (const { move } of solve(g).path) { fine &&= legal(g, move.card, move.to) && taken(g, move.card) === move.n; apply(g, move); tidy(g); fine &&= all(g) === full; }
    ok += +(fine && won(g));
  }
  check('every way to win that was found is a way to win', ok === tried && tried > 25, `${ok} of ${tried}`);
  check('the pool', GOOD[4].length === COUNT / 4 && [4, 3, 2].every((k) => [...GOOD[k]].reduce((a, h) => a + [...parseInt(h, 16).toString(2)].filter((b) => b === '1').length, 0) > COUNT * 0.5));
  // The last seven ranks only: small enough to try everything, and the solver must agree each time.
  let same = 0, cannot = 0;
  for (let no = 1; no <= 60; no++) {
    const deck = deal(no, 4).cols.flat().filter((c) => c % 13 > 5), g = { cols: Array.from({ length: 8 }, (_, i) => deck.filter((_, k) => k % 8 === i)), cells: [], home: [6, 6, 6, 6] };
    for (const c of g.cols) if (no % 3) c.sort((a, b) => a % 13 - b % 13); // Low cards underneath: often lost.
    const seen = new Set(), todo = [g]; let can = false;
    while (todo.length && !can) { const x = todo.pop(); can = won(x); for (const c of [...x.cells, ...x.cols.map((k) => k.at(-1) ?? -1)]) if (c >= 0) for (const to of ['home', 'cell', 0, 1, 2, 3, 4, 5, 6, 7]) { if (!legal(x, c, to)) continue; const y = copy(x); apply(y, { card: c, to, n: 1 }); const k = JSON.stringify([y.cols.map(String).sort(), y.cells]); if (!seen.has(k)) { seen.add(k); todo.push(y); } } }
    cannot += +!can; same += +(solve(g).can === can);
  }
  check('the solver agrees with trying everything', same === 60, `${same} of 60, ${cannot} cannot be won`);
  // When it says no about a real game, trying every single card move must not find a way either.
  let sure = 0, asked = 0;
  for (let no = 1; asked < 12 && no < 120; no++) {
    const g = deal(no, 2); apply(g, { card: g.cols[no % 8].at(-1), to: 'cell', n: 1 });
    const x = solve(g, 1500); if (x.can !== false) continue;
    asked++;
    const key = (s) => `${s.cols.map(String).sort().join('|')}/${[...s.cells].sort()}`, seen = new Set([key(g)]), todo = [g]; let can = false;
    while (todo.length && !can) { const s = todo.pop(); can = won(s); for (const c of [...s.cells, ...s.cols.map((k) => k.at(-1) ?? -1)]) if (c >= 0) for (const to of ['home', 'cell', 0, 1, 2, 3, 4, 5, 6, 7]) if (legal(s, c, to)) { const y = copy(s); apply(y, { card: c, to, n: 1 }); const k = key(y); if (!seen.has(k)) { seen.add(k); todo.push(y); } } }
    sure += +!can;
  }
  check('a game it calls lost is lost', asked === 12 && sure === 12, `${sure} of ${asked}`);
}

const { chromium, devices } = createRequire('/')('playwright');
const file = pathToFileURL('dist-freecell/index.html').href;
let browser;
async function open(opts, ready) {
  browser ??= await chromium.launch();
  const ctx = await browser.newContext({ locale: 'zh-CN', ...opts });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const extra = await ready?.(page);
  await page.goto(file);
  const f = {
    page, extra,
    now: () => page.evaluate(() => ({ s: freecell.s, steps: freecell.steps.length, page: freecell.page, can: freecell.can.at(-1), busy: freecell.busy, say: document.querySelector('#say').textContent, card: freecell.card, carry: freecell.carry, next: freecell.next })),
    begin: async (no, l = 0) => { await page.evaluate(([n, l]) => freecell.begin(n, l), [no, l]); await page.waitForTimeout(850); },
    set: async (s) => { await page.evaluate((s) => { freecell.begin(1, 0); freecell.set(s); }, s); await page.waitForTimeout(850); },
    calm: () => page.waitForFunction(() => !freecell.busy),
    mid: (sel) => page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return [r.x + r.width / 2, r.y + 12]; }, sel),
    shot: (n) => page.screenshot({ path: `test/out/freecell-${n}.png` }),
    done: async (name) => { check(`${name}: no errors`, !errors.length, errors.join(' ')); await ctx.close(); },
  };
  return f;
}
const el = (t) => `#table [data-c="${card(t)}"]`;
const small = table(['Kd 8h', '9s', '10d', 'Ks Qh', '5c', '', 'Jc 3d']);
// Whatever is not of interest lies in the last column, under a king.
small.cols[7] = [...Array(52).keys()].filter((c) => !small.cols.flat().includes(c)).sort((a, b) => +(a === card('Kh')) - +(b === card('Kh')));

if (part('mouse')) {
  const { page, now, begin, set, calm, mid, shot, done } = await open({ viewport: { width: 1280, height: 800 } });
  await shot('title');
  check('the title offers three levels and no game to go on with', await page.locator('#levels button').count() === 3 && await page.isHidden('#resume'));
  await page.click('#start'); await page.waitForTimeout(850);
  check('a new game begins', (await now()).page === 'game' && await page.locator('#table .card').count() === 52);
  await begin(27); await shot('desktop');
  const out = await page.evaluate(() => [...document.querySelectorAll('#table .card')].filter((e) => { const r = e.getBoundingClientRect(), t = document.querySelector('#table').getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.top < t.top || r.bottom > t.bottom + 1; }).length);
  check('all cards are on the table', out === 0, out);

  // By hints alone to the end.
  await page.click('#b-hint'); await calm(); await page.waitForTimeout(60);
  check('a hint shows from where to where', await page.locator('.lit').count() > 0 && await page.locator('.to').count() === 1); await shot('hint');
  let clicks = 0;
  while ((await now()).page === 'game' && clicks++ < 400) { await page.evaluate(() => freecell.hint()); await page.waitForTimeout(8); if (await page.evaluate(() => freecell.s.home.every((n) => n === 13))) break; }
  await page.waitForFunction(() => freecell.page === 'done', null, { timeout: 8000 });
  await shot('won');
  check('following the hints wins', /步/.test(await page.textContent('#how')), await page.textContent('#how'));

  await set(small); await page.click(el('8h')); let g = await now();
  check('a press sends a card where it fits', g.s.cols[1].length === 2 && g.steps === 1);
  await page.click('#b-undo'); g = await now(); check('undone', g.s.cols[1].length === 1 && g.steps === 0);
  await page.waitForTimeout(300);
  let a = await mid(el('8h')), b = await mid('.cell:nth-of-type(11)');
  await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(b[0] - 9, b[1] + 9, { steps: 4 }); await shot('drag'); await page.mouse.up(); g = await now();
  check('dragged to the third spare place', g.s.cells[2] === card('8h'), g.s.cells.join());
  await page.waitForTimeout(300); a = await mid(el('9s')); b = await mid(el('10d'));
  await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(b[0] + 14, b[1] + 60, { steps: 4 }); await page.mouse.up();
  check('dragged onto a column', (await now()).s.cols[2].length === 2);
  await page.waitForTimeout(300); a = await mid(el('5c')); b = await mid(el('Qh'));
  await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(300);
  check('dropped where it may not lie, it goes back', (await now()).s.cols[4].length === 1 && Math.abs((await mid(el('5c')))[0] - a[0]) < 1);
  await page.click(el('Jc'), { position: { x: 20, y: 10 } });
  check('it says why a covered card does not move', /压着/.test((await now()).say), (await now()).say);

  // Begin again, and change one's mind.
  await page.click('#b-again'); await page.waitForTimeout(50); const zero = (await now()).steps;
  await page.click('#say button'); check('beginning again can be taken back', zero === 0 && (await now()).steps === 2);

  // Playing without a thought.
  await page.evaluate(() => freecell.begin(6, 2)); 
  let found = false;
  for (let i = 0; i < 40 && !found; i++) {
    await page.evaluate((i) => { const s = freecell.s; const ends = s.cols.map((c) => c.at(-1)).filter((c) => c !== undefined); const c = ends[(i * 5) % ends.length]; freecell.move(c, 'cell') || freecell.tap(c); }, i);
    await calm(); await page.waitForTimeout(30); g = await now(); found = g.can === false;
  }
  check('careless play is told that it is lost', found && /赢不了/.test(g.say), `${g.steps} steps`); await shot('dead');
  await page.click('#say .go'); await page.waitForFunction(() => /退回了/.test(document.querySelector('#say').textContent), null, { timeout: 60000 });
  const h = await now(); check('and led back to where it can be won', h.steps < g.steps && h.can === true, `${g.steps} to ${h.steps}`);

  // Kept over a reload.
  const was = JSON.stringify((await now()).s); await page.reload();
  check('the title offers to go on', await page.isVisible('#resume')); await page.click('#resume'); await page.waitForTimeout(300);
  check('the game is as it was left', JSON.stringify((await now()).s) === was);
  await page.click('#b-menu'); await shot('menu'); await page.click('#m-auto'); check('settings', await page.getAttribute('#m-auto', 'aria-pressed') === 'false'); await page.click('#m-auto');
  await page.click('#m-rules'); await shot('rules'); await page.click('#close'); await page.click('#m-quit');
  await page.fill('#num', '99999'); await page.fill('#num', '27'); await page.click('#pick button'); await page.waitForTimeout(100);
  check('a deal by its number', /27/.test(await page.textContent('#no')) && JSON.stringify((await now()).s.cols.flat().length) > 40);
  await page.click('#b-menu'); await page.click('#m-quit'); await page.click('#today'); await page.waitForTimeout(100);
  const day1 = JSON.stringify((await now()).s); check('the deal of the day', /月/.test(await page.textContent('#no')), await page.textContent('#no'));
  await page.click('#b-menu'); await page.click('#m-quit'); await page.click('#today'); check('is the same when opened again', JSON.stringify((await now()).s) === day1);
  await done('mouse');
}

if (part('keys')) {
  const { page, now, set, done } = await open({ viewport: { width: 1280, height: 800 } });
  await set(small); const k = (...n) => n.reduce((p, x) => p.then(() => page.keyboard.press(x)), Promise.resolve());
  await k('ArrowRight'); check('keys: the first press shows where one is', (await now()).card === card('8h'));
  await k('Enter'); check('keys: enter sends it', (await now()).s.cols[1].length === 2);
  await k('KeyZ'); check('keys: Z takes it back', (await now()).s.cols[1].length === 1);
  await k('Space', 'ArrowUp', 'ArrowRight', 'Enter'); check('keys: carried to the second spare place', (await now()).s.cells[1] === card('8h'), JSON.stringify((await now()).s.cells));
  await k('ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowUp'); check('keys: up along what hangs together', (await now()).card === card('Ks'));
  await k('Escape'); check('keys: escape opens the menu', (await now()).page === 'menu'); await k('Escape'); check('keys: and closes it', (await now()).page === 'game');
  await done('keys');
}

if (part('pad')) {
  const { page, now, set, extra: pad, shot, done } = await open({ viewport: { width: 1280, height: 800 } }, (p) => plug(p, 'xbox'));
  await pad.press('down'); check('pad: the words name its buttons', /A 自动走.*X 拿起.*B 撤回.*Y 提示/.test(await page.textContent('#keys')), await page.textContent('#keys'));
  await page.evaluate(() => document.querySelector('#start').focus()); await pad.press('south'); check('pad: begins', (await now()).page === 'game');
  await set(small); await pad.press('south'); check('pad: sends a card', (await now()).s.cols[1].length === 2);
  await pad.press('east'); check('pad: takes it back', (await now()).s.cols[1].length === 1);
  await pad.press('west', 'right', 'right', 'west'); check('pad: refuses what does not fit', (await now()).s.cols[2].length === 1 && (await now()).carry === -1); await shot('pad');
  await pad.press('menu'); check('pad: menu', (await now()).page === 'menu'); await pad.press('east'); check('pad: back', (await now()).page === 'game');
  await done('pad');
}

if (part('touch')) {
  const sizes = { iphone: devices['iPhone 14'], se: devices['iPhone SE'], lying: devices['iPhone 14 landscape'], selying: devices['iPhone SE landscape'], ipad: devices['iPad Mini'], narrow: { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true } };
  for (const [name, d] of Object.entries(sizes)) {
    const { defaultBrowserType: _, ...opts } = d;
    const { page, now, begin, set, shot, done } = await open(opts);
    await shot(`${name}-title`);
    // The longest column there can be: seven dealt and twelve more on the king.
    const tall = deal(1, 4); const king = 'Ks Qh Js 10h 9s 8h 7s 6h 5s 4h 3s 2h'.split(' ').map(card);
    const others = tall.cols.flat().filter((c) => !king.includes(c)); tall.cols = [others.slice(0, 6).concat(king), ...Array.from({ length: 7 }, (_, i) => others.slice(6 + i * 5, 11 + i * 5))]; tall.cols[7].push(...others.slice(41));
    await set(tall); await shot(`${name}-tall`);
    const see = () => page.evaluate(() => { const t = document.querySelector('#table').getBoundingClientRect(); const bad = [...document.querySelectorAll('#table .card')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + .5 || r.top < t.top || r.bottom > t.bottom + 1; }).length; const off = [...document.querySelectorAll('#acts button,#b-menu')].filter((b) => { const r = b.getBoundingClientRect(); return r.width < 36 || r.height < 36 || !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }).length; return { bad, off, w: Math.round(document.querySelector('.card').getBoundingClientRect().width), steps: Math.round(document.querySelectorAll('#table .card')[37].getBoundingClientRect().y - 0) }; });
    let r = await see(); check(`${name}: the longest column and the buttons fit`, !r.bad && !r.off, JSON.stringify(r));
    await begin(1); r = await see(); check(`${name}: a fresh deal fits`, !r.bad && !r.off, `card ${r.w} px`); await shot(name);
    await set(small); await page.tap(el('8h')); check(`${name}: a tap sends a card`, (await now()).s.cols[1].length === 2);
    await done(name);
  }
}
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
