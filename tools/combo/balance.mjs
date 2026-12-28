// Plays the combo game many times over and says how the rounds end.
// node tools/combo/balance.mjs [rounds] [good|bots|idle] [level 1-3] [hard]
// good: person 0 is a bot with a good player's reactions. idle: person 0 only stands there.
import { build } from 'esbuild';
const res = await build({ entryPoints: ['src/combo/sim.ts'], bundle: true, format: 'esm', write: false });
const { Sim } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const N = +process.argv[2] || 60;
const who = process.argv[3] || 'good';
const map = (+process.argv[4] || 1) - 1;
const hard = +process.argv[5] || undefined;
let won = 0, secs = 0, fight = 0, fights = 0;
const lost = {}, falls = {}, dealt = [0, 0, 0, 0], made = [0, 0, 0, 0], casts = {}, hurt = {}, level = [0, 0, 0, 0];
for (let seed = 1; seed <= N; seed++) {
  const sim = new Sim(seed * 7919, who === 'idle' ? [0] : [], {}, hard, map);
  if (who === 'good') Object.assign(sim.s.people[0], { part: 1 }).mind.skill = 1;
  let boss = 0;
  while (!['won', 'lost'].includes(sim.s.phase) && sim.s.tick < 900 * 60) {
    const was = sim.s.phase + (sim.s.phase === 'wave' ? sim.s.wave + 1 : '');
    sim.step({});
    const why = sim.events.find((e) => ['slam', 'bang', 'late'].includes(e.t))?.t;
    for (const e of sim.events) {
      if (e.t === 'fall') falls[was] = (falls[was] || 0) + 1;
      if (e.t === 'cast') casts[e.combo] = (casts[e.combo] || 0) + 1;
      if (e.t === 'hurt' && was === 'boss') { const k = e.n > 25 ? why : e.n === 4 ? 'lock' : 'small'; hurt[k] = (hurt[k] || 0) + e.n; }
      if (e.t === 'boss') boss = sim.s.tick;
      if (e.t === 'over' && !e.won) lost[was] = (lost[was] || 0) + 1;
    }
  }
  if (!['won', 'lost'].includes(sim.s.phase)) console.log('never ended', seed);
  if (sim.s.phase === 'won') { won++; secs += sim.s.tick / 60; }
  if (boss) { fights++; fight += (sim.s.tick - boss) / 60; }
  sim.s.people.forEach((p, i) => { dealt[i] += p.dealt / N; made[i] += p.made / N; level[i] += p.skills.length / N; });
}
const r = (a) => a.map((v) => v.toFixed(1)).join(' ');
console.log(`level ${map + 1}, ${who}: won ${Math.round((won / N) * 100)}% of ${N}, ${(secs / Math.max(1, won)).toFixed(0)} s a win, boss ${(fight / Math.max(1, fights)).toFixed(0)} s; lost in ${JSON.stringify(lost)}`);
console.log(`  falls ${JSON.stringify(falls)}; dealt ${r(dealt)}; made ${r(made)}; skills ${r(level)}`);
console.log(`  casts ${JSON.stringify(casts)}; boss hurts ${JSON.stringify(hurt)}`);
