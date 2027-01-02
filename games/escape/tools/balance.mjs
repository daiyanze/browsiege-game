// Plays the escape many times over with nobody but bots, and says how the rounds end.
// bun games/escape/tools/balance.mjs [rounds] [map] [hero of the good one, or - for any] [tide, or -] [level 0 to 2]
import { build } from 'esbuild';
import { from, kitOf, tell } from '../../../tools/auto/tell.mjs';
const res = await build({ stdin: { contents: "export * from './games/escape/src/sim';export { boosts } from './games/escape/src/boosts';export { GOODS } from './shared/content/kit'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, HZ, boosts, GOODS } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const N = +process.argv[2] || 40;
const map = process.argv[3] || 'page';
const given = (n) => (process.argv[n] && process.argv[n] !== '-' ? process.argv[n] : undefined);
const hero = given(4);
const tide = +given(5) || undefined;
const level = +(given(6) ?? 1);
// What the good one has brought along from the lobby: see kitOf.
const kit = kitOf(boosts, GOODS);
const began = performance.now();
let stuck = 0, won = 0, mine = 0, out = 0, secs = 0, ticks = 0, worst = 0;
let again = 0;
const fell = [], left = [], how = {}, ways = {};
// On maps to hold out in: how many were in each of the good places when it began, and how many of them made it.
const places = {};
for (let seed = 1; seed <= N; seed++) {
  const sim = new Sim((seed + from) * 7919, [], hero ? { 0: hero } : {}, tide, undefined, undefined, map, undefined, level, { 0: kit });
  const stages = sim.plan.stages.length;
  while (fell.length < stages) fell.push(0), left.push([]);
  // The first one stands for a good player.
  const held = [];
  sim.s.people[0].mind.skill = 1;
  sim.s.people[0].lag = 1;
  while (sim.s.phase !== 'over' && sim.s.tick < 4800 * HZ) {
    const t = performance.now();
    sim.step({});
    worst = Math.max(worst, performance.now() - t);
    for (const e of sim.events) {
      if (e.t === 'again') again++;
      if (e.t === 'hold' && sim.map.stand) for (const p of sim.humans()) { (places[p.mind.room] ??= { all: 0, made: 0 }).all++; held.push([p, p.mind.room]); }
      if (e.t === 'turned') { const k = e.how === 'claw' ? (e.by < 0 ? 'popup' : 'turned') : e.how; how[k] = (how[k] || 0) + 1; }
      if (e.t === 'open' || e.t === 'board') left[e.stage].push(sim.humans().length);
    }
  }
  if (sim.s.phase !== 'over') stuck++, console.log('never ended', seed, sim.s.stage, sim.s.phase, sim.humans().map((p) => `${p.id}:${(p.x / 40).toFixed(1)},${(p.y / 40).toFixed(1)}`).join(' '));
  ticks += sim.s.tick;
  secs += sim.s.tick / HZ;
  if (sim.s.people[0].escaped) mine++;
  for (const [p, k] of held) if (p.escaped) places[k].made++;
  const w = (ways[sim.s.way] ||= [0, 0]);
  w[1]++;
  if (sim.s.escaped) w[0]++;
  if (sim.s.escaped) { won++; out += sim.s.escaped; } else fell[sim.s.stage]++;
}
const avg = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '-') + ` (${a.length})`;
if (Object.keys(ways).length > 1) console.log('someone escaped, by way:', Object.entries(ways).map(([k, [a, b]]) => `${k}: ${a}/${b}`).join(', '));
console.log(`${map}, level ${level}, ${N} rounds${again ? `, ${again} chapters begun again` : ''}: someone escaped in ${Math.round((won / N) * 100)}%, ${(out / Math.max(1, won)).toFixed(1)} of 12 then; the good one in ${Math.round((mine / N) * 100)}%; ${(secs / N).toFixed(0)} s a round`);
console.log(`humans left after each hold (rounds that got there): ${left.map(avg).join(', ')}; lost at: ${fell.join(', ')}`);
console.log('turned by', JSON.stringify(how), `| ${((performance.now() - began) / ticks * 1000).toFixed(0)} us a step, worst ${worst.toFixed(1)} ms`);
if (Object.keys(places).length) console.log('made it, by place:', Object.entries(places).map(([k, { all, made }]) => `${+k + 1}: ${made}/${all}`).join(', '));
tell({ rounds: N, places, again, won, mine, out, secs, stuck, fell: { ...fell } });
