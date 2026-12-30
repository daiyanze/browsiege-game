// The 169 kinds of starting hands from best to worst, by how often they win against three random ones. Writes games/poker/src/chart.ts.
// bun games/poker/tools/chart.mjs [deals for each]
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
const deals = Number(process.argv[2] ?? 40000);
const out = await build({ stdin: { contents: "export * from './games/poker/src/hand'; export { Rng } from './shared/engine';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { score, RANKS, Rng } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const rng = new Rng(1), all = [];
for (let a = 12; a >= 0; a--) for (let b = a; b >= 0; b--) for (const same of a === b ? [0] : [1, 0]) {
  const hole = [a * 4, b * 4 + (same ? 0 : 1)], rest = Array.from({ length: 52 }, (_, i) => i).filter((c) => !hole.includes(c));
  let won = 0;
  for (let n = 0; n < deals; n++) {
    for (let k = 0; k < 11; k++) { const j = k + rng.int(rest.length - k); [rest[k], rest[j]] = [rest[j], rest[k]]; }
    const board = rest.slice(0, 5), mine = score([...hole, ...board]), others = [5, 7, 9].map((i) => score([rest[i], rest[i + 1], ...board])), most = Math.max(...others);
    if (mine > most) won++; else if (mine === most) won += 1 / (1 + others.filter((x) => x === most).length);
  }
  all.push({ name: `${RANKS[a]}${RANKS[b]}${a === b ? '' : same ? 's' : 'o'}`.replaceAll('10', 'T'), won: won / deals });
}
all.sort((x, y) => y.won - x.won);
writeFileSync('games/poker/src/chart.ts', `// Made by games/poker/tools/chart.mjs: starting hands from best to worst, by how often they win against three random ones.\nexport const CHART = '${all.map((x) => x.name).join(' ')}';\n`);
console.log(all.slice(0, 12), all.at(-1));
