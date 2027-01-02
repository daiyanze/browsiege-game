// The card game where the two is highest: the rules and the computer players on their own, then the page with a mouse, keys, a gamepad and fingers.
// Needs `bun build.mjs --maximize` first. `rules`, `wasm`, `bots`, `page`, `keys`, `pad`, `touch` or `words` runs one part, `words fr` one language.
import { spawnSync } from 'node:child_process';
import { pick, rules, shut } from '../../test/menu-way.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';
import { carpetSeen } from '../../test/carpet.mjs';
import { steadyWrong, uprightWrong } from '../../test/upright.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2], part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/maximize/src/rules'; export * from './games/maximize/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, read, beats, view, decide, SKILLS, RANKS, SUITS, combos, fits, moves, hints, cost, winners, HOUSE, mind } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
/** "10h 9s": diamonds, clubs, hearts, spades. */
const cards = (t) => (t ? t.split(' ').map((x) => RANKS.indexOf(x.slice(0, -1)) * 4 + SUITS.indexOf(x.slice(-1))) : []);
const over = (a, b) => beats(read(cards(a)), read(cards(b))), kind = (t) => read(cards(t))?.kind ?? null;
const table = (hands, lead = 0) => Game.of(hands.map(cards), lead);
const lay = (g, p, t) => g.act(p, { do: 'play', cards: cards(t) }), no = (g, p) => g.act(p, { do: 'no' });

if (part('rules')) {
  const g = Game.deal(5);
  check('52 cards, 13 each', new Set(g.s.hands.flat()).size === 52 && g.s.hands.every((h) => h.length === 13));
  check('the three of diamonds begins and must be played', g.s.hands[g.s.ask].includes(0) && moves(view(g, g.s.ask)).every((c) => c.includes(0)) && !g.act(g.s.ask, { do: 'play', cards: [g.s.hands[g.s.ask][1]] }) && !no(g, g.s.ask));
  check('later the last winner begins, with anything', Game.deal(5, 2).s.ask === 2 && fits(view(Game.deal(5, 2), 2), [Game.deal(5, 2).s.hands[2][7]]));
  check('kinds', kind('3h') === 'single' && kind('3h 3s') === 'pair' && kind('3h 3s 3d') === 'three' && kind('3h 4s 5s 6d 7c') === 'straight' && kind('3h 5h 9h Jh 2h') === 'flush' && kind('3h 3s 3d 9c 9d') === 'house' && kind('3h 3s 3d 3c 9d') === 'four' && kind('3h 4h 5h 6h 7h') === 'royal' && kind('10h Js Qs Kd Ac') === 'straight' && kind('10s Js Qs Ks As') === 'royal');
  check('not kinds', !kind('3h 4s') && !kind('3h 3s 4h') && !kind('3h 3s 3d 3c') && !kind('3h 4s 5s 6d') && !kind('Jh Qs Ks Ad 2c') && !kind('Ah 2s 3s 4d 5c') && !kind('3h 3s 3d 9c 10d') && !kind('3h 3s 4h 4s 5d') && !kind(''));
  check('singles: the two, then the ace, then the suit', over('2d', 'As') && over('Ad', 'Ks') && over('9s', '9h') && over('9h', '9c') && over('9c', '9d') && !over('9d', '9c'));
  check('pairs and threes', over('2d 2c', 'As Ah') && over('9s 9d', '9h 9c') && !over('9h 9c', '9s 9d') && over('4d 4c 4h', '3d 3c 3s') && !over('4d 4c 4h', '3s 3h') && !over('2s', '3s 3h'));
  check('fives beat each other by kind', over('3h 5h 9h Jh Kh', '10h Js Qs Kd As') && over('3h 3s 3d 4c 4d', '3s 5s 9s Js 2s') && over('3h 3s 3d 3c 4d', '2h 2s 2d Ac Ad') && over('3d 4d 5d 6d 7d', '2h 2s 2d 2c Ad') && !over('10h Js Qs Kd As', '3h 5h 7h 8h 9h'));
  check('and within a kind by the highest, the three or the four', over('4h 5s 6s 7d 8c', '3h 4s 5s 6d 7c') && over('3d 4d 5h 6h 7s', '3h 4s 5s 6d 7h') && over('3h 4h 5h 6h Kh', '5s 7s 9s Js Qs') && over('5h 5s 5d 3c 3d', '4h 4s 4c Ac Ad') && over('5h 5s 5d 5c 3d', '4h 4s 4c 4d 2d'));
  {
    const t = table(['5h 9h', '8s 8c', 'Kd 2h', '7h 7s']);
    lay(t, 0, '5h');
    check('one after another, higher or not at all', !lay(t, 2, 'Kd') && !lay(t, 1, '8s 8c') && lay(t, 1, '8s') && no(t, 2) && !lay(t, 3, '7h') && no(t, 3) && t.s.ask === 0);
    check('who passed may play later in the round', lay(t, 0, '9h') === true && t.s.end.winner === 0);
    const u = table(['5h 9h 3c', '8s 8c', 'Kd 2h', '7h 7s']); lay(u, 0, '5h'); no(u, 1); no(u, 2); no(u, 3);
    check('when three pass, the last to play begins again', u.s.ask === 0 && !u.s.top && !no(u, 0) && lay(u, 0, '9h') && no(u, 1) && lay(u, 2, 'Kd'));
  }
  {
    const t = table(['5h 9h 2c 2d', '8s', 'Kd 2h', '7h 7s']);
    check('one card left at the next: a single must be the highest', !lay(t, 0, '5h') && !lay(t, 0, '2d') && fits(view(t, 0), cards('2d 2c')) && lay(t, 0, '2c'));
  }
  {
    const t = table(['5h', '3s 4s 5s 6s 7s 8s 9s 10s Js Qs Ks As 2s', '3h 4h 5d 6h 7h 8h 9h 10h Jh Qh', '4c 6c']);
    lay(t, 0, '5h');
    check('the first out ends it: 1 a card, 2 from ten on, 3 for all thirteen', t.s.end?.points.join() === '0,39,20,2' && cost(9) === 9 && cost(12) === 24 && !lay(t, 1, '6s'), t.s.end?.points.join());
    check('the fewest points win the match, together if equal', winners([31, 4, 9, 4]).join() === '1,3' && HOUSE.goal === 30);
  }
  // Every value that five cards of a hand can have is among the moves.
  let missed = 0;
  for (let i = 0; i < 40; i++) {
    const h = Game.deal(i + 900).s.hands[0], best = new Set(combos(h).map((c) => JSON.stringify(read(c)))), all = new Set();
    for (let a = 0; a < 13; a++) for (let b = 0; b < a; b++) { all.add(JSON.stringify(read([h[a], h[b]]))); for (let c = 0; c < b; c++) for (let d = 0; d < c; d++) for (let e = 0; e < d; e++) all.add(JSON.stringify(read([h[a], h[b], h[c], h[d], h[e]]))); }
    all.delete('null'); for (const x of all) if (!best.has(x)) missed++;
  }
  check('nothing that can be laid is left out of the hints', !missed, `${missed}`);
}
if (part('wasm')) {
  check('mind.wasm.ts is made from mind.ts as it is now (else: bunx syndroo wasm games/maximize/src/mind.ts)', spawnSync('bunx', ['syndroo', 'wasm', 'games/maximize/src/mind.ts', '--check'], { stdio: 'inherit' }).status === 0);
  check('the computer thinks in WebAssembly', mind.fast);
  let same = 0, all = 0;
  for (let i = 0; i < 3; i++) {
    const g = Game.deal(i + 1); for (let n = 0; !g.s.end; n++) { const p = g.s.ask, v = view(g, p), [x, y] = [true, false].map((plainly) => { mind.plainly = plainly; return decide(v, SKILLS[2], i * 100 + n); }); all++; if (JSON.stringify(x) === JSON.stringify(y)) same++; g.act(p, y); }
  }
  check('without WebAssembly it does the same', all > 60 && same === all, `${same} of ${all}`);
}

if (part('bots')) {
  let ends = true, same = true, blind = true;
  for (let i = 0; i < 300; i++) {
    const play = () => { const q = Game.deal(i, i % 5 - 1); for (let n = 0; !q.s.end && n < 600; n++) { const p = q.s.ask; if (!q.act(p, decide(view(q, p), SKILLS[(i + p) % 2], i + n))) return null; } return q; }, q = play();
    if (!q?.s.end || q.s.hands.flat().length + q.s.played.length !== 52) ends = false; else if (i < 20 && JSON.stringify(play().s) !== JSON.stringify(q.s)) same = false;
  }
  for (let i = 0; i < 12; i++) {
    // The others' cards change places. Whoever cannot see them must not care.
    const g = Game.deal(i, 0), h = structuredClone(g), rest = [...g.s.hands[1], ...g.s.hands[2], ...g.s.hands[3]].reverse(), q = new Game(h.s);
    for (const p of [1, 2, 3]) q.s.hands[p] = rest.splice(0, 13);
    for (const s of SKILLS) if (JSON.stringify(decide(view(g, 0), s, i)) !== JSON.stringify(decide(view(q, 0), s, i))) blind = false;
  }
  check('300 hands between computers all end, with every card where it should be', ends);
  check('the same seed plays the same hand', same);
  check('no computer player knows the cards of others', blind && !('hands' in view(Game.deal(1), 0)));
  const g = table(['9h 9s 9d Kd Kc 3h 7c', '3s 4s', '5s 6s', '7s 8s'], 0);
  check('the hint knows the kinds', hints(view(g, 0), 'house').some((c) => c.join() === cards('9d 9h 9s Kd Kc').join()) && !hints(view(g, 0), 'flush').length);
}
if (['page', 'keys', 'pad', 'touch', 'words'].some(part)) {
  const { chromium, devices } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
  const browser = await chromium.launch(), url = pathToFileURL('dist/maximize/index.html').href;
  const open = async (opts, address = url, before) => { const page = await (await browser.newContext({ locale: 'zh-CN', ...opts })).newPage(); page.wrong = []; page.on('pageerror', (e) => page.wrong.push(e.message)); const more = await before?.(page); await page.goto(address); return Object.assign(page, { more }); };
  /** My turn: a full house on the table, and I hold one that beats it. */
  const MINE = cards('2s Ah Kd Kc Jh 9h 9s 9d 8c 7d 6s 10s 3h'), FLUSH = cards('4s 5s 8s Js Qs'), HOUSE6 = cards('6h 6d 6c Qd Qh');
  const stage = (page, names = ['badger', 'fox', 'owl', 'pig'], sum = [7, 22, 12, 18]) => page.evaluate(([me, f, h, names, sum]) => {
    const used = new Set([...me, ...f, ...h]), rest = [...Array(52).keys()].filter((x) => !used.has(x)), g = maximize.Game.of([me, [...f, ...rest.slice(0, 8)], [...h, ...rest.slice(8, 16)], rest.slice(16)], 1);
    g.act(1, { do: 'play', cards: f }); g.act(2, { do: 'play', cards: h }); g.act(3, { do: 'no' }); maximize.set(g, names, sum, 4);
  }, [MINE, FLUSH, HOUSE6, names, sum]);
  /** The last card of a hand that ends the match, or not. */
  const last = (page, sum, names = ['badger', 'fox', 'owl', 'pig']) => page.evaluate(([sum, names]) => { const g = maximize.Game.of([[51], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], [20, 30, 40], [21, 31, 41, 22, 32, 42, 23, 33, 43, 24]], 0); maximize.set(g, names, sum, 4); maximize.act(0, { do: 'play', cards: [51] }); }, [sum, names]).then(() => page.waitForSelector('#done:not([hidden])'));
  const now = (page) => page.evaluate(() => { const g = maximize.game, s = g?.s; return { ask: s?.ask, hand: s?.hands[0].length, resting: maximize.resting, up: [...document.querySelectorAll('#hand .up')].map((e) => +e.dataset.c).sort((a, b) => a - b).join(), last: s?.log.filter((e) => e.seat === 0 && e.act !== 'lead').at(-1)?.act, on: document.querySelector('#sets .on')?.textContent ?? '', say: document.getElementById('say').textContent }; });
  const FULL = cards('9d 9h 9s Kd Kc').sort((a, b) => a - b).join();

  if (part('page')) {
    const page = await open({ viewport: { width: 1280, height: 760 } });
    await page.click('#start');
    check('page: a match begins', await page.evaluate(() => maximize.game.s.hands.every((h) => h.length === 13) && maximize.round === 1));
    check('page: the carpet of the hall lies under it', await carpetSeen(page));
    await stage(page);
    await page.locator('#sets button').nth(2).click();
    let a = await now(page);
    check('page: the button of a kind picks it and lights up', a.up === FULL && a.on === '葫芦' && a.say === '葫芦', JSON.stringify(a));
    check('page: kinds I do not hold are out', await page.locator('#sets button').nth(1).isDisabled() && await page.locator('#sets button').nth(3).isDisabled());
    await page.locator('#acts button').nth(2).click(); a = await now(page);
    check('page: and they are played', a.hand === 8 && a.last === 'play');
    await stage(page);
    await page.click(`[data-c="${cards('2s')[0]}"]`); a = await now(page);
    check('page: the page says why not', a.say === '要出 5 张' && await page.locator('#acts .go').isDisabled(), a.say);
    await page.locator('#acts button').nth(1).click(); check('page: the hint picks', (await now(page)).up === FULL);
    await page.locator('#acts button').nth(0).click(); check('page: a pass', (await now(page)).last === 'no');
    const steady = await page.evaluate(() => { const at = () => document.getElementById('hand').getBoundingClientRect().y, was = at(), all = []; maximize.film(); for (let i = 0; i < 60; i++) { maximize.frame(0.1); all.push(at()); } return all.every((y) => y === was); });
    check('page: my cards keep still while others play', steady);
    // The end of a hand, the end of a match, and a match that was left.
    await page.reload(); await page.evaluate(() => maximize.film()); await page.close();
    const p2 = await open({ viewport: { width: 1280, height: 760 } });
    await p2.click('#start'); await last(p2, [7, 1, 12, 3].map((n, i) => (i === 1 ? -30 : n)));
    check('page: a hand is counted', (await p2.evaluate(() => maximize.total.join())) === '7,9,15,23' && !(await p2.evaluate(() => maximize.over)), await p2.evaluate(() => maximize.total.join()));
    await p2.reload();
    check('page: a match that was left can go on', await p2.isVisible('#resume')); await p2.click('#resume');
    check('page: with its score and hand', (await p2.evaluate(() => [maximize.total.join(), maximize.round, maximize.game.s.hands.flat().length, maximize.game.s.ask].join('|'))) === '7,9,15,23|5|52|0');
    await last(p2, [7, 0, 12, 18]);
    check('page: a match ends at the goal, the fewest win', (await p2.textContent('#result')) === '你赢了这场' && (await p2.evaluate(() => maximize.over)), await p2.textContent('#result'));
    await p2.click('#again'); check('page: another begins from nothing', (await p2.evaluate(() => [maximize.total.join(), maximize.round].join('|'))) === '0,0,0,0|1');
    await p2.click('#pause'); await p2.click('#m-quit'); await pick(p2, '#goal button:nth-child(2)'); await p2.click('#start'); await last(p2, [0, 0, 0, 0]);
    check('page: or only one hand is played', (await p2.evaluate(() => maximize.over)) && !p2.wrong.length, p2.wrong.join('; '));
    await p2.context().close();
  }
  if (part('keys')) {
    const page = await open({ viewport: { width: 1280, height: 760 } });
    await page.click('#start'); await stage(page);
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowUp');
    check('keys: along the hand and pick', (await now(page)).up === String(cards('Ah')[0]), (await now(page)).up);
    await page.keyboard.press('ArrowDown'); check('keys: and put back', !(await now(page)).up);
    await page.keyboard.press('3'); check('keys: 3 is the full house', (await now(page)).up === FULL);
    await page.keyboard.press('2'); check('keys: 2 has none and changes nothing', (await now(page)).up === FULL);
    await page.keyboard.press('Enter'); check('keys: Enter plays', (await now(page)).hand === 8);
    await stage(page); await page.keyboard.press('h'); check('keys: H is a hint', (await now(page)).up === FULL);
    await page.keyboard.press('p'); check('keys: P passes', (await now(page)).last === 'no' && !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }
  if (part('pad')) {
    const page = await open({ viewport: { width: 1280, height: 760 } }, url, (p) => plug(p, 'switch')), pad = page.more;
    await pad.press('up');
    check('pad: the title names its buttons', /^[XY]$/.test(await page.getAttribute('#title [data-opens=guide]', 'data-mn-hint')));
    await page.focus('#start'); await pad.press('east'); check('pad: the right button deals', await page.isVisible('#game'));
    await stage(page); await pad.frames(3);
    await pad.press('right', 'right', 'east'); check('pad: the cross goes along the hand, the right button picks', (await now(page)).up.split(',').length === 1 && (await now(page)).up !== '', (await now(page)).up);
    await pad.press('r1'); check('pad: a shoulder picks the kind I hold', (await now(page)).up === FULL && (await now(page)).on === '葫芦');
    await pad.press('l1'); check('pad: so does the other', (await now(page)).up === FULL);
    check('pad: the buttons say which they are', /BY?.*Y.*X/.test((await page.textContent('#acts')).replace(/\s/g, '')), await page.textContent('#acts'));
    await page.screenshot({ path: 'dist/out/maximize-pad.png' });
    await pad.press('north'); check('pad: the upper one plays', (await now(page)).hand === 8);
    await stage(page); await pad.frames(3); await pad.press('west'); check('pad: the left one is a hint', (await now(page)).up === FULL);
    await pad.press('south'); check('pad: the lower one passes', (await now(page)).last === 'no');
    await pad.press('menu'); check('pad: the menu button pauses', (await pad.focus()) === 'back', await pad.focus()); await page.focus('#paused [data-opens=rules]');
    await pad.press('east'); const shown = await page.isVisible('.mn-rules'); await pad.press('south'); const shut1 = !(await page.isVisible('.mn-rules')); await pad.press('south'); check('pad: rules, and back', shown && shut1 && !(await page.isVisible('#paused')) && !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }
  if (part('touch')) await Promise.all(['iPhone SE', 'iPhone SE landscape', 'iPhone 13', 'Pixel 7 landscape'].map(async (name) => {
    // Real touches, with the game inside a frame as on a shared page.
    const { viewport } = devices[name], frame = `dist/out/maximize-frame-${viewport.width}.html`;
    writeFileSync(frame, `<meta name="viewport" content="width=device-width"><body style="margin:0"><iframe src="${url}" style="border:0;display:block;width:${viewport.width}px;height:${viewport.height}px"></iframe>`);
    const page = await open(devices[name], pathToFileURL(frame).href), f = page.frames()[1];
    await f.waitForSelector('#start');
    const cdp = await page.context().newCDPSession(page), touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] }), tap = async (at) => { await touch('touchStart', at); await touch('touchEnd'); };
    const spot = async (e) => { const b = await (typeof e === 'string' ? f.locator(e) : e).boundingBox(); return [b.x + Math.min(b.width / 2, 9), b.y + Math.min(b.height / 2, 11)]; };
    await tap(await spot('#start')); await stage(f); await page.waitForTimeout(800);
    const [a, b] = [await spot(`[data-c="${cards('2s')[0]}"]`), await spot(`[data-c="${cards('Kc')[0]}"]`)];
    await touch('touchStart', a); for (let i = 1; i <= 8; i++) await touch('touchMove', [a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8]); await touch('touchEnd');
    check(`${name}: a finger drawn over three cards picks them`, (await now(f)).up.split(',').length === 3, (await now(f)).up);
    // At once: Chrome gives no click this soon after a drag.
    await tap(await spot(f.locator('#sets button').nth(2))); check(`${name}: a touch on a kind picks it`, (await now(f)).up === FULL, (await now(f)).up);
    await tap(await spot('#acts .go')); check(`${name}: and a touch plays it`, (await now(f)).hand === 8 && !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }));
  /** What is off the screen, on top of something else, cut off, or too small for a finger. */
  const wrong = (page) => page.evaluate(() => {
    const bad = [], box = (e) => e.getBoundingClientRect(), name = (e) => `${e.id || e.className || e.tagName}${e.closest('.seat') ? ` of ${e.closest('.seat').id}` : ''} (${e.textContent.slice(0, 18)})`, seen = (q) => [...document.querySelectorAll(q)].filter((e) => { const r = box(e); return r.width && r.height; });
    for (const e of seen('.who, .did em, .did .card, #hand .card, #pile .card, #pile em, #say:not(:empty), #sets button, #acts button, #bar > *')) { const r = box(e); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(`${name(e)} is off the screen`); }
    for (const e of seen('.who b, .who span, .did em, #pile em, #sets button, #acts button, #match, #say')) if (getComputedStyle(e).display !== 'inline' && e.clientWidth && e.scrollWidth > e.clientWidth + 1) bad.push(`${name(e)} is cut off`);
    if (matchMedia('(pointer:coarse)').matches) for (const e of seen('#sets button, #acts button')) { const r = box(e), least = e.closest('#sets') ? 27 : 39; if (r.width < 40 || r.height < least) bad.push(`${name(e)} is small: ${r.width.toFixed()} by ${r.height.toFixed()}`); }
    const parts = [...seen('.who, .did em, .did .fan, #pile .fan, #pile em, #say:not(:empty), #hand, #sets button, #acts button, #bar')];
    const may = (a, b) => { const p = [a, b].map((e) => (e.closest('#pile') ? 'pile' : e.id)); return p[0] === 'pile' && p[1] === 'pile'; };
    // The row above the cards is there only for those that are picked.
    for (let i = 0; i < parts.length; i++) for (let j = 0; j < i; j++) { if (may(parts[i], parts[j])) continue; const a = box(parts[i]), b = box(parts[j]), w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top), slack = [parts[i], parts[j]].some((e) => e.id === 'hand') ? 14 : 4; if (w > 4 && h > slack) bad.push(`${name(parts[i])} is on ${name(parts[j])} by ${w.toFixed()} by ${h.toFixed()}`); }
    return bad;
  });
  if (part('words')) await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt'].filter((l) => !process.argv[3] || l === process.argv[3]).map(async (lang) => {
    const file = `dist/maximize/test-${lang}.html`;
    writeFileSync(file, readFileSync('dist/maximize/index.html', 'utf8').replace('<html lang="zh-CN">', `<html lang="${lang}" data-hall="games.html">`));
    for (const [size, opts] of Object.entries({ desk: { viewport: { width: 1280, height: 720 } }, small: { viewport: { width: 1024, height: 640 } }, tablet: { viewport: { width: 768, height: 1024 } }, 'iPhone SE': devices['iPhone SE'], 'iPhone SE landscape': devices['iPhone SE landscape'], 'iPhone 13': devices['iPhone 13'], 'iPhone 13 landscape': devices['iPhone 13 landscape'], 'iPhone 15 Pro Max': devices['iPhone 15 Pro Max'] })) {
      const page = await open({ ...opts, locale: 'ja-JP' }, pathToFileURL(file).href), bad = [], shot = (what) => page.screenshot({ path: `dist/out/maximize-${lang}-${size.replaceAll(' ', '')}-${what}.png` });
      const wide = async (what) => { if (await page.evaluate(() => [...document.querySelectorAll('.mn-panel,.mn-sheet')].filter((e) => e.checkVisibility()).some((e) => e.scrollWidth > e.clientWidth || [...e.querySelectorAll('button:not(#heroes *), .end b, .end i')].some((b) => b.scrollWidth > b.clientWidth + 1 && b.clientWidth)))) bad.push(`${what} is too wide: ${await page.evaluate(() => [...document.querySelectorAll('.mn-panel,.mn-sheet')].filter((e) => e.checkVisibility()).flatMap((e) => [e, ...e.querySelectorAll('button:not(#heroes *), .end b, .end i')]).filter((b) => b.clientWidth && b.scrollWidth > b.clientWidth).map((b) => `${b.id || b.textContent} ${b.scrollWidth}/${b.clientWidth}`).slice(0, 3).join(', '))}`); await shot(what); };
      if (await page.evaluate(() => document.querySelector('a.hall').getAttribute('href') !== 'games.html' || document.getElementById('lang').checkVisibility() || document.body.innerText.includes('undefined'))) bad.push('not the page of the website');
      await wide('title'); await rules(page); await wide('rules'); await shut(page);
      await page.click('#start'); await page.evaluate(() => maximize.film());
      await stage(page, ['badger', 'flamingo', 'capybara', 'chameleon'], [27, 28, 29, 26]); await page.waitForTimeout(800); // until the cards are dealt
      bad.push(...[...(await wrong(page)), ...(await uprightWrong(page, 'maximize'))].map((x) => `turn: ${x}`)); await shot('turn');
      await page.keyboard.press('3'); await page.waitForTimeout(250); bad.push(...(await wrong(page)).map((x) => `picked: ${x}`)); await shot('picked');
      const deep = []; for (const tilt of [false, true]) { await page.evaluate((tilt) => { maximize.dress({ tilt }); for (let i = 0; i < 12; i++) maximize.scene.tick(0.05); }, tilt); deep.push(...(await page.evaluate(() => maximize.scene.inside))); }
      if (Math.max(...deep) > 5) bad.push(`the table cuts through a seat: ${deep.map((x) => x.toFixed())}`);
      // The longest thing the page ever has to say.
      await page.evaluate(() => { const g = maximize.Game.of([[4, 9, 50], [48], [20, 30, 40], [21, 31]], 0); maximize.set(g, ['badger', 'flamingo', 'capybara', 'chameleon'], [27, 28, 29, 26], 14); }); await page.waitForTimeout(150);
      bad.push(...[...(await wrong(page)), ...(await uprightWrong(page, 'maximize')), ...(await steadyWrong(page, 'maximize', lang))].map((x) => `pressed: ${x}`)); await shot('pressed');
      await page.reload(); await page.click('#start'); await last(page, [7, 0, 12, 18], ['badger', 'flamingo', 'capybara', 'chameleon']); await wide('end');
      { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'maximize' && ['won', 'lost', 'draw'].includes(r.r) && !!r.n?.length, JSON.stringify(r)); }
      check(`${lang}, ${size}: everything fits`, !bad.length && !page.wrong.length, [...new Set([...bad, ...page.wrong])].slice(0, 6).join('; '));
      await page.context().close();
    }
    rmSync(file);
  }));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
