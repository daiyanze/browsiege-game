// Lets the computer fight itself and says how it goes. It does not stand for people.
// bun games/fighter/tools/balance.mjs [bouts for each pair] [level of the left, 0 to 2] [level of the right] [--moves] [--rows]
// bun games/fighter/tools/balance.mjs [rounds] [left] [right] --teams | --duels | --still     what `bun run auto` asks for: random teams, every hero twice a round against others, or a left side that only stands there
// Every pair is fought from both sides, on all processors. `--rows` also prints who beats whom.
import { build } from 'esbuild';
import { execFile } from 'node:child_process';
import { cpus, tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
// A file and not a data URL, so that an error does not print all of it.
const file = `${tmpdir()}/fighter-rules-${process.env.PART?.replace('/', '-') ?? process.pid}.mjs`;
await build({ stdin: { contents: "export * from './games/fighter/src/coins';export * from './games/fighter/src/sim';export * from './games/fighter/src/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', outfile: file });
const { Sim, idle, HEROES, HZ, made, prize } = await import(pathToFileURL(file).href);
const said = process.argv.slice(2).filter((a) => !a.startsWith('--')), N = +said[0] || 20, left = +(said[1] ?? 1), right = +(said[2] ?? 1);
const nobody = [idle(), idle()];
function run(seed, teams, still = false) {
  const sim = Sim.start(seed, teams, left, [still, false]);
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
const mixed = (i) => [...HEROES].sort((p, q) => Math.sin(i * 9.1 + HEROES.indexOf(p) * 7.7) - Math.sin(i * 9.1 + HEROES.indexOf(q) * 7.7));
// ---- plain counts for tools/auto ----
const way = ['--teams', '--duels', '--still'].find((w) => process.argv.includes(w));
if (way) {
  const sum = { bouts: 0, left: 0, right: 0, draws: 0, secs: 0, stuck: 0, time: 0, heroes: {} };
  const pay = purse();
  const bout = (seed, teams) => {
    sum.bouts++;
    let r;
    try { r = run(seed, teams, way === '--still'); } catch (e) { if (!/^no end/.test(e.message)) throw e; console.log(e.message); sum.stuck++; return; }
    const w = r.sim.s.won;
    pay.add(['won', 'lost', 'draw'][w], made(r.sim.s) + prize(r.sim.s), r.sim.s.tick / HZ);
    sum[['left', 'right', 'draws'][w]]++; sum.secs += r.sim.s.tick / HZ; sum.time += r.seen.time;
    if (w < 2) teams.forEach((team, side) => { for (const h of team) { const x = (sum.heroes[h] ??= { n: 0, won: 0 }); x.n++; x.won += w === side; } });
  };
  for (let i = from; i < from + N; i++) {
    if (way === '--duels') HEROES.forEach((h, k) => bout(100 + i * 977 + k, [[h], [HEROES[(k + 1 + (i % (HEROES.length - 1))) % HEROES.length]]]));
    else { const m = mixed(i); bout(9000 + i * 31, [m.slice(0, 3), m.slice(3, 6)]); }
  }
  const { heroes, ...plain } = sum;
  console.log(plain); console.table(heroes);
  tell(way === '--duels' ? sum : { ...sum, pay: pay.sum });
  process.exit();
}
// ---- one against one, a part of the pairs in each process ----
const pairs = HEROES.flatMap((a, i) => HEROES.slice(i + 1).map((b) => [a, b]));
if (process.env.PART) {
  const [part, parts] = process.env.PART.split('/').map(Number), out = { won: {}, moves: {}, secs: 0, ticks: 0, ms: 0 }, before = performance.now();
  pairs.forEach(([a, b], n) => {
    if (n % parts !== part) return;
    let won = 0;
    for (let i = 0; i < N; i++) { const turned = i % 2, { sim, seen } = run(100 + i * 77, turned ? [[b], [a]] : [[a], [b]]), w = sim.s.won; won += w === 2 ? 0.5 : (w === 0) !== !!turned ? 1 : 0; out.ticks += sim.s.tick; for (const [k, v] of Object.entries(seen.moves)) out.moves[k] = (out.moves[k] ?? 0) + v; }
    out.won[`${a} ${b}`] = won / N;
  });
  out.ms = performance.now() - before;
  console.log(JSON.stringify(out));
  process.exit();
}
const parts = cpus().length, share = {}, moves = {};
for (const h of HEROES) share[h] = {};
let ticks = 0, ms = 0;
await Promise.all(Array.from({ length: parts }, (_, i) => new Promise((done, fail) => execFile(process.execPath, process.argv.slice(1), { env: { ...process.env, PART: `${i}/${parts}` }, maxBuffer: 1e8 }, (error, text) => {
  if (error) return fail(error);
  const o = JSON.parse(text);
  for (const [k, v] of Object.entries(o.won)) { const [a, b] = k.split(' '); share[a][b] = v; share[b][a] = 1 - v; }
  for (const [k, v] of Object.entries(o.moves)) moves[k] = (moves[k] ?? 0) + v;
  ticks += o.ticks; ms += o.ms; done();
}))));
const mean = (h) => (100 * Object.values(share[h]).reduce((s, v) => s + v, 0)) / (HEROES.length - 1);
const order = [...HEROES].sort((a, b) => mean(b) - mean(a));
console.log(`one against one, ${N} bouts for each pair, share won, then who is hardest and easiest for it:`);
for (const h of order) { const foes = Object.entries(share[h]).sort((a, b) => a[1] - b[1]), tell = (l) => l.map(([k, v]) => `${k} ${Math.round(v * 100)}`).join(' '); console.log(h.padEnd(10), String(Math.round(mean(h))).padStart(3), ' ', tell(foes.slice(0, 3)).padEnd(40), tell(foes.slice(-3))); }
if (process.argv.includes('--rows')) for (const a of HEROES) console.log(a.padEnd(10), HEROES.map((b) => (a === b ? '   -' : String(Math.round(100 * share[a][b])).padStart(4))).join(''));
const all = { secs: 0, left: 0, right: 0, draw: 0, best: 0 };
for (let i = 0; i < N; i++) {
  const mix = mixed(i);
  const { sim, seen } = run(9000 + i * 31, [mix.slice(0, 3), mix.slice(3, 6)]);
  all.secs += sim.s.tick / HZ; all[['left', 'right', 'draw'][sim.s.won]]++; all.best = Math.max(all.best, sim.s.teams[0].best, sim.s.teams[1].best); ticks += sim.s.tick;
  for (const [k, v] of Object.entries(seen)) if (typeof v === 'number') all[k] = (all[k] ?? 0) + v / N;
}
console.log(`teams: ${Object.entries(all).map(([k, v]) => `${k} ${k === 'secs' ? (v / N).toFixed(0) : +v.toFixed(1)}`).join(', ')}; ${((ms * 1000) / ticks).toFixed(0)} us a tick`);
if (process.argv.includes('--moves')) for (const h of HEROES) { const mine = Object.entries(moves).filter(([k]) => k.split(' ')[0] === h); const sum = mine.reduce((s, [, v]) => s + v, 0); console.log(h.padEnd(10), mine.sort((p, q) => q[1] - p[1]).map(([k, v]) => `${k.split(' ')[1]} ${Math.round((100 * v) / sum)}%`).join('  ')); }
