// Lets the computer play and says how it goes. It is no measure of real people.
// bun games/bubbles/tools/balance.mjs [matches] [clear|haul] [four|two|solo] [level 0-2] [level of the player's stand-in] [map, -1 for any] [skill of the player, all by chance if left out, 'none' for nobody]
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const res = await build({ stdin: { contents: "export * from './games/bubbles/src/coins';export * from './games/bubbles/src/sim';export * from './games/bubbles/src/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, HZ, SKILLS, mayTake, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const [N = 20, mode = 'clear', sides = 'four', level = 1, alone = level, map = -1, skill = 'any'] = process.argv.slice(2).map((v) => (isNaN(v) ? v : +v));
const n = { rounds: 0, secs: 0, shut: 0, draws: 0, hung: 0, self: 0, mate: 0, freed: 0, out: 0, sent: 0, boxes: 0, items: 0, score: 0, dur: [], won: {} };
const pool = SKILLS.filter((k) => k && mayTake(k, sides === 'solo'));
const pay = purse();
const styles = {}; let ticks = 0; const t0 = performance.now(); let stuck = 0;
for (let i = 0; i < N; i++) {
  const sim = new Sim({ seed: 100 + (i + from) * 37, mode, sides, map, level, hero: 'badger', skill: skill === 'none' ? '' : skill === 'any' ? pool[(i + from) % pool.length] : skill }, alone);
  while (sim.s.phase !== 'over' && sim.s.tick < 3000 * HZ) {
    const wins = [...sim.s.wins]; sim.step(); ticks++;
    for (const e of sim.events) {
      if (e.e === 'hung') { n.hung++; if (e.by === e.id) n.self++; else if (sim.s.people[e.by].team === sim.s.people[e.id].team) n.mate++; }
      if (e.e === 'freed') n.freed++; if (e.e === 'out') n.out++; if (e.e === 'send') n.sent++; if (e.e === 'box') n.boxes++; if (e.e === 'item') n.items++; if (e.e === 'score') n.score++;
      if (e.e === 'round' || e.e === 'over') { n.rounds++; n.dur.push(sim.s.clock / HZ); const took = sim.s.wins.findIndex((v, k) => v > wins[k]); if (took >= 0) for (const p of sim.s.people) { const k = (styles[p.skill || 'none'] ||= [0, 0]); k[0]++; k[1] += p.team === took; } if (sim.s.shut) n.shut++; if (e.team < 0) n.draws++; }
    }
  }
  if (sim.s.phase !== 'over') stuck++;
  pay.add(sim.s.won < 0 ? 'draw' : sim.s.won === sim.s.people[0].team ? 'won' : 'lost', made(sim.s) + prize(sim.s), sim.s.tick / HZ);
  n.won[sim.s.won] = (n.won[sim.s.won] || 0) + 1;
}
n.dur.sort((a, b) => a - b);
const r = (v) => (v / n.rounds).toFixed(1);
console.log(`${N} ${mode} ${sides} level ${level}/${alone} map ${map}: ${n.rounds} rounds, median ${n.dur[n.dur.length >> 1].toFixed(0)} s (${n.dur[0].toFixed(0)} to ${n.dur.at(-1).toFixed(0)}), page closed in ${n.shut}, draws ${n.draws}, endless ${stuck}`);
console.log(`a round: sent ${r(n.sent)}, boxes ${r(n.boxes)}, items ${r(n.items)}, hung ${r(n.hung)} (own ${r(n.self)}, mate ${r(n.mate)}), freed ${r(n.freed)}, out ${r(n.out)}, scored ${r(n.score)}; won by team ${JSON.stringify(n.won)}; ${(((performance.now() - t0) * 1000) / ticks).toFixed(0)} us a tick`);
console.log('rounds won by skill', Object.entries(styles).map(([k, [a, b]]) => `${k} ${((b / a) * 100).toFixed(0)}% of ${a}`).join(', '));
tell({ pay: pay.sum, matches: N, won: n.won, rounds: n.rounds, draws: n.draws, shut: n.shut, secs: n.dur.reduce((a, b) => a + b, 0), stuck, skills: Object.fromEntries(Object.entries(styles).map(([k, [a, b]]) => [k, { n: a, won: b }])) });
