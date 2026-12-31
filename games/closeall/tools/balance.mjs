// Lets the computer play the whole way and says how it goes. It is no measure of real players.
// bun games/closeall/tools/balance.mjs [rounds per hero] [skill of the player, 0 to 1] [level 0-2]
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const res = await build({ stdin: { contents: "export * from './games/closeall/src/coins';export * from './games/closeall/src/sim';export * from './games/closeall/src/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, HEROES, HZ, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const N = +process.argv[2] || 10;
const skill = +(process.argv[3] ?? 0.6);
const level = +(process.argv[4] ?? 1);
const before = performance.now();
const pay = purse();
let ticks = 0, stuck = 0;
const told = {};
for (const hero of HEROES) {
  const all = { won: 0, secs: 0, tries: 0, best: 0, hurt: 0, at: [0, 0, 0, 0, 0], boss: 0, down: {} };
  for (let i = 0; i < N; i++) {
    const sim = new Sim(1000 + (i + from) * 77, [hero, ...HEROES.filter((h) => h !== hero).slice(0, 2)], level, skill);
    let boss = 0;
    let last = '';
    while (!sim.s.over && sim.s.tick < 15 * 60 * HZ) {
      sim.step();
      ticks++;
      for (const e of sim.events) { if (e.e === 'boss') boss = sim.s.tick; if (e.e === 'hit' && e.id === sim.me.id) last = sim.find(e.by)?.kind ?? last; if (e.e === 'out' && e.id === sim.me.id) all.down[last] = (all.down[last] || 0) + 1; }
    }
    const s = sim.s;
    if (!s.over) stuck++, console.log('stuck', hero, i, s.at, s.wave, sim.foes().map((f) => [f.kind, f.x | 0, f.y | 0, f.act.do, f.hp | 0, f.inside]).slice(0, 4), sim.me.x | 0, sim.me.act.do);
    if (s.over === 'won') { all.won++; all.boss += (s.tick - boss) / HZ; } else all.at[s.at]++;
    pay.add(s.over === 'won' ? 'won' : 'lost', made(sim.me) + prize(s), s.tick / HZ);
    all.secs += s.tick / HZ; all.tries += 3 - s.tries; all.best += sim.me.score.best; all.hurt += sim.me.score.hurt;
  }
  told[hero] = { n: N, won: all.won, secs: all.secs, tries: all.tries };
  console.log(`${hero.padEnd(9)} won ${Math.round((100 * all.won) / N)}%  ${(all.secs / N).toFixed(0)} s, boss ${(all.boss / (all.won || 1)).toFixed(0)} s  used ${(all.tries / N).toFixed(1)} tries  hurt ${(all.hurt / N).toFixed(0)}  combo ${(all.best / N).toFixed(0)}  lost in ${all.at}  by ${JSON.stringify(all.down)}`);
}
console.log(`${(((performance.now() - before) * 1000) / ticks).toFixed(0)} us a tick`);
tell({ pay: pay.sum, heroes: told, stuck });
