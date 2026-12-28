// Lets the computer play itself and counts what happens, to set the difficulty:
//   node tools/football/matches.mjs [matches] [level blue] [level red] [seconds a half] [formation]
import { build } from 'esbuild';

const [n = 12, blue = 0.6, red = 0.6, half = 180, formation = '4-3-3'] = process.argv.slice(2);
const { outputFiles } = await build({ entryPoints: ['src/football/sim.ts'], bundle: true, format: 'esm', write: false });
const { Sim } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const sum = [{}, {}];
const add = (t, k, v) => { sum[t][k] = (sum[t][k] || 0) + v; };
const kinds = {};
const ends = [0, 0, 0];
let steps = 0;
let ms = 0;
for (let i = 0; i < +n; i++) {
  const sim = new Sim({ seed: 100 + i, formation, half: +half, level: [+blue, +red], human: false });
  const t0 = performance.now();
  while (sim.s.phase !== 'over' && sim.s.t < 80000) {
    sim.step();
    steps++;
    for (const e of sim.events) { if (e.e === 'set') kinds[e.kind] = (kinds[e.kind] || 0) + 1; if (e.e === 'foul' && e.card) kinds[e.card] = (kinds[e.card] || 0) + 1; if (e.e === 'post' || e.e === 'slide') kinds[e.e] = (kinds[e.e] || 0) + 1; if (e.e === 'goal' && e.own) kinds.own = (kinds.own || 0) + 1; }
  }
  ms += performance.now() - t0;
  const { score, tally } = sim.s;
  ends[score[0] > score[1] ? 0 : score[0] < score[1] ? 2 : 1]++;
  for (const t of [0, 1]) { add(t, 'goals', score[t]); for (const [k, v] of Object.entries(tally[t])) add(t, k, v); }
}
for (const t of [0, 1]) console.log(t ? 'red ' : 'blue', Object.entries(sum[t]).map(([k, v]) => (k === 'ball' ? `ball ${Math.round((100 * v) / (sum[0].ball + sum[1].ball))}%` : `${k} ${(v / n).toFixed(1)}`)).join('  '));
console.log('each match:', Object.entries(kinds).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join('  '));
console.log(`blue won ${ends[0]}, drew ${ends[1]}, lost ${ends[2]}. A match takes ${(steps / n / 60).toFixed(0)} s, a step ${(ms / steps * 1000).toFixed(0)} µs`);
