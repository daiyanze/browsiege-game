// Lets the computer play the game many times: bun games/slash/tools/balance.mjs [rounds]
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const out = `dist/out/slash-sim-${process.pid}.mjs`;
mkdirSync('dist/out', { recursive: true });
await build({ stdin: { contents: "export * from './games/slash/src/coins';export * from './games/slash/src/sim';export * from './games/slash/src/bot';export * from './games/slash/src/data';", resolveDir: '.' }, bundle: true, format: 'esm', outfile: out });
const { made, prize, Sim, Bot, AVERAGE, GOOD, WILD, STILL, LEVELS } = await import(new URL('../../../' + out, import.meta.url));
rmSync(out);
const runs = +(process.argv[2] ?? 200), pay = purse(), cells = {};
let stuck = 0;
for (const level of LEVELS) for (const [who, skill] of [['average', AVERAGE], ['good', GOOD], ['wild', WILD], ['still', STILL]]) {
  const c = (cells[`${level} ${who}`] = { n: runs, won: 0, secs: 0, wonSecs: 0, score: 0, cuts: 0, perfect: 0, missed: 0, wrong: 0, best: 0, boss: 0 });
  for (let i = 1; i <= runs; i++) {
    const seed = i + from, sim = new Sim(seed, level), bot = new Bot(skill, seed + 7);
    for (let n = 0; n < 60 * 600 && sim.s.phase === 'run'; n++) sim.step(bot.think(sim));
    const { s } = sim, secs = s.tick / 60;
    if (s.phase === 'run') stuck++;
    if (s.phase === 'won') { c.won++; c.wonSecs += secs; }
    if (s.tick > sim.chart.waves.at(-1)) c.boss++;
    c.secs += secs;
    for (const k of ['score', 'cuts', 'perfect', 'missed', 'wrong', 'best']) c[k] += s[k];
    if (level === 'normal' && who === 'average') pay.add(s.phase === 'won' ? 'won' : 'lost', made(s) + prize(s), secs);
  }
  const m = (k) => (c[k] / runs).toFixed(1);
  console.log(`${level} ${who}`.padEnd(16), `won ${((c.won / runs) * 100).toFixed(0)}%, at the boss ${((c.boss / runs) * 100).toFixed(0)}%, secs ${m('secs')}, cuts ${m('cuts')} (${m('perfect')} perfect), missed ${m('missed')}, wrong ${m('wrong')}, best row ${m('best')}, score ${m('score')}`);
}
console.log('coins', JSON.stringify(Object.fromEntries(Object.entries(pay.sum).map(([k, v]) => [k, `${Math.round((v.coins / v.secs) * 60)} a minute`]))));
tell({ pay: pay.sum, cells, stuck });
