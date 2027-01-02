import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { frame, pool } from '../../shared/tools/pool.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own. Of the cast it only needs the badger; everything else is drawn in code.
export default async function makeHistory() {
  const out = 'dist/history';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('history'));
  const pictures = Object.fromEntries(['right', 'down', 'up'].flatMap((d) => ['0', '1', '2', 'hit'].map((n) => [`${d}-${n}`, frame('badger', `${d}-${n}`)])));
  const badger = pool({ 'virtual:badger': pictures });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/history/src/main.ts'], outfile: `${out}/history.js`, plugins: [badger, samples('history')], ...WHOLE });
}
