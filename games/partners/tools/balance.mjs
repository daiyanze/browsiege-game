// Computer players against each other: how often each side wins, how long a hand is, how long the hard one thinks.
// bun games/partners/tools/balance.mjs [hands] [skill of seats 0 and 2] [skill of seats 1 and 3] [first deal]   (skills 0, 1, 2)
// Every deal is played twice, with the skills changing seats, so that luck with the cards evens out.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const [n = 400, a = 1, b = 1, first = 0] = process.argv.slice(2).map(Number);
const out = await build({ stdin: { contents: "export * from './games/partners/src/coins';export * from './games/partners/src/rules'; export * from './games/partners/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, view, decide, SKILLS, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const count = {}; const add = (k, v = 1) => { count[k] = (count[k] || 0) + v; };
const pay = purse();
let points = 0; let sq = 0; let slowest = 0;
for (let h = 0; h < n; h++) {
  const i = first + (from + h >> 1);
  const swap = h % 2;
  const g = Game.deal(i * 7919 + 1);
  let steps = 0;
  while (!g.s.end && steps++ < 1000) {
    const p = g.s.ask;
    const t = performance.now();
    const act = decide(view(g, p), SKILLS[(p + swap) % 2 ? b : a], i * 1000 + steps);
    slowest = Math.max(slowest, performance.now() - t);
    if (!g.act(p, act)) throw new Error(`hand ${i}: not allowed: ${JSON.stringify(act)} in ${g.s.phase}`);
    if (act.do !== 'no' && act.do !== 'play') add(act.do);
  }
  if (!g.s.end) throw new Error(`hand ${i} never ends`);
  if (g.s.end.points.reduce((x, y) => x + y) !== 0) throw new Error('points do not add up');
  const kind = g.solo ? 'solo' : 'pairs';
  add(kind);
  if (g.team(g.s.end.won[0]) === 1) add(`${kind}: red wins`);
  add(`left ${g.s.end.left}`);
  if (!g.s.end.gave && !g.s.end.won.includes(g.s.out[0])) add('first out but lost');
  if (!g.s.end.gave && g.solo && g.s.out[0] === g.s.reds[0]) add('solo: red out first');
  pay.add(g.s.end.won.includes(0) ? 'won' : 'lost', made + prize(g), steps * 1.5);
  add('steps', steps / n);
  const p = g.s.end.points[swap] + g.s.end.points[2 + swap]; points += p; sq += p * p;
}
console.log(count, `the first skill gets ${(points / n).toFixed(3)} a hand, give or take ${(Math.sqrt(sq / n / n)).toFixed(3)}; slowest choice ${slowest.toFixed(0)} ms`);
tell({ pay: pay.sum, hands: n, points, sq, solo: count.solo || 0, soloRed: count['solo: red wins'] || 0, pairs: count.pairs || 0, pairsRed: count['pairs: red wins'] || 0, steps: count.steps * n });
