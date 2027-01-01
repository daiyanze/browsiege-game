// Lets the computer play the cache many times: bun games/cache/tools/balance.mjs [games] [levels, duel, skills or rush] [weak, average or good]
// How well the stand-in for the player plays is the same as for the computer at the three difficulties.
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const out = `dist/out/cache-sim-${process.pid}.mjs`;
mkdirSync('dist/out', { recursive: true });
await build({ stdin: { contents: ['coins', 'sim', 'data'].map((f) => `export * from './games/cache/src/${f}';`).join(''), resolveDir: '.' }, bundle: true, format: 'esm', outfile: out });
const { made, prize, Sim, HEROES, LEVELS, SKILLS, skillOf, HZ } = await import(new URL('../../../' + out, import.meta.url));
rmSync(out);
const runs = +(process.argv[2] ?? 16), what = process.argv[3] ?? 'levels', who = process.argv[4] ?? 'average', how = { weak: 0, average: 1, good: 2 }[who];
const one = SKILLS.map((k) => HEROES.find((h) => skillOf(h) === k)), pay = purse(), cells = {}, skills = {};
const add = (o, k, won) => { const c = (o[k] ??= { n: 0, won: 0 }); c.n++; c.won += +won; };
function play(set) {
  const sim = new Sim(set);
  let t = 0;
  while (sim.s.phase !== 'over' && t++ < HZ * 60 * 15) sim.step();
  const { s } = sim;
  if (s.phase !== 'over') all.stuck++;
  all.n++; all.secs += s.tick / HZ;
  // People think longer than the computer does: about so many seconds for each move.
  const secs = s.mode === 'level' ? Math.max(s.tick / HZ, s.people[0].moves * 4.5) : s.tick / HZ;
  pay.add(s.won === 0 && s.mode !== 'rush' ? 'won' : 'lost', made(s) + prize(s), secs);
  return s;
}
const all = { n: 0, stuck: 0, secs: 0, won: 0, ties: 0, scores: [] };
for (let r = 0; r < runs; r++) {
  const seed = r + from + 1;
  if (what === 'levels') for (let l = 0; l < LEVELS.length; l++) { const h = one[(seed + l) % 8], s = play({ seed: seed * 31 + l, mode: 'level', level: l, people: [{ hero: h, bot: how }] }); add(cells, `${l + 1}`, s.won === 0); add(skills, skillOf(h), s.won === 0); }
  // The middling stand-in against the computer at each difficulty.
  if (what === 'duel') for (let d = 0; d < 3; d++) { const s = play({ seed: seed * 17 + d, mode: 'duel', people: [{ hero: one[seed % 8], bot: how }, { hero: one[(seed * 3 + d) % 8], bot: d }] }); add(cells, `${d}`, s.won === 0); }
  // Everybody against everybody with what they can do, all as good.
  if (what === 'skills') for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) if (a !== b) { const s = play({ seed: seed * 101 + a * 9 + b, mode: 'duel', people: [{ hero: one[a], bot: how }, { hero: one[b], bot: how }] }); if (s.won < 0) all.ties++; else { add(skills, SKILLS[a], s.won === 0); add(skills, SKILLS[b], s.won === 1); } }
  if (what === 'rush') for (let a = 0; a < 8; a++) { const s = play({ seed: seed * 13 + a, mode: 'rush', people: [{ hero: one[a], bot: how }] }); all.scores.push(s.people[0].score); }
}
const show = (o) => Object.entries(o).map(([k, v]) => `${k} ${Math.round((v.won / v.n) * 100)}%`).join(', ');
console.log(`${what} ${who}: ${all.n} games, ${Math.round(all.secs / all.n)} s each, stuck ${all.stuck}`);
if (Object.keys(cells).length) console.log('won', show(cells));
if (Object.keys(skills).length) console.log('skills', show(skills));
if (all.scores.length) console.log('points', all.scores.sort((a, b) => a - b).filter((_, i) => i % Math.ceil(all.scores.length / 8) === 0).join(' '));
console.log('coins a minute', Object.entries(pay.sum).map(([k, v]) => `${k} ${Math.round((v.coins / v.secs) * 60)}`).join(', '));
tell({ pay: pay.sum, cells, skills, n: all.n, stuck: all.stuck, points: all.scores.reduce((a, b) => a + b, 0) });
