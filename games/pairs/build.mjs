import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own: dist/pairs/index.html and one script. All pictures are drawn by it.
export default async function makePairs() {
  const out = 'dist/pairs';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('pairs'));
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', entryPoints: ['games/pairs/src/main.ts'], outfile: `${out}/pairs.js`, plugins: [samples('pairs')], ...WHOLE });
}
