// Computer players against each other: how often each seat wins, how long a game is, how often somebody goes viral, how long the hard one thinks.
// bun games/hearts/tools/balance.mjs [games] [skill of seat 0] [skill of the others] [limit]   (skills 0, 1, 2; -1 plays the first card it may)
// The odd one out moves on one seat every game, so that luck with the seats evens out.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const [n = 400, a = 1, b = 1, limit = 50] = process.argv.slice(2).map(Number);
const out = await build({ stdin: { contents: "export * from './games/hearts/src/coins'; export * from './games/hearts/src/rules'; export * from './games/hearts/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, view, decide, SKILLS, HOUSE, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const sums = { games: n, rounds: 0, viral: 0, viralOdd: 0, odd: 0, points: 0, sq: 0, plays: 0, mine: 0, ties: 0, long: 0 };
const pay = purse();
/** Seconds a round takes somebody who thinks for two or three at every trick: the pace of the page with the passing and the count. Nobody has timed people at it. */
const ROUND = 115;
const seats = [0, 0, 0, 0]; let slowest = 0;
for (let i = from; i < from + n; i++) {
  const g = Game.start(i + 1, limit), odd = i % 4; let steps = 0;
  while (g.s.phase !== 'over') {
    if (steps++ > 5000) throw new Error(`game ${i} never ends`);
    if (g.s.phase === 'scored') { g.deal(); continue; }
    const p = g.s.phase === 'pass' ? g.s.given.findIndex((x) => !x) : g.s.ask, k = p === odd ? a : b, t = performance.now();
    const act = k < 0 ? (g.s.phase === 'pass' ? { do: 'pass', cards: g.s.hands[p].slice(0, HOUSE.pass) } : { do: 'play', card: g.moves(p)[0] }) : decide(view(g, p), SKILLS[k], i * 1000 + steps);
    slowest = Math.max(slowest, performance.now() - t);
    if (!g.act(p, act)) throw new Error(`game ${i}: not allowed: ${JSON.stringify(act)}`);
  }
  for (const r of g.s.rounds) { if (r.took.reduce((x, y) => x + y) !== 26) throw new Error('likes got lost'); if (r.viral >= 0) sums.viral++; if (r.viral === odd) sums.viralOdd++; sums.mine += r.points[odd]; }
  sums.rounds += g.s.round + 1;
  pay.add(g.winners().includes(0) ? 'won' : 'lost', made(g) + prize(g), g.s.rounds.length * ROUND);
  const w = g.winners(), d = g.s.total[odd] - (g.s.total.reduce((x, y) => x + y) - g.s.total[odd]) / 3;
  sums.points += d; sums.sq += d * d;
  for (const p of w) seats[p] += 1 / w.length;
  if (w.length > 1) sums.ties++;
  if (w.includes(odd)) sums.odd += 1 / w.length;
  if (g.s.round > 14) sums.long++;
}
const pc = (x) => `${(x * 100).toFixed(1)}%`;
console.log(`${n} games to ${limit}: ${(sums.rounds / n).toFixed(1)} rounds, viral ${pc(sums.viral / sums.rounds)} of rounds (${pc(sums.viralOdd / sums.rounds)} the odd one), ties ${pc(sums.ties / n)}; seats win ${seats.map((x) => pc(x / n)).join(' ')}; the odd one wins ${pc(sums.odd / n)}, has ${(sums.points / n).toFixed(1)} likes more than the rest; slowest choice ${slowest.toFixed(0)} ms`);
tell({ pay: pay.sum, ...sums, seat0: seats[0], seat1: seats[1], seat2: seats[2], seat3: seats[3] });
