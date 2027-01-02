// Mahjong: what hands are worth, the rules and the computer players on their own, then the page with the mouse, keys, a gamepad and fingers, then every language on every screen.
// Needs `bun build.mjs --mahjong` first. `hands`, `rules`, `bots`, `page`, `keys`, `pad`, `touch` or `words` runs one part.
import { pick, rules, shut } from '../../test/menu-way.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { carpetSeen } from '../../test/carpet.mjs';
import { steadyWrong, uprightWrong } from '../../test/upright.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2], part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/mahjong/src/rules'; export * from './games/mahjong/src/bots'; export * from './games/mahjong/src/tiles'; export * as gb from './games/mahjong/src/gb'; export * as sc from './games/mahjong/src/sc'; export { WORDS } from './games/mahjong/src/words'; export { fanName } from './games/mahjong/src/fans';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, sight, decide, hint, SKILLS, parse, tilesOf, kindOf, suitOf, gb, sc, WORDS, fanName } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const LANGS = ['zh', 'en', 'fr', 'de', 'pt'], add = (l) => l.reduce((a, b) => a + b, 0);
/** A hand with these tiles for the four seats, and then these from the wall. Seat 0 deals and has 14. */
function table(rule, hands, wall = '', { without = [-1, -1, -1, -1], left = 40 } = {}) {
  const g = Game.start(1, rule, 4, false), used = new Map(), h = [0, 1, 2, 3].map((p) => hands[p] ?? '').map((t) => tilesOf(parse(t), used)), w = tilesOf(parse(wall), used), taken = new Set([...h.flat(), ...w]);
  const rest = Array.from({ length: rule === 'gb' ? 136 : 108 }, (_, i) => i).filter((c) => !taken.has(c));
  while (h.some((x, p) => x.length < 13 + +!p)) { const p = h.findIndex((x, q) => x.length < 13 + +!q); h[p].push(rest.pop()); }
  Object.assign(g.s, { dealer: 0, first: 0, turn: 0, phase: 'turn', hands: h, drawn: h[0].at(-1), spare: false, flowers: [[], [], [], []], without, wall: [...w, ...rest].slice(0, left) });
  return g;
}
const drop = (g, p, t) => g.act(p, { do: 'drop', tile: g.s.hands[p].find((c) => kindOf(c) === parse(t)[0]) });
/** Plays a whole game between computers. */
function whole(seed, skills, rule, length = 4) {
  const g = Game.start(seed, rule, length);
  for (let n = 0; g.s.phase !== 'over'; n++) {
    if (n > 9000) return null;
    if (g.s.phase === 'scored') { g.deal(); continue; }
    const p = g.turns()[0];
    if (!g.act(p, decide(sight(g, p), SKILLS[skills[p]], seed * 999 + n))) return null;
  }
  return g;
}

if (part('hands')) {
  // Checked once against PyMahjongGB, see README.md.
  const all = JSON.parse(readFileSync('games/mahjong/hands.test.json', 'utf8')), wrong = [];
  for (const [melds, hand, last, flags, seat, round, points] of all) {
    const [self, fourth, kong, end] = [...String(flags).padStart(4, '0')].map((x) => x === '1'), T = { c: 'chow', p: 'pung', k: 'kong' };
    const w = gb.score({ melds: melds.map(([t, k]) => ({ t: T[t[0]], k, hidden: t[1] === 'h' })), hand, last, self, fourth, kong, end, seat, round, flowers: 0 });
    if ((w?.points ?? 0) !== points) wrong.push(`${JSON.stringify(melds)} ${hand} ${last}: ${w?.points} instead of ${points}`);
  }
  check(`${all.length} hands are worth what they should be by the official rules`, !wrong.length, wrong.slice(0, 5).join('; '));
  const s = (hand, last, more = {}) => sc.score({ melds: [], hand: parse(hand), last: parse(last)[0], self: false, without: -1, ...more }, 8)?.points ?? 0;
  const pung = (t) => ({ t: 'pung', k: parse(t)[0] });
  check('Sichuan: plain, pungs, pairs, one suit', [s('123456m11789p22p', '1p'), s('111222m333p444p5p', '5p'), s('1122m3344p5566p7p', '7p'), s('1231234567899m', '9m')].join() === '1,2,4,4', [s('123456m11789p22p', '1p'), s('111222m333p444p5p', '5p'), s('1122m3344p5566p7p', '7p'), s('1231234567899m', '9m')].join());
  check('Sichuan: doubles, and never more than eight', s('1122m3344p5555p7p', '7p') === 8 && s('1111222233334m', '4m') === 8 && s('5p', '5p', { melds: ['1m', '2m', '3p', '4p'].map(pung) }) === 4 && s('123456m11789p22p', '1p', { kong: 'rob', end: true }) === 4);
  check('Sichuan: no third suit, and not the one that was given up', !s('123m456p789s11m22p', '2p') && !s('123456m11789p22p', '1p', { without: 1 }));
  const bad = []; for (const f of [...Object.keys(gb.FANS), ...Object.keys(sc.LOTS)]) for (const l of LANGS) if (!fanName(f, l) || fanName(f, l) === f) bad.push(`${f} ${l}`);
  check('everything that counts has a name in five languages', !bad.length && Object.keys(gb.FANS).length === 82, bad.join() || Object.keys(gb.FANS).length);
}
if (part('rules')) {
  const g = Game.start(5), all = [...g.s.hands.flat(), ...g.s.wall, ...g.s.flowers.flat()];
  check('144 tiles, 13 each and 14 for who deals', new Set(all).size === 144 && g.s.hands.every((h, p) => h.length === 13 + +(p === g.s.dealer)));
  check('no flower stays in a hand', g.s.hands.flat().every((c) => suitOf(kindOf(c)) < 4));
  {
    const t = table('gb', ['123m456m789m1234p5z', '23p55z', '5z5z11s']);
    check('a tile of another is not mine to throw', !t.act(0, { do: 'drop', tile: t.s.hands[1][0] }) && !t.act(1, { do: 'drop', tile: t.s.hands[1][0] }));
    drop(t, 0, '1p');
    check('the next one may chow', t.may(1).chows.join() === '9' && !t.may(3).pass, JSON.stringify(t.may(1)));
    t.act(1, { do: 'chow', k: 9 });
    check('then throws without drawing', t.s.turn === 1 && t.s.hands[1].length === 11 && !t.s.rivers[0].length && t.s.melds[1][0].tiles.length === 3 && !t.may(1).win, JSON.stringify(t.worth(1, 52, 0)));
  }
  {
    const t = table('gb', ['5p123456789m1234s', '46p', '55p', '46p']); drop(t, 0, '5p');
    check('a pung goes before a chow, and both are asked', t.turns().join() === '1,2');
    t.act(1, { do: 'chow', k: 12 }); check('the chow waits for the other', t.s.phase === 'claim' && t.s.quiet);
    t.act(2, { do: 'pung' }); check('and the pung gets it', t.s.turn === 2 && t.s.melds[2][0]?.t === 'pung' && !t.s.melds[1].length && t.s.hands[1].length === 13);
  }
  {
    const t = table('gb', ['5p9m123456m12345s', '123456789m99m46p', '55p', '123m123p123s11m46p']); drop(t, 0, '5p');
    check('both could win: only the nearest does', t.may(1).win && t.act(1, { do: 'win' }) && t.s.phase === 'scored' && t.s.wins.length === 1 && t.s.wins[0].p === 1);
    const n = t.s.wins[0].points; check('who threw it pays eight and the points, the others eight', t.s.now.join() === [-8 - n, 24 + n, -8, -8].join(), t.s.now.join());
    t.deal(); check('the next one deals', t.s.hand === 1 && t.s.dealer === 1);
  }
  {
    const t = table('gb', ['5p1379m1379s123z1p', '678m234m234s11z46p']); drop(t, 0, '5p');
    check('seven points are not enough', t.ready(1).some((w) => w.k === 13 && !w.points) && !t.may(1).win, JSON.stringify(t.worth(1, 52, 0)));
  }
  {
    const t = table('gb', ['1111m23456789p12z'], '9p3s'), end = t.s.wall.at(-1);
    check('a hidden kong draws from the back', t.act(0, { do: 'kong', k: 0 }) && t.s.hands[0].includes(end) && t.s.turn === 0 && t.s.spare && t.s.melds[0][0].hidden);
    check('nobody else knows of which kind', sight(t, 1).melds[3][0].k === -1 && sight(t, 1).melds[3][0].tiles.every((c) => c < 0));
  }
  {
    const t = Game.start(3, 'sc', 4, true), before = t.s.hands.map((h) => [...h]), three = (p) => { for (const s of [0, 1, 2]) { const l = before[p].filter((c) => suitOf(kindOf(c)) === s); if (l.length > 2) return l.slice(0, 3); } }, give = before.map((_, p) => three(p));
    check('Sichuan: 108 tiles, three of one suit change hands', t.s.phase === 'swap' && t.s.wall.length === 56 && !t.act(0, { do: 'swap', tiles: [before[0].find((c) => suitOf(kindOf(c)) === 0), ...before[0].filter((c) => suitOf(kindOf(c)) === 1).slice(0, 2)] }));
    for (const p of [0, 1, 2, 3]) t.act(p, { do: 'swap', tiles: give[p] });
    check('all at the same time, all the same way', t.s.phase === 'void' && give.every((l, p) => l.every((c) => t.s.hands[(p + t.s.way) % 4].includes(c))));
    for (const p of [0, 1, 2]) t.act(p, { do: 'void', suit: 0 });
    check('nobody sees a suit before all have chosen', t.s.phase === 'void' && sight(t, 3).without.join() === '-1,-1,-1,-1'); t.act(3, { do: 'void', suit: 0 });
    const d = t.s.turn, bad = t.s.hands[d].filter((c) => suitOf(kindOf(c)) === 0); check('and that suit has to go first', t.s.phase === 'turn' && (!bad.length || t.may(d).drops.length === bad.length));
  }
  {
    const no = [2, 2, 2, 2], t = table('sc', ['5p1233445667788m', '123456789m11m46p', '111222888p99p46p', '9m'], '', { without: no }); drop(t, 0, '5p');
    check('Sichuan: two win with the same tile, and they play on', t.act(1, { do: 'win' }) && t.s.phase === 'claim' && t.act(2, { do: 'win' }) && t.s.wins.length === 2 && t.s.phase === 'turn' && t.s.turn === 3, `${t.s.phase} ${t.s.turn}`);
    check('only who threw it pays', t.s.now[3] === 0 && t.s.now[0] === -add(t.s.wins.map((w) => w.points)) && add(t.s.now) === 0);
  }
  {
    const t = table('sc', ['1111m23456789p12m', '', '', ''], '', { without: [2, -1, -1, -1] }); t.act(0, { do: 'kong', k: 0 });
    check('Sichuan: a hidden kong gets two from everybody', t.s.now.join() === '6,-2,-2,-2');
    const u = table('sc', ['555m1234678p999p1m', '5m'], '', { without: [2, 2, 2, 2], left: 1 }); drop(u, 0, '1m');
    while (u.s.phase === 'claim') u.act(u.turns()[0], { do: 'pass' }); u.act(1, { do: 'drop', tile: u.may(1).drops[0] }); for (let i = 0; u.s.phase === 'claim' && i < 9; i++) u.act(u.turns()[0], { do: 'pass' });
    check('Sichuan: at the end who is not ready pays who is', u.s.phase === 'scored' && !u.s.wins.length && u.s.pays.every((x) => x.why !== 'ready' || (x.n > 0 && u.ready(x.to).length && !u.ready(x.from).length)) && u.s.pays.length > 0 && add(u.s.now) === 0, JSON.stringify([u.s.now, u.s.phase, u.s.pays, u.s.hands.map((h) => h.length), u.ready(0)]));
  }
}
if (part('bots')) {
  for (const rule of ['gb', 'sc']) {
    let fine = 0, wins = 0; const first = whole(1, [1, 0, 2, 1], rule);
    for (let i = 1; i <= 8; i++) { const g = whole(i, [i % 3, 1, 0, 2], rule); if (g && g.s.hand === 3 && add(g.s.total) === 0) { fine++; wins += add(g.s.won); } }
    check(`${rule}: eight games end and no point gets lost`, fine === 8 && wins > 16, `${wins} wins`);
    check(`${rule}: the same seed plays the same game`, JSON.stringify(whole(1, [1, 0, 2, 1], rule).s) === JSON.stringify(first.s));
    // Whatever the others hold, the same view gives the same answer.
    let peeks = 0;
    for (let i = 1; i < 14; i++) {
      const g = Game.start(i, rule, 4); for (let n = 0; n < i * 4 && !['scored', 'over'].includes(g.s.phase); n++) { const p = g.turns()[0]; g.act(p, decide(sight(g, p), SKILLS[1], n)); }
      const p = g.turns()[0]; if (p === undefined) continue;
      const h = structuredClone(g.s), a = (p + 1) % 4, b = (p + 2) % 4; [h.hands[a], h.wall] = [h.wall.slice(0, h.hands[a].length), [...h.hands[a], ...h.wall.slice(h.hands[a].length)]]; h.hands[b].reverse();
      if (JSON.stringify(decide(sight(g, p), SKILLS[2], 3)) !== JSON.stringify(decide(sight(new Game(h), p), SKILLS[2], 3))) peeks++;
    }
    check(`${rule}: nobody looks into the hands of others or the wall`, !peeks);
  }
  const t = table('gb', ['123m456p789s11z22z', '', '', '']); t.s.hands[0] = tilesOf(parse('123m456m789m1123p5z')); t.s.drawn = t.s.hands[0].at(-1);
  check('a hint throws what does not fit', hint(sight(t, 0)).do === 'drop' && kindOf(hint(sight(t, 0)).tile) === 31, JSON.stringify(hint(sight(t, 0))));
}

const pages = ['page', 'keys', 'pad', 'touch', 'words'].filter(part);
if (pages.length) {
  const { chromium, devices } = createRequire('/')('playwright');
  const browser = await chromium.launch(), url = pathToFileURL('dist/mahjong/index.html').href;
  const open = async (opts = {}, to = url) => { const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 }, locale: 'zh-CN', ...opts })).newPage(); page.wrong = []; page.on('pageerror', (e) => page.wrong.push(e.message)); await page.goto(to); return page; };
  const turn = (f) => f.waitForFunction(() => mahjong.mine && !document.querySelector('#hand.dealt'), null, { timeout: 20000 });
  const WHO = ['badger', 'opossum', 'owl', 'fox'];
  /** A known table: `me` holds 14 and is to play. Or the owl to the left has just thrown `claim`. */
  const set = (f, me, { rule = 'gb', claim = '', melds = [], rivers = 0, who = WHO, total = [0, 0, 0, 0] } = {}) => f.evaluate(({ me, rule, claim, melds, rivers, who, total }) => {
    const { Game, parse, tilesOf } = mahjong, g = Game.start(1, rule, 4, false), used = new Map(), mine = tilesOf(parse(me), used), laid = melds.map((t) => tilesOf(parse(t), used)), [last] = claim ? tilesOf(parse(claim), used) : [-1], gone = new Set([...mine, ...laid.flat(), last]);
    const rest = Array.from({ length: rule === 'gb' ? 136 : 108 }, (_, i) => i).filter((c) => !gone.has(c)).sort((a, b) => ((a * 7919) % 211) - ((b * 7919) % 211)), take = (n) => rest.splice(0, n);
    Object.assign(g.s, { dealer: 0, first: 0, flowers: [[], take(0), [], []], without: rule === 'sc' ? [2, 0, 1, 2] : [-1, -1, -1, -1], total, hands: [mine, take(13), take(13), take(13)], melds: [laid.map((tiles) => ({ t: tiles.length > 3 ? 'kong' : tiles[0] >> 2 === tiles[1] >> 2 ? 'pung' : 'chow', k: tiles[0] >> 2, tiles, from: 3 })), [], [], []], rivers: [take(rivers), take(rivers), take(rivers), take(rivers)], phase: 'turn', turn: claim ? 3 : 0, drawn: claim ? -1 : mine.at(-1), spare: false });
    if (claim) g.s.hands[3].push(last);
    g.s.wall = rest.filter((c) => c < 136);
    if (claim) { g.s.hands[1] = g.s.hands[1].filter((c) => c >> 2 !== last >> 2); g.act(3, { do: 'drop', tile: last }); }
    mahjong.set(g, who);
  }, { me, rule, claim, melds, rivers, who, total });
  const tileOf = (f, t) => f.evaluate((t) => mahjong.game.s.hands[0].find((c) => c >> 2 === mahjong.parse(t)[0]), t);
  const river = (f) => f.evaluate(() => mahjong.game.s.rivers[0].map((c) => c >> 2).join()), picked = (f) => f.evaluate(() => mahjong.picked.join());
  const acts = (f) => f.evaluate(() => [...document.querySelectorAll('#acts button')].map((b) => b.dataset.id).join());
  const WIN = '123m456m789m1123p1p', CLAIM = '46p55p123m789s115z2z';
  const jobs = {
    async page() {
      const page = await open();
      await pick(page, '#kind button:nth-child(2)'); check('the swap is only asked about in Sichuan', await page.isVisible('#swaps')); await page.click('#start'); await turn(page);
      check('the carpet of the hall lies under it', await carpetSeen(page));
      await page.click('#acts [data-id=hint]'); check('a hint picks three to give away', (await page.locator('#hand .up').count()) === 3); await page.click('#acts [data-id=go]');
      await page.waitForFunction(() => mahjong.game.s.phase === 'void'); check('three new ones are bright', (await page.locator('#hand .got').count()) === 3 && await acts(page) === 'void0,void1,void2');
      await page.click('#acts [data-id=void1]'); await page.waitForFunction(() => mahjong.game.s.phase !== 'void'); check('everybody’s suit is on their plate', (await page.locator('.seat .chip.off').count()) === 3);
      await set(page, WIN.slice(0, -2) + '5z'); await turn(page);
      await page.click(`[data-c="${await tileOf(page, '5z')}"]`); await page.waitForTimeout(60);
      check('a tile that is up shows what I would wait for', (await page.locator('#say .wait').count()) > 0 && /听/.test(await page.textContent('#say')), await page.textContent('#say'));
      await page.screenshot({ path: 'dist/out/mahjong-wait.png' });
      await page.click(`[data-c="${await tileOf(page, '5z')}"]`); check('a second press throws it', (await river(page)) === '31');
      await set(page, CLAIM, { claim: '5p', rivers: 6 }); await turn(page); check('chow, pung and pass are offered', await acts(page) === 'hint,pass,chow,pung', await acts(page));
      await page.screenshot({ path: 'dist/out/mahjong-claim.png' });
      const lie = await page.evaluate(() => { const s = mahjong.game.s, d = mahjong.board.drawn, of = (what, p) => d.filter((t) => t.what === what && t.p === p), mean = (l, k) => l.reduce((a, t) => a + t[k], 0) / l.length, mid = (mean(of('river', 0), 'y') + mean(of('river', 2), 'y')) / 2; return { wall: d.filter((t) => t.what === 'wall').length === s.wall.length, held: [1, 2, 3].every((p) => of('hand', p).length === s.hands[p].length && of('hand', p).every((t) => t.stands && t.c < 0)), mine: !of('hand', 0).length, sides: mean(of('river', 0), 'y') > mid && mean(of('river', 2), 'y') < mid && mean(of('river', 1), 'x') > 0 && mean(of('river', 3), 'x') < 0 }; });
      check('everybody’s tiles lie before them, and nobody shows what they hold', Object.values(lie).every(Boolean), JSON.stringify(lie));
      await page.click('#acts [data-id=pung]'); check('the pung lies beside my hand', (await page.locator('#laid .meld.pung .card').count()) === 3 && await page.evaluate(() => mahjong.game.s.turn === 0));
      await set(page, '34667p123m789s55z', { claim: '5p' }); await turn(page); await page.click('#acts [data-id=chow]'); check('which of several rows is asked', (await acts(page)).startsWith('back,chow') && (await page.locator('#acts button').count()) === 4, await acts(page)); await page.click('#acts button >> nth=1'); check('and it is taken', await page.evaluate(() => mahjong.game.s.melds[0][0]?.t === 'chow'));
      await set(page, WIN); await turn(page); await page.click('#acts [data-id=win]'); await page.waitForSelector('#done:not([hidden])');
      check('a win tells what it is for', (await page.locator('#wins .win li').count()) > 1 && /清龙/.test(await page.textContent('#wins')) && (await page.locator('#wins .tiles .card').count()) === 14, await page.textContent('#wins'));
      await page.screenshot({ path: 'dist/out/mahjong-win.png' });
      const deep = []; await page.click('#again'); await turn(page).catch(() => 0);
      for (const tilt of [false, true]) deep.push(...(await page.evaluate((tilt) => { mahjong.dress({ tilt }); for (let i = 0; i < 12; i++) mahjong.scene.tick(0.05); return mahjong.scene.inside; }, tilt)));
      check('nobody sits in the frame of the table', Math.max(...deep) <= 5, deep.join());
      const hand = await page.evaluate(() => mahjong.game.s.hands[0].join()); await page.reload(); await page.click('#resume');
      check('a game that was left goes on', (await page.evaluate(() => mahjong.game.s.hands[0].join())) === hand);
      // Whole games by the hints, as fast as they go. Coins are paid once.
      for (const rule of ['gb', 'sc']) {
        const end = await page.evaluate((rule) => {
          const purse = () => JSON.parse(localStorage.getItem('byte-coins') ?? '{"n":300}').n, before = purse(); let hands = 0;
          mahjong.film(); mahjong.options({ rule, length: 4 }); mahjong.begin(77);
          for (let i = 0; i < 90000; i++) { if (!document.getElementById('done').hidden) { hands++; if (mahjong.game.s.phase === 'over') break; document.getElementById('again').click(); } if (mahjong.mine) { mahjong.suggest(); (document.querySelector('#acts .meant') ?? document.querySelector('#acts .go:not(:disabled)'))?.click(); } mahjong.frame(0.1); }
          const s = mahjong.game.s, first = s.total[0] === Math.max(...s.total); return { over: s.phase, hands, paid: purse() - before, due: 640 + 200 * s.won[0] + (first ? 800 : 0), word: document.querySelectorAll('.score.first').length };
        }, rule);
        check(`${rule}: a whole game can be played with the hints`, end.over === 'over' && end.hands === 4 && end.word >= 1, JSON.stringify(end));
        check(`${rule}: it pays byte coins`, end.paid === end.due, `${end.paid} ${end.due}`);
      }
      { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the game is on the scoreboard', r?.g === 'mahjong' && ['won', 'lost', 'draw'].includes(r.r) && r.n?.length === 2 && r.m === 'sc 4', JSON.stringify(r)); }
      await page.screenshot({ path: 'dist/out/mahjong-end.png' });
      await page.click('#home'); check('a game that is over is not offered again', await page.isHidden('#resume'));
      check('page: nothing went wrong', !page.wrong.length, page.wrong.join());
    },
    async keys() {
      const page = await open(), key = async (...k) => { for (const x of k) await page.keyboard.press(x); };
      await page.focus('#start'); await key('Enter'); await page.waitForSelector('#game:not([hidden])');
      await set(page, WIN.slice(0, -2) + '5z'); await turn(page); await key('ArrowRight'); check('keys: the last tile comes first', await page.evaluate(() => document.activeElement.dataset.c >> 2) === 31);
      await key('ArrowLeft', 'ArrowRight', 'Enter'); check('keys: Enter picks', (await picked(page)) !== ''); await key('Enter'); check('keys: and throws', (await river(page)) === '31');
      await set(page, CLAIM, { claim: '5p' }); await turn(page); await key('ArrowRight'); check('keys: an arrow goes to pass', await page.evaluate(() => document.activeElement.dataset.id) === 'pass');
      await key('ArrowRight', 'ArrowRight', 'Enter'); check('keys: a tile is taken', await page.evaluate(() => mahjong.game.s.melds[0].length) === 1);
      await turn(page); await key('h'); check('keys: H gives a hint', (await picked(page)) !== '' && /建议/.test(await page.textContent('#say')));
      await set(page, '1111m23456789p12z'); await turn(page); await key('ArrowRight', 'ArrowDown', 'ArrowRight'); check('keys: down goes to the buttons', /kong/.test(await page.evaluate(() => document.activeElement.dataset.id))); await key('ArrowUp'); check('keys: and up back to the tiles', await page.evaluate(() => !!document.activeElement.closest('#hand')));
      await key('Escape'); check('keys: Escape pauses', await page.isVisible('#paused')); await key('i'); check('keys: the rules open', await page.isVisible('.mn-rules')); await key('Escape'); check('keys: and close', await page.isHidden('.mn-rules')); await key('Escape'); check('keys: and it goes on', await page.isHidden('#paused'));
      check('keys: nothing went wrong', !page.wrong.length, page.wrong.join());
    },
    async pad() {
      const { plug } = await import(pathToFileURL('test/gamepad.mjs').href);
      const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 }, locale: 'zh-CN' })).newPage(); page.wrong = []; page.on('pageerror', (e) => page.wrong.push(e.message));
      const pad = await plug(page, 'xbox'); await page.goto(url);
      await pad.press('up'); check('pad: its own names are shown', /^[XY]$/.test(await page.getAttribute('#title [data-opens=guide]', 'data-mn-hint')));
      await pad.press('menu'); check('pad: the menu button begins', await page.isVisible('#game'));
      await set(page, WIN.slice(0, -2) + '5z'); await turn(page); await pad.frames(3);
      await pad.press('south'); check('pad: a tile is picked', (await picked(page)) !== ''); await page.screenshot({ path: 'dist/out/mahjong-pad.png' });
      await pad.press('east'); check('pad: and put back', (await picked(page)) === ''); await pad.press('west'); check('pad: the left one gives a hint', (await picked(page)) !== ''); await pad.press('north'); check('pad: the upper one throws', (await river(page)) !== '');
      await set(page, CLAIM, { claim: '5p' }); await turn(page); await pad.frames(4); await pad.press('right'); await pad.press('right'); await pad.press('south'); check('pad: a tile is taken', await page.evaluate(() => mahjong.game.s.melds[0][0]?.t === 'pung'));
      await set(page, CLAIM, { claim: '5p' }); await turn(page); await pad.frames(4); await pad.press('east'); check('pad: the right one lets it go by', await page.evaluate(() => !mahjong.game.s.melds[0].length && mahjong.game.s.phase !== 'claim'));
      await pad.press('menu'); await pad.frames(3); await page.focus('#paused [data-opens=rules]'); await pad.press('south'); check('pad: the rules from the pause', await page.isVisible('.mn-rules')); await pad.press('east'); await pad.frames(3); await pad.press('east'); check('pad: and on', await page.isHidden('#paused'));
      await set(page, WIN); await turn(page); await pad.frames(3); await pad.press('down'); await pad.press('right'); await page.evaluate(() => document.querySelector('[data-id=win]').focus()); await pad.press('south');
      await page.waitForSelector('#done:not([hidden])'); await pad.frames(3); await pad.press('south'); check('pad: the next hand begins', await page.isHidden('#done') && await page.evaluate(() => mahjong.game.s.hand === 1));
      check('pad: nothing went wrong', !page.wrong.length, page.wrong.join());
    },
    // Real touches, with the game inside a frame as on a shared page.
    touch: () => Promise.all(['iPhone SE', 'iPhone SE landscape', 'iPhone 13'].map(async (name) => {
      const { viewport } = devices[name], page = await (await browser.newContext(devices[name])).newPage(), file = `dist/out/mahjong-frame-${viewport.width}.html`;
      writeFileSync(file, `<meta name="viewport" content="width=device-width"><body style="margin:0"><iframe src="${url}" style="border:0;display:block;width:${viewport.width}px;height:${viewport.height}px"></iframe>`);
      await page.goto(pathToFileURL(file).href);
      const f = page.frames()[1]; await f.waitForSelector('#start');
      const cdp = await page.context().newCDPSession(page), touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
      const tap = async (at) => { await touch('touchStart', at); await touch('touchEnd'); }, spot = async (sel) => { const l = f.locator(sel); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
      await tap(await spot('#start')); await f.waitForSelector('#game:not([hidden])');
      await set(f, WIN.slice(0, -2) + '5z'); await turn(f); await page.waitForTimeout(150);
      const [a, b] = [await tileOf(f, '1m'), await tileOf(f, '5z')]; await tap(await spot(`[data-c="${a}"]`)); await tap(await spot(`[data-c="${b}"]`)); check(`${name}: another tile takes the place of the first`, (await picked(f)) === String(b), await picked(f));
      await tap(await spot(`[data-c="${b}"]`)); check(`${name}: touched again it is thrown`, (await river(f)) === '31');
      await set(f, CLAIM, { claim: '5p' }); await turn(f); await tap(await spot('#acts [data-id=pung]')); check(`${name}: a touch takes a tile`, await f.evaluate(() => mahjong.game.s.melds[0].length) === 1);
      rmSync(file);
    })),
    // Every language on every screen: nothing cut off, nothing over something else.
    async words() {
      const screens = { desk: [1280, 760], small: [1024, 600], tablet: [820, 1180], up: [390, 664], tiny: [320, 568], tall: [412, 915], lie: [750, 342], low: [568, 320] }, NAMES = ['badger', 'chameleon', 'kangaroo', 'rooster'];
      await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt'].filter((l) => !process.argv[3] || l.startsWith(process.argv[3])).map(async (lang) => {
        const file = `dist/mahjong/test-${lang}.html`, bad = [];
        writeFileSync(file, readFileSync('dist/mahjong/index.html', 'utf8').replace('<html lang="zh-CN">', `<html lang="${lang}" data-hall="games.html">`));
        const page = await open({ locale: 'ja-JP', reducedMotion: 'reduce' }, pathToFileURL(file).href);
        if (!(await page.evaluate(() => document.querySelector('a.hall').getAttribute('href') === 'games.html' && !document.getElementById('lang').checkVisibility() && !document.body.innerText.includes('undefined')))) bad.push('not its own page');
        for (const [name, [width, height]] of Object.entries(screens)) {
          await page.setViewportSize({ width, height });
          const look = async (what) => {
            await page.waitForTimeout(60);
            bad.push(...(await page.evaluate(() => {
              const out = [], box = (e) => e.getBoundingClientRect(), seen = (q) => [...document.querySelectorAll(q)].filter((e) => { const r = box(e); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden'; }), say = (e) => `${e.id || e.className} ${e.closest('.spot')?.id ?? ''} "${(e.textContent || e.getAttribute('aria-label') || '').slice(0, 24)}"`;
              const page = [...document.querySelectorAll('.mn-panel,.mn-sheet')].filter((e) => e.checkVisibility()).at(-1);
              if (page) { if (page.scrollWidth > page.clientWidth + 1) out.push('scrolls sideways'); for (const e of page.querySelectorAll('button:not([data-unfold]), h1, h2, h3, p, :not([data-unfold])>b, i, li, .tiles')) if (e.textContent && e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).display !== 'inline') out.push(`cut: ${say(e)}`); return out; }
              for (const e of seen('#bar > *, #info > *, .who, #core, #hand .card, #laid .card, #acts button, #say')) { const r = box(e); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`outside: ${say(e)}`); }
              for (const e of seen('#acts button, .who, #info > span')) if (e.scrollWidth > e.clientWidth + 1) out.push(`cut: ${say(e)}`);
              const hit = (qa, qb, d = 2) => { for (const a of seen(qa)) for (const b of seen(qb)) { if (a === b || a.contains(b) || b.contains(a)) continue; const p = box(a), q = box(b); if (p.left < q.right - d && p.right > q.left + d && p.top < q.bottom - d && p.bottom > q.top + d) { out.push(`${say(a)} over ${say(b)}`); return; } } };
              // What lies on the table is a picture: the board knows where each tile is.
              const at = box(document.getElementById('table')), tiles = mahjong.board.drawn, flat = (q) => ({ left: Math.min(...q.map((c) => c.x)) + at.left, right: Math.max(...q.map((c) => c.x)) + at.left, top: Math.min(...q.map((c) => c.y)) + at.top, bottom: Math.max(...q.map((c) => c.y)) + at.top }), over = (p, q, d) => p.left < q.right - d && p.right > q.left + d && p.top < q.bottom - d && p.bottom > q.top + d;
              const all = tiles.map((t) => ({ t, top: flat(t.top), all: flat(t.all), id: `${t.what} ${t.p}` })), table = all.filter((a) => a.t.what !== 'hand'), g = mahjong.game.s, half = (t, k) => ((t.p % 2) === k ? 1 : 4 / 3) * t.s * mahjong.board.plan.c / 2;
              if (g.phase !== 'over' && (tiles.filter((t) => t.what === 'river').length !== g.rivers.flat().length || tiles.filter((t) => t.what === 'meld').length !== g.melds.slice(1).flat().flatMap((m) => m.tiles).length)) out.push('a tile is not on the table');
              for (const a of all) if (a.all.left < at.left - 1 || a.all.right > at.right + 1 || a.all.top < at.top - 1 || a.all.bottom > at.bottom + 1) out.push(`outside: ${a.id}`);
              // Two places never lie on each other on the cloth, and nothing lies behind my hand or the signs.
              for (const a of tiles) for (const b of tiles) if (a !== b && !a.z && !b.z && Math.abs(a.x - b.x) < half(a, 0) + half(b, 0) - 1 && Math.abs(a.y - b.y) < half(a, 1) + half(b, 1) - 1 && !(a.stands || b.stands)) out.push(`${a.what} ${a.p} on ${b.what} ${b.p}`);
              const against = (list, q, d) => { for (const e of seen(q)) { const r = box(e), a = list.find((x) => over(x.top, r, d)); if (a) out.push(`${a.id} under ${say(e)}`); } };
              against(table, '#core', 2); against(all, '#hand .card, #laid .card', 4); against(table.filter((a) => a.t.what !== 'wall'), '.who', 5);
              hit('#laid .card', '#hand .card', 4); hit('.who', '#say, #hand .card, #laid .card', 4); hit('#info > *', '#bar > button, #bar > b'); hit('.seat .who', '.seat .who'); if (document.getElementById('say').textContent) hit('#say', '#hand .card, #acts button, #laid .card', 3);
              return [...new Set(out)];
            })).map((x) => `${name} ${what}: ${x}`));
            if (['play', 'late', 'two'].includes(what)) bad.push(...(await uprightWrong(page, 'mahjong')).map((x) => `${name} ${what}: ${x}`));
            if (name === 'tiny' && what === 'play') bad.push(...await steadyWrong(page, 'mahjong', lang));
            if (process.env.SHOTS || name === 'tiny') await page.screenshot({ path: `dist/out/mahjong-${lang}-${name}-${what}.png` });
          };
          await page.reload();
          // The title, the rules and the pause on phones: test/menus.mjs, with a finger.
          if (width > 800) { await look('title'); await rules(page); await look('rules'); await shut(page); }
          await page.evaluate(() => { mahjong.film(); mahjong.options({ rule: 'sc', swaps: true }); mahjong.begin(5); });
          const show = async (me, o) => { await set(page, me, { who: NAMES, ...o }); await page.evaluate(() => { document.querySelector('#hand').classList.remove('dealt'); mahjong.scene.tick(0.1); }); };
          await page.evaluate(() => document.querySelector('#hand').classList.remove('dealt')); await look('swap');
          await show('1199m3355p2288s7s5z', { rivers: 8, total: [-121, 118, -125, 128] }); await look('play');
          await page.evaluate(() => mahjong.suggest()); await look('hint');
          await show('123m456m789p123p55m', { rule: 'sc', rivers: 12 }); await look('sichuan');
          // Two rows fit, and so does a row with five buttons.
          await show('555p34p6p789s1z', { claim: '5p', rivers: 9, melds: ['123m'] }); await look('five');
          await show('34667p12z', { rivers: 14, melds: ['123m', '999s'] }); await look('two'); await show('3p', { claim: '3p', rivers: 20, melds: ['1111m', '9999s', '2222z', '777s'] }); await look('late');
          await page.evaluate(() => { const g = mahjong.game; Object.assign(g.s, { phase: 'over', hand: 3, now: [-48, 128, -40, -40], total: [-121, 318, -125, -72], turn: -1, wins: [{ p: 1, from: 0, tile: 60, points: 88, gain: 128, fans: [['fourStepRows', 1], ['greaterKnitted', 1], ['mixedStepPungs', 1], ['afterKong', 1], ['mixedKongs', 1], ['flower', 3]] }] }); mahjong.set(g, ['badger', 'chameleon', 'kangaroo', 'rooster']); mahjong.frame(1); }); await look('end');
        }
        check(`${lang}: fits on all screens`, !bad.length && !page.wrong.length, [...bad.slice(0, 40), ...page.wrong].join('\n      '));
        rmSync(file);
      }));
    },
  };
  await Promise.all(pages.map((p) => jobs[p]().catch((e) => check(p, false, e.stack))));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
