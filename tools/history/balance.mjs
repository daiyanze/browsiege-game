// How the bot fares: `node tools/history/balance.mjs [rounds] [rescue|endless]`. One that builds should mostly be saved on "normal", one that does not should seldom be.
import { build } from 'esbuild';
const b = await build({ stdin: { contents: "export * from './src/history/sim';export * from './src/history/bots'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, Bot } = await import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].contents).toString('base64'));
const rounds = +process.argv[2] || 12;
for (const mode of process.argv[3] ? [process.argv[3]] : ['rescue', 'endless']) for (const skill of [1, 0]) for (const level of [0, 1, 2]) {
  let won = 0; const days = [], mins = [], ends = {};
  for (let seed = 1; seed <= rounds; seed++) {
    const sim = new Sim({ seed: seed * 97, mode, level }); const bot = new Bot(skill);
    while (sim.phase === 'play' && sim.tick < 60 * 60 * 25) sim.step(bot.read(sim));
    if (sim.phase === 'won') won++;
    const why = sim.phase === 'lost' ? (sim.me.hp > 0 ? 'mast' : sim.me.full ? 'bitten' : 'starved') + (sim.call >= 0 ? ' in the call' : '') : sim.phase;
    ends[why] = (ends[why] || 0) + 1; days.push(sim.day); mins.push(sim.tick / 3600);
  }
  const mid = (l) => l.sort((x, y) => x - y)[l.length >> 1];
  console.log(mode, skill ? 'builds' : 'only walks', ['easy', 'normal', 'hard'][level], `won ${won}/${rounds}, day ${mid(days)}, ${mid(mins).toFixed(1)} min`, JSON.stringify(ends));
}
