// Plays the combo game many times over and says how the runs end.
// bun games/combo/tools/balance.mjs [rounds] [good|bots|idle] [levels 10|20|30] [hard] [first seed]
// Whoever loses goes on from where the level began, as on the page. "at once" are the runs without that.
// good: person 0 is a bot with a good player's reactions. idle: person 0 only stands there.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const res = await build({ stdin: { contents: "export * from './games/combo/src/coins';export * from './games/combo/src/sim'; export * from './games/combo/src/data';", resolveDir: '.' }, bundle: true, format: 'esm', write: false });
const { Sim, bossAt, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const N = +process.argv[2] || 20;
const who = process.argv[3] || 'good';
const run = +process.argv[4] || 10;
const hard = +process.argv[5] || undefined;
const first = (+process.argv[6] || 1) + from;
const pay = purse();
let stuck = 0, won = 0, secs = 0, clean = 0, tries = 0;
const lost = {}, falls = {}, took = {}, hurt = {}, level = {};
for (let seed = first; seed < first + N; seed++) {
  let sim = new Sim(seed * 7919, who === 'idle' ? [0] : [], {}, hard, run);
  if (who === 'good') Object.assign(sim.s.people[0], { part: 1 }).mind.skill = 1;
  let since = 0;
  let { s } = sim;
  let kept = '', time = 0, again = 0;
  while (!['won', 'lost'].includes(s.phase) && time < 7200 * 60) {
    time++;
    const at = s.stage + 1;
    sim.step({});
    if (sim.events.some((e) => e.t === 'stage')) kept = sim.save();
    const why = sim.events.find((e) => ['slam', 'bang', 'late'].includes(e.t))?.t;
    for (const e of sim.events) {
      if (e.t === 'fall') falls[at] = (falls[at] || 0) + 1;
      if (e.t === 'hurt' && bossAt(at - 1)) { const k = `${at} ${e.n > 24 ? why : 'small'}`; hurt[k] = (hurt[k] || 0) + e.n; }
      if (e.t === 'wave' || e.t === 'boss') since = s.tick;
      if (e.t === 'rest' || (e.t === 'over' && e.won)) { (took[at] ??= []).push((s.tick - since) / 60); (level[at] ??= []).push(s.people.reduce((n, p) => n + p.skills.reduce((m, k) => m + k.level, 0), 0) / 4); }
      if (e.t === 'over' && !e.won) lost[at] = (lost[at] || 0) + 1;
    }
    if (s.phase === 'lost' && kept && again < 60) {
      again++;
      sim = Sim.load(kept, hard);
      sim.rng.state = seed * 101 + again;
      s = sim.s;
      for (const p of s.people) p.hp = Math.max(p.hp, 80);
    }
  }
  if (!['won', 'lost'].includes(s.phase)) stuck++, console.log('never ended', seed);
  pay.add(s.phase, made(s) + prize(s), time / 60);
  if (s.phase === 'won') { won++; secs += time / 60; tries += again; if (!again) clean++; }
}
const mean = (o) => Object.entries(o).map(([k, v]) => `${k}:${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(0)}`).join(' ');
console.log(`${run} levels, ${who}: won ${won} of ${N}, ${clean} at once, ${(tries / Math.max(1, won)).toFixed(1)} levels tried again, ${(secs / 60 / Math.max(1, won)).toFixed(1)} min a win; lost at ${JSON.stringify(lost)}`);
console.log(`  seconds ${mean(took)}\n  skill levels ${mean(level)}\n  falls ${JSON.stringify(falls)}\n  bosses hurt ${JSON.stringify(hurt)}`);
tell({ pay: pay.sum, runs: N, won, clean, secs, tries, stuck });
