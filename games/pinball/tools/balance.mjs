// Lets the computer play every table many times: bun games/pinball/tools/balance.mjs [games] [weak, average, good, easy, hard or still] [table]
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const out = `dist/out/pinball-sim-${process.pid}.mjs`;
mkdirSync('dist/out', { recursive: true });
await build({ stdin: { contents: ['coins', 'sim', 'bot', 'data', 'tables'].map((f) => `export * from './games/pinball/src/${f}';`).join(''), resolveDir: '.' }, bundle: true, format: 'esm', outfile: out });
const { made, prize, Sim, Bot, AVERAGE, GOOD, WEAK, STILL, TABLES } = await import(new URL('../../../' + out, import.meta.url));
rmSync(out);
const runs = +(process.argv[2] ?? 10), only = process.argv[3], at = process.argv[4];
const KINDS = { average: ['normal', AVERAGE], good: ['normal', GOOD], weak: ['normal', WEAK], easy: ['easy', AVERAGE], hard: ['hard', AVERAGE], still: ['normal', STILL] };
/** Nobody plays longer than this. */
const MOST = 60 * 60 * 20;
const pay = purse(), cells = {};
for (const [kind, [level, skill]] of Object.entries(KINDS)) {
  if (only && only !== kind) continue;
  for (const id of TABLES) {
    if (at && at !== id) continue;
    const c = (cells[`${kind} ${id}`] = { n: runs, won: 0, secs: 0, score: 0, balls: 0, stuck: 0, tasks: 0, saves: 0 }), tags = {}, scores = [];
    for (let r = 0; r < runs; r++) {
      const sim = new Sim(r + from + 1, id, level), bot = new Bot(skill, r + from + 77);
      while (sim.s.phase === 'play' && sim.s.tick < MOST) { sim.step(bot.think(sim)); for (const e of sim.events) if (e.e === 'hit') tags[e.tag] = (tags[e.tag] ?? 0) + 1; else if (e.e === 'saved') c.saves++; }
      const { s } = sim, secs = s.tick / 60;
      if (s.phase === 'play') c.stuck++;
      c.won += +(s.clears > 0); c.secs += secs; c.score += s.score; c.balls += s.ball; c.tasks += s.tasks; scores.push(s.score);
      if (kind === 'average' || kind === 'good') pay.add(s.clears ? 'won' : 'lost', made(s) + prize(s), secs);
    }
    console.log(`${kind} ${id}`.padEnd(18), `cleared ${c.won}/${runs}, secs ${Math.round(c.secs / runs)}, per ball ${Math.round(c.secs / c.balls)}, score ${Math.round(c.score / runs)}, tasks ${(c.tasks / runs).toFixed(1)}, saved ${(c.saves / runs).toFixed(1)}, stuck ${c.stuck}, ${Object.entries(tags).map(([k, v]) => `${k} ${(v / runs).toFixed(1)}`).join(' ')}`);
  }
}
console.log('coins a minute', Object.entries(pay.sum).map(([k, v]) => `${k} ${Math.round((v.coins / v.secs) * 60)}`).join(', '));
tell({ pay: pay.sum, cells });
