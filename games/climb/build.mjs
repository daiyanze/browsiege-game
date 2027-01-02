import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own with everybody from the cast, seen from the side, and from behind while they climb.
export default async function makeClimb() {
  const out = 'dist/climb';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('climb'));
  const { outputFiles } = await build({ entryPoints: ['shared/content/cast.ts'], bundle: true, format: 'esm', write: false });
  const { CAST } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const pictures = Object.fromEntries(CAST.map((id) => [id, ['right-0', 'right-1', 'right-2', 'right-hit', 'up-1', 'up-2'].map((n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${id}`}/${n}.png`).toString('base64')}`)]));
  const climbers = { name: 'climbers', setup(b) {
    b.onResolve({ filter: /^virtual:climbers$/ }, () => ({ path: 'climbers', namespace: 'climbers' }));
    b.onLoad({ filter: /.*/, namespace: 'climbers' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, conditions: ['production'], legalComments: 'none', logLevel: 'warning', entryPoints: ['games/climb/src/main.ts'], outfile: `${out}/climb.js`, plugins: [climbers, samples('climb')], ...WHOLE });
}
