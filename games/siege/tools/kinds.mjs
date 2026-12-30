// How strong each animal is: the toughest foes against which a sound team built around it still wins.
// bun games/siege/tools/kinds.mjs [kinds, comma separated, default all] [levels, default 1,3,7,8]
import { build } from 'esbuild';
import { tell } from '../../../tools/auto/tell.mjs';
const res = await build({ stdin: { contents: "export * from './games/siege/src/sim';export * from './games/siege/src/bots';export * from './games/siege/src/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, Bot, LEVELS, KINDS, withKind } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const kinds = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : KINDS;
const maps = (process.argv[3] || '1,3,7,8').split(',').map((n) => LEVELS[n - 1]);
/** How far it gets: the share of the waves that it holds, 1 for a win. */
function play(map, kind, hard) {
  const sim = new Sim(map, hard);
  const bot = new Bot(withKind(kind));
  while (sim.s.phase === 'build' || sim.s.phase === 'wave') {
    if (sim.s.phase === 'build' || sim.s.tick % 90 === 0) while (!bot.act(sim));
    if (sim.s.phase === 'build') sim.call();
    sim.step();
    if (sim.s.tick > 3600 * 60) throw new Error(`never ended: ${kind}, ${map.id}`);
  }
  return sim;
}
const HARD = [0.6, 0.8, 1, 1.25, 1.55, 1.9];
const scores = {};
for (const kind of kinds) {
  const out = maps.map((map) => {
    let best = 0;
    let own = 0;
    for (const h of HARD) { const { s } = play(map, kind, h); if (s.phase === 'won') { best++; } if (h === 1) { const all = s.pets.reduce((n, p) => n + p.kills, 0); own = s.pets.filter((p) => p.kind === kind).reduce((n, p) => n + p.kills, 0) / all; } }
    return `${best}/6 (${Math.round(own * 100)}%)`;
  });
  scores[kind] = out.reduce((n, o) => n + +o[0], 0);
  console.log(kind.padEnd(10), out.reduce((n, o) => n + +o[0], 0), '', out.join('  '));
}
tell({ scores });
