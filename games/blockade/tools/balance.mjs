// Lets the computer play and counts: bun games/blockade/tools/balance.mjs [rounds] [duel|few] [size] [chart|all] [level] [kind] [still]
// The size is 5, 9 or 12 for a duel, 0, 1 or 2 for the few (1 to 4, 3 to 9, 4 to 16). `still` leaves the player's ship alone. FROM=10 starts with the tenth round.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const [n = '20', mode = 'duel', size = '9', chart = 'all', level = '1', kind = 'ca', still] = process.argv.slice(2);
const b = await build({ stdin: { contents: "export * from './games/blockade/src/coins';export * from './games/blockade/src/sim';export * from './games/blockade/src/data';export * from './games/blockade/src/chart'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, HZ, CHARTS, FEWS, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].contents).toString('base64'));
if (process.env.FEW) Object.assign(FEWS[+size], JSON.parse(process.env.FEW)); // Other numbers for the few, to try them.
const pay = purse(), won = [0, 0, 0], secs = [], by = {}, cpu = []; let late = 0, aground = 0, stuck = 0, ticks = 0, stars = [0, 0, 0, 0];
for (let i = from; i < from + +n; i++) {
  const sim = new Sim({ seed: 100 + i * 7, mode, size: +size, chart: chart === 'all' ? CHARTS[i % CHARTS.length] : chart, kind, hero: 'badger', level: +level, watch: !still });
  const t0 = performance.now(), since = {};
  while (!sim.over) { sim.step({}); ticks += sim.ships.length; for (const s of sim.ships) if (!s.alive || !s.aground) since[s.id] = 0; else { aground++; if (++since[s.id] === HZ * 8) stuck++; } }
  cpu.push((performance.now() - t0) / sim.tick);
  { const n = made(sim), end = ['draw', 'won', 'lost'][sim.winner + 1]; pay.add(end, n > 0 ? n + prize(sim) : 0, sim.tick / HZ); }
  won[sim.winner + 1]++; secs.push(sim.tick / HZ); if (sim.left <= 0) late++; stars[sim.stars]++;
  for (const s of sim.ships) { const k = `${mode === 'few' ? s.team + ' ' : ''}${s.kind}`, a = (by[k] ??= { n: 0, damage: 0, sunk: 0, hits: 0, shots: 0, torps: 0, fires: 0, planes: 0, alive: 0 }); a.n++; for (const f of ['damage', 'sunk', 'hits', 'shots', 'torps', 'fires', 'planes']) a[f] += s.did[f]; a.alive += +s.alive; }
}
secs.sort((a, b) => a - b);
console.log(`blue ${won[1]}  red ${won[2]}  even ${won[0]}   minutes ${(secs[0] / 60).toFixed(1)} / ${(secs[secs.length >> 1] / 60).toFixed(1)} / ${(secs.at(-1) / 60).toFixed(1)}   out of time ${late}   aground ${(100 * aground / ticks).toFixed(2)}%   ${(cpu.reduce((a, b) => a + b) / cpu.length).toFixed(2)} ms a step   stars ${stars}`);
for (const [k, a] of Object.entries(by)) console.log(k.padEnd(6), Object.entries(a).filter(([f]) => f !== 'n').map(([f, v]) => `${f} ${(v / a.n).toFixed(f === 'sunk' || f === 'alive' || f === 'fires' ? 2 : 0)}`).join('  '), ` hit rate ${(100 * a.hits / (a.shots + a.torps || 1)).toFixed(0)}%`);
tell({ rounds: +n, blue: won[1], red: won[2], even: won[0], secs: secs.reduce((a, b) => a + b, 0), late, aground, stuck, ticks, pay: pay.sum });
