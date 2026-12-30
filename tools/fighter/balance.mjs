// Lets the computer fight itself and says how it goes. It does not stand for people.
// node tools/fighter/balance.mjs [bouts for each pair] [level of the left, 0 to 2] [level of the right]
import { build } from 'esbuild';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
// A file and not a data URL, so that an error does not print all of it.
const file = `${tmpdir()}/fighter-rules.mjs`;
await build({ stdin: { contents: "export * from './src/fighter/sim';export * from './src/fighter/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', outfile: file });
const { Sim, idle, HEROES, HZ } = await import(pathToFileURL(file).href);
const N = +process.argv[2] || 20, left = +(process.argv[3] ?? 1), right = +(process.argv[4] ?? 1);
const nobody = [idle(), idle()];
function run(seed, teams) {
  const sim = Sim.start(seed, teams, left, [false, false]);
  sim.s.teams[1].skill = right;
  const seen = { crack: 0, through: 0, ko: 0, time: 0, super: 0, finish: 0, final: 0, tech: 0, slip: 0, grab: 0, ex: 0, block: 0, hit: 0, moves: {} };
  while (sim.s.phase !== 'over') {
    sim.step(nobody);
    if (sim.s.tick > HZ * 600) throw new Error(`no end: seed ${seed} ${JSON.stringify(sim.s.bodies.map((b) => [b.hero, b.act, b.x, b.y, b.hp]))}`);
    for (const e of sim.events) { if (e.e in seen) seen[e.e]++; if (e.e === 'beat' && e.n === 1) seen.final++; if (e.e === 'hit') { const b = sim.s.bodies[e.by], k = `${b.hero} ${b.act.m || 'shot'}`; seen.moves[k] = (seen.moves[k] ?? 0) + e.dmg; } }
    for (const b of sim.s.bodies) if (!Number.isFinite(b.x + b.y + b.hp)) throw new Error(`lost: seed ${seed}`);
  }
  return { sim, seen };
}
console.log('one against one, share won by the row:');
const before = performance.now();
let ticks = 0;
const moves = {};
for (const a of HEROES) {
  let row = '', sum = 0;
  for (const b of HEROES) {
    if (a === b) { row += '   -'; continue; }
    let won = 0;
    for (let i = 0; i < N; i++) { const { sim, seen } = run(100 + i * 77 + (i % 2), [[a], [b]]); won += sim.s.won === 0 ? 1 : sim.s.won === 2 ? 0.5 : 0; ticks += sim.s.tick; for (const [k, v] of Object.entries(seen.moves)) moves[k] = (moves[k] ?? 0) + v; }
    row += String(Math.round((100 * won) / N)).padStart(4); sum += won / N;
  }
  console.log(a.padEnd(9), row, '  all', Math.round((100 * sum) / (HEROES.length - 1)));
}
const all = { secs: 0, left: 0, right: 0, draw: 0, best: 0 };
for (let i = 0; i < N; i++) {
  const mix = [...HEROES].sort((p, q) => Math.sin(i * 9.1 + HEROES.indexOf(p) * 7.7) - Math.sin(i * 9.1 + HEROES.indexOf(q) * 7.7));
  const { sim, seen } = run(9000 + i * 31, [mix.slice(0, 3), mix.slice(3)]);
  all.secs += sim.s.tick / HZ; all[['left', 'right', 'draw'][sim.s.won]]++; all.best = Math.max(all.best, sim.s.teams[0].best, sim.s.teams[1].best); ticks += sim.s.tick;
  for (const [k, v] of Object.entries(seen)) if (typeof v === 'number') all[k] = (all[k] ?? 0) + v / N;
}
console.log(`teams: ${Object.entries(all).map(([k, v]) => `${k} ${k === 'secs' ? (v / N).toFixed(0) : +v.toFixed(1)}`).join(', ')}; ${(((performance.now() - before) * 1000) / ticks).toFixed(0)} us a tick`);
if (process.argv.includes('--moves')) for (const h of HEROES) { const mine = Object.entries(moves).filter(([k]) => k.startsWith(h)); const sum = mine.reduce((s, [, v]) => s + v, 0); console.log(h.padEnd(9), mine.sort((p, q) => q[1] - p[1]).map(([k, v]) => `${k.split(' ')[1]} ${Math.round((100 * v) / sum)}%`).join('  ')); }
