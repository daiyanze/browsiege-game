// Lets the computer play every level many times: bun games/pairs/tools/balance.mjs [rounds] [average, good, slow, easy, hard or still]
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const out = `dist/out/pairs-sim-${process.pid}.mjs`;
mkdirSync('dist/out', { recursive: true });
await build({ stdin: { contents: ['coins', 'sim', 'bot', 'data'].map((f) => `export * from './games/pairs/src/${f}';`).join(''), resolveDir: '.' }, bundle: true, format: 'esm', outfile: out });
const { made, prize, Sim, Bot, AVERAGE, GOOD, SLOW, LEVELS } = await import(new URL('../../../' + out, import.meta.url));
rmSync(out);
const runs = +(process.argv[2] ?? 20), only = process.argv[3];
const KINDS = { average: ['normal', AVERAGE], good: ['normal', GOOD], slow: ['normal', SLOW], easy: ['easy', AVERAGE], hard: ['hard', AVERAGE], still: ['normal', null] };
const pay = purse(), cells = {};
let stuck = 0;
for (const [kind, [hard, skill]] of Object.entries(KINDS)) {
  if (only && only !== kind) continue;
  for (let level = 1; level <= LEVELS.length; level++) {
    const c = (cells[`${kind} ${level}`] = { n: runs, won: 0, secs: 0, free: 0, stars: 0, pairs: 0 });
    for (let r = 0; r < runs; r++) {
      const sim = new Sim((r + from) * 100 + level, level, hard), bot = skill && new Bot(skill, r + from + 7);
      while (sim.s.phase === 'play' && sim.s.tick < 60 * 900) {
        sim.step(bot ? bot.think(sim) : {});
        for (const e of sim.events) if (e.e === 'shuffled' && e.free) c.free++;
        // There is always a pair, or the round could not be played to its end.
        if (sim.s.phase === 'play' && sim.events.length && !sim.pair()) stuck++;
      }
      const { s } = sim, secs = s.tick / 60;
      if (s.phase === 'play') stuck++;
      c.won += +(s.phase === 'won'); c.secs += secs; c.stars += sim.stars; c.pairs += (s.all - s.left) / 2;
      if (kind === 'average' || kind === 'good') pay.add(s.phase, made(s) + prize(s), secs);
    }
    console.log(`${kind} ${level}`.padEnd(12), `won ${c.won}/${runs}, secs ${Math.round(c.secs / runs)}, a pair ${(c.secs / c.pairs).toFixed(2)}, stars ${(c.stars / Math.max(1, c.won)).toFixed(1)}, dealt anew ${(c.free / runs).toFixed(2)}`);
  }
}
for (const [k, v] of Object.entries(pay.sum)) console.log(k, `coins a minute ${Math.round((v.coins / v.secs) * 60)}`);
console.log('stuck', stuck);
tell({ pay: pay.sum, cells, stuck });
