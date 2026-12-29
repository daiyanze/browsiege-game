// Lets the bot play the level many times: node tools/run/balance.mjs [runs]
import { build } from 'esbuild';
const out = 'test/out/run-sim.mjs';
await build({ stdin: { contents: "export * from './src/run/sim'; export * from './src/run/bot'; export * from './src/run/level'; export * from './src/run/data';", resolveDir: '.' }, bundle: true, format: 'esm', outfile: out });
const { Sim, Bot, AVERAGE, GOOD, LEVEL, HEROES } = await import(new URL('../../' + out, import.meta.url));
const runs = +(process.argv[2] ?? 8);
const only = process.argv[4];
for (const level of ['easy', 'normal'].filter((l) => !only || l === only)) for (const [name, skill] of [['average', AVERAGE], ['good', GOOD]]) for (const car of [true, false]) {
  const all = [];
  for (let i = 0; i < runs; i++) {
    const sim = new Sim(i + 1, HEROES[i % 4], level);
    const bot = new Bot({ ...skill, car }, i + 7);
    let overs = 0, reached = 0, bossAt = 0, hurts = 0, falls = 0;
    const where = [];
    while (sim.s.phase !== 'won' && sim.s.tick < 60 * 600) {
      sim.step(bot.think(sim));
      for (const e of sim.events) { if (e.e === 'hurt') { hurts++; where.push(Math.round(e.x)); } if (e.e === 'fell') falls++; if (e.e === 'boss') bossAt = sim.s.tick / 60; if (e.e === 'over') { overs++; reached ||= Math.round(e.x); } }
      if (sim.s.phase === 'over') sim.again();
    }
    all.push({ hero: sim.s.p.hero, won: sim.s.phase === 'won', secs: Math.round(sim.s.tick / 60), boss: Math.round(sim.s.tick / 60 - bossAt), overs, reached, hurts, falls, saved: sim.s.saved.length, x: Math.round(sim.s.p.x), where });
  }
  const mean = (k) => (all.reduce((n, a) => n + a[k], 0) / runs).toFixed(1);
  console.log(level, name, car ? 'car ' : 'foot', `first try ${all.filter((a) => a.won && !a.overs).length}/${runs}, finished ${all.filter((a) => a.won).length}, secs ${mean('secs')}, boss ${mean('boss')}, hurts ${mean('hurts')}, falls ${mean('falls')}, overs ${mean('overs')}, saved ${mean('saved')}`);
  if (process.argv[3]) for (const a of all) console.log('   ', a.hero, a.won, a.secs, a.boss, 'x', a.x, 'overs', a.overs, a.reached, a.where.join(' '));
}
