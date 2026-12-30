// Lets bots play whole games and prints how they went. It says nothing about people.
//   bun games/hoops/tools/balance.mjs [games] [skill of blue] [skill of red] [hero, plays for blue | idle, blue's first player only stands there]
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const out = await build({ stdin: { contents: "export * from './games/hoops/src/coins';export * from './games/hoops/src/sim'; export * from './games/hoops/src/data'; export { Rng } from './shared/engine';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, lineup, Rng, HEROES, idle: still, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const [n = 20, a = 0.6, b = 0.6, who] = process.argv.slice(2);
const idle = who === 'idle', hero = idle ? '' : who;
const pay = purse();
let stuck = 0;
const sum = { games: 0, blue: 0, red: 0, wins: 0, overtime: 0, ticks: 0, late: 0, out: 0 };
const kinds = {}; const by = {}; const seen = {};
for (let g = 0; g < +n; g++) {
  const sim = new Sim((g + from) * 977 + 5, lineup(hero || HEROES[(g + from) % 10], new Rng(g + from)), idle ? [0] : [], [+a, +b]);
  let last = null;
  for (let t = 0; t < 60 * 60 * 12 && sim.s.phase !== 'over'; t++) {
    sim.step(idle ? { 0: still() } : {});
    for (const e of sim.events) {
      seen[e.e] = (seen[e.e] || 0) + 1;
      if (e.e === 'shot') { last = e.kind === 'jump' ? (e.pts === 3 ? 'three' : 'middle') : e.kind; const k = (kinds[last] ??= { tried: 0, made: 0, odds: 0 }); k.tried++; k.odds += e.pct; }
      if (e.e === 'score') kinds[last].made++;
    }
  }
  const s = sim.s;
  if (s.phase !== 'over') stuck++;
  pay.add(s.winner ? 'lost' : 'won', made(s) + prize(s), s.tick / 60);
  sum.games++; sum.blue += s.score[0]; sum.red += s.score[1]; sum.wins += s.winner === 0; sum.overtime += s.extra; sum.ticks += s.tick;
  for (const p of s.players) { const q = (by[p.hero] ??= { games: 0, wins: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, made: 0, tried: 0 }); q.games++; q.wins += s.winner === p.team; for (const k of ['pts', 'reb', 'ast', 'stl', 'blk', 'made', 'tried']) q[k] += p[k]; }
}
const per = (v) => (v / sum.games).toFixed(1);
console.log(`${sum.games} games  blue ${per(sum.blue)} : ${per(sum.red)} red  blue wins ${sum.wins}  overtime ${sum.overtime}  minutes ${(sum.ticks / 3600 / sum.games).toFixed(1)}`);
console.log(Object.entries(seen).map(([k, v]) => `${k} ${per(v)}`).join('  '));
console.table(Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, { perGame: +per(v.tried), made: +(v.made / v.tried).toFixed(2), expected: +(v.odds / v.tried).toFixed(2) }])));
console.table(Object.fromEntries(Object.entries(by).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([i, x]) => [i, i === 'games' ? x : +(x / v.games).toFixed(2)]))])));
tell({ pay: pay.sum, games: sum.games, wins: sum.wins, blue: sum.blue, red: sum.red, secs: sum.ticks / 60, stuck, heroes: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, { n: v.games, won: v.wins }])) });
