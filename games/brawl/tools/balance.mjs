// Lets the bots brawl and says how it goes: how long, how often each hero wins and sends others out.
// bun games/brawl/tools/balance.mjs [rounds] [skill of blue] [skill of orange] [skill of fighter 0, -1 = never moves]
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const res = await build({ stdin: { contents: "export * from './games/brawl/src/coins';export * from './games/brawl/src/sim';export * from './games/brawl/src/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, HEROES, HZ, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const N = +process.argv[2] || 20;
const blue = +(process.argv[3] ?? 0.6);
const orange = +(process.argv[4] ?? 0.6);
const mine = process.argv[5] === undefined ? null : +process.argv[5];
const by = Object.fromEntries(HEROES.map((h) => [h, { won: 0, kos: 0, falls: 0, dealt: 0 }]));
const all = { blue: 0, orange: 0, draw: 0, secs: 0, own: 0, kos: 0, pct: 0, full: 0, sides: {} };
const before = performance.now();
const pay = purse();
let ticks = 0;
for (let i = 0; i < N; i++) {
  const sim = new Sim(1000 + (i + from) * 77, mine === -1 ? [0] : [], {}, orange, blue);
  if (mine !== null && mine >= 0) sim.s.fighters[0].mind.skill = mine;
  while (sim.s.phase !== 'over') {
    const pct = sim.s.fighters.map((f) => f.pct);
    sim.step();
    ticks++;
    for (const e of sim.events) if (e.e === 'ko') { all.kos++; all.pct += pct[e.id]; if (e.by < 0) all.own++; all.sides[e.side] = (all.sides[e.side] || 0) + 1; }
  }
  const s = sim.s;
  if (s.left <= 1 || s.tick > 243 * HZ) all.full++;
  all[s.winner < 0 ? 'draw' : s.winner ? 'orange' : 'blue']++;
  pay.add(s.winner < 0 ? 'draw' : s.winner ? 'lost' : 'won', made(s) + prize(s), s.tick / HZ);
  all.secs += s.tick / HZ;
  for (const f of s.fighters) { const b = by[f.hero]; if (s.winner === f.team) b.won++; b.kos += f.kos; b.falls += f.falls; b.dealt += f.dealt; }
}
console.log(`${N} rounds: blue ${all.blue}, orange ${all.orange}, draw ${all.draw}; ${(all.secs / N).toFixed(0)} s each, ${all.full} on time; ${(all.kos / N).toFixed(1)} out a round at ${(all.pct / all.kos).toFixed(0)}% on average, ${Math.round((100 * all.own) / all.kos)}% on their own; ${JSON.stringify(all.sides)}; ${(((performance.now() - before) * 1000) / ticks).toFixed(0)} us a tick`);
for (const h of [...HEROES].sort((a, b) => by[b].kos / (by[b].falls || 1) - by[a].kos / (by[a].falls || 1))) {
  const b = by[h];
  console.log(`${h.padEnd(9)} won ${String(Math.round((100 * b.won) / N)).padStart(3)}%  out ${(b.kos / N).toFixed(1)}  fell ${(b.falls / N).toFixed(1)}  dealt ${(b.dealt / N).toFixed(0)}`);
}
tell({ pay: pay.sum, rounds: N, blue: all.blue, orange: all.orange, draw: all.draw, secs: all.secs, own: all.own, kos: all.kos, heroes: Object.fromEntries(HEROES.map((h) => [h, { n: N, ...by[h] }])) });
