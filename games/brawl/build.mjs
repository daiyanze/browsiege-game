import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own. It takes its fighters, seen from the side, from the heroes' folders.
export default async function makeBrawl() {
  const out = 'dist/brawl';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('brawl'));
  const { outputFiles } = await build({ entryPoints: ['games/brawl/src/data.ts'], bundle: true, format: 'esm', write: false });
  const { HEROES } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const pictures = Object.fromEntries(HEROES.map((id) => [id, ['0', '1', '2', 'hit'].map((n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${id}`}/right-${n}.png`).toString('base64')}`)]));
  const fighters = { name: 'fighters', setup(b) {
    b.onResolve({ filter: /^virtual:fighters$/ }, () => ({ path: 'fighters', namespace: 'fighters' }));
    b.onLoad({ filter: /.*/, namespace: 'fighters' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/brawl/src/main.ts'], outfile: `${out}/brawl.js`, plugins: [fighters, samples('brawl')], ...WHOLE });
}
