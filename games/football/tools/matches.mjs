// Lets the computer play itself and counts what happens, to set the difficulty:
//   bun games/football/tools/matches.mjs [matches] [level blue] [level red] [seconds a half] [formation] [player]
// With `player` somebody presses the keys for blue: late, a little clumsy, but knowing what the keys do.
import { build } from 'esbuild';
import { chance } from '../../../tools/auto/chance.mjs';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';

const [n = 12, blue = 0.6, red = 0.6, half = 180, formation = '4-3-3', who = ''] = process.argv.slice(2);
const { outputFiles } = await build({ stdin: { contents: "export * from './games/football/src/coins';export * from './games/football/src/sim'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, idle, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
/** Reads the match a fifth of a second late and does the plain thing. */
function player() {
  let i = idle();
  let hold = 0;
  let wait = 0;
  let side = 1;
  return (sim) => {
    const s = sim.s;
    const p = s.players[s.people[0].me];
    const o = sim.owner();
    const dir = s.dir[0];
    if (hold > 0) { hold--; if (!hold) i = { ...i, shoot: false }; return i; }
    if (s.t % 12) return { ...i, pass: i.pass && !sim.ours(), through: false, lob: false };
    i = idle();
    if (!sim.ours()) {
      const b = s.ball;
      const [dx, dy] = [b.x - p.x, b.y - p.y];
      const d = Math.hypot(dx, dy) || 1;
      return (i = { ...i, x: Math.round(dx / d), y: Math.round(dy / d), sprint: d > 4, pass: d < 14, swap: d > 22 && s.t % 60 === 0 });
    }
    if (s.set) { if (s.set.ready && ++wait > 4) { wait = 0; i = { ...i, x: s.set.kind === 'throw' ? 0 : dir, pass: s.set.kind !== 'corner' && s.set.kind !== 'penalty', lob: s.set.kind === 'corner', shoot: s.set.kind === 'penalty' }; } return i; }
    if (o !== p) return i;
    const up = sim.up(0, p.x);
    const foe = sim.foe(p);
    const toGoal = Math.sign(31 - p.y) * (Math.abs(31 - p.y) > 8 && up > 60 ? 1 : 0);
    i = { ...i, x: dir, y: toGoal, sprint: foe.d > 4 };
    if (up > 74 && Math.abs(p.y - 31) < 16) { side = sim.keeper(1).y > 31 ? -1 : 1; hold = 8 + Math.floor(Math.random() * 16); return (i = { ...i, y: side, shoot: true }); }
    if (foe.d < 4.5 && p.had > 10) return (i = { ...i, y: Math.random() < 0.4 ? 0 : p.y > 31 ? -1 : 1, x: Math.random() < 0.2 ? 0 : dir, pass: Math.random() < 0.75, through: false });
    return i;
  };
}
const sum = [{}, {}];
const add = (t, k, v) => { sum[t][k] = (sum[t][k] || 0) + v; };
const kinds = {};
const ends = [0, 0, 0];
let steps = 0;
let stuck = 0;
let ms = 0;
const pay = purse();
for (let i = 0; i < +n; i++) {
  const began = steps;
  const sim = new Sim({ seed: 100 + i + from, formation, half: +half, level: [+blue, +red], human: !!who });
  chance(i + from + 1);
  const press = who ? player() : idle;
  const t0 = performance.now();
  while (sim.s.phase !== 'over' && sim.s.t < 80000) {
    sim.step(press(sim));
    steps++;
    for (const e of sim.events) { if (e.e === 'set') kinds[e.kind] = (kinds[e.kind] || 0) + 1; if (e.e === 'foul' && e.card) kinds[e.card] = (kinds[e.card] || 0) + 1; if (e.e === 'post' || e.e === 'slide') kinds[e.e] = (kinds[e.e] || 0) + 1; if (e.e === 'goal' && e.own) kinds.own = (kinds.own || 0) + 1; }
  }
  ms += performance.now() - t0;
  if (sim.s.phase !== 'over') stuck++;
  const { score, tally } = sim.s;
  pay.add(score[0] > score[1] ? 'won' : score[0] < score[1] ? 'lost' : 'draw', made(sim.s) + prize(sim.s), (steps - began) / 60);
  ends[score[0] > score[1] ? 0 : score[0] < score[1] ? 2 : 1]++;
  for (const t of [0, 1]) { add(t, 'goals', score[t]); for (const [k, v] of Object.entries(tally[t])) add(t, k, v); }
}
for (const t of [0, 1]) console.log(t ? 'red ' : 'blue', Object.entries(sum[t]).map(([k, v]) => (k === 'ball' ? `ball ${Math.round((100 * v) / (sum[0].ball + sum[1].ball))}%` : `${k} ${(v / n).toFixed(1)}`)).join('  '));
console.log('each match:', Object.entries(kinds).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join('  '));
console.log(`blue won ${ends[0]}, drew ${ends[1]}, lost ${ends[2]}. A match takes ${(steps / n / 60).toFixed(0)} s, a step ${(ms / steps * 1000).toFixed(0)} µs`);
tell({ pay: pay.sum, matches: +n, won: ends[0], drew: ends[1], lost: ends[2], goals: { blue: sum[0].goals, red: sum[1].goals }, shots: { blue: sum[0].shots, red: sum[1].shots }, secs: steps / 60, stuck });
