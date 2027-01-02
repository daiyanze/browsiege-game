// Chess: the rules against known counts, the computer player, then the page with the mouse, keys, a gamepad and fingers, then every language on every screen.
// Needs `bun build.mjs --chess` first. `rules`, `bots`, `wasm`, `page`, `keys`, `pad`, `touch` or `words` runs one part.
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2], part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const load = async (lines) => { const out = await build({ stdin: { contents: lines, resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false }); return import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64')); };
const { Board, Game, HOUSE, PLAIN, Search, ahead, mind, put, from, to, turns, tune, decide, lead, SKILLS, game, KIND } = await load("export * from './games/chess/src/rules'; export * from './games/chess/src/bots'; export * from './games/chess/src/game'; export { KIND } from './games/chess/src/mods';");
const name = (s) => 'abcdefgh'[s & 7] + ((s >> 3) + 1), text = (m) => name(from(m)) + name(to(m)) + ['', '', 'n', 'b', 'r', 'q'][turns(m)];
/** Plays moves such as e2e4 or b7b8q. False at the first that is not allowed. */
const play = (g, moves) => moves.split(' ').every((t) => { const m = g.moves().find((x) => text(x) === t); return m !== undefined && g.act(g.turn, m); });
const can = (g, t) => g.moves().some((m) => text(m) === t);
const why = (g) => g.s.end && `${g.s.end.why} ${g.s.end.won}`;

if (part('rules')) {
  // How many different games there are after so many moves: numbers that everybody who has written chess has found the same.
  const count = (b, d) => { let n = 0; for (const m of b.tries()) { const t = new Board().copy(b); t.go(m); if (!t.check(b.turn)) n += d > 1 ? count(t, d - 1) : 1; } return n; };
  for (const [what, fen, deep, want] of [
    ['the beginning', `${PLAIN} w KQkq - 0 1`, 4, 197281],
    ['castling and pins', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
    ['taking in passing', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238],
    ['pawns that become something else', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467],
    ['a bit of everything', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
  ]) { const n = count(Board.read(fen), deep); check(`all moves are found: ${what}`, n === want, `${n}`); }
  let g = Game.start();
  check('twenty moves at first, and a board is written as it was read', g.moves().length === 20 && g.s.now === `${PLAIN} w KQkq - 0 1`);
  check('the shortest mate', play(g, 'f2f3 e7e5 g2g4 d8h4') && why(g) === 'mate 1' && !g.moves().length && !play(g, 'a2a3'));
  g = Game.start('7k/5Q2/8/6K1/8/8/8/8 w - - 0 1'); play(g, 'g5g6');
  check('no move but no check is a draw', why(g) === 'stuck -1');
  g = Game.start(); play(g, 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1');
  check('twice is not enough', !g.s.end); play(g, 'f6g8');
  check('the same for the third time is a draw', why(g) === 'repeat -1');
  g = Game.start('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'); play(g, 'h1h2 h8h7 h2h1 h7h8 h1h2 h8h7 h2h1 h7h8');
  check('with the right to castle lost in between it was not the same', !g.s.end);
  g = Game.start('4k3/8/8/8/8/8/4P3/4K2R w K - 99 80'); check('fifty moves without anything', play(g, 'h1h2') && why(g) === 'fifty -1');
  g = Game.start('4k3/8/8/8/8/8/4P3/4K2R w K - 99 80'); check('but a pawn starts it anew', play(g, 'e2e4') && !g.s.end && g.board.quiet === 0);
  for (const [fen, end] of [['4k3/8/8/8/8/8/3n4/4K3', true], ['4kb2/8/8/8/8/8/8/2B1K3', true], ['2b1k3/8/8/8/8/8/8/2B1K3', false], ['4k3/8/8/8/8/8/8/1N2K1N1', false], ['4k3/8/8/8/8/8/4P3/4K3', false]]) check(`too little to mate: ${fen}`, (Game.start(`${fen} w - - 0 1`).s.end?.why === 'bare') === end);
  g = Game.start('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  check('castling moves the rook, too', can(g, 'e1c1') && play(g, 'e1g1') && g.board.at[5] === 4 && g.board.at[7] === 0 && g.board.at[6] === 6 && !can(g, 'e8g8') && can(g, 'e8c8'));
  check('never out of a check', !can(Game.start('4k3/8/8/8/4r3/8/8/R3K2R w KQ - 0 1'), 'e1g1'));
  g = Game.start('4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1'); play(g, 'e2e4');
  check('taken in passing', can(g, 'd4e3') && play(g, 'd4e3') && g.board.at[28] === 0);
  g = Game.start('4k3/8/8/8/3p4/8/4P2P/4K3 w - - 0 1'); play(g, 'e2e4 e8e7 h2h3'); check('only at once', !can(g, 'd4e3'));
  check('a pawn may not be taken in passing if that opens the king', !can(Game.start('8/8/8/8/k2pP2R/8/8/4K3 b - e3 0 1'), 'd4e3'));
  g = Game.start('8/P3k3/8/8/8/8/8/4K3 w - - 0 1');
  check('a pawn becomes one of four', g.moves().filter((m) => from(m) === 48).map(turns).join() === '5,4,3,2' && play(g, 'a7a8n') && g.board.at[56] === 2);
  g = Game.start('R6R/4k3/8/8/8/2N3N1/8/K7 w - - 0 1'); const say = (t) => g.note(g.moves().find((m) => text(m) === t));
  check('moves are written down', say('c3e4') === 'Nce4+' || say('c3e4') === 'Nce4', say('c3e4')); check('which rook', say('a8e8') === 'Rae8+', say('a8e8'));
  g = Game.start(); play(g, 'e2e4 d7d5'); check('a pawn that takes', say('e4d5') === 'exd5'); play(g, 'f1b5'); check('a check that is blocked', say('c7c6') === 'c6' && g.checked);
  g = Game.start(); play(g, 'f2f3 e7e5 g2g4'); check('mate is written down', say('d8h4') === 'Qh4#');

  // What the shared parts see: cells from the top left, and the same after everything was done again.
  const p = game.start(); p.play(p.moves().find((m) => game.from(m) === 52 && game.to(m) === 36));
  check('cells count from the top left', p.at(36) === 1 && p.at(52) === 0 && p.at(0) === -4 && p.at(60) === 6 && p.checked() === -1);
  check('a mod can put pieces, but no king, and none where a king could be taken', p.set(35, -5) && p.at(35) === -5 && !p.set(4, 0) && !p.set(20, 6) && !p.set(0, 1) && !p.set(44, 0) === false);
  tune({ hill: true, checks: 3 });
  g = Game.start('4k3/8/8/8/8/4K3/8/7R w - - 0 1'); check('mod: the king in the middle wins', play(g, 'e3e4') && why(g) === 'hill 0');
  g = Game.start('4k3/8/8/8/8/8/8/K6R w - - 0 1 2 0'); check('mod: the third check wins', play(g, 'h1h8') && why(g) === 'checks 0', why(g));
  check('mod: and the computer sees it', text(decide(Game.start('4k3/8/8/8/8/4K3/8/7R w - - 0 1'), SKILLS[1], 1)).match(/e3[de]4/));
  tune({ hill: false, checks: 0 });
  const bad = (house) => KIND.check({ api: 1, id: 'aa', version: '1.0.0', name: 'a', house }).length > 0;
  check('mod: boards that make no sense are turned down', !bad({ setup: PLAIN }) && bad({ setup: '8/8/8/8/8/8/8/K7' }) && bad({ setup: 'x' }) && bad({ setup: 'Pnbqkbnr/8/8/8/8/8/8/K7' }) && bad({ setup: 'k7/R7/8/8/8/8/8/KR6'.replace('k7/R7', 'k7/8').replace('KR6', 'RK6') }));
}

if (part('bots')) {
  // White or black to move and win, each from a well known collection.
  for (const [fen, want] of [['2rr3k/pp3pp1/1nnqbN1p/3pN3/2pP4/2P3Q1/PPB4P/R4RK1 w - - 0 1', 'Qg6'], ['r1bq2rk/pp3pbp/2p1p1pQ/7P/3P4/2PB1N2/PP3PPR/2KR4 w - - 0 1', 'Qxh7+'], ['5k2/6pp/p1qN4/1p1p4/3P4/2PKP2Q/PP3r2/3R4 b - - 0 1', 'Qc4+'], ['7k/p7/1R5K/6r1/6p1/6P1/8/8 w - - 0 1', 'Rb7'], ['3q1rk1/p4pp1/2pb3p/3p4/6Pr/1PNQ4/P1PB1PP1/4RRK1 b - - 0 1', 'Bh2+'], ['2br2k1/2q3rn/p2NppQ1/2p1P3/Pp5R/4P3/1P3PPP/3R2K1 w - - 0 1', 'Rxh7']]) { const g = Game.start(fen), m = g.note(decide(g, SKILLS[2], 1)); check(`the hard one finds ${want}`, m === want, m); }
  const mate = Game.start('6k1/5ppp/8/8/8/8/8/K3R3 w - - 0 1'); check('every one of them mates in one', SKILLS.every((k) => mate.note(decide(mate, { ...k, slip: 0 }, 4)) === 'Re8#'));
  const g = Game.start(); play(g, 'e2e4 e7e5 g1f3'); const now = JSON.stringify(g.s), a = decide(g, { ...SKILLS[2], book: false }, 5);
  check('it gives the same answer again and leaves the game alone', a === decide(new Game(JSON.parse(now)), { ...SKILLS[2], book: false }, 5) && JSON.stringify(g.s) === now);
  check('openings differ', new Set(Array.from({ length: 12 }, (_, i) => decide(Game.start(), SKILLS[2], i))).size > 1);
  // The quick board of the computer against the same known numbers, and it is as before when a move is taken back.
  const all = (f, d) => { const now = () => [f.sumLow(), f.value(), f.check(), f.moves(0)].join(), n = f.moves(0), list = Array.from({ length: n }, (_, i) => f.move(i)), check = f.check(), was = now(); let sum = 0; for (const m of list) if (f.make(m, check)) { sum += d > 1 ? all(f, d - 1) : 1; f.undo(m); } return was === now() ? sum : NaN; };
  const on = (fen) => { const f = ahead(); put(f, Board.read(fen)); return f; };
  for (const [fen, deep, want] of [['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862], ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238], ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467]]) { const n = all(on(fen), deep); check('the board of the computer knows the same rules', n === want, `${n}`); }
  const trade = (fen, m) => on(fen).trade(m);
  check('a rook for a guarded pawn is a loss, a loose one is not', trade('4k3/2p5/3p4/8/8/8/8/3RK3 w - - 0 1', 3 | (43 << 6)) === -400 && trade('4k3/8/3p4/8/8/8/8/3RK3 w - - 0 1', 3 | (43 << 6)) === 100);
  const base = Game.start('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'), turned = Game.start('r3k2r/pppbbppp/2n2q1P/1P2p3/3pn3/BN2PNP1/P1PPQPB1/R3K2R b KQkq - 0 1');
  check('worth the same from both sides', Math.abs(lead(base) + lead(turned)) < 0.001, `${lead(base)} ${lead(turned)}`);
  let won = 0; for (let i = 0; i < 6; i++) { const x = Game.start(); while (!x.s.end) x.act(x.turn, decide(x, SKILLS[x.turn === i % 2 ? 1 : 0], i * 100 + x.s.moves.length)); if (x.s.end.won === i % 2) won++; }
  check('the normal one beats the easy one', won >= 5, `${won} of 6`);
}

if (part('wasm')) {
  check('mind.wasm.ts is made from mind.ts as it is now (else: bunx syndroo wasm games/chess/src/mind.ts)', spawnSync('bunx', ['syndroo', 'wasm', 'games/chess/src/mind.ts', '--check'], { stdio: 'inherit' }).status === 0);
  check('the computer thinks in WebAssembly', mind.fast);
  const both = (g, nodes) => [false, true].map((no) => { mind.plainly = no; const s = new Search(nodes, g.s.past), l = s.root(g, 40, 20); mind.plainly = false; return JSON.stringify([s.nodes, s.depth, l, lead(g)]); });
  for (const [name, house] of Object.entries({ 'the usual rules': {}, 'the king to the middle': { hill: true }, 'three checks': { checks: 3 }, 'other rules of a mod': { fifty: 8, double: false, castle: false, promote: [2, 5] } })) {
    const was = { ...HOUSE }; tune(house);
    let same = 0, n = 0;
    for (let i = 0; i < 6; i++) { const g = Game.start(); for (let k = 0; k < 6 + i * 9 && !g.s.end; k++) g.act(g.turn, decide(g, SKILLS[0], i * 100 + k)); if (g.s.end) continue; const [a, b] = both(g, 20000); n++; if (a === b) same++; }
    tune(was);
    check(`without WebAssembly the same moves after the same number of positions: ${name}`, n > 2 && same === n, `${same} of ${n}`);
  }
}

const pages = ['page', 'keys', 'pad', 'touch', 'words'].filter(part);
if (pages.length) {
  const url = pathToFileURL('dist/chess/index.html').href;
  const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  const open = async (o = {}, before) => { const c = await browser.newContext({ viewport: { width: 1200, height: 760 }, locale: 'en-GB', ...o }), page = await c.newPage(); page.wrong = []; page.on('pageerror', (e) => page.wrong.push(String(e))); const extra = await before?.(page); await page.goto(url); await page.waitForFunction(() => window.chess); return [page, extra]; };
  const spot = (page, cell) => page.evaluate((c) => { const [x, y] = chess.view.spot(c), r = document.getElementById('board').getBoundingClientRect(); return [r.left + x, r.top + y]; }, cell);
  const still = (page) => page.waitForFunction(() => !chess.view.moving);
  const count = (page) => page.evaluate(() => chess.match.count);
  /** What a mod puts on the board stands in the log, too, so any board can be made with it. This one: a white pawn that is about to reach the end. */
  const edit = (cell, code) => -1 - (cell * 64 + code + 32), PAWN = [edit(8, 1), edit(0, 0)], MATE = 'e2e4 e7e5 d1h5 b8c6 f1c4 g8f6';
  const stand = (page, log) => page.evaluate((log) => chess.set({ log }, 0), log);
  const played = (t) => { const g = Game.start(); play(g, t); return g.s.moves; };
  const mine = (page) => page.waitForFunction(() => chess.mine && !chess.view.moving, null, { timeout: 20000 });
  const run = {
    async page() {
      const [page] = await open();
      await page.click('#levels button:nth-child(4)'); await page.reload(); await page.waitForFunction(() => window.chess);
      check('mouse: the expert is chosen, and again the next time', await page.textContent('#levels [aria-pressed=true]') === 'Expert');
      await page.click('#start'); await still(page); await page.evaluate(() => { chess.tap(48, true); chess.tap(40, true); }); await page.waitForFunction(() => chess.match.count === 2, null, { timeout: 30000 });
      check('mouse: the expert answers, from its worker', await page.evaluate(() => chess.skill === 4 && !chess.thinker.broken)); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForFunction(() => window.chess);
      /** Every piece as it is drawn now. */
      const drawn = () => page.evaluate(() => [1, 2, 3, 4, 5, 6].flatMap((p) => [p, -p]).map((p) => chess.view.icon(p, 64).toDataURL()));
      const badger = await drawn(); check('all twelve pieces look different', new Set(badger).size === 12);
      await page.click('#heroes button:nth-child(23)'); await page.waitForTimeout(200); const squirrel = await drawn();
      check('the king is the animal that was chosen, and then no other piece is', squirrel[10] !== badger[10] && squirrel[8] !== badger[8] && squirrel[0] === badger[0]);
      await page.click('#skins button:nth-child(2)'); const old = await drawn(); check('the old shapes can be chosen', old.every((x, i) => x !== squirrel[i]) && new Set(old).size === 12); await page.click('#skins button:nth-child(1)');
      check('no hand unless it is turned on', await page.evaluate(() => !chess.hands && !chess.view.hand));
      await page.click('#set'); await page.click('#hands'); await page.screenshot({ path: 'dist/out/chess-settings.png' }); check('the settings turn it on', await page.evaluate(() => chess.hands)); await page.keyboard.press('Escape');
      await page.click('#start'); await still(page);
      check('the board fills the window', await page.evaluate(() => { const r = document.getElementById('board').getBoundingClientRect(); return !r.left && !r.top && r.width === innerWidth && r.height === innerHeight && chess.view.u * 8 > innerHeight * 0.93; }));
      await page.mouse.click(...await spot(page, 52));
      check('mouse: a pawn shows its two squares', await page.evaluate(() => chess.view.marks.may.join()) === '44,36' || await page.evaluate(() => [...chess.view.marks.may].sort().join()) === '36,44');
      await page.mouse.click(...await spot(page, 36)); check('mouse: and goes there', await page.evaluate(() => chess.match.p.at(36)) === 1);
      for (const side of [0, 1]) check(`the hand of side ${side} moves its piece`, await page.waitForFunction((side) => chess.view.grip?.side === side, side, { timeout: 9000 }).then(() => true, () => false));
      await mine(page); check('mouse: the computer answers, in a worker', await count(page) === 2 && await page.evaluate(() => !chess.thinker.broken));
      const [a, b] = [await spot(page, 62), await spot(page, 45)];
      await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await page.mouse.move(...b, { steps: 3 }); await page.mouse.up();
      check('mouse: a knight is dragged', await page.evaluate(() => chess.match.p.at(45)) === 2);
      await mine(page); await page.click('#b-undo'); check('mouse: a move is taken back', await count(page) === 2);
      await page.click('#b-hint'); await page.waitForFunction(() => chess.picked >= 0, null, { timeout: 15000 }); check('mouse: a hint is written as a move', /Hint: \S+/.test(await page.textContent('#say')), await page.textContent('#say'));
      await page.reload(); await page.waitForFunction(() => window.chess); await page.click('#resume'); check('mouse: it goes on after the page was closed', await count(page) === 2);
      await stand(page, PAWN); await still(page);
      await page.mouse.click(...await spot(page, 8)); await page.mouse.click(...await spot(page, 0)); check('mouse: a pawn at the end asks for one of four', await page.locator('#ask button').count() === 5 && (await page.locator('#ask button span').allTextContents()).join() === 'Queen,Rook,Bishop,Knight,×');
      await page.screenshot({ path: 'dist/out/chess-turns.png' });
      await page.locator('#ask button').nth(3).click(); check('mouse: and becomes a knight', await page.evaluate(() => chess.match.p.at(0)) === 2);
      await stand(page, played(MATE)); await still(page);
      await page.mouse.click(...await spot(page, 31)); await page.mouse.click(...await spot(page, 13)); await page.waitForSelector('#done:not([hidden])');
      check('mouse: mate ends it', /win/i.test(await page.textContent('#result')) && /not responding/i.test(await page.textContent('#why')), await page.textContent('#why'));
      await page.screenshot({ path: 'dist/out/chess-done.png' });
      check('mouse: it is written into the scores', await page.evaluate(() => JSON.stringify(localStorage).includes('chess')));
      await page.click('#home'); await page.click('#firsts button:nth-child(2)'); await page.click('#start');
      await mine(page); check('mouse: with black the board is turned round and white has begun', await count(page) === 1 && await page.evaluate(() => chess.me === 1 && chess.view.flip)); await page.screenshot({ path: 'dist/out/chess-black.png' });
      check('mouse: nothing went wrong', !page.wrong.length, page.wrong.join());
    },
    async keys() {
      const [page] = await open(); await page.focus('#levels button:nth-child(4)'); await page.keyboard.press('Enter'); check('keys: the expert is chosen', await page.textContent('#levels [aria-pressed=true]') === 'Expert'); await page.focus('#levels button:nth-child(2)'); await page.keyboard.press('Enter'); await page.focus('#start'); await page.keyboard.press('Enter'); check('keys: Enter begins', await page.evaluate(() => chess.mode) === 'play');
      const key = async (...all) => { for (const k of all) { await page.keyboard.down(k); await page.waitForTimeout(45); await page.keyboard.up(k); await page.waitForTimeout(30); } };
      await still(page); await key('ArrowUp'); const c = await page.evaluate(() => chess.cursor);
      check('keys: the cursor begins at one’s own', await page.evaluate((c) => chess.match.p.at(c) > 0, c), `${c}`);
      await key(...Array(Math.max(0, 4 - (c & 7))).fill('ArrowRight'), ...Array(Math.max(0, (c & 7) - 4)).fill('ArrowLeft')); await key('Enter', 'ArrowUp', 'ArrowUp', 'Enter');
      check('keys: a pawn goes two squares', await page.evaluate(() => chess.match.p.at(36)) === 1 , await page.evaluate(() => chess.match.p.g.s.now));
      await mine(page); await key('KeyU'); check('keys: taken back', await count(page) === 0);
      await stand(page, PAWN); await still(page); await page.evaluate(() => { chess.tap(8, true); chess.tap(0, true); }); await page.waitForTimeout(60); await key('ArrowRight', 'Enter'); check('keys: what a pawn becomes is chosen', await page.evaluate(() => chess.match.p.at(0)) === 4, `${await page.evaluate(() => chess.match.p.at(0))}`);
      await key('Escape'); check('keys: a pause', await page.evaluate(() => chess.mode) === 'paused'); await page.screenshot({ path: 'dist/out/chess-paused.png' }); await key('Escape'); check('keys: and on', await page.evaluate(() => chess.mode) === 'play');
      check('keys: nothing went wrong', !page.wrong.length, page.wrong.join());
    },
    async pad() {
      const [page, pad] = await open({}, (p) => plug(p));
      await pad.press('up'); await page.focus('#levels button:nth-child(3)'); await pad.press('right', 'south'); check('pad: the expert is chosen', await page.textContent('#levels [aria-pressed=true]') === 'Expert', await page.textContent('#levels [aria-pressed=true]')); await page.focus('#levels button:nth-child(2)'); await pad.press('south');
      await pad.press('up'); await pad.press('menu'); if (await page.evaluate(() => chess.mode) !== 'play') { await page.focus('#start'); await pad.press('south'); }
      check('pad: it begins', await page.evaluate(() => chess.mode) === 'play'); await still(page); await pad.frames(3);
      await pad.press('up'); const c = await page.evaluate(() => chess.cursor); for (let x = c & 7; x !== 4; x += x < 4 ? 1 : -1) await pad.press(x < 4 ? 'right' : 'left');
      await pad.press('south', 'up', 'up', 'south'); check('pad: a pawn goes two squares', await page.evaluate(() => chess.match.p.at(36)) === 1, await page.evaluate(() => chess.match.p.g.s.now));
      await mine(page); await page.screenshot({ path: 'dist/out/chess-pad.png' }); await pad.press('l1'); check('pad: taken back', await count(page) === 0);
      await pad.press('west'); await page.waitForFunction(() => chess.picked >= 0, null, { timeout: 15000 }); check('pad: a hint', true); await pad.press('east'); check('pad: put back', await page.evaluate(() => chess.picked) === -1);
      await stand(page, PAWN); await still(page); await page.evaluate(() => { chess.tap(8, true); chess.tap(0, true); }); await pad.frames(4); await pad.press('right', 'south'); check('pad: what a pawn becomes is chosen', [2, 3, 4, 5].includes(await page.evaluate(() => chess.match.p.at(0))));
      await pad.press('menu'); check('pad: a pause', await page.evaluate(() => chess.mode) === 'paused'); check('pad: nothing went wrong', !page.wrong.length, page.wrong.join());
    },
    async touch() {
      for (const [w, h] of [[390, 844], [844, 390]]) {
        const [page] = await open({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), at = `touch ${w}×${h}`;
        if (await page.isHidden('#levels')) await page.tap('[data-unfold=match]'); await page.tap('#levels button:nth-child(4)'); check(`${at}: a finger chooses the expert`, await page.textContent('#levels [aria-pressed=true]') === 'Expert'); await page.tap('#levels button:nth-child(2)'); if (await page.isVisible('[data-fold-close]')) await page.tap('[data-fold-close]');
        await page.tap('#start'); await still(page); await page.touchscreen.tap(...await spot(page, 52)); await page.touchscreen.tap(...await spot(page, 36)); check(`${at}: a pawn goes where the finger says`, await page.evaluate(() => chess.match.p.at(36)) === 1);
        await mine(page); check(`${at}: the computer answers`, await count(page) === 2); check(`${at}: a square is wide enough for a finger`, await page.evaluate(() => chess.view.u) >= 42, `${await page.evaluate(() => chess.view.u)}`);
        await page.screenshot({ path: `dist/out/chess-touch-${w}.png` });
        await stand(page, PAWN); await still(page); await page.touchscreen.tap(...await spot(page, 8)); await page.touchscreen.tap(...await spot(page, 0)); await page.tap('#ask button'); check(`${at}: a queen is chosen`, await page.evaluate(() => chess.match.p.at(0)) === 5);
        await page.tap('#pause'); check(`${at}: a pause`, await page.isVisible('#paused')); check(`${at}: nothing went wrong`, !page.wrong.length, page.wrong.join()); await page.context().close();
      }
    },
    async words() {
      for (const lang of ['zh', 'en', 'fr', 'de', 'pt']) for (const [w, h] of [[1200, 760], [844, 390], [390, 844], [320, 568]]) {
        const [page] = await open({ viewport: { width: w, height: h }, locale: lang, hasTouch: w < 1000, isMobile: w < 1000 }), bad = [];
        const look = async (what) => { const b = await page.evaluate(() => [...document.querySelectorAll('h1,h2,p,button,a,.plate b,.side')].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -0.5 || r.right > innerWidth + 0.5 || (e.matches('button,a,h1,h2') && e.scrollWidth > e.clientWidth + 1)); }).map((e) => e.id || e.textContent.slice(0, 20))); if (b.length) bad.push(`${what}: ${b.join()}`); };
        await look('title'); if (w === 390) await page.screenshot({ path: `dist/out/chess-title-${lang}.png` });
        await page.evaluate(() => document.getElementById('read').click()); await look('rules'); if (w === 390 && lang === 'de') await page.screenshot({ path: 'dist/out/chess-rules.png' }); await page.evaluate(() => document.getElementById('close').click());
        await page.evaluate(() => document.getElementById('start').click()); await still(page); await look('game');
        await stand(page, PAWN); await page.evaluate(() => { chess.tap(8, true); chess.tap(0, true); }); await look('ask'); await page.evaluate(() => document.querySelector('#ask button').click());
        await stand(page, played(MATE)); await still(page); await page.evaluate(() => { chess.tap(31, true); chess.tap(13, true); }); await page.waitForSelector('#done:not([hidden])'); await look('done');
        check(`words: ${lang} fits ${w}×${h}`, !bad.length && !page.wrong.length, [...bad, ...page.wrong].join(' | ')); await page.context().close();
      }
    },
  };
  for (const p of pages) try { await run[p](); } catch (e) { check(`${p}: goes all the way`, false, String(e).slice(0, 400)); }
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
