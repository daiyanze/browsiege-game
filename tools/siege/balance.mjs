// Plays the siege with every plan and many careless players, and says how it ends.
// node tools/siege/balance.mjs [careless rounds] [health of the foes, 1 = as it is]
import { build } from 'esbuild';
const res = await build({ stdin: { contents: "export * from './src/siege/sim';export * from './src/siege/bots';export * from './src/siege/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, Bot, PLANS, HZ, scatter, KINDS } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const N = +process.argv[2] || 60;
const hard = +process.argv[3] || 1;
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function play(act, h = hard) {
  const sim = new Sim(h);
  const lives = [];
  while (sim.s.phase === 'build' || sim.s.phase === 'wave') {
    if (sim.s.phase === 'build') { act(sim); lives.push(sim.s.lives); sim.call(); }
    else if (sim.s.tick % 90 === 0) act(sim);
    sim.step();
    if (sim.s.tick > 3600 * HZ) throw new Error('never ended');
  }
  return { won: sim.s.phase === 'won', wave: sim.s.wave, lives: [...lives, sim.s.lives], secs: sim.s.tick / HZ, ...sim.s.stats, road: sim.path().length - 1, money: sim.s.money, sim };
}
const plan = (p) => { const b = new Bot(p); return (sim) => { while (!b.act(sim)); }; };
for (const [name, p] of Object.entries(PLANS)) {
  const r = play(plan(p));
  // How much tougher the foes may get before this plan breaks.
  let k = 0.4;
  while (k < 4 && play(plan(p), k).won) k += 0.15;
  console.log(`${name.padEnd(6)} ${r.won ? 'won ' : 'lost'} wave ${r.wave}, lives ${r.lives.join(' ')}, ${r.secs.toFixed(0)} s, killed ${r.killed}, fell ${r.fell}, road ${r.road}, money left ${r.money}, holds up to x${(k - 0.15).toFixed(1)}`);
  if (process.argv[4]) console.log('   ', r.sim.s.pets.map((q) => `${q.kind}${q.lv + 1}:${q.kills}`).join(' '));
}
if (N > 1) for (const kind of KINDS) {
  const spots = [[6, 3], [5, 3], [7, 6], [2, 6], [3, 6], [6, 9], [3, 9], [7, 5], [3, 8], [6, 10], [2, 7], [6, 4]];
  const r = play(plan({ moves: PLANS.maze.moves, buys: [...spots.map(([x, y]) => [kind, x, y]), ...spots.map((_, i) => ['up', i]), ...spots.map((_, i) => ['up', i])] }));
  console.log(`only ${kind}: ${r.won ? 'won' : `lost in wave ${r.wave}`}, lives ${r.lives.at(-1)}`);
}
for (const byRoad of [false, true]) {
  let won = 0;
  const waves = Array(11).fill(0);
  for (let i = 1; i <= N; i++) { const r = play((() => { const q = rng(i * 7919); return (sim) => scatter(sim, q, byRoad); })()); if (r.won) won++; else waves[r.wave]++; }
  console.log(`careless${byRoad ? ', by the road' : ''}: ${Math.round((won / N) * 100)}% won, lost in waves ${waves.slice(1).join(' ')}`);
}
