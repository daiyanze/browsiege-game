// Lets the computer play and says how it goes. It is no measure of real people.
// bun games/history/tools/balance.mjs [rounds] [rescue|endless] [builds|walks|still, all if left out] [level 0-2, all if left out]
// One that builds should mostly be saved on "normal", one that does not should seldom be, and one that stands still never.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const b = await build({ stdin: { contents: "export * from './games/history/src/coins';export * from './games/history/src/sim';export * from './games/history/src/bots'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, Bot, idle, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].contents).toString('base64'));
const [N = 4, mode = 'rescue', who, at] = process.argv.slice(2);
/** Nobody waits longer than this. Without an end, whoever gets here has simply lasted. */
const MOST = 60 * 60 * 25;
const pay = purse();
const n = { rounds: 0, won: 0, secs: 0, nights: 0, stuck: 0, dusk: 0, ends: {} };
for (const way of who ? [who] : ['builds', 'walks', 'still']) for (const level of at ? [+at] : [0, 1, 2]) {
  let won = 0; const days = [], mins = [], ends = {};
  for (let i = 0; i < +N; i++) {
    const sim = new Sim({ seed: (i + from + 1) * 97, mode, level }), bot = new Bot(way === 'builds' ? 1 : 0);
    while (sim.phase === 'play' && sim.tick < MOST) sim.step(way === 'still' ? idle() : bot.read(sim));
    if (sim.phase === 'won') won++;
    pay.add(sim.phase === 'won' ? 'won' : 'lost', made(sim) + prize(sim), sim.tick / 60);
    if (sim.phase === 'play' && mode === 'rescue') n.stuck++;
    // Lost before the first night.
    if (sim.phase === 'lost' && sim.day === 1 && !sim.dark && sim.call < 0) n.dusk++;
    const why = sim.phase === 'lost' ? (sim.me.hp > 0 ? 'mast' : sim.me.full ? 'bitten' : 'starved') + (sim.call >= 0 ? ' in the call' : '') : sim.phase;
    ends[why] = (ends[why] || 0) + 1; n.ends[why] = (n.ends[why] || 0) + 1;
    n.rounds++; n.secs += sim.tick / 60; n.nights += sim.day - 1; days.push(sim.day); mins.push(sim.tick / 3600);
  }
  n.won += won;
  const mid = (l) => l.sort((x, y) => x - y)[l.length >> 1];
  console.log(mode, way, ['easy', 'normal', 'hard'][level], `won ${won}/${N}, day ${mid(days)}, ${mid(mins).toFixed(1)} min`, JSON.stringify(ends));
}
if (!process.env.TELL) for (const [k, e] of Object.entries(pay.sum)) console.log(`byte coins, ${k}: ${Math.round(e.coins / e.n)} a round, ${Math.round(e.coins / e.secs * 60)} a minute`);
tell({ pay: pay.sum, ...n });
