import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own. It shares the popups, the weapons and the animals with the rest.
export default async function makeLegion() {
  const out = 'dist/legion';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('legion'));
  const animals = { name: 'animals', setup(b) {
    b.onResolve({ filter: /^virtual:animals$/ }, () => ({ path: 'animals', namespace: 'animals' }));
    b.onLoad({ filter: /.*/, namespace: 'animals' }, () => ({ contents: readFileSync('games/legion/assets/animals.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/legion/src/main.ts'], outfile: `${out}/legion.js`, plugins: [animals, samples('legion')], ...WHOLE });
}
