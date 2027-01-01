import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own too. It borrows the pictures of the popup tide's foes.
export default async function makeSiege() {
  const out = 'dist/siege';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('siege'));
  const animals = { name: 'animals', setup(b) {
    b.onResolve({ filter: /^virtual:animals$/ }, () => ({ path: 'animals', namespace: 'animals' }));
    b.onLoad({ filter: /.*/, namespace: 'animals' }, () => ({ contents: readFileSync('games/siege/assets/animals.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/siege/src/main.ts'], outfile: `${out}/siege.js`, plugins: [animals, samples('siege')], ...WHOLE });
}
