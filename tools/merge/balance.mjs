// Whole games played by the computer. Says nothing about people.
// node tools/merge/balance.mjs [games] [level]   (level 0, 1, 2 is for everyone but the badger)
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';

const [games = 40, level = 1] = process.argv.slice(2).map(Number);
const out = await build({ stdin: { contents: "export * from './src/merge/sim'; export * from './src/merge/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
writeFileSync('/tmp/merge-rules.mjs', out.outputFiles[0].contents);
const { Sim, think } = await import('/tmp/merge-rules.mjs');
const won = { 0: 0, 1: 0, 2: 0, none: 0 }, turns = [], first = [], seen = {}, chains = [0, 0, 0, 0, 0];
const t0 = Date.now();
for (let n = 0; n < games; n++) {
  const g = Sim.start(n * 977 + 5, 0, level);
  // Nobody is the player, so that the game goes on without the badger.
  g.s.me = level === 1 ? -1 : 0;
  let early = -1;
  while (g.s.phase !== 'over' && g.s.turn < 150) {
    for (const i of [0, 1, 2]) think(g, i);
    g.begin();
    while (g.step()) ;
    for (const c of g.chains) chains[c.hits.length - 1]++;
    g.chains = [];
    for (const e of g.s.log) { seen[e.kind] = (seen[e.kind] ?? 0) + 1; if (e.kind === 'fell' && early < 0) early = g.s.turn; }
  }
  won[g.s.phase === 'over' ? g.s.won : 'none'] = (won[g.s.phase === 'over' ? g.s.won : 'none'] ?? 0) + 1;
  turns.push(g.s.turn); first.push(early);
}
const mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
console.log({ won, turns: [Math.min(...turns), mid(turns), Math.max(...turns)], firstCity: mid(first), chains, ms: Math.round((Date.now() - t0) / games) });
console.log(Object.entries(seen).map(([k, v]) => `${k} ${(v / games).toFixed(1)}`).join('  '));
