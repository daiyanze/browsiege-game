// Chinese Chess: the rules and the computer player on their own, then the page with the mouse, keys, a gamepad and fingers, then every language on every screen.
// Needs `bun build.mjs --xiangqi` first. `rules`, `wasm`, `bots`, `page`, `keys`, `pad`, `touch` or `words` runs one part.
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2], part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
await build({ stdin: { contents: "export * from './games/xiangqi/src/rules'; export * from './games/xiangqi/src/search'; export * from './games/xiangqi/src/book'; export * from './games/xiangqi/src/notes'; export { game } from './games/xiangqi/src/game'; export { words } from './games/xiangqi/src/words'; export { Match, edited } from './shared/board/game';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', outfile: `dist/out/xiangqi-rules-${process.pid}.mjs` });
const { Game, HOUSE, Match, best, edited, game, known, lines, mind, move, noted, set, table, think, words } = await import(pathToFileURL(`dist/out/xiangqi-rules-${process.pid}.mjs`).href);
rmSync(`dist/out/xiangqi-rules-${process.pid}.mjs`);
/** Column from the left and row from the top, both from nought. */
const at = (x, y) => y * 9 + x;
const usual = [...HOUSE.setup];
/** A board with only these on it: "K49 k30 R81", letter, column, row. */
const board = (text) => { const rows = Array.from({ length: 10 }, () => Array(9).fill('.')); for (const t of text.split(' ')) rows[+t[2]][+t[1]] = t[0]; HOUSE.setup = rows.map((r) => r.join('')); const g = new Game(); HOUSE.setup = usual; return g; };
/** Where the piece on that cell may go, as "xy xy". */
const goes = (g, x, y) => g.moves().filter((m) => game.from(m) === at(x, y)).map((m) => `${game.to(m) % 9}${Math.floor(game.to(m) / 9)}`).sort().join(' ');
const steps = (g, text) => { for (const t of text.split(' ')) g.play(move(at(+t[0], +t[1]), at(+t[2], +t[3]))); return g; };

if (part('rules')) {
  const count = (g, n) => { if (!n) return 1; let sum = 0; for (const m of g.moves()) { const h = new Game(); for (const x of g.log) h.play(x); h.play(m); sum += n === 1 ? 1 : n === 2 ? h.moves().length : count(h, n - 1); } return sum; };
  check('from the beginning there are 44 and then 1920 ways', new Game().moves().length === 44 && count(new Game(), 2) === 1920);
  check('the king stays in his palace', goes(board('K39 k40 P46 r00'), 3, 9) === '38 49', goes(board('K39 k40 P46 r00'), 3, 9));
  check('the two kings never face each other', !goes(board('K49 k40 R45 r00'), 4, 5).split(' ').some((c) => c[0] !== '4') && goes(board('K49 k30 R00'), 4, 9) === '48 59', goes(board('K49 k30 R00'), 4, 9));
  check('guards step diagonally in the palace', goes(board('K49 k30 A48 R00'), 4, 8) === '37 39 57 59');
  check('elephants stay on their side', goes(board('K49 k30 B25 R00'), 2, 5) === '07 47');
  check('and one in the middle of the way stops them', goes(board('K49 k30 B25 P16 R00'), 2, 5) === '47');
  check('horses go eight ways', goes(board('K49 k30 N44 R00'), 4, 4).split(' ').length === 8);
  check('and are stopped by one next to them', goes(board('K49 k30 N44 p43 R00'), 4, 4).split(' ').length === 6);
  check('chariots take the first one on their way', goes(board('K49 k30 R05 p03 P25'), 0, 5) === '03 04 06 07 08 09 15');
  check('cannons need one to jump over, and only one', goes(board('K49 k30 C05 p03 p01 r00'), 0, 5).includes('01') && !/00|03/.test(goes(board('K49 k30 C05 p03 p01 r00'), 0, 5)));
  check('soldiers only go forward, across the river also sideways', goes(board('K49 k30 P05 R88'), 0, 5) === '04' && goes(board('K49 k30 P24 R88'), 2, 4) === '14 23 34');
  check('nobody leaves the king in check', !board('K49 k30 r45 A59 R00').moves().some((m) => game.from(m) === at(0, 0) && ![45, 49].includes(game.to(m))));
  const mate = steps(board('K49 k40 P46 R01 R82'), '8280');
  check('mate wins', mate.end?.winner === 0 && mate.end.why === 'mate' && !mate.moves().length && mate.checked() === at(4, 0), JSON.stringify(mate.end));
  const stuck = steps(board('K49 k30 R85'), '8581');
  check('and so does leaving no move', stuck.end?.winner === 0 && stuck.end.why === 'stuck', JSON.stringify(stuck.end));
  const forever = steps(board('K49 k30 R81'), '8180 3031 8081 3130 8180 3031 8081 3130');
  check('whoever checks forever loses', forever.end?.winner === 1 && forever.end.why === 'forever', JSON.stringify(forever.end));
  const again = steps(new Game(), '1927 1022 2719 2210 1927 1022 2719 2210');
  check('the same position three times is a draw', again.end?.winner === -1 && again.end.why === 'repeat', JSON.stringify(again.end));
  check('two times is not', steps(new Game(), '1927 1022 2719 2210').end === null);
  check('nobody left who could attack is a draw', board('K49 k30 A39 b20').end?.why === 'bare');
  HOUSE.slow = 20; const slow = new Game(); for (let i = 0; !slow.end && i < 60; i++) { const quiet = slow.moves().filter((m) => !slow.at(game.to(m))); slow.play(quiet[(i * 13 + 5) % quiet.length]); } HOUSE.slow = 120;
  check('nothing taken for long is a draw', slow.end?.why === 'slow' && slow.log.length === 20, `${JSON.stringify(slow.end)} ${slow.log.length}`);
  HOUSE.swim = HOUSE.retreat = true; table();
  check('a mod may let elephants swim and soldiers step back', goes(board('K49 k30 B25 R00'), 2, 5) === '03 07 43 47' && goes(board('K49 k30 P05 R88'), 0, 5) === '04 06');
  HOUSE.swim = HOUSE.retreat = false; table();

  const g = new Game(), say = (m, h = g) => `${noted(h, m, true)} ${noted(h, m, false)}`, cannon = move(at(7, 7), at(4, 7));
  check('moves are written as players write them', say(cannon) === '炮二平五 C2=5' && say(move(at(1, 9), at(2, 7))) === '马八进七 N8+7', say(cannon));
  g.play(cannon); check('black counts from its own right', say(move(at(7, 0), at(6, 2))) === '马8进7 N8+7', say(move(at(7, 0), at(6, 2))));
  const two = board('K49 k30 R05 R08');
  check('two on one line are told apart', say(move(at(0, 5), at(0, 3)), two) === '前车进二 R++2' && say(move(at(0, 8), at(3, 8)), two) === '后车平六 R-=6', `${say(move(at(0, 5), at(0, 3)), two)}, ${say(move(at(0, 8), at(3, 8)), two)}`);

  const m = new Match(game), first = () => ({ do: 'move', m: m.p.moves()[0] });
  check('only whose turn it is may move', !m.act(1, first()) && m.act(0, first()) && !m.act(0, first()) && m.act(1, first()) && m.count === 2);
  check('a move is taken back with a yes', m.act(0, { do: 'back' }) && !m.act(0, { do: 'yes' }) && m.act(1, { do: 'yes' }) && m.count === 0 && m.p.turn === 0);
  check('nobody agrees to a draw at once', m.act(0, { do: 'draw' }) && m.act(1, m.answer(1)) && !m.end && !m.may('draw', 0));
  check('what was saved goes on as before', JSON.stringify(Match.from(game, structuredClone(m.s)).p.moves()) === JSON.stringify(m.p.moves()));
  check('giving up ends it', m.act(0, { do: 'give' }) && m.end.winner === 1 && m.mover === -1);
  check('every end has a line in every language', Object.values(words).every((w) => ['mate', 'stuck', 'forever', 'repeat', 'slow', 'bare'].every((k) => w.whys[k]) && w.rules.length === 8));
}
if (part('wasm')) {
  check('mind.wasm.ts is made from mind.ts as it is now (else: bunx syndroo wasm games/xiangqi/src/mind.ts)', spawnSync('bunx', ['syndroo', 'wasm', 'games/xiangqi/src/mind.ts', '--check'], { stdio: 'inherit' }).status === 0);
  check('the computer thinks in WebAssembly', mind.fast);
  for (const [name, house] of Object.entries({ 'the usual rules': {}, 'elephants swim and soldiers go back': { swim: true, retreat: true }, 'a draw after a few moves': { slow: 16 } })) {
    const was = { ...HOUSE }; Object.assign(HOUSE, house); table();
    let same = 0, n = 0;
    for (let i = 0; i < 6; i++) { const g = new Game(); for (let k = 0; k < 6 + i * 9 && !g.end; k++) g.play(think(g, 0, i * 100 + k, 0.4)); if (g.end) continue; const [a, b] = [false, true].map((plainly) => { mind.plainly = plainly; let k = 7; const r = JSON.stringify(best(g, g.moves(), 20000, 40, () => ((k = (k * 31) % 101)) / 10)); mind.plainly = false; return r; }); n++; if (a === b) same++; }
    Object.assign(HOUSE, was); table();
    check(`without WebAssembly the same moves after the same number of positions: ${name}`, n > 1 && same === n, `${same} of ${n}`);
  }
}
if (part('bots')) {
  check('every known way to begin can be played, both ways round', lines().length === 34 && lines().every((l) => { const g = new Game(); return l.every((m) => { const may = known(g).includes(m); if (may) g.play(m); return may; }); }));
  check('and none of them is for a beginning that a mod has changed', (() => { HOUSE.swim = true; const n = known(new Game()).length; HOUSE.swim = false; return !n && known(new Game()).length === 34; })());
  // What the quick board says against what the rules say, a few hundred positions long.
  { let wrong = 0, seen = 0; for (let i = 0; i < 12; i++) { const g = new Game(); for (let k = 0; k < 60 && !g.end; k++) { const may = g.moves(); g.play(may[(i * 31 + k * k * 17) % may.length]); if (g.end) break; const f = set(g), n = f.moves(0), list = Array.from({ length: n }, (_, j) => f.move(j)), now = () => [f.name(0), f.name(1), f.value()].join(), was = now(), ok = list.filter((m) => { const fine = f.go(m); if (fine) f.back(m); return fine; }); seen++; if (ok.sort().join() !== g.moves().sort().join() || was !== now()) wrong++; const v = f.value(); f.clear(); for (let c = 0; c < 90; c++) if (g.at(c)) f.put(89 - c, -g.at(c)); if (!g.turn) f.pass(); if (f.value() !== v) wrong++; } }
    check('the board of the computer knows the same rules, and is worth the same from both sides', !wrong && seen > 300, `${wrong} of ${seen}`); }
  check('taking a guarded soldier with a chariot loses, a loose one wins', (() => { const t = (text, from, to) => { return set(board(text)).trade(from, to); }; return t('K49 k30 R04 p02 b20', at(0, 4), at(0, 2)) < 0 && t('K49 k30 R04 p02', at(0, 4), at(0, 2)) > 0; })());
  check('the normal one and better see a mate in one', [1, 2, 3].every((l) => think(board('K49 k40 P46 R01 R82'), l, 5, 1) === move(at(8, 2), at(8, 0))));
  // Black has to be left one way out, and that one is mate too.
  const deep = board('K49 k40 a30 a50 P46 R05 R16 p88'), d = new Match(game); d.p = deep;
  for (let i = 0; i < 15 && !deep.end; i++) deep.play(think(deep, deep.turn ? 1 : 2, i, 1));
  check('the hard one wins with two chariots against two guards', deep.end?.winner === 0, `${JSON.stringify(deep.end)} after ${deep.log.length}`);
  check('nobody leaves a chariot to be taken for nothing', game.to(think(board('K49 k30 R00 r85 A48 p04'), 1, 3, 1)) !== at(0, 4));
  const g = steps(new Game(), '7747');
  check('the same question has the same answer', think(g, 1, 9, 1) === think(g, 1, 9, 1) && new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => think(new Game(), 1, s, 1))).size > 1);
  let odd = '';
  for (let i = 0; i < 6; i++) { const h = new Match(game); while (!h.end && h.count < 700) if (!h.act(h.p.turn, { do: 'move', m: think(h.p, +(h.p.turn === i % 2), i * 77 + h.count, 1) })) { odd = 'not allowed'; break; } if (!h.end) odd ||= `match ${i} has no end`; }
  check('six matches come to an end', !odd, odd);
}

const pages = ['page', 'keys', 'pad', 'touch', 'words'].filter(part);
if (pages.length) {
  const { chromium, devices } = createRequire('/')('playwright');
  const browser = await chromium.launch(), url = pathToFileURL('dist/xiangqi/index.html').href;
  const fresh = async (opts = {}) => { const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 }, locale: 'zh-CN', ...opts })).newPage(); page.wrong = []; page.on('pageerror', (e) => page.wrong.push(e.message)); return page; };
  const open = async (opts, to = url) => { const page = await fresh(opts); await page.goto(to); return page; };
  /** Two chariots of red, and one of them mates by going from (8, 2) to (8, 0). The kings cannot be moved, so everything else is. */
  const nearly = (() => {
    const p = new Game(), log = [], put = (c, code) => { log.push(edited(c, code)); if (!p.set(c, code)) throw new Error(`cannot be: ${c}`); };
    put(at(0, 1), 5); put(at(8, 2), 5);
    for (let c = 0; c < 90; c++) if (p.at(c) && ![at(0, 1), at(8, 2), at(4, 6), 4, 85].includes(c)) put(c, 0);
    return log;
  })();
  const mine = (f) => f.waitForFunction(() => xiangqi.mine && !xiangqi.view.moving, null, { timeout: 20000 });
  const log = (f) => f.evaluate(() => xiangqi.match.s.log.join());
  const set = (f, log, side = 0) => f.evaluate(([log, side]) => { xiangqi.set({ log }, side); }, [log, side]);
  /** The middle of a cell in the window. */
  const spot = async (f, x, y) => { const [a, b, o] = await f.evaluate((c) => { const r = document.getElementById('board').getBoundingClientRect(), [x, y] = xiangqi.view.spot(c); return [r.left + x, r.top + y]; }, at(x, y)); return [a, b]; };
  const done = (f) => f.waitForSelector('#done:not([hidden])', { timeout: 9000 });
  const CANNON = String(move(at(7, 7), at(4, 7)));
  const jobs = {
    async page() {
      const page = await open(), press = async (x, y) => page.mouse.click(...await spot(page, x, y));
      // The best computer came later than two at one screen, who keep their number in what was saved.
      await page.click('#levels button >> nth=3'); await page.reload();
      check('the expert is chosen, and again the next time', await page.textContent('#levels [aria-pressed=true]') === '高手');
      await page.click('#start'); await mine(page); await press(1, 9); await press(0, 7); await page.waitForFunction(() => xiangqi.match.count === 2, null, { timeout: 30000 }); await mine(page);
      await press(0, 9); await press(1, 9); await page.waitForFunction(() => xiangqi.match.count === 4, null, { timeout: 30000 });
      check('the expert answers, from its worker', await page.evaluate(() => xiangqi.skill === 4 && !xiangqi.thinker.broken));
      await page.reload(); await page.click('#resume'); check('and a match with it goes on', await page.evaluate(() => xiangqi.skill === 4 && xiangqi.match.count === 4));
      await page.evaluate(() => localStorage.setItem('xiangqi', JSON.stringify({ level: 3 }))); await page.reload();
      check('two at one screen are still that after the new level', await page.textContent('#levels [aria-pressed=true]') === '两人同屏');
      await page.evaluate(() => localStorage.clear()); await page.reload();
      await page.click('#start'); await mine(page);
      await press(7, 7); check('a press picks a piece and shows where it may go', await page.evaluate(() => xiangqi.picked === 70 && xiangqi.view.marks.may.length === 12));
      await page.screenshot({ path: 'dist/out/xiangqi-pick.png' });
      await press(8, 8); check('where it may not go is said', (await page.evaluate(() => xiangqi.match.count)) === 0 && (await page.textContent('#say')).length > 2);
      await press(7, 9); check('another one can be picked instead', await page.evaluate(() => xiangqi.picked) === at(7, 9));
      await press(7, 9); check('a second press puts it back', await page.evaluate(() => xiangqi.picked) === -1);
      await press(7, 7); await press(4, 7);
      check('and then it goes there', (await log(page)).split(',')[0] === CANNON);
      check('the board fills the window', await page.evaluate(() => { const r = document.getElementById('board').getBoundingClientRect(); return !r.left && !r.top && r.width === innerWidth && r.height === innerHeight; }));
      const reached = (side) => page.waitForFunction((side) => xiangqi.view.grip?.side === side, side, { timeout: 9000 }).then(() => true, () => false);
      check('no hand is in the way unless one wants it', !(await page.evaluate(() => xiangqi.hands)) && !(await page.evaluate(() => xiangqi.view.grip)));
      await page.waitForFunction(() => xiangqi.match.count === 2, null, { timeout: 9000 }); await mine(page);
      check('the computer answers and its move is written down', /[车马炮象士卒将前后][1-9]?.*[进退平]/.test(await page.textContent('#say')), await page.textContent('#say'));
      await page.click('#b-undo'); check('a move is taken back with its answer', (await log(page)) === '');
      await page.click('#pause'); await page.click('#p-set'); await page.screenshot({ path: 'dist/out/xiangqi-settings.png' }); await page.click('#hands'); await page.click('#settings [data-do=close]'); await page.click('#on'); await mine(page);
      await press(7, 7); await press(4, 7); check('switched on in the settings, the hand of each animal moves its pieces', await reached(0) && await reached(1));
      await page.waitForFunction(() => xiangqi.match.count === 2 && !xiangqi.view.moving, null, { timeout: 9000 }); await mine(page); await page.click('#b-undo');
      const [fx, fy] = await spot(page, 1, 9), [tx, ty] = await spot(page, 2, 7);
      await page.mouse.move(fx, fy); await page.mouse.down(); await page.mouse.move((fx + tx) / 2, (fy + ty) / 2); await page.mouse.move(tx, ty); await page.mouse.up();
      check('a piece can be drawn to its place', (await log(page)).split(',')[0] === String(move(at(1, 9), at(2, 7))));
      await page.waitForFunction(() => xiangqi.match.count === 2, null, { timeout: 9000 }); await mine(page);
      await page.click('#b-hint'); await page.waitForFunction(() => xiangqi.picked >= 0, null, { timeout: 9000 });
      check('a hint picks a piece and says the move', /提示/.test(await page.textContent('#say')), await page.textContent('#say'));
      const was = await log(page);
      await page.reload(); await page.click('#resume'); check('a match that was left goes on', (await log(page)) === was); check('and the hands are still on', await page.evaluate(() => xiangqi.hands));
      // The end.
      await set(page, nearly); await mine(page); await press(8, 2); await press(8, 0);
      await page.waitForTimeout(700); await page.screenshot({ path: 'dist/out/xiangqi-mate.png' });
      await done(page); check('mate is told', /赢/.test(await page.textContent('#result')) && /将死/.test(await page.textContent('#why')), await page.textContent('#why'));
      await page.waitForTimeout(200); await page.screenshot({ path: 'dist/out/xiangqi-end.png' });
      { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'xiangqi' && r.r === 'won' && !!r.n?.length, JSON.stringify(r)); }
      await page.click('#see'); check('the board can be looked at again', await page.isHidden('#sum')); await page.click('#see');
      await page.click('#home'); check('a match that is over is not offered again', await page.isHidden('#resume'));
      // Two at one screen.
      await page.click('#levels button >> nth=4'); await page.click('#start'); await mine(page);
      await press(7, 7); await press(4, 7); await mine(page); await press(7, 0); await press(6, 2);
      check('two at one screen move in turn', await page.evaluate(() => xiangqi.match.count) === 2 && await page.isHidden('#ask'));
      await page.click('#pause'); check('it can be paused', await page.isVisible('#paused')); await page.click('#p-give'); await done(page);
      check('and given up', /黑/.test(await page.textContent('#result')), await page.textContent('#result'));
      // Black sits at the bottom when the other one goes first, and a draw can be asked for.
      await page.click('#home'); await page.click('#levels button >> nth=0'); await page.click('#firsts button >> nth=1'); await page.click('#skins button >> nth=1'); await page.click('#start'); await mine(page);
      check('whoever goes second has black at the bottom', await page.evaluate(() => xiangqi.me === 1 && xiangqi.match.count === 1 && xiangqi.view.spot(4)[1] > xiangqi.view.spot(85)[1]));
      await page.screenshot({ path: 'dist/out/xiangqi-black.png' });
      await page.click('#pause'); await page.click('#p-draw'); await page.waitForFunction(() => xiangqi.mine, null, { timeout: 5000 });
      check('the computer says no to an early draw', /./.test(await page.textContent('#say')) && !(await page.evaluate(() => xiangqi.match.end)), await page.textContent('#say'));
      check('page: nothing went wrong', !page.wrong.length, page.wrong.join());
    },
    async keys() {
      const page = await open(), key = async (...k) => { for (const x of k) { await page.keyboard.down(x); await page.waitForTimeout(40); await page.keyboard.up(x); await page.waitForTimeout(40); } }, to = async (x, y) => { for (let i = 0; i < 20; i++) { const c = await page.evaluate(() => xiangqi.cursor), dx = x - (c % 9), dy = y - Math.floor(c / 9); if (c >= 0 && !dx && !dy) return; await key(c < 0 ? 'ArrowUp' : dx > 0 ? 'ArrowRight' : dx < 0 ? 'ArrowLeft' : dy > 0 ? 'ArrowDown' : 'ArrowUp'); } };
      await page.focus('#levels button:nth-child(4)'); await key('Enter'); check('keys: the expert is chosen', await page.textContent('#levels [aria-pressed=true]') === '高手'); await page.focus('#levels button:nth-child(2)'); await key('Enter');
      await page.focus('#start'); await key('Enter'); await mine(page);
      await to(7, 7); await key('Enter'); check('keys: Enter picks', await page.evaluate(() => xiangqi.picked) === at(7, 7));
      await key('KeyX'); check('keys: X puts it back', await page.evaluate(() => xiangqi.picked) === -1);
      await key('Enter'); await to(4, 7); await page.screenshot({ path: 'dist/out/xiangqi-keys.png' }); await key('Enter');
      check('keys: and moves', (await log(page)).split(',')[0] === CANNON, await log(page));
      await page.waitForFunction(() => xiangqi.match.count === 2, null, { timeout: 9000 }); await mine(page);
      await key('KeyU'); check('keys: U takes it back', (await log(page)) === '');
      await key('KeyH'); await page.waitForFunction(() => xiangqi.picked >= 0, null, { timeout: 9000 }); check('keys: H gives a hint, and Enter does it', true);
      await key('Enter'); check('keys: the cursor waits where the hint goes', await page.evaluate(() => xiangqi.match.count) >= 1);
      await key('Escape'); check('keys: Escape pauses', await page.isVisible('#paused')); check('keys: and says what the keys do', /H/.test(await page.textContent('#paused .keys')), await page.textContent('#paused .keys')); await key('Escape'); check('keys: and goes on', await page.isHidden('#paused'));
      check('keys: nothing went wrong', !page.wrong.length, page.wrong.join());
    },
    async pad() {
      const { plug } = await import(pathToFileURL('test/gamepad.mjs').href);
      const page = await fresh(), pad = await plug(page, 'xbox'); await page.goto(url);
      const to = async (x, y) => { for (let i = 0; i < 20; i++) { const c = await page.evaluate(() => xiangqi.cursor), dx = x - (c % 9), dy = y - Math.floor(c / 9); if (c >= 0 && !dx && !dy) return; await pad.press(c < 0 ? 'up' : dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up'); } };
      await pad.press('up'); await page.focus('#levels button:nth-child(3)'); await pad.press('right', 'south'); await pad.frames(3); if (await page.evaluate(() => document.activeElement.textContent) !== '高手') await pad.press('right'); await pad.press('south');
      check('pad: the expert is chosen', await page.textContent('#levels [aria-pressed=true]') === '高手', await page.textContent('#levels [aria-pressed=true]')); await page.focus('#levels button:nth-child(2)'); await pad.press('south');
      await page.focus('#start'); await pad.press('south'); await mine(page); await pad.frames(3);
      check('pad: the button at the bottom begins', await page.evaluate(() => xiangqi.mode) === 'play');
      check('pad: its own names are on the buttons', /X/.test(await page.textContent('#b-hint kbd')) && /LB/.test(await page.textContent('#b-undo kbd')), await page.textContent('#acts'));
      await to(7, 7); await pad.press('south'); check('pad: a piece is picked', await page.evaluate(() => xiangqi.picked) === at(7, 7));
      await pad.press('east'); check('pad: and put back', await page.evaluate(() => xiangqi.picked) === -1);
      await pad.press('south'); await to(4, 7); await page.screenshot({ path: 'dist/out/xiangqi-pad.png' }); await pad.press('south');
      check('pad: and moved', (await log(page)).split(',')[0] === CANNON, await log(page));
      await page.waitForFunction(() => xiangqi.match.count === 2, null, { timeout: 9000 }); await mine(page);
      await pad.press('l1'); check('pad: LB takes it back', (await log(page)) === '');
      await pad.press('west'); await page.waitForFunction(() => xiangqi.picked >= 0, null, { timeout: 9000 }); check('pad: X gives a hint', true);
      await pad.stick(1, 0, false, 3); await pad.stick(0, 0); check('pad: the stick moves the cursor too', await page.evaluate(() => xiangqi.cursor) >= 0);
      await pad.press('menu'); check('pad: the menu button pauses', await page.isVisible('#paused')); await pad.frames(3); await page.focus('#p-set'); await pad.press('south'); await pad.frames(3); for (let i = 0; i < 14 && await pad.focus() !== 'hands'; i++) await pad.press('up'); await pad.press('south'); check('pad: the hands are switched on', await page.evaluate(() => xiangqi.hands), await pad.focus()); await pad.press('east'); await page.focus('#on'); await pad.frames(3); await pad.press('south'); check('pad: and goes on', await page.isHidden('#paused'));
      await set(page, nearly); await mine(page); await pad.frames(3); await to(8, 2); await pad.press('south'); await to(8, 0); await pad.press('south'); await done(page); await pad.frames(3); await pad.press('south');
      check('pad: the next match begins from the last page', await page.isHidden('#done') && await page.evaluate(() => xiangqi.match.count) <= 1);
      check('pad: nothing went wrong', !page.wrong.length, page.wrong.join());
    },
    // Real touches, with the game inside a frame as on a shared page.
    touch: () => Promise.all(['iPhone SE', 'iPhone SE landscape', 'iPhone 13'].map(async (name) => {
      const { viewport } = devices[name], page = await (await browser.newContext({ ...devices[name], locale: 'zh-CN' })).newPage(), file = `dist/out/xiangqi-frame-${viewport.width}.html`;
      page.wrong = []; page.on('pageerror', (e) => page.wrong.push(e.message));
      writeFileSync(file, `<meta name="viewport" content="width=device-width"><body style="margin:0"><iframe src="${url}" style="border:0;display:block;width:${viewport.width}px;height:${viewport.height}px"></iframe>`);
      await page.goto(pathToFileURL(file).href);
      const f = page.frames()[1]; await f.waitForSelector('#start');
      const cdp = await page.context().newCDPSession(page), touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
      const tap = async (p) => { await touch('touchStart', p); await touch('touchEnd'); await page.waitForTimeout(60); }, on = async (sel) => { const b = await f.locator(sel).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
      if (await f.isHidden('#levels')) { await tap(await on('[data-unfold=match]')); await page.waitForTimeout(150); }
      await tap(await on('#levels button:nth-child(4)')); check(`${name}: a finger chooses the expert`, await f.textContent('#levels [aria-pressed=true]') === '高手'); await tap(await on('#levels button:nth-child(2)'));
      if (await f.isVisible('[data-fold-close]')) { await tap(await on('[data-fold-close]')); await page.waitForTimeout(150); }
      await tap(await on('#start')); await mine(f);
      check(`${name}: pieces are wide enough for a finger`, await f.evaluate(() => xiangqi.view.u) >= 28, await f.evaluate(() => xiangqi.view.u.toFixed(1)));
      await tap(await spot(f, 7, 7)); check(`${name}: a touch picks`, await f.evaluate(() => xiangqi.picked) === at(7, 7));
      await page.screenshot({ path: `dist/out/xiangqi-touch-${viewport.width}.png` });
      await tap(await spot(f, 4, 7)); check(`${name}: another one moves`, (await log(f)).split(',')[0] === CANNON);
      await f.waitForFunction(() => xiangqi.match.count === 2, null, { timeout: 9000 }); await mine(f);
      await tap(await on('#b-undo')); check(`${name}: a move is taken back`, (await log(f)) === '');
      const a = await spot(f, 1, 9), b = await spot(f, 2, 7);
      await touch('touchStart', a); for (let i = 1; i <= 6; i++) { await touch('touchMove', [a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6]); await page.waitForTimeout(30); }
      // Rests a moment before it lets go: after one that flies away a browser leaves out the next click.
      await page.waitForTimeout(150); await touch('touchEnd');
      check(`${name}: a piece follows the finger to its place`, (await log(f)).split(',')[0] === String(move(at(1, 9), at(2, 7))), await log(f));
      await tap(await on('#pause')); check(`${name}: it can be paused`, await f.isVisible('#paused'));
      check(`${name}: nothing went wrong`, !page.wrong.length, page.wrong.join());
      rmSync(file);
    })),
    // Every language on every screen: nothing cut off, nothing over something else.
    async words() {
      const screens = { desk: [1280, 760], small: [1024, 600], tablet: [820, 1180], up: [390, 664], tiny: [320, 568], tall: [412, 915], lie: [750, 342], low: [568, 320] };
      await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt'].filter((l) => !process.argv[3] || l.startsWith(process.argv[3])).map(async (lang) => {
        const file = `dist/xiangqi/test-${lang}.html`, bad = [];
        writeFileSync(file, readFileSync('dist/xiangqi/index.html', 'utf8').replace('<html lang="zh-CN">', `<html lang="${lang}" data-hall="games.html">`));
        const page = await open({ locale: 'ja-JP', reducedMotion: 'reduce' }, pathToFileURL(file).href);
        if (!(await page.evaluate(() => document.querySelector('a.hall').getAttribute('href') === 'games.html' && document.getElementById('lang').hidden && !document.body.innerText.includes('undefined')))) bad.push('not its own page');
        for (const [name, [width, height]] of Object.entries(screens)) {
          await page.setViewportSize({ width, height });
          const look = async (what) => {
            await page.waitForTimeout(60);
            bad.push(...(await page.evaluate(() => {
              const out = [], box = (e) => e.getBoundingClientRect(), seen = (q) => [...document.querySelectorAll(q)].filter((e) => { const r = box(e); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden'; }), say = (e) => `${e.id || e.className || e.tagName} "${e.textContent.slice(0, 24)}"`;
              const page = document.querySelector('#settings:not([hidden])') ?? document.querySelector('.page:not([hidden])');
              if (page) { if (page.scrollWidth > page.clientWidth + 1) out.push('scrolls sideways'); for (const e of page.querySelectorAll('button, h1, h2, h3, p, b')) if (e.textContent && e.clientWidth && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(`cut: ${say(e)}`); return out; }
              for (const e of seen('#game > *, #acts button')) { const r = box(e); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`outside: ${say(e)}`); }
              for (const e of seen('#acts button, .plate, #say')) if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) out.push(`cut: ${say(e)}`);
              for (const e of seen('#acts button')) if (box(e).height < 42) out.push(`low: ${say(e)}`);
              for (const p of seen('.plate')) for (const e of p.querySelectorAll('b, .side, .got')) { const r = box(e), q = box(p); if (r.width && (r.top < q.top || r.bottom > q.bottom || r.right > q.right)) out.push(`sticks out: ${say(e)}`); }
              const parts = seen('#space, .plate, #say, #acts button');
              for (const [i, a] of parts.entries()) for (const b of parts.slice(i + 1)) { const p = box(a), q = box(b); if (p.left < q.right - 2 && p.right > q.left + 2 && p.top < q.bottom - 2 && p.bottom > q.top + 2) out.push(`${say(a)} over ${say(b)}`); }
              return [...new Set(out)];
            })).map((x) => `${name} ${what}: ${x}`));
            if (process.env.SHOTS || ['tiny', 'low'].includes(name)) await page.screenshot({ path: `dist/out/xiangqi-${lang}-${name}-${what}.png` });
          };
          await page.reload(); await look('title'); await page.click('#set'); await look('settings'); await page.click('#settings [data-do=close]');
          await page.click('#read'); await look('rules'); await page.click('#close');
          await page.evaluate(() => { xiangqi.film(); xiangqi.start(); xiangqi.frame(0.1); }); await look('begin');
          // Late in a match, with nearly everything taken and red in check: as much as there can be to say.
          await page.evaluate((log) => { xiangqi.set({ log: [...log, 26 * 90 + 17, 4 * 90 + 3] }, 0); xiangqi.frame(1); xiangqi.frame(1); xiangqi.frame(0.01); }, nearly); await look('late');
          await page.evaluate(() => { xiangqi.set({ log: [], given: { winner: 1, why: 'gave' } }, 0); for (let i = 0; i < 20; i++) xiangqi.frame(0.1); }); await look('end');
        }
        check(`${lang}: fits on all screens`, !bad.length && !page.wrong.length, [...bad.slice(0, 14), ...page.wrong].join('\n      '));
        rmSync(file);
      }));
    },
  };
  await Promise.all(pages.map((p) => jobs[p]().catch((e) => check(p, false, e.stack))));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
