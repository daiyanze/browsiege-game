import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// The other card game. It only needs the three animals on the court cards.
export default async function makePatience() {
  const out = 'dist/patience';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('patience'));
  const faces = { name: 'faces', setup(b) {
    b.onResolve({ filter: /^virtual:faces$/ }, () => ({ path: 'faces', namespace: 'faces' }));
    b.onLoad({ filter: /.*/, namespace: 'faces' }, () => ({ contents: `export default ${JSON.stringify(Object.fromEntries(['raccoon', 'flamingo', 'lion'].map((id) => [id, ['0', 'hit'].map((n) => `data:image/png;base64,${readFileSync(`shared/assets/heroes/${id}/down-${n}.png`).toString('base64')}`)])))};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/patience/src/main.ts'], outfile: `${out}/patience.js`, plugins: [faces, samples('patience')], ...WHOLE });
}
