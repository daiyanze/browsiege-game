// Plays the levels with every style and many careless players, and says how it ends.
// bun games/siege/tools/balance.mjs [level 1..9, 0 = all] [careless rounds] [health of the foes, 1 = as it is]
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const res = await build({ stdin: { contents: "export * from './games/siege/src/coins';export * from './games/siege/src/sim';export * from './games/siege/src/bots';export * from './games/siege/src/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, Bot, STYLES, HZ, LEVELS, scatter, only, KINDS, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const which = +process.argv[2] || 0;
const N = process.argv[3] === undefined ? 40 : +process.argv[3];
const hard = +process.argv[4] || 1;
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function play(map, act, h = hard) {
  const sim = new Sim(map, h);
  const lives = [];
  while (sim.s.phase === 'build' || sim.s.phase === 'wave') {
    if (sim.s.phase === 'build') { act(sim); lives.push(sim.s.lives); sim.call(); }
    else if (sim.s.tick % 90 === 0) act(sim);
    sim.step();
    if (sim.s.tick > 3600 * HZ) throw new Error('never ended');
  }
  return { won: sim.s.phase === 'won', wave: sim.s.wave, lives: [...lives, sim.s.lives], secs: sim.s.tick / HZ, ...sim.s.stats, road: sim.paths().map((r) => r.length - 1), money: sim.s.money, sim };
}
const by = (style) => { const b = new Bot(style); return (sim) => { while (!b.act(sim)); }; };
const told = {}, pay = purse();
for (const map of LEVELS.filter((_, i) => !which || i === which - 1)) {
  console.log(`\n== ${map.id}, road ${new Sim(map).paths().map((r) => r.length - 1)}`);
  for (const [name, style] of Object.entries(STYLES)) {
    const r = play(map, by(style));
    pay.add(r.won ? 'won' : 'lost', made(r.sim.s) + prize(r.sim.s), r.secs);
    ((told[map.id] ??= { styles: {}, careless: 0, tries: 0 }).styles[name] = +r.won);
    const more = [0.7, 0.85, 1.15, 1.3, 1.5, 1.75].filter((k) => play(map, by(style), k * hard).won);
    console.log(`${name.padEnd(5)} ${r.won ? 'won ' : 'lost'} wave ${r.wave}, lives ${r.lives.join(' ')}, ${r.secs.toFixed(0)} s, killed ${r.killed}, fell ${r.fell}, road ${r.road}, money ${r.money}, also wins at x${more.join(' x')}`);
    console.log('     ', r.sim.s.pets.map((q) => `${q.kind}${q.lv + 1}:${q.kills}`).join(' '));
  }
  if (N > 1) console.log('only one kind:', KINDS.slice(0, 6).map((k) => { const r = play(map, by(only(k))); return `${k} ${r.won ? `won ${r.lives.at(-1)}` : `lost in ${r.wave}`}`; }).join(', '));
  for (const byRoad of [false, true]) {
    let won = 0;
    const waves = Array(map.waves.length + 1).fill(0);
    for (let i = 1; i <= N; i++) { const r = play(map, (() => { const q = rng((i + from) * 7919); return (sim) => scatter(sim, q, byRoad); })()); if (r.won) won++; else waves[r.wave]++; }
    told[map.id].careless += won; told[map.id].tries += N;
    if (N) console.log(`careless${byRoad ? ', by the road' : ''}: ${Math.round((won / N) * 100)}% won, lost in waves ${waves.slice(1).join(' ')}`);
  }
}
tell({ pay: pay.sum, levels: told });
