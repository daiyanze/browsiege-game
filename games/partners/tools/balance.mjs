// Computer players against each other: how often each side wins, how long a hand is, how long the hard one thinks.
// bun games/partners/tools/balance.mjs [hands] [first skill] [second skill] [first deal] [rules: classic, bounty, even] [who has the first skill: seats, teams, lone]   (skills 0 to 3)
// seats: 0 and 2. teams: those with the red tens, which shows how well they play together. lone: one alone, like a person among three computers.
// Every deal is played again with the skills changed about, twice or for lone four times, so that luck with the cards evens out.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const [n = 400, a = 1, b = 1, first = 0] = process.argv.slice(2, 6).map(Number), rule = process.argv[6] ?? 'classic', how = process.argv[7] ?? 'seats', turns = how === 'lone' ? 4 : 2;
const out = await build({ stdin: { contents: "export * from './games/partners/src/coins';export * from './games/partners/src/rules'; export * from './games/partners/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, view, decide, SKILLS, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const count = {}; const add = (k, v = 1) => { count[k] = (count[k] || 0) + v; };
const pay = purse();
let won1 = 0; let draw1 = 0; let seats1 = 0; let points = 0; let sq = 0; let slowest = 0;
for (let h = 0; h < n; h++) {
  const i = first + Math.floor((from + h) / turns), swap = (from + h) % turns;
  const g = Game.deal(i * 7919 + 1, -1, rule), one = [0, 1, 2, 3].map((p) => (how === 'lone' ? p === swap : how === 'teams' ? g.team(p) !== swap : p % 2 === swap));
  let steps = 0;
  while (!g.s.end && steps++ < 1000) {
    const p = g.s.ask;
    const t = performance.now();
    const act = decide(view(g, p), SKILLS[one[p] ? a : b], i * 1000 + steps);
    slowest = Math.max(slowest, performance.now() - t);
    if (!g.act(p, act)) throw new Error(`hand ${i}: not allowed: ${JSON.stringify(act)} in ${g.s.phase}`);
    if (act.do !== 'no' && act.do !== 'play') add(act.do);
  }
  if (!g.s.end) throw new Error(`hand ${i} never ends`);
  if (g.s.end.points.reduce((x, y) => x + y) !== 0) throw new Error('points do not add up');
  const kind = g.solo ? 'solo' : 'pairs';
  add(kind);
  const { won, caught, spring } = g.s.end;
  if (!won.length) add('pairs: draw'); else if (g.team(won[0]) === 1) add(`${kind}: red wins`);
  add(`caught ${caught.length}`); if (spring) add('spring'); if (g.s.open) add('open');
  g.s.end.points.forEach((x, p) => { if (g.team(p)) add(`${kind}: points of red`, x); });
  if (!g.s.end.gave && won.length && !won.includes(g.s.out[0])) add('first out but lost');
  if (!g.s.end.gave && g.solo && g.s.out[0] === g.s.reds[0]) add('solo: red out first');
  pay.add(won.includes(0) ? 'won' : won.length ? 'lost' : 'draw', made + prize(g), steps * 1.5);
  add('steps', steps / n);
  const firsts = [0, 1, 2, 3].filter((p) => one[p]), p = firsts.reduce((sum, x) => sum + g.s.end.points[x], 0) / (how === 'seats' ? 1 : firsts.length); points += p; sq += p * p;
  for (const x of firsts) { seats1++; if (won.includes(x)) won1++; else if (!won.length) draw1++; }
}
console.log(count, `the first skill gets ${(points / n).toFixed(3)} a hand, give or take ${(Math.sqrt(sq / n / n)).toFixed(3)}; they win ${(won1 / seats1 * 100).toFixed(1)}% and draw ${(draw1 / seats1 * 100).toFixed(1)}%; slowest choice ${slowest.toFixed(0)} ms`);
tell({ pay: pay.sum, hands: n, points, sq, won1, draw1, seats1, solo: count.solo || 0, soloRed: count['solo: red wins'] || 0, pairs: count.pairs || 0, pairsRed: count['pairs: red wins'] || 0, draws: count['pairs: draw'] || 0, spring: count.spring || 0, open: count.open || 0, redPoints: count['pairs: points of red'] || 0, soloPoints: count['solo: points of red'] || 0, steps: count.steps * n });
