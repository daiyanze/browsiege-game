// Whole matches between computer players: what comes back, and who wins.
// bun games/slots/tools/balance.mjs [matches] [mine] [theirs]   never, wild, holds or waits; theirs may be three of them with commas
import { build } from 'esbuild';
import { from, tell } from '../../../tools/auto/tell.mjs';
const [n = 5000, mine = 'holds', theirs = 'holds'] = process.argv.slice(2);
const out = await build({ stdin: { contents: "export * from './games/slots/src/rules'; export * from './games/slots/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, HOUSE, SKILLS, WILD, decide, returns } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const KIND = { never: SKILLS[0], holds: SKILLS[1], waits: SKILLS[2], wild: WILD };
const them = theirs.split(','), who = [mine, ...(them.length === 3 ? them : Array(3).fill(them[0]))];
const sum = who.map(() => ({ won: 0, paid: 0, back: 0, hits: 0, up: 0, cash: [] }));
let low = Infinity, free = 0, dry = 0;
for (let t = from; t < from + +n; t++) {
  const g = Game.start(t * 7919 + 1), at = (seat) => (seat + t) % 4, gap = [0, 0, 0, 0];
  while (!g.over) {
    const r = g.pull(g.s.seats.map((s, p) => decide(s, KIND[who[at(p)]], g.s.seed, p, g.s.pull)));
    r.forEach((x, p) => { if (x.free.length) free++; gap[p] = x.all ? 0 : gap[p] + 1; dry = Math.max(dry, gap[p]); low = Math.min(low, g.s.seats[p].cash); });
  }
  const top = g.s.seats.filter((_, p) => g.place(p) === 1).length;
  g.s.seats.forEach((s, p) => { const x = sum[at(p)]; if (g.place(p) === 1) x.won += 1 / top; x.paid += s.paid; x.back += s.back; x.hits += s.hits; x.cash.push(s.cash); if (s.cash > HOUSE.stack) x.up++; });
}
console.table(sum.map((s, i) => { const c = s.cash.sort((a, b) => a - b), q = (p) => c[Math.floor(c.length * p)]; return { who: who[i], 'won %': +(s.won / n * 100).toFixed(1), 'back %': +(s.back / s.paid * 100).toFixed(1), 'hits %': +(s.hits / n / HOUSE.pulls * 100).toFixed(1), 'ends with 10%': q(0.1), half: q(0.5), '90%': q(0.9), 'more than at first %': +(s.up / n * 100).toFixed(0) }; }));
console.log(`the least anybody had: ${low}; free pulls once in ${(n * 4 * HOUSE.pulls / free).toFixed(0)}; the longest without a win: ${dry}; in the long run`, returns());
tell({ games: +n, won: sum[0].won, paid: sum[0].paid, back: sum[0].back, hits: sum[0].hits, broke: +(low < 0), dry: { max: dry }, pulls: n * HOUSE.pulls });
