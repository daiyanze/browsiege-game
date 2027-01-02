// The patiences: the rules and the solver on their own, then the page.
// Needs `bun build.mjs --patience` first. `rules`, `wasm`, `mouse`, `win`, `coins`, `words`, `keys`, `pad` or `touch` runs one part; `win spider` one game of it, `words fr` one language, `touch se` one phone.
import { pick, rules, shut, to } from '../../test/menu-way.mjs';
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { carpetSeen } from '../../test/carpet.mjs';
import { plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/patience/src/kit'; export * from './games/patience/src/games'; export * from './games/patience/src/solve'; export { mind } from './games/patience/src/quick'; export * from './games/patience/src/pool';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { GAMES, POOL, Search, mind, copy, tidy, up, rank } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const G = Object.fromEntries(GAMES.map((g) => [g.id, g]));
const SIGNS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
/** `#` in front: face down. */
const card = (t) => (t[0] === '#' ? -1 - card(t.slice(1)) : 'hdsc'.indexOf(t.slice(-1)) * 13 + SIGNS.indexOf(t.slice(0, -1)));
const cards = (t) => (t ? t.split(' ').map(card) : []);
/** A table with only these piles filled. */
const put = (id, mode, piles) => { const s = G[id].deal(1, mode); s.p = s.p.map((_, i) => (typeof piles[i] === 'string' ? cards(piles[i]) : piles[i] ?? [])); return s; };
const range = (n) => [...Array(n).keys()];
/** The first so many of a suit, for homes. */
const upTo = (suit, n) => range(n).map((r) => 'hdsc'.indexOf(suit) * 13 + r);
const all = (s) => s.p.flat().map(up).sort((a, b) => a - b).join();
const solve = (g, s, mode, cap) => { const x = new Search(g, s, mode, cap); while (!x.look(1e4)); return x; };
const good = (id, n, mode) => !!((parseInt(POOL[id][mode][(n - 1) >> 2], 16) >> ((n - 1) & 3)) & 1);
/** Every single move the rules allow. */
const every = (g, s, mode) => s.p.flatMap((c, a) => (g.kinds(mode)[a] === 'stock' ? [[a, 0, a]] : range(c.length).flatMap((i) => s.p.map((_, b) => [a, i, b])))).filter((m) => g.legal(s, m, mode));
/** Tries all of them: can it be won? */
function brute(g, start, mode, limit = 20000, low = 9, name = (y) => { const k = g.kinds(mode), of = (w) => y.p.filter((_, i) => k[i] === w).map(String).sort().join('|'); return `${of('col')}/${of('cell')}/${y.p.filter((_, i) => k[i] !== 'col' && k[i] !== 'cell').join('|')}/${y.n}`; }) {
  const seen = new Set(), todo = [start];
  while (todo.length) { const x = todo.pop(); if (g.won(x)) return true; for (const m of every(g, x, mode)) { if (g.kinds(mode)[m[0]] === 'home' && x.p[m[0]].length <= low) continue; // Below that everything is home for good.
     const y = copy(x); g.run(y, m, mode); const k = name(y); if (!seen.has(k)) { seen.add(k); todo.push(y); } } if (seen.size > limit) return null; }
  return false;
}

if (part('rules')) {
  for (const g of GAMES.filter((g) => !process.argv[3] || g.id === process.argv[3])) for (let mode = 0; mode < g.modes; mode++) {
    const s = g.deal(7, mode), full = all(s), name = `${g.id} ${mode}`;
    check(`${name}: whole decks, and the same number is the same deal`, s.p.flat().length % 52 === 0 && new Set(s.p.flat().map(up)).size === s.p.flat().length && JSON.stringify(g.deal(7, mode)) === JSON.stringify(s) && JSON.stringify(g.deal(8, mode)) !== JSON.stringify(s));
    check(`${name}: a place on the table for every pile`, [false, true].every((l) => { const t = g.table(mode, l); return t.spots.length === s.p.length && t.spots.every((a) => a.x >= 0 && a.x <= t.wide - 1 && a.y >= 0 && a.y <= t.tall - 1); }));
    const bits = [...POOL[g.id][mode]].reduce((a, h) => a + parseInt(h, 16).toString(2).replace(/0/g, '').length, 0);
    // Every step of a way the solver finds is allowed, no card is lost, and it ends with the game won.
    let ok = 0, tried = 0;
    for (let no = 1; tried < 5; no++) {
      if (!good(g.id, no, mode)) continue;
      tried++;
      const x = g.deal(no, mode); tidy(g, x, mode);
      let fine = true;
      for (const ms of solve(g, x, mode).path) { for (const m of ms) { fine &&= g.legal(x, m, mode); g.run(x, m, mode); } tidy(g, x, mode); fine &&= all(x) === full; }
      ok += +(fine && g.won(x));
    }
    check(`${name}: every deal of the pool that was tried is won`, ok === tried, `${ok} of ${tried}, ${bits} of ${POOL[g.id][mode].length * 4} in the pool`);
  }

  const f = G.freecell, F = (piles, cells = [], homes = []) => put('freecell', 0, [...piles, ...Array(8 - piles.length).fill(''), ...cells, ...Array(4 - cells.length).fill(''), ...homes]);
  const t = F(['9s 8h', '9h', '9c', '7s']);
  check('freecell: down, and red on black', f.legal(t, [0, 1, 2], 0) && !f.legal(t, [0, 1, 1], 0) && f.legal(t, [3, 0, 0], 0) && !f.legal(t, [2, 0, 0], 0) && f.legal(t, [3, 0, 5], 0));
  check('freecell: what hangs together is taken together', f.taken(t, 0, 0, 0) === 2 && f.taken(F(['9s 8s']), 0, 0, 0) === 0);
  check('freecell: home from the ace up', f.legal(F(['As']), [0, 0, 14], 0) && !f.legal(F(['2s']), [0, 0, 14], 0) && f.legal(F(['2s'], [], ['', '', 'As']), [0, 0, 14], 0));
  const long = ['Kh 9s 8h 7s', '10h', 'Ks', 'Kc', 'Kd', 'Qs', 'Qc', 'Jh'];
  check('freecell: too many are refused, and it says how many', !f.legal(F(long, ['2h', '3h', '4h']), [0, 1, 1], 0) && f.legal(F(long, ['2h', '3h']), [0, 1, 1], 0) && String(f.why(F(long, ['2h', '3h', '4h']), 0, 1, 0)) === 'tooMany,3,2');
  const u = F(['Ks 2s', 'As', 'Kh 3h', 'Ah'], ['2h']);
  check('freecell: what is safe goes home, and no more', tidy(f, u, 0).length === 4 && u.p.slice(12).map((c) => c.length).join() === '2,0,2,0' && !tidy(f, F(['Kc 4h'], [], [upTo('h', 3), upTo('d', 3), upTo('s', 1), upTo('c', 3)]), 0).length);
  check('freecell: pressed: home, then a column, then a spare place', f.best(F(['As']), 0, 0, 0)[2] === 14 && f.best(F(['Kd 8h', '9s']), 0, 1, 0)[2] === 1 && f.best(F(['Kd 8h', 'Kc']), 0, 1, 0)[2] === 8);

  const k = G.klondike, K = (piles) => put('klondike', 0, piles);
  check('klondike: only a king into an empty column', k.legal(K(['', '#2h Ks']), [1, 1, 0], 0) && !k.legal(K(['', '#2h Qs']), [1, 1, 0], 0));
  const a = K(['#5h 4s', '5d']); k.run(a, [0, 1, 1], 0);
  check('klondike: what was under it is turned over', a.p[0][0] === card('5h'));
  const one = k.deal(3, 0), three = k.deal(3, 1), was = JSON.stringify(three);
  k.run(one, [7, 0, 7], 0); k.run(three, [7, 0, 7], 1);
  check('klondike: one or three at a time', one.p[8].length === 1 && three.p[8].length === 3 && one.p[8][0] === three.p[8][0]);
  for (let i = 0; i < 8; i++) k.run(three, [7, 0, 7], 1);
  check('klondike: the stock begins again as it was', JSON.stringify(three) === was);

  const s = G.spider, S = (piles) => put('spider', 2, piles);
  check('spider: any suit on the next one, but only one suit moves together', s.legal(S(['9h 8h', '10s']), [0, 0, 1], 2) && s.taken(S(['9h 8s']), 0, 0, 2) === 0);
  const w = S(['#3h Ks Qs Js 10s 9s 8s 7s 6s 5s 4s 3s 2s', 'As']); s.run(w, [1, 0, 0], 2);
  check('spider: a whole suit goes away and what was under it is turned over', w.p[11].length === 13 && w.p[0].join() === String(card('3h')));
  const d = s.deal(5, 2); check('spider: the stock gives every column one', s.legal(d, [10, 0, 10], 2) && (s.run(d, [10, 0, 10], 2), d.p.slice(0, 10).map((c) => c.length).join() === '7,7,7,7,6,6,6,6,6,6' && d.p[10].length === 40));
  d.p[3] = []; check('spider: but not while one is empty', !s.legal(d, [10, 0, 10], 2) && s.why(d, 10, 0, 2)[0] === 'fillFirst');

  const e = G.peaks, E = (hand, piles) => { const x = put('peaks', 0, []); x.p[29] = cards(hand); for (const [i, c] of Object.entries(piles)) x.p[i] = cards(c); return x; };
  check('peaks: one up or down, and around from king to ace', e.legal(E('5h', { 20: '6h' }), [20, 0, 29], 0) && e.legal(E('5h', { 20: '4c' }), [20, 0, 29], 0) && !e.legal(E('5h', { 20: '5c' }), [20, 0, 29], 0) && e.legal(E('Kh', { 20: 'Ac' }), [20, 0, 29], 0));
  const r = e.deal(1, 0); r.p[29] = [up(r.p[18][0]) % 13 ? r.p[18][0] - 1 : r.p[18][0] + 1]; e.run(r, [18, 0, 29], 0); const hid = r.p.slice(9, 18).every((c) => c[0] < 0); r.p[29] = [0]; e.run(r, [19, 0, 29], 0);
  check('peaks: turned over once both on it are gone', hid && r.p.slice(9, 18).filter((c) => c[0] >= 0).length === 1);

  const y = G.pyramid, Y = (piles) => { const x = put('pyramid', 0, []); for (const [i, c] of Object.entries(piles)) x.p[i] = cards(c); return x; };
  check('pyramid: thirteen together, a king alone', y.legal(Y({ 21: '6h', 22: '7h' }), [21, 0, 22], 0) && !y.legal(Y({ 21: '6h', 22: '6s' }), [21, 0, 22], 0) && y.legal(Y({ 21: 'Kh' }), [21, 0, 30], 0));
  check('pyramid: not while one lies on it', !y.legal(Y({ 15: '6h', 21: '2h', 25: '7h' }), [15, 0, 25], 0));
  const q = [0, 1].map((m) => { const x = y.deal(1, m); let n = 0; while (y.legal(x, [28, 0, 28], m)) { y.run(x, [28, 0, 28], m); n++; } return n; });
  check('pyramid: three times through the stock, or once', q.join() === '74,24', q.join());

  const o = G.golf, O = (hand, piles) => { const x = put('golf', 0, piles); x.p[8] = cards(hand); return x; };
  check('golf: one up or down, but not from king to ace', o.legal(O('5h', ['9c 6h', '4c']), [0, 1, 8], 0) && o.legal(O('5h', ['9c 6h', '4c']), [1, 0, 8], 0) && !o.legal(O('Kh', ['Ac']), [0, 0, 8], 0) && o.legal(O('Qh', ['Kc']), [0, 0, 8], 0) && !o.legal(O('5h', ['6h 9c']), [0, 0, 8], 0));

  const v = G.yukon, V = (piles) => put('yukon', 0, piles), v1 = V(['#5h 8d 2c Js', '9s', '', '#2h Kd 3s']);
  check('yukon: dealt in seven, one of them alone', v.deal(1, 0).p.map((c) => `${c.length}${c.filter((x) => x < 0).length}`).slice(0, 7).join() === '10,61,72,83,94,105,116');
  check('yukon: any open card with all that lies on it', v.legal(v1, [0, 1, 1], 0) && !v.taken(v1, 0, 0, 0) && !v.legal(v1, [0, 2, 1], 0) && v.legal(v1, [3, 1, 2], 0) && !v.legal(v1, [0, 1, 2], 0));
  v.run(v1, [0, 1, 1], 0); check('yukon: they all go, and what was under them is turned over', v1.p[1].length === 4 && v1.p[0].join() === String(card('5h')));
  const v2 = V(['2h', '9s Ac 4d', '', '', '', '', '', upTo('h', 1)]); check('yukon: a two is not put away while an ace may still want to lie on it', v.safe(v2, 0) === null && v.legal(v2, [0, 0, 7], 0));

  const c = G.scorpion, C = (piles) => put('scorpion', 0, piles), c1 = C(['#5h 8d 2c Js', '9d', '9h', '', '#2h Kd 3s']);
  check('scorpion: only onto the next one of its suit, and a king into an empty column', c.legal(c1, [0, 1, 1], 0) && !c.legal(c1, [0, 1, 2], 0) && c.legal(c1, [4, 1, 3], 0) && !c.legal(c1, [0, 1, 3], 0));
  const c2 = c.deal(4, 0), first3 = c2.p.slice(0, 3).map((x) => x.length); c.run(c2, [7, 0, 7], 0); check('scorpion: the stock gives the first three one each, once', c2.p.slice(0, 3).every((x, i) => x.length === first3[i] + 1 && x.at(-1) >= 0) && !c.legal(c2, [7, 0, 7], 0));
  const whole4 = ['h', 'd', 's', 'c'].map((x) => upTo(x, 13).reverse()); check('scorpion: won with four whole suits in their columns, and not before', c.won(C(whole4)) && !c.won(C([whole4[0], whole4[1], whole4[2], whole4[3].slice(0, 12), [card('Ac')]])));

  const n = G.canfield, N = (base, piles) => { const x = put('canfield', 0, piles); x.n = base; return x; };
  check('canfield: dealt with thirteen aside, one of them open, and one at home', (() => { const x = n.deal(9, 0); return x.p.map((y) => y.length).slice(0, 7).join() === '1,1,1,1,34,0,13' && x.p[6].filter((y) => y >= 0).length === 1 && x.p.slice(7).flat().length === 1 && rank(x.p.slice(7).flat()[0]) === x.n; })());
  const n1 = N(10, ['As', 'Kh', '9s 8h', '', '', '', '', '', '', 'Js Qs Ks']);
  check('canfield: a king lies on an ace, and an ace goes home after a king', n.legal(n1, [1, 0, 0], 0) && n.legal(n1, [0, 0, 9], 0) && !n.legal(n1, [2, 1, 9], 0));
  const n2 = N(4, ['8h', '9s', '2c', '3c', '', '', '#4d 10d']); n.run(n2, [0, 0, 1], 0);
  check('canfield: an empty column is filled from the thirteen', n2.p[0].join() === String(card('10d')) && n2.p[6].join() === String(card('4d')) && n2.p[1].length === 2);
  check('canfield: a home begins only at that rank', n.legal(N(4, ['5h']), [0, 0, 7], 0) && !n.legal(N(4, ['Ah']), [0, 0, 7], 0) && n.first(N(4, [])) === 4);
  const n3 = n.deal(9, 0), n0 = JSON.stringify(n3); for (let i = 0; i < 13; i++) n.run(n3, [4, 0, 4], 0); check('canfield: three at a time, and the stock begins again as it was', JSON.stringify(n3) === n0);

  const b = G.forty, B = (piles) => put('forty', 0, piles), b1 = B(['Kh 9h 8h', '9h', '9d', '']);
  check('forty: one card at a time onto its own suit', b.legal(b1, [0, 2, 1], 0) && !b.legal(b1, [0, 2, 2], 0) && !b.taken(b1, 0, 1, 0) && b.legal(b1, [0, 2, 3], 0));
  const b2 = B(['Ah', '9s']); check('forty: either home of a suit, but no other', b.legal(b2, [0, 0, 12], 0) && b.legal(b2, [0, 0, 16], 0) && !b.legal(b2, [0, 0, 13], 0));
  const b3 = b.deal(2, 0); let turns = 0; while (b.legal(b3, [10, 0, 10], 0)) { b.run(b3, [10, 0, 10], 0); turns++; } check('forty: once through the stock', turns === 64 && b3.p[11].length === 64);

  const z = G.baker, Z = (piles) => put('baker', 0, piles);
  check('baker: only onto its own suit, and no more at once than there is room for', z.legal(Z(['Ks 8h 7h', '9h', '9s', 'Kc']), [0, 1, 1], 0) && !z.legal(Z(['Ks 8h 7h', '9h', '9s']), [0, 1, 2], 0) && z.taken(Z(['9h 8s']), 0, 0, 0) === 0);
  check('the deals of the day stay as they were: new games stand at the end', GAMES.map((g) => g.id).join().startsWith('klondike,spider,freecell,peaks,pyramid,golf,yukon,scorpion,canfield,forty,baker'));

  // Tables small enough to try everything: the solver must agree each time.
  const few = (id, mode, no) => {
    const g = G[id], x = g.deal(no, mode), home = g.kinds(mode).indexOf('home');
    if (id === 'peaks') { const keep = [18, 19, 20, 9, 10, 0]; x.p = x.p.map((c, i) => (i < 28 && !keep.includes(i) ? [] : i === 28 ? c.slice(0, 7) : c)); return x; }
    if (id === 'pyramid') { const deck = x.p.flat().map(up).filter((c) => rank(c) > 2 && rank(c) < 9); x.p = x.p.map((c, i) => (i < 6 ? [deck[i]] : i === 28 ? deck.slice(6, 18).map((z) => -1 - z) : [])); return x; }
    if (id === 'golf') { x.p = x.p.map((c, i) => (i < 7 ? c.slice(0, i < 4 ? 2 : 0) : i === 7 ? c.slice(0, 9) : c)); return x; }
    if (id === 'scorpion') {
      // Two suits are done, the ends of the others lie about.
      const some = x.p.flat().map(up).filter((z) => z >= 26 && rank(z) < 7);
      x.p = [upTo('h', 13).reverse(), upTo('d', 13).reverse(), upTo('s', 13).reverse().slice(0, 6), upTo('c', 13).reverse().slice(0, 6), some.slice(0, 5), some.slice(5, 9), some.slice(9)].concat([[]]);
      x.p[4][0] = -1 - x.p[4][0];
      return x;
    }
    if (id === 'canfield') {
      const deck = x.p.flat().map(up).filter((z) => (rank(z) - x.n + 13) % 13 > 7);
      x.p = x.p.map((_, i) => (i < 4 ? [deck[i]] : i === 4 ? deck.slice(13).map((z) => -1 - z) : i === 6 ? deck.slice(4, 13).map((z, j) => (j < 8 ? -1 - z : z)) : i > 6 ? range(8).map((v) => (i - 7) * 13 + (x.n + v) % 13) : []));
      return x;
    }
    if (id === 'forty') {
      // Kings on top in most columns, so that there is little room.
      const deck = x.p.flat().map(up).filter((z) => rank(z) > 8), kings = deck.filter((z) => rank(z) === 12).slice(0, 7), rest = deck.filter((z) => !kings.includes(z));
      x.p = x.p.map((_, i) => (i < 3 ? rest.slice(i * 3, i * 3 + 3) : i < 10 ? [...rest.slice(i * 2 + 3, i * 2 + 5), kings[i - 3]] : i === 10 ? rest.slice(23).map((z) => -1 - z) : i > 11 ? range(9).map((v) => i % 4 * 13 + v + (i > 15 ? 52 : 0)) : []));
      return x;
    }
    // The last cards of each suit only, the others are home.
    const from = id === 'freecell' || id === 'baker' ? 6 : 9;
    x.p = x.p.map((c, i) => (i >= home ? range(from).map((v) => (i - home) * 13 + v) : c.filter((z) => rank(up(z)) >= from).map((z, j, l) => (/klondike|yukon/.test(id) && i < 7 ? (j === l.length - 1 ? up(z) : -1 - up(z)) : z))));
    if (home > 7 && home < 13 && from === 6) for (const c of x.p.slice(0, 8)) if (no % 3) c.sort((m, n) => rank(m) - rank(n));
    if (id === 'baker') for (const h of [0, 1, 2, 3]) { const v = h * 13 + 12; x.p = x.p.map((c, i) => (i === 8 + h ? [v] : c.filter((z) => z !== v))); }
    return x;
  };
  for (const [id, mode] of [['freecell', 2], ['klondike', 0], ['klondike', 1], ['peaks', 0], ['pyramid', 0], ['pyramid', 1], ['golf', 0], ['yukon', 0], ['scorpion', 0], ['canfield', 0], ['forty', 0], ['baker', 0]]) {
    let same = 0, cannot = 0, n = 0;
    for (let no = 1; no <= 30; no++) { const x = few(id, mode, no), can = brute(G[id], x, mode); if (can === null) continue; n++; cannot += +!can; same += +(solve(G[id], x, mode).can === can); }
    check(`${id} ${mode}: the solver agrees with trying everything`, same === n && n > 14, `${same} of ${n}, ${cannot} cannot be won`);
  }
  // When it says no about a real game, trying every single card move must not find a way either.
  let sure = 0, asked = 0;
  for (let no = 1; asked < 12 && no < 120; no++) {
    const x = f.deal(no, 2), p = no % 8; f.run(x, [p, x.p[p].length - 1, 8], 2);
    if (solve(f, x, 2, 1500).can !== false) continue;
    asked++;
    sure += +(brute(f, x, 2, 1e6) === false);
  }
  let lost = 0, whole = 0, said = 0;
  for (let no = 1; said < 6 && no < 200; no++) {
    const x = k.deal(no, 1); if (solve(k, x, 1, 2000).can !== false) continue;
    said++; const can = brute(k, x, 1, 60000, 2); lost += +(can !== true); whole += +(can === false);
  }
  check('klondike: the same', said === 6 && lost === 6 && whole > 2, `${lost} of ${said}, ${whole} tried to the end`);
  check('a game it calls lost is lost', asked === 12 && sure === 12, `${sure} of ${asked}`);
}

if (part('wasm')) {
  check('mind.wasm.ts is made from mind.ts as it is now (else: bunx syndroo wasm games/patience/src/mind.ts)', spawnSync('bunx', ['syndroo', 'wasm', 'games/patience/src/mind.ts', '--check'], { stdio: 'inherit' }).status === 0);
  check('the spider is solved in WebAssembly', mind.fast);
  // The same search once more, out of the rules themselves: the 60 best after every move.
  const slow = (g, start, mode, cap = g.cap) => {
    const seen = new Set([g.key(start, mode)]); let row = [{ s: start, up: null, m: null }], n = 0, cut = false;
    while (row.length) {
      const next = [];
      for (const x of row) {
        if (g.won(x.s)) { const path = []; for (let y = x; y.up; y = y.up) path.unshift(y.m); return { can: true, n, path }; }
        if (++n > cap) return { can: null, n, path: [] };
        for (const m of g.tries(x.s, mode)) { const s = copy(x.s); for (const one of m) g.run(s, one, mode); const k = g.key(s, mode); if (!seen.has(k)) { seen.add(k); next.push({ s, up: x, m, h: g.guess(s, mode) }); } }
      }
      next.sort((a, b) => a.h - b.h); cut ||= next.length > 60; row = next.slice(0, 60);
    }
    return { can: cut ? null : false, n, path: [] };
  };
  const g = G.spider, told = ({ can, n, path }) => JSON.stringify([can, n, path]), starts = [];
  for (let mode = 0; mode < 3; mode++) {
    for (const no of [1, 2, 3]) starts.push([g.deal(no, mode), mode]);
    // In the middle of a game, played without a thought.
    const s = g.deal(20 + mode, mode); for (let i = 0; i < 40; i++) { const ms = g.tries(s, mode); if (!ms.length) break; for (const m of ms[(i * 7) % ms.length]) g.run(s, m, mode); } starts.push([s, mode]);
  }
  // Near the end, where it can also be sure that there is no way.
  for (const piles of [['Ks Qs Js 10s 9s 8s 7s 6s 5s 4s 3s 2s', 'As'], ['#3s Ks', '4h'], ['Ks', 'Qh']]) { const s = put('spider', 2, piles); for (let i = piles[0].length > 9 ? 12 : 18; i < 19; i++) s.p[i] = upTo('s', 13); starts.push([s, 2]); }
  let same = 0, plain = 0; const ends = new Set();
  for (const [s, mode] of starts) { const a = slow(g, s, mode), b = solve(g, s, mode); mind.plainly = true; const c = solve(g, s, mode); mind.plainly = false; ends.add(String(a.can)); same += +(told(a) === told(b)); plain += +(told(b) === told(c)); }
  check('the spider: the way found is the one by the rules, move for move', same === starts.length && ends.size > 1, `${same} of ${starts.length}, ends ${[...ends].join(' ')}`);
  check('without WebAssembly it is the same', plain === starts.length, `${plain} of ${starts.length}`);
  const x = new Search(g, g.deal(1, 0), 0), y = new Search(g, g.deal(2, 0), 0), X = told(solve(g, g.deal(1, 0), 0)), Y = told(solve(g, g.deal(2, 0), 0));
  x.look(0); y.look(0); while (!x.look(20)); while (!y.look(20));
  check('two searches at once do not get in the way of each other', told(x) === X && told(y) === Y);
}

const { chromium, devices } = createRequire('/')('playwright');
const file = pathToFileURL('dist/patience/index.html').href;
let browser;
async function open(opts, ready, url = file) {
  browser ??= await chromium.launch();
  const ctx = await browser.newContext({ locale: 'zh-CN', ...opts });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const extra = await ready?.(page);
  await page.goto(url);
  const f = {
    page, extra,
    now: () => page.evaluate(() => ({ s: patience.s, steps: patience.steps.length, page: patience.page, can: patience.can.at(-1), say: document.querySelector('#say').textContent, cur: patience.cur, carry: patience.carry })),
    begin: async (id, no, mode = 0) => { await page.evaluate(([id, n, m]) => { patience.choose(id); patience.begin(n, m); }, [id, no, mode]); await page.waitForTimeout(850); },
    set: async (id, s) => { await page.evaluate(([id, s]) => { patience.choose(id); patience.begin(1, 0); patience.set(s); }, [id, s]); await page.waitForTimeout(400); },
    calm: () => page.waitForFunction(() => !patience.busy),
    mid: (sel) => page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return [r.x + r.width / 2, r.y + 12]; }, sel),
    shot: (n) => page.screenshot({ path: `dist/out/patience-${n}.png` }),
    done: async (name) => { check(`${name}: no errors`, !errors.length, errors.join(' ')); await ctx.close(); },
  };
  return f;
}
const el = (t) => `#table [data-c="${card(t)}"]`;
const small = put('freecell', 0, ['Kd 8h', '9s', '10d', 'Ks Qh', '5c', '', 'Jc 3d']);
// Whatever is not of interest lies in the last column, under a king.
small.p[7] = range(52).filter((c) => !small.p.flat().includes(c)).sort((a, b) => +(a === card('Kh')) - +(b === card('Kh')));
/** Cards that hang out of the table, and buttons that are too small or covered. */
const see = (page) => page.evaluate(() => { const t = document.querySelector('#table').getBoundingClientRect(); const bad = [...document.querySelectorAll('#table .card')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + .5 || r.right > t.right + 1 || r.top < t.top || r.bottom > t.bottom + 1; }).length; const off = [...document.querySelectorAll('#acts button,#pause')].filter((b) => { const r = b.getBoundingClientRect(); return r.width < 42 || r.height < 42 || !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }).length; return { bad, off, w: Math.round(document.querySelector('#table .card').getBoundingClientRect().width) }; });
const home = async (page) => { await page.click('#pause'); await page.click('#m-quit'); };

if (part('mouse')) {
  const { page, now, begin, set, calm, mid, shot, done } = await open({ viewport: { width: 1280, height: 800 } });
  await shot('list');
  check('the first page offers all games', await page.locator('#games button').count() === GAMES.length);
  await page.click('#games button:nth-child(3)'); await shot('title');
  check('freecell has three levels and no game to go on with', await page.locator('#levels button').count() === 3 && await page.isHidden('#resume'));
  await page.click('#start'); await page.waitForTimeout(850);
  check('a new game begins', (await now()).page === 'game' && await page.locator('#table .card').count() === 52);
  check('the carpet of the hall lies under it', await carpetSeen(page));
  await page.click('#b-hint'); await calm(); await page.waitForTimeout(60);
  check('a hint shows from where to where', await page.locator('.lit').count() > 0 && await page.locator('.to').count() === 1); await shot('hint');
  await set('freecell', small); await page.click(el('8h')); let g = await now();
  check('a press sends a card where it fits', g.s.p[1].length === 2 && g.steps === 1);
  await page.click('#b-undo'); g = await now(); check('undone', g.s.p[1].length === 1 && g.steps === 0);
  await page.waitForTimeout(300);
  let a = await mid(el('8h')), b = await mid('[data-p="10"]');
  await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(b[0] - 9, b[1] + 9, { steps: 4 }); await shot('drag'); await page.mouse.up(); g = await now();
  check('dragged to the third spare place', g.s.p[10][0] === card('8h'));
  await page.waitForTimeout(300); a = await mid(el('9s')); b = await mid(el('10d'));
  await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(b[0] + 14, b[1] + 60, { steps: 4 }); await page.mouse.up();
  check('dragged onto a column', (await now()).s.p[2].length === 2);
  await page.waitForTimeout(300); a = await mid(el('5c')); b = await mid(el('Qh'));
  await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(300);
  check('dropped where it may not lie, it goes back', (await now()).s.p[4].length === 1 && Math.abs((await mid(el('5c')))[0] - a[0]) < 1);
  await page.click(el('Jc'), { position: { x: 20, y: 10 } });
  check('it says why a covered card does not move', /压着/.test((await now()).say), (await now()).say);

  // Begin again, and change one's mind.
  await page.click('#b-again'); await page.waitForTimeout(50); const zero = (await now()).steps;
  await page.click('#say button'); check('beginning again can be taken back', zero === 0 && (await now()).steps === 2);

  // Playing without a thought.
  await page.evaluate(() => patience.begin(6, 2)); 
  let found = false;
  for (let i = 0; i < 40 && !found; i++) {
    await page.evaluate((i) => { const s = patience.s, full = [0, 1, 2, 3, 4, 5, 6, 7].filter((p) => s.p[p].length), p = full[(i * 5) % full.length], j = s.p[p].length - 1; patience.move([p, j, 8]) || patience.move([p, j, 9]) || patience.tap(p, j); }, i);
    await calm(); await page.waitForTimeout(30); g = await now(); found = g.can === false;
  }
  check('careless play is told that it is lost', found && /赢不了/.test(g.say), `${g.steps} steps`); await shot('dead');
  await page.click('#say .go'); await page.waitForFunction(() => /退回了/.test(document.querySelector('#say').textContent), null, { timeout: 60000 });
  const h = await now(); check('and led back to where it can be won', h.steps < g.steps && h.can === true, `${g.steps} to ${h.steps}`);

  // Kept over a reload.
  const was = JSON.stringify((await now()).s); await page.reload();
  check('the list says that a game is waiting', await page.locator('#games .going').count() === 1); await page.click('#games button:nth-child(3)');
  check('the title offers to go on', await page.isVisible('#resume')); await page.click('#resume'); await page.waitForTimeout(300);
  check('the game is as it was left', JSON.stringify((await now()).s) === was);
  await page.click('#pause'); await shot('menu'); await pick(page, '#m-auto button:nth-child(2)'); check('settings', await page.getAttribute('#m-auto button', 'aria-pressed') === 'false'); await page.click('#m-auto button'); await shut(page);
  await rules(page); await shot('rules'); await shut(page); await page.click('#m-quit');
  await to(page, '#num'); await page.fill('#num', '99999'); await page.fill('#num', '27'); await page.click('#pick button'); await page.waitForTimeout(100);
  check('a deal by its number', /27/.test(await page.textContent('#no')) && (await now()).s.p.flat().length === 52);
  await page.click('#pause'); await page.click('#m-quit'); await pick(page, '#today'); await page.waitForTimeout(100);
  const day1 = JSON.stringify((await now()).s); check('the deal of the day', /月/.test(await page.textContent('#no')), await page.textContent('#no'));
  await page.click('#pause'); await page.click('#m-quit'); await pick(page, '#today'); check('is the same when opened again', JSON.stringify((await now()).s) === day1);

  // The other games, by hand.
  await home(page); await pick(page, '#games button:nth-child(1)'); await page.click('#start'); await page.waitForTimeout(850);
  await page.click('#table .card.back:last-of-type', { force: true }); await page.waitForTimeout(300); g = await now();
  await page.evaluate(() => { const s = patience.s.p[7].at(-1); document.querySelector(`#table [data-c="${-1 - s}"]`).id = 'top'; }); await page.click('#top'); g = await now();
  check('klondike: a press on the stock turns one', g.s.p[8].length >= 1 && g.s.p[7].length <= 23, `${g.s.p[8].length} open`);
  await home(page);
  check('two games are waiting at once', await page.locator('#games .going').count() === 2);
  await pick(page, '#games button:nth-child(3)'); await page.click('#resume'); check('each keeps its own', JSON.stringify((await now()).s) === day1);
  const py = G.pyramid.deal(1, 0); py.p = py.p.map((c, i) => (i === 28 ? c : [])); Object.assign(py.p, { 0: [card('2s')], 21: [card('6h')], 22: [card('7h')], 23: [card('7s')], 24: [card('3s')], 25: [card('Kd')] });
  py.p[28] = range(52).filter((c) => !py.p.slice(0, 28).flat().includes(c)).map((c) => -1 - c);
  await set('pyramid', py);
  await page.click(el('6h')); g = await now(); check('pyramid: with two to choose from it asks for the other', g.steps === 0 && /13/.test(g.say) && g.carry?.[0] === 21, g.say); await shot('pair');
  await page.click(el('7s')); g = await now(); check('pyramid: and takes that one', g.steps === 1 && !g.s.p[23].length && g.s.p[22].length === 1);
  await page.click(el('Kd')); check('pyramid: a king goes alone', !(await now()).s.p[25].length);
  await begin('spider', 1, 0); await page.evaluate(() => { const s = patience.s.p[10].at(-1); document.querySelector(`#table [data-c="${-1 - s}"]`).id = 'top2'; }); await page.click('#top2'); await page.waitForTimeout(900);
  check('spider: a press on the stock deals ten', (await now()).s.p[10].length === 40);
  const ca = put('canfield', 0, ['8h', '9s', '2c', '3c', '', '', '#4d 10d', '', '', '5s']); ca.n = 4; ca.p[4] = range(52).filter((c) => !ca.p.flat().map(up).includes(c)).map((c) => -1 - c);
  await set('canfield', ca); await page.click(el('8h')); g = await now(); check('canfield: a press, and the gap is filled from the thirteen', g.s.p[1].length === 2 && g.s.p[0][0] === card('10d') && g.steps === 1);
  check('canfield: the empty homes say what comes first', await page.locator('.home b').allTextContents().then((x) => x.join() === '5,5,5,5'));
  const sc = put('scorpion', 0, ['Kh 8d 2c Js', '9d']); sc.p[5] = range(52).filter((c) => !sc.p.flat().includes(c)); await set('scorpion', sc);
  a = await mid(el('8d')); b = await mid(el('9d')); await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(b[0] + 5, b[1] + 40, { steps: 4 }); await page.mouse.up(); check('scorpion: a pile in no order is dragged as one', (await now()).s.p[1].length === 4);
  await begin('golf', 1); await page.evaluate(() => { const s = patience.s.p[7].at(-1); document.querySelector(`#table [data-c="${-1 - s}"]`).id = 'top3'; }); await page.click('#top3'); g = await now(); check('golf: a press on the stock gives another card in hand', g.s.p[8].length === 2 && g.s.p[7].length === 15);
  await done('mouse');
}

if (part('win')) {
  // By hints alone to the end, every game and every level.
  const { page, now, begin, calm, shot, done } = await open({ viewport: { width: 1280, height: 800 } });
  for (const g of GAMES.filter((g) => !process.argv[3] || g.id === process.argv[3])) for (let mode = 0; mode < g.modes; mode++) {
    let no = 11; while (!good(g.id, no, mode)) no++;
    await begin(g.id, no, mode); const r = await see(page); await shot(`${g.id}-${mode}`);
    let n = 0, out = 0;
    while (n++ < 900 && !(await page.evaluate(() => patience.game.won(patience.s)))) { await page.evaluate(() => patience.hint()); await calm(); if (n === 30) { await page.waitForTimeout(400); await shot(`${g.id}-${mode}-mid`); out = (await see(page)).bad; } }
    await page.waitForFunction(() => patience.page === 'done', null, { timeout: 9000 }).catch(() => 0);
    check(`${g.id} ${mode}: following the hints wins`, (await now()).page === 'done' && !r.bad && !out, await page.textContent('#how'));
    { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'patience' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
    if (!mode) await shot(`${g.id}-won`);
  }
  await done('win');
}

if (part('coins')) {
  // The same deal solved twice, then another: only a new one pays.
  const { page, begin, calm, done } = await open({ viewport: { width: 1280, height: 800 } }), had = () => page.evaluate(() => JSON.parse(localStorage.getItem('byte-purse') ?? '{"n":30}').n);
  const solve = async (no) => {
    await begin('golf', no); let n = 0;
    while (n++ < 200 && !(await page.evaluate(() => patience.game.won(patience.s)))) { await page.evaluate(() => patience.hint()); await calm(); }
    await page.waitForFunction(() => patience.page === 'done', null, { timeout: 9000 }); return (await page.textContent('.coins-got')).trim();
  };
  let no = 11; while (!good('golf', no, 0)) no++;
  const first = await solve(no); check('coins: a solved deal pays', await had() === 60 && /\+30/.test(first), `${await had()} ${first}`);
  const twice = await solve(no); check('coins: the same deal pays nothing again', await had() === 60 && /\+0/.test(twice), `${await had()} ${twice}`);
  do no++; while (!good('golf', no, 0)); await solve(no); check('coins: another one does', await had() === 90, String(await had()));
  await done('coins');
}

if (part('words')) {
  // Every language on the website's own pages, on small and large screens: nothing is cut off or runs over its box.
  const web = (lang) => { const f = `dist/patience/words-${lang}.html`; writeFileSync(f, readFileSync('dist/patience/index.html', 'utf8').replace('<html lang="zh-CN">', `<html lang="${lang}" data-hall="games.html">`)); return f; };
  const over = (page) => page.evaluate(() => { const bad = []; for (const e of document.querySelectorAll('button:not(.card),h1,h2,h3,p,#bar>*,#say,label')) { const r = e.getBoundingClientRect(); if (!r.width) continue; if (r.left < -1 || r.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') bad.push(`${e.id || e.tagName}:${e.textContent.trim().slice(0, 30)}`); if (/BUTTON|^A$/.test(e.tagName) && (r.width < 40 || r.height < 42)) bad.push(`small ${e.id}:${e.textContent.trim().slice(0, 30)} ${r.width | 0}x${r.height | 0}`); } const b = document.querySelector('#bar'); if (b.offsetWidth && b.scrollWidth > b.clientWidth + 1) bad.push('bar'); const a = document.querySelector('#acts'); if (a.offsetWidth && a.scrollWidth > a.clientWidth + 1) bad.push('acts'); return bad; });
  for (const lang of ['zh', 'en', 'fr', 'de', 'pt'].filter((l) => !process.argv[3] || l === process.argv[3])) {
    const path = web(lang), bad = [];
    for (const [w, h] of [[1280, 720], [390, 844], [320, 568], [667, 375]]) {
      const { page, begin, shot, done } = await open({ viewport: { width: w, height: h }, hasTouch: w < 1000, isMobile: w < 1000 }, null, pathToFileURL(path).href);
      const look = async (at) => { for (const x of await over(page)) bad.push(`${w} ${at} ${x}`); };
      await look('list'); if (w === 390) await shot(`${lang}-list`);
      if (w === 1280) check(`${lang}: the way back to the list of games`, await page.getAttribute('#title a.hall', 'href') === 'games.html');
      for (let i = 1; i <= GAMES.length; i++) {
        await pick(page, `#games button:nth-child(${i})`); await look(`title ${i}`); await to(page, '#num'); await look(`match ${i}`); if (w === 390 && i === 2) await shot(`${lang}-title`);
        await rules(page); await look(`rules ${i}`); if (w === 390 && i === 5) await shot(`${lang}-rules`); await shut(page);
      }
      await begin('klondike', 1, 1); await look('game');
      await page.evaluate(() => { patience.begin(713, 1); document.querySelector('#steps').textContent = document.querySelector('#steps').textContent.replace('0', '128'); }); await look('bar'); if (w === 390) await shot(`${lang}-game`);
      await page.click('#pause'); await look('menu'); if (w === 320) await shot(`${lang}-menu`);
      await done(`${lang} ${w}`);
    }
    check(`${lang}: everything fits`, !bad.length, bad.join(' | '));
    rmSync(path);
  }
}

if (part('keys')) {
  const { page, now, set, done } = await open({ viewport: { width: 1280, height: 800 } });
  await set('freecell', small); const k = (...n) => n.reduce((p, x) => p.then(() => page.keyboard.press(x)), Promise.resolve());
  await k('KeyZ'); check('keys: Z before the first move changes nothing', await page.evaluate(() => !!patience.s && patience.steps.length === 0));
  await k('ArrowRight'); check('keys: the first press shows where one is', String((await now()).cur) === '0,1');
  await k('Enter'); check('keys: enter sends it', (await now()).s.p[1].length === 2);
  await k('KeyZ'); check('keys: Z takes it back', (await now()).s.p[1].length === 1);
  await k('Space', 'ArrowUp', 'ArrowRight', 'Enter'); check('keys: carried to the second spare place', (await now()).s.p[9][0] === card('8h'), JSON.stringify((await now()).s.p.slice(8, 12)));
  await k('ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowUp'); check('keys: up along what hangs together', String((await now()).cur) === '3,0', String((await now()).cur));
  await k('Escape'); check('keys: escape opens the menu', (await now()).page === 'paused'); await k('Escape'); check('keys: and closes it', (await now()).page === 'game');
  for (const g of GAMES) {
    await page.evaluate((id) => { patience.choose(id); patience.begin(12, 0); const k = patience.game.kinds(0).indexOf('stock'); if (k >= 0 && id !== 'spider') patience.move([k, 0, k]); }, g.id); await page.waitForTimeout(200);
    const been = new Set();
    for (const x of ['ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight']) for (let i = 0; i < 12; i++) { await k(x); been.add((await now()).cur?.[0]); }
    const st = g.kinds(0).indexOf('stock');
    // Beside the columns too: the stock, what it shows, and cards put aside.
    const side = await page.evaluate(() => patience.s.p.flatMap((c, p) => (c.length && patience.game.kinds(0)[p] === 'waste' && patience.game.taken(patience.s, p, c.length - 1, 0) ? [p] : [])));
    check(`keys: ${g.id}: gets around`, been.size > 3 && (st < 0 || been.has(st)) && side.every((p) => been.has(p)), `${been.size} piles`);
  }
  await done('keys');
}

if (part('pad')) {
  const { page, now, set, extra: pad, shot, done } = await open({ viewport: { width: 1280, height: 800 } }, (p) => plug(p, 'xbox'));
  // In a game that has nothing to send home by itself that line is left out of the settings. It once hung the page.
  const odd = []; for (let i = 0; i < GAMES.length; i++) { await page.evaluate((i) => document.querySelectorAll('#games button')[i].click(), i); await pad.press('view'); if (await page.isHidden('#settings') || await page.isVisible('#m-auto') !== !!GAMES[i].safe) odd.push(GAMES[i].id); await pad.press('view'); }
  check('pad: the settings open in every game', !odd.length && await page.isHidden('#settings'), odd.join()); await page.evaluate(() => localStorage.clear()); await page.evaluate(() => document.querySelector('#games button').click()); await page.reload(); await page.waitForTimeout(300);
  await pad.press('down'); check('pad: the words name its buttons', /^[XY]$/.test(await page.getAttribute('#title [data-opens=guide]', 'data-mn-hint')));
  await pad.press('south'); check('pad: goes on to the match', await page.isVisible('#levels')); await page.evaluate(() => document.querySelector('#start').focus()); await pad.press('south'); check('pad: begins', (await now()).page === 'game');
  await set('freecell', small); await pad.press('south'); check('pad: sends a card', (await now()).s.p[1].length === 2);
  await pad.press('east'); check('pad: takes it back', (await now()).s.p[1].length === 1);
  await pad.press('west', 'right', 'right', 'west'); check('pad: refuses what does not fit', (await now()).s.p[2].length === 1 && (await now()).carry === null); await shot('pad');
  await pad.press('menu'); check('pad: menu', (await now()).page === 'paused'); await pad.press('east'); check('pad: back', (await now()).page === 'game');
  await done('pad');
}

if (part('touch')) {
  const sizes = { iphone: devices['iPhone 14'], se: devices['iPhone SE'], lying: devices['iPhone 14 landscape'], selying: devices['iPhone SE landscape'], ipad: devices['iPad Mini'], narrow: { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true } };
  for (const [name, d] of Object.entries(sizes).filter(([n]) => !process.argv[3] || n === process.argv[3])) {
    const { defaultBrowserType: _, ...opts } = d;
    const { page, now, begin, set, shot, done } = await open(opts);
    await shot(`${name}-title`);
    // The longest column there can be: seven dealt and twelve more on the king.
    const king = 'Ks Qh Js 10h 9s 8h 7s 6h 5s 4h 3s 2h'.split(' ').map(card), others = range(52).filter((c) => !king.includes(c)), tall = put('freecell', 0, [others.slice(0, 6).concat(king), ...range(7).map((i) => others.slice(6 + i * 5, i === 6 ? 99 : 11 + i * 5))]);
    await set('freecell', tall); await shot(`${name}-tall`);
    let r = await see(page); check(`${name}: the longest column and the buttons fit`, !r.bad && !r.off, JSON.stringify(r));
    for (const g of GAMES) { await begin(g.id, 1); r = await see(page); check(`${name}: ${g.id} fits`, !r.bad && !r.off, `card ${r.w} px${r.bad ? `, ${r.bad} out` : ''}`); await shot(`${name}-${g.id}`); }
    await set('freecell', small); await page.tap(el('8h')); check(`${name}: what the phone app goes by`, await page.evaluate(() => { const on = document.body.classList.contains('playing'), box = document.getElementById('paused'), was = box.hidden; document.getElementById('pause').click(); const stopped = !box.hidden && !document.body.classList.contains('playing'); document.getElementById('back').click(); return on && was && stopped && box.hidden && document.body.classList.contains('playing'); }));
    check(`${name}: a tap sends a card`, (await now()).s.p[1].length === 2);
    await done(name);
  }
}
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
