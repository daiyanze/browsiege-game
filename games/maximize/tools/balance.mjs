// Computer players against each other: whether the first to play or a seat has it easier, how long a hand is, and what skill is worth.
// bun games/maximize/tools/balance.mjs [hands] [skill of one seat] [skill of the other three] [first deal] [match]   (skills 0, 1, 2)
// The one changes seats from hand to hand. With `match`, hands are whole matches to HOUSE.goal.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const [n = 400, a = 1, b = 1, first = 0] = process.argv.slice(2, 6).map(Number), match = process.argv[6] === 'match';
const out = await build({ stdin: { contents: "export * from './games/maximize/src/rules'; export * from './games/maximize/src/bots'; export * from './games/maximize/src/coins';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, view, decide, SKILLS, HOUSE, winners, read, SUITS, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const sum = { hands: 0, won: 0, first: 0, spade: 0, steps: 0, many: 0, seat: [0, 0, 0, 0], games: n, best: 0, points: 0, sq: 0, slowest: 0, think: 0, thoughts: 0 }, kinds = {}, pay = purse();
function hand(seed, one, lead) {
  const g = Game.deal(seed, lead), start = g.s.ask, spade = g.s.hands.findIndex((h) => h.includes(51));
  let steps = 0;
  while (!g.s.end) {
    if (steps++ > 600) throw new Error(`hand ${seed} never ends`);
    const p = g.s.ask, t = performance.now(), act = decide(view(g, p), SKILLS[p === one ? a : b], seed * 31 + steps), took = performance.now() - t;
    sum.slowest = Math.max(sum.slowest, took); sum.think += took; sum.thoughts++;
    if (!g.act(p, act)) throw new Error(`hand ${seed}: not allowed: ${JSON.stringify(act)}`);
    if (act.do === 'play') { const k = read(act.cards).kind; kinds[k] = (kinds[k] ?? 0) + 1; }
  }
  if (g.s.hands.flat().length + g.s.played.length !== 52) throw new Error('cards are missing');
  const w = g.s.end.winner;
  sum.hands++; sum.won += w === one; sum.first += w === start; sum.spade += w === spade; sum.steps += steps; sum.seat[w]++; { const e = g.s.end.points, d = (e.reduce((x, y) => x + y) - e[one]) / 3 - e[one]; sum.points += d; sum.sq += d * d; } sum.many += g.s.end.points.filter((x) => x >= HOUSE.double * 2).length;
  pay.add(w === one ? 'won' : 'lost', made(g, one) + prize(g, one), steps * 1.5);
  return g.s.end;
}
for (let i = 0; i < n; i++) {
  const seed = (first + from + i) * 7919 + 1, one = i % 4;
  if (!match) { hand(seed, one, -1); continue; }
  const total = [0, 0, 0, 0]; let lead = -1;
  for (let k = 0; Math.max(...total) < HOUSE.goal; k++) { const e = hand(seed + k * 104729, one, lead); e.points.forEach((x, p) => { total[p] += x; }); lead = e.winner; }
  const w = winners(total); if (w.includes(one)) sum.best += 1 / w.length;
}
const pc = (x, of = sum.hands) => `${((x / of) * 100).toFixed(1)}%`;
console.log(`the one wins ${pc(sum.won)}${match ? `, and ${pc(sum.best, n)} of matches of ${(sum.hands / n).toFixed(1)} hands` : ''}; pays ${(-sum.points / sum.hands).toFixed(2)} more than the others; who begins ${pc(sum.first)}; the two of spades ${pc(sum.spade)}; seats ${sum.seat.map((x) => pc(x)).join(' ')}; ${(sum.steps / sum.hands).toFixed(1)} turns; ten or more cards left ${pc(sum.many, sum.hands * 3)}; thinks ${(sum.think / sum.thoughts).toFixed(1)} ms, at most ${sum.slowest.toFixed(0)}`);
console.log(Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, +(v / sum.hands).toFixed(2)])));
const { think, slowest, thoughts, ...told } = sum; tell({ ...told, pay: pay.sum });
