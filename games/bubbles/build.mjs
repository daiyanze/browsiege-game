import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own on a field of tiles, with the figures of the escape.
export default async function makeBubbles() {
  const out = 'dist/bubbles';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('bubbles'));
  const team = { name: 'team', setup(b) {
    b.onResolve({ filter: /^virtual:team$/ }, () => ({ path: 'team', namespace: 'team' }));
    b.onLoad({ filter: /.*/, namespace: 'team' }, () => ({ contents: readFileSync('shared/assets/team.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/bubbles/src/main.ts'], outfile: `${out}/bubbles.js`, plugins: [team, samples('bubbles')], ...WHOLE });
}
