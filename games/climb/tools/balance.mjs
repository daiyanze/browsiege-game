// Lets the computer race and says how it goes. It is no measure of real people.
// bun games/climb/tools/balance.mjs [races] [floors] [level 0-3] [skill of the player's stand-in, 0 to 1] [racers]
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const res = await build({ stdin: { contents: "export * from './games/climb/src/coins';export * from './games/climb/src/sim';export * from './games/climb/src/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, HZ, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const [N, floors, level, skill, racers] = [10, 30, 1, 0.5, 24].map((d, i) => +(process.argv[i + 2] ?? d));
const all = { first: 0, mine: 0, rank: 0, won: 0, inTime: 0, stomps: 0, hits: 0, last: 0 };
const pay = purse();
let ticks = 0, slow = 0;
const t0 = performance.now();
for (let n = 0; n < N; n++) {
  const sim = new Sim({ seed: 500 + (n + from) * 91, racers, floors, level, limit: false, hero: 'badger' }, skill);
  while (sim.s.phase !== 'over' && sim.s.tick < 900 * HZ) {
    sim.step(); ticks++;
    for (const e of sim.events) { if (e.e === 'stomp') all.stomps++; if (e.e === 'hit') all.hits++; }
  }
  const order = sim.ranking(), first = order[0].done;
  pay.add(sim.rankOf(0) === 1 ? 'won' : 'lost', made(sim, floors) + prize(sim, floors), (sim.s.racers[0].done || sim.s.tick) / HZ);
  slow += order.filter((r) => !r.done).length;
  all.first += first / HZ; all.last += order.at(-1).done / HZ;
  all.mine += sim.s.racers[0].done / HZ; all.rank += sim.rankOf(0); all.won += sim.rankOf(0) === 1;
  all.inTime += order.filter((r) => r.done && r.done <= first + 10 * HZ).length;
}
const f = (v, d = 1) => (v / N).toFixed(d);
console.log(`${N} races, ${floors} floors, level ${level}, ${racers} racers: first ${f(all.first)} s, last ${f(all.last)} s, never up ${slow}; within 10 s of the first ${f(all.inTime)}`);
console.log(`stand-in with skill ${skill}: ${f(all.mine)} s, place ${f(all.rank)}, won ${all.won}; stomps ${f(all.stomps)}, popups that hit ${f(all.hits)}; ${(((performance.now() - t0) * 1000) / ticks).toFixed(0)} us a tick`);
tell({ pay: pay.sum, races: N, first: all.first, last: all.last, never: slow, rank: all.rank, won: all.won, inTime: all.inTime });
