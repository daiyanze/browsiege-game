import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// Another game of its own, with the animals from the side: how they stand and the moves tools/heroes/moves.mjs adds.
export default async function makeCloseall() {
  const out = 'dist/closeall';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('closeall'));
  const { outputFiles } = await build({ stdin: { contents: "export * from './games/closeall/src/data'; export * from './games/closeall/src/looks';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { HEROES, POSES, PICS } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const png = (id, side, n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${id}`}/${side}-${n}.png`).toString('base64')}`;
  // The badger's key can be read from both sides, the others are mirrored.
  const pictures = Object.fromEntries(HEROES.map((id) => [id, (id === 'badger' ? ['right', 'left'] : ['right']).flatMap((side) => POSES.map((n) => png(id, side, n)))]));
  // Their blows are larger pictures, a set for each hero.
  const blows = Object.fromEntries(HEROES.map((id) => [id, (id === 'badger' ? ['', '-left'] : ['']).flatMap((side) => PICS[id].map((n) => png(id, 'fight', n + side)))]));
  const fighters = { name: 'fighters', setup(b) {
    b.onResolve({ filter: /^virtual:fighters$/ }, () => ({ path: 'fighters', namespace: 'fighters' }));
    b.onLoad({ filter: /.*/, namespace: 'fighters' }, () => ({ contents: `export default ${JSON.stringify(pictures)}; export const BLOWS = ${JSON.stringify(blows)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/closeall/src/main.ts'], outfile: `${out}/closeall.js`, plugins: [fighters, samples('closeall')], ...WHOLE });
}
