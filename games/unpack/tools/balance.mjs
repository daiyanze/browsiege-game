// The computer against itself: who wins, how rounds end and how long they last.
// bun games/unpack/tools/balance.mjs [matches] [level of team 0] [level of team 1] [how far they see] [people in a team] [map]
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';

const res = await build({ stdin: { contents: "export * from './games/unpack/src/coins';export * from './games/unpack/src/sim';export * from './games/unpack/src/bots';export * from './games/unpack/src/data';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, Bots, GUNS, SKILLS, HZ, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const [n = '40', a = 'normal', b = 'normal', sight = '40', size = '5', map = 'shop'] = process.argv.slice(2);
const sum = { matches: 0, team0: 0, rounds: 0, raid: 0, set: 0, secs: 0, stuck: 0 };
const why = {}, guns = {}, sites = {}, bought = {}, used = {};
const pay = purse();
let ticks = 0;
const t0 = performance.now();
for (let m = 0; m < +n; m++) {
  const sim = new Sim(m + from + 1, 'short', (m + from) % 2 ? 'raid' : 'guard', {}, 36, +size, map);
  const bots = new Bots(sim, m + from + 99, (p) => SKILLS[p.team ? b : a]);
  bots.sight = +sight;
  const began = ticks;
  let live = 0;
  while (sim.s.phase !== 'over' && ticks < 1e8) {
    sim.step(bots.think());
    ticks++;
    if (sim.s.phase === 'live') live++;
    for (const e of sim.events) {
      if (e.t === 'kill') guns[e.gun] = (guns[e.gun] ?? 0) + 1;
      if (e.t === 'bought') bought[e.what] = (bought[e.what] ?? 0) + 1;
      if (e.t === 'shot' && GUNS[e.gun].slot === 4) used[e.gun] = (used[e.gun] ?? 0) + 1;
      if (e.t === 'set') { sum.set++; sites[e.site] = (sites[e.site] ?? 0) + 1; }
      if (e.t === 'end') { sum.rounds++; if (e.side === 'raid') sum.raid++; why[`${e.side} ${e.why}`] = (why[`${e.side} ${e.why}`] ?? 0) + 1; }
    }
  }
  sum.matches++;
  sim.s.people.forEach((p) => pay.add(sim.s.score[p.team] > sim.s.score[1 - p.team] ? 'won' : 'lost', made(sim.s, p.id) + prize(sim.s, p.id), sim.s.tick ? sim.s.tick / HZ : (ticks - began) / HZ));
  sum.secs += live / HZ;
  if (sim.s.score[0] > sim.s.score[1]) sum.team0++;
}
const pct = (x, of) => `${Math.round((x / of) * 100)}%`;
console.log(`${sum.matches} matches, team 0 (${a}) wins ${pct(sum.team0, sum.matches)}; ${(sum.rounds / sum.matches).toFixed(1)} rounds each of ${(sum.secs / sum.rounds).toFixed(0)} s`);
console.log(`attackers win ${pct(sum.raid, sum.rounds)} of rounds, bomb set in ${pct(sum.set, sum.rounds)}`, sites);
console.log(why);
console.log('kills', Object.entries(guns).sort((x, y) => y[1] - x[1]).map(([g, k]) => `${g} ${k}${bought[g] ? `/${bought[g]}` : ''}`).join(', '));
console.log('thrown', used);
console.log(`${((performance.now() - t0) * 1000 / ticks).toFixed(1)} µs a step`);
tell({ pay: pay.sum, ...sum, guns });
