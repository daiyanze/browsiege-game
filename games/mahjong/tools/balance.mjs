// Computer players against each other: who wins, how many hands nobody wins, how long a hand is, how much is paid, how long the hard one thinks.
// bun games/mahjong/tools/balance.mjs [gb or sc] [games] [skill of the odd one] [skill of the others] [hands]   (skills 0, 1, 2; -1 throws what it drew)
// The odd one out moves on one seat every game, so that luck with the seats evens out.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const rule = process.argv[2] ?? 'gb', [n = 40, a = 1, b = 1, length = 4] = process.argv.slice(3).map(Number);
const out = await build({ stdin: { contents: "export * from './games/mahjong/src/coins'; export * from './games/mahjong/src/rules'; export * from './games/mahjong/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, sight, decide, SKILLS, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const sums = { games: n, hands: 0, dry: 0, wins: 0, winsOdd: 0, odd: 0, points: 0, drops: 0, fed: 0, self: 0, worth: 0, big: 0, steps: 0 }, pay = purse(), seats = [0, 0, 0, 0], fans = {};
/** Seconds that one tile thrown takes on the page, all four together. Nobody has timed people at it. */
const DROP = 2.6;
let slowest = 0;
for (let i = from; i < from + n; i++) {
  const g = Game.start(i + 1, rule, length), odd = i % 4; let steps = 0, drops = 0;
  while (g.s.phase !== 'over') {
    if (steps++ > 20000) throw new Error(`game ${i} never ends`);
    if (g.s.phase === 'scored') { g.deal(); continue; }
    const p = g.turns()[0], k = p === odd ? a : b, t = performance.now(), may = g.may(p);
    const act = k < 0 && g.s.phase === 'turn' ? { do: 'drop', tile: may.drops.at(-1) } : k < 0 && g.s.phase === 'claim' ? { do: 'pass' } : decide(sight(g, p), SKILLS[Math.max(0, k)], i * 1000 + steps);
    slowest = Math.max(slowest, performance.now() - t);
    if (act.do === 'drop') drops++;
    if (!g.act(p, act)) throw new Error(`game ${i}: not allowed: ${JSON.stringify(act)} ${JSON.stringify(may)}`);
    if (['scored', 'over'].includes(g.s.phase)) {
      const s = g.s;
      if (s.now.reduce((x, y) => x + y) !== 0) throw new Error(`game ${i}: points got lost`);
      const all = [...s.wall, ...s.hands.flat(), ...s.melds.flat().flatMap((m) => m.tiles), ...s.flowers.flat(), ...s.rivers.flat(), ...new Set(s.wins.map((w) => w.tile))];
      if (all.length !== (rule === 'gb' ? 144 : 108) || new Set(all).size !== all.length) throw new Error(`game ${i}: tiles got lost: ${all.length}`);
      sums.hands++; if (!s.wins.length) sums.dry++;
      for (const w of s.wins) { sums.wins++; sums.worth += w.points; if (w.from < 0) sums.self++; if (w.p === odd) sums.winsOdd++; if (w.from === odd) sums.fed++; if (w.points >= (rule === 'gb' ? 24 : 8)) sums.big++; for (const [f] of w.fans) fans[f] = (fans[f] ?? 0) + 1; }
    }
  }
  sums.drops += drops; sums.steps += steps;
  const w = g.winners();
  pay.add(w.includes(0) ? 'won' : 'lost', made(g) + prize(g), drops * DROP);
  sums.points += g.s.total[odd];
  for (const p of w) seats[p] += 1 / w.length;
  if (w.includes(odd)) sums.odd += 1 / w.length;
}
const pc = (x) => `${(x * 100).toFixed(1)}%`;
console.log(`${rule} ${n} games of ${length}: nobody wins ${pc(sums.dry / sums.hands)} of hands, ${(sums.wins / sums.hands).toFixed(2)} wins a hand worth ${(sums.worth / sums.wins).toFixed(1)}, ${pc(sums.big / sums.wins)} big, ${pc(sums.self / sums.wins)} drawn; ${(sums.drops / sums.hands).toFixed(0)} tiles thrown a hand; seats win ${seats.map((x) => pc(x / n)).join(' ')}; the odd one wins ${pc(sums.odd / n)}, ${pc(sums.winsOdd / sums.wins)} of the hands, ${(sums.points / n).toFixed(1)} points a game; slowest choice ${slowest.toFixed(0)} ms`);
if (process.env.FANS) console.log(Object.entries(fans).sort((x, y) => y[1] - x[1]).map((x) => x.join(' ')).join(', '));
tell({ pay: pay.sum, ...sums, seat0: seats[0], seat1: seats[1], seat2: seats[2], seat3: seats[3] });
