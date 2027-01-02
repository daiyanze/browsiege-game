// Gomoku: the rules and the computer on their own, then the page with the mouse, keys, a gamepad and fingers, then every language on every screen.
// Needs `bun build.mjs --gomoku` first. `rules`, `wasm`, `bots`, `page`, `keys`, `pad`, `touch` or `sizes` runs one part, and they can run at the same time.
import { spawnSync } from 'node:child_process';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2], part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/gomoku/src/game'; export * from './games/gomoku/src/rules'; export { decide, mind, set } from './games/gomoku/src/bots'; export { tune } from './games/gomoku/src/data'; export {Match, replay} from './shared/board/game'; export {Rng} from './shared/engine';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { game, Rows, Match, Rng, decide, mind, set, tune } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

/** A piece of a board from its upper left corner on: x is Black, o is White, any capital letter is an empty place to ask about. */
function lay(rule, text, turn = 0) {
  const p = new Rows(rule), spots = {};
  text.trim().split('\n').forEach((line, y) => [...line.trim()].forEach((c, x) => { const at = y * 15 + x; if (c === 'x') p.board[at] = 0; else if (c === 'o') p.board[at] = 1; else if (/[A-Z]/.test(c)) spots[c] = at; }));
  p.turn = turn;
  return { p, ...spots };
}
const foul = (text) => { const { p, A } = lay('renju', text); return p.foul(A); };

if (part('rules')) {
  const go = (rule, ...moves) => { const p = game.start(rule); for (const m of moves) p.play(m); return p; };
  const w = go('free', 0, 15, 1, 16, 2, 17, 3, 18, 4);
  check('five in a row win, and they are told', w.end?.winner === 0 && w.end.why === 'row' && w.row().join() === '0,1,2,3,4' && !w.moves().length);
  check('down and both ways across too', [[1, 15], [2, 16], [4, 14]].every(([x, d]) => { const p = new Rows(); for (let i = 0; i < 4; i++) p.board[60 + x + i * d] = 0; return p.fills(60 + x + 4 * d, 0)?.length === 5; }));
  check('a row does not go around the edge', (() => { const p = new Rows(); for (const c of [12, 13, 14, 15]) p.board[c] = 0; return !p.fills(16, 0); })());
  check('six win when it is free, and for White always', !!lay('free', 'xxxAxx').p.fills(3, 0) && !!lay('renju', 'oooAoo').p.fills(3, 1));
  check('six are too long for Black', foul('xxxAxx') === 'long');
  check('two open threes at once', foul('.......\n.......\n...x...\n...x...\n.xxA...\n.......\n.......') === 'threes');
  check('also with a gap', foul('........\n........\n....x...\n........\n....x...\n.xx.A...\n........\n........\n........') === 'threes' && foul('.........\n.........\n....x....\n....x....\n.........\n..xxA....\n.........\n.........') === 'threes');
  check('a three that is shut in does not count', foul('.......\n...o...\n...x...\n...x...\n.xxA...\n...o...\n.......') === null);
  check('nor one at the edge', foul('...x...\n...x...\n.xxA...\n...o...\n.......') === null);
  check('a four and a three are fine', foul('........\n....x...\n....x...\n.xxxA...\n........\n........') === null);
  check('two fours at once', foul('....x...\n....x...\n....x...\n.xxxA...\n........') === 'fours');
  check('two fours in one line', foul('.x.xAx.x..') === 'fours' && foul('.xx.Ax.xx.') === 'fours');
  check('four with both ends free are only one', foul('..xxAx..') === null);
  check('five go before everything else', foul('....x...\n....x...\n....x...\nxxxxA...\n........') === null && foul('....x....\n....x....\n....x....\n....x....\n.xxxA.xx.') === null);
  check('a three that can never become a four does not count', (() => {
    const { p } = lay('renju', ''), at = (x, y) => y * 15 + x;
    for (const [x, y] of [[5, 7], [6, 7], [7, 5], [7, 6]]) p.board[at(x, y)] = 0;
    const plain = p.foul(at(7, 7));
    // Both ends of the row across are shut two places on, so no four there has two free ends.
    p.board[at(3, 7)] = 1; p.board[at(9, 7)] = 1;
    return plain === 'threes' && p.foul(at(7, 7)) === null;
  })());
  const { p, A } = lay('renju', '.......\n.......\n...x...\n...x...\n.xxA...\n.......\n.......');
  check('what is not allowed is named, and cannot be played', p.barred().some((b) => b.cell === A && b.why === 'threes') && !p.moves().includes(A));
  p.turn = 1; p.known = null;
  check('White may go anywhere', !p.barred().length && p.moves().includes(A));
  const m = new Match(game, 'free');
  m.act(0, { do: 'move', m: 112 }); m.act(1, { do: 'move', m: 113 });
  check('a mod takes a plug away, and the turn stays', m.put(112, 0) && m.p.at(112) === 0 && m.p.turn === 0 && m.act(0, { do: 'move', m: 112 }));
  m.back(3);
  check('and all of it can be taken back', m.p.at(113) === 0 && m.p.at(112) === 0);
  const full = new Rows(); full.board.forEach((_, c) => { if (c) full.board[c] = (Math.floor((c % 15) / 2) + Math.floor(c / 15)) % 2; }); full.play(0);
  check('a full board is a draw', full.end?.winner === -1 && full.end.why === 'full');
}

if (part('wasm')) {
  check('mind.wasm.ts is made from mind.ts as it is now (else: bunx syndroo wasm games/gomoku/src/mind.ts)', spawnSync('bunx', ['syndroo', 'wasm', 'games/gomoku/src/mind.ts', '--check'], { stdio: 'inherit' }).status === 0);
  check('the computer thinks in WebAssembly', mind.fast);
  for (const [name, rule, size, need] of [['any row of five', 'free', 15, 5], ['the strict rules', 'renju', 15, 5], ['four on a small board', 'free', 9, 4], ['six on a large one, strict', 'renju', 19, 6]]) {
    tune({ size, need });
    let same = 0, n = 0;
    for (let i = 0; i < 3; i++) { const p = new Rows(rule); for (let k = 0; k < 24 && !p.end; k++) { const [a, b] = [true, false].map((plainly) => { mind.plainly = plainly; return decide(p, i, i * 100 + k, i === 2 ? 0.1 : 1); }); n++; if (a === b) same++; p.play(b); } }
    tune({ size: 15, need: 5 });
    check(`without WebAssembly the same moves: ${name}`, n > 20 && same === n, `${same} of ${n}`);
  }
}

if (part('bots')) {
  // The computer's tables against the rules, on boards where anything stands anywhere, and after going on and back.
  let wrong = '', fouls = 0;
  for (const rule of ['free', 'renju']) for (let n = 0; n < 60 && !wrong; n++) {
    const rng = new Rng(n + 1), p = new Rows(rule), few = 20 + rng.int(90);
    // In a corner now and then, where the edges are.
    for (let i = 0; i < few; i++) p.board[rng.int(15) * 15 + rng.int(n % 2 ? 15 : 8)] = rng.int(2);
    const f = set(p), done = [];
    for (let i = 0; i < 12; i++) { const c = rng.int(225); if (p.board[c] === -1 && !done.includes(c)) { f.put(c); done.push(c); } }
    while (done.length) f.back(done.pop());
    for (let c = 0; c < 225; c++) {
      if (p.board[c] !== -1) continue;
      for (const who of [0, 1]) if ((f.best(who, c) === 7) !== !!p.fills(c, who)) wrong = `${rule} ${n} at ${c} for ${who}`;
      if (rule === 'renju') { const foul = !!p.foul(c); if (foul) fouls++; if (!f.may(0, c) !== foul) wrong = `sees no foul, or one that is none, at ${c} on ${n}`; }
    }
  }
  check('its tables agree with the rules', !wrong && fouls > 50, wrong || `${fouls} fouls`);

  const best = (text, level = 2, turn = 0, rule = 'free') => { const q = lay(rule, text, turn); return { ...q, to: game.think(q.p, level, 3, 1) }; };
  { const q = best('.......\n.xxxxA.\n.oooo..\n.......', 0); check('even the easy one fills its own row', q.to === q.A || q.to === 15); }
  { const q = best('.......\nxoooo A\n.xx.x..'.replace(' ', ''), 1); check('it stops a four', q.to === q.A); }
  { const q = best('.........\n.........\n...ooo...\n.........\n.....x...\n....x....\n.........'), y = Math.floor(q.to / 15), x = q.to % 15; check('it stops an open three', y === 2 && [1, 2, 6, 7].includes(x), `${x} ${y}`); }
  // White has a four that cannot be stopped next, so Black has to win by nothing but fours.
  {
    const q = best('..........\n..........\n....x.....\n....x.....\n....x.....\n.oxx......\n..........\n.....ooo..\n..........\n..........'), end = q.p; let n = 0, moves = [];
    while (!end.end && n++ < 20) { const to = game.think(end, 2, 3, 1); moves.push(to); end.play(to); }
    check('it finds a win by fours before the other one gets there', end.end?.winner === 0, moves.join(' '));
  }
  const again = lay('free', '......\n..xo..\n..ox..\n...x..', 1).p;
  check('the same question has the same answer', game.think(again, 2, 5, 1) === game.think(again, 2, 5, 1));
  let bad = '', slow = 0;
  await Promise.all([0, 1, 2].map(async (level) => { for (const rule of ['free', 'renju']) { const m = new Match(game, rule); while (!m.end) { const t = performance.now(), to = game.think(m.p, level, 11, level === 2 ? 0.12 : 1); slow = Math.max(slow, performance.now() - t); if (!m.act(m.mover, { do: 'move', m: to })) { bad = `${rule} ${level}: ${to}`; break; } } } }));
  check('it never does what is not allowed', !bad, bad);
  check('and does not take long where there is no worker', slow < 400, `${slow.toFixed(0)} ms`);
}

const browser = ['page', 'keys', 'pad', 'touch', 'sizes'].some(part) ? await chromium.launch() : null;
const URL_ = `file://${resolve('dist/gomoku/index.html')}`;
async function open(o = {}, before) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'zh-CN', ...o })).newPage();
  page.errors = []; page.on('pageerror', (e) => page.errors.push(e.message)); page.setDefaultTimeout(15000);
  const pad = before && await before(page);
  await page.goto(URL_); await page.waitForFunction(() => window.gomoku?.mode === 'title');
  return { page, pad };
}
const count = (page) => page.evaluate(() => gomoku.match.count);
const mine = (page, n) => page.waitForFunction((n) => gomoku.mine && gomoku.match.count >= n && !gomoku.view.moving, n);
/** Where a cell is on the screen. */
const spot = (page, cell) => page.evaluate((c) => { const r = document.getElementById('board').getBoundingClientRect(), [x, y] = gomoku.view.spot(c); return [r.left + x, r.top + y]; }, cell);
/** Four in a row for whoever moves, and one place that ends it. */
const NEARLY = { log: [112, 0, 113, 2, 114, 4, 115, 6] };

if (part('page')) {
  const { page } = await open();
  const front = () => page.evaluate(() => document.querySelector('#front canvas').toDataURL());
  await page.waitForTimeout(200);
  const faced = await front();
  await page.click('#skins button:nth-child(2)'); const plain = await front();
  await page.reload(); await page.waitForFunction(() => window.gomoku?.mode === 'title'); await page.waitForTimeout(200);
  check('the faces can be left away, and it stays so', plain !== faced && await front() === plain);
  await page.click('#skins button:nth-child(1)'); check('and they come back', await front() === faced);
  await page.click('#start'); await mine(page, 0);
  await page.mouse.click(...await spot(page, 112)); await mine(page, 2);
  check('a click puts a plug there, and the computer answers', await page.evaluate(() => gomoku.match.p.at(112) === 1 && gomoku.match.count === 2));
  await page.mouse.click(...await spot(page, 112)); await page.waitForTimeout(100);
  check('a taken place stays as it is', await count(page) === 2 && (await page.innerText('#say')).includes('不能'), await page.innerText('#say'));
  await page.click('#b-hint'); await page.waitForFunction(() => gomoku.ghost >= 0 && document.getElementById('say').textContent.includes('提示'));
  check('a hint shows a place that is free', await page.evaluate(() => gomoku.match.p.moves().includes(gomoku.ghost)));
  await page.click('#b-undo');
  check('a move is taken back with its answer', await count(page) === 0);
  await page.mouse.click(...await spot(page, 96)); await mine(page, 2);
  await page.reload(); await page.waitForFunction(() => window.gomoku?.mode === 'title');
  await page.click('#resume'); await mine(page, 2);
  check('a match that was left goes on', await page.evaluate(() => gomoku.match.p.at(96) === 1));
  await page.evaluate((s) => gomoku.set(s, 0), NEARLY); await mine(page, 8);
  await page.mouse.click(...await spot(page, 116)); await page.waitForFunction(() => gomoku.mode === 'done');
  check('the last page says who won and why', (await page.innerText('#result')) === '你赢了！' && (await page.innerText('#why')).includes('5 个连成一线'), await page.innerText('#why'));
  check('it goes on the scoreboard and pays', await page.evaluate(() => JSON.parse(localStorage.scores).totals.gomoku.w === 1 && JSON.parse(localStorage['byte-coins']).n > 0));
  await page.click('#see'); await page.waitForTimeout(400); await page.screenshot({ path: 'dist/out/gomoku-won.png' });
  // Two at one screen, with the strict rules.
  await page.click('#see'); await page.click('#home'); await page.click('#levels button:nth-child(4)'); await page.click('#variants button:nth-child(2)'); await page.click('#start');
  await page.evaluate(() => gomoku.set({ variant: 'renju', log: [111, 0, 110, 14, 82, 210, 97, 224] }, 0)); await mine(page, 8);
  check('a place that is not allowed gets a cross', await page.evaluate(() => gomoku.view.marks.barred.includes(112)), await page.evaluate(() => gomoku.view.marks.barred.join()));
  await page.mouse.click(...await spot(page, 112)); await page.waitForTimeout(100);
  check('and says why', await count(page) === 8 && (await page.innerText('#say')).includes('三三禁手'), await page.innerText('#say'));
  await page.screenshot({ path: 'dist/out/gomoku-barred.png' });
  await page.mouse.click(...await spot(page, 100)); await mine(page, 9); await page.mouse.click(...await spot(page, 112)); await mine(page, 10);
  check('both sides are played at one screen', await page.evaluate(() => gomoku.match.p.at(112) === -1));
  check('no errors', !page.errors.length, page.errors.join(' | '));
}
if (part('keys')) {
  const { page } = await open();
  // The first arrow goes to the button for beginning.
  await page.keyboard.press('ArrowDown'); await page.waitForFunction(() => document.activeElement.id === 'start'); await page.keyboard.press('Enter'); await page.waitForFunction(() => gomoku.mode === 'play'); await mine(page, 0);
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(80); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80);
  const at = await page.evaluate(() => gomoku.cursor);
  await page.keyboard.press('Enter'); await mine(page, 2);
  check('arrows and Enter put a plug down', await page.evaluate((c) => gomoku.match.p.at(c) === 1, at), `at ${at}`);
  await page.keyboard.press('KeyU'); await page.waitForFunction(() => gomoku.match.count === 0);
  await page.keyboard.press('KeyH'); await page.waitForFunction(() => gomoku.ghost >= 0 && !gomoku.thinker.busy); await page.waitForTimeout(100);
  await page.keyboard.press('Enter'); await mine(page, 2);
  check('U takes back, H gives a hint', await count(page) === 2);
  await page.keyboard.press('Escape'); await page.waitForFunction(() => gomoku.mode === 'paused');
  await page.keyboard.press('Escape'); await page.waitForFunction(() => gomoku.mode === 'play');
  // To the end with nothing but keys: always what the hint says.
  await page.evaluate((s) => gomoku.set(s, 0), NEARLY); await mine(page, 8);
  await page.keyboard.press('KeyH'); await page.waitForFunction(() => gomoku.ghost >= 0 && !gomoku.thinker.busy); await page.waitForTimeout(100);
  await page.keyboard.press('Enter'); await page.waitForFunction(() => gomoku.mode === 'done'); await page.waitForTimeout(150);
  await page.keyboard.press('Enter'); await page.waitForFunction(() => gomoku.mode === 'play');
  check('from the first page to the last and again with keys', await count(page) <= 1 && !page.errors.length, page.errors.join(' | '));
}
if (part('pad')) {
  const { page, pad } = await open({}, (p) => plug(p));
  await pad.press('down'); await page.waitForFunction(() => document.activeElement.id === 'start'); await pad.press('south'); await page.waitForFunction(() => gomoku.mode === 'play'); await mine(page, 0);
  await pad.press('left', 'down');
  await pad.stick(1, 0); await pad.stick(0, 0);
  const at = await page.evaluate(() => gomoku.cursor);
  await pad.press('south'); await mine(page, 2);
  check('the pad and the stick move the cursor, the lower button puts a plug down', await page.evaluate((c) => gomoku.match.p.at(c) === 1, at), `at ${at}`);
  await page.screenshot({ path: 'dist/out/gomoku-pad.png' });
  await pad.press('l1'); await page.waitForFunction(() => gomoku.match.count === 0);
  await pad.press('west'); await page.waitForFunction(() => gomoku.ghost >= 0 && !gomoku.thinker.busy);
  await pad.press('menu'); await page.waitForFunction(() => gomoku.mode === 'paused'); await pad.press('menu'); await page.waitForFunction(() => gomoku.mode === 'play');
  await page.evaluate((s) => gomoku.set(s, 0), NEARLY); await mine(page, 8);
  await pad.press('west'); await page.waitForFunction(() => gomoku.ghost >= 0 && !gomoku.thinker.busy); await pad.press('south');
  await page.waitForFunction(() => gomoku.mode === 'done'); await page.waitForTimeout(150); await pad.press('south'); await page.waitForFunction(() => gomoku.mode === 'play');
  check('from the first page to the last and again with a gamepad', !page.errors.length, page.errors.join(' | '));
}
if (part('touch')) {
  const { page } = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await page.tap('#start'); await mine(page, 0);
  await page.touchscreen.tap(...await spot(page, 112)); await page.waitForTimeout(120);
  check('the first tap only shows where', await page.evaluate(() => gomoku.match.count === 0 && gomoku.ghost === 112) && await page.isVisible('#b-put'));
  await page.screenshot({ path: 'dist/out/gomoku-touch.png' });
  await page.touchscreen.tap(...await spot(page, 113)); await page.waitForTimeout(120);
  check('another tap moves it', await page.evaluate(() => gomoku.match.count === 0 && gomoku.ghost === 113));
  await page.touchscreen.tap(...await spot(page, 113)); await mine(page, 2);
  check('the same place again puts it down', await page.evaluate(() => gomoku.match.p.at(113) === 1));
  const free = await page.evaluate(() => gomoku.match.p.moves()[0]);
  await page.touchscreen.tap(...await spot(page, free)); await page.waitForTimeout(100); await page.tap('#b-put'); await mine(page, 4);
  check('so does the button', await page.evaluate((c) => gomoku.match.p.at(c) === 1, free));
  check('no names of keys on a phone', !/\[|Enter|WASD/.test(await page.innerText('body')) && !page.errors.length, page.errors.join(' | '));
}
if (part('sizes')) {
  const SIZES = [[320, 568], [390, 844], [768, 1024], [640, 320], [844, 390], [1024, 700], [1366, 650], [1920, 1080]];
  await Promise.all(['zh-CN', 'en-US', 'fr-FR', 'de-DE', 'pt-BR'].map(async (lang) => {
    const { page } = await open({ locale: lang, hasTouch: true }), bad = [];
    await page.evaluate(() => gomoku.set({ variant: 'renju', log: [111, 0, 110, 14, 82, 210, 97, 224] }, 0));
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(150);
      const w = await page.evaluate(() => {
        const out = [], b = document.getElementById('space').getBoundingClientRect(), v = gomoku.view;
        for (const e of document.querySelectorAll('#game button, #game .plate, #say')) { if (!e.checkVisibility()) continue; const r = e.getBoundingClientRect(); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${e.id} is off`); if (e.tagName === 'BUTTON' && (r.width < 42 || r.height < 42)) out.push(`${e.id} is small`); if (e.scrollWidth > e.clientWidth + 1) out.push(`${e.id} is cut off`); if (r.left < b.right - 1 && r.right > b.left + 1 && r.top < b.bottom - 1 && r.bottom > b.top + 1) out.push(`${e.id} is on the board`); }
        if (v.u < 17.9) out.push(`cells of ${v.u.toFixed(1)}`);
        return out.join(', ');
      });
      if (w) bad.push(`${width}x${height}: ${w}`);
      if (lang === 'de-DE') await page.screenshot({ path: `dist/out/gomoku-${width}.png` });
    }
    check(`everything fits in ${lang}`, !bad.length && !page.errors.length, [...bad, ...page.errors].join(' | '));
  }));
}
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
