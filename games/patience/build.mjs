import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { each, frame, pool } from '../../shared/tools/pool.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// The other card game. It only needs the three animals on the court cards.
export default async function makePatience() {
  const out = 'dist/patience';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('patience'));
  const faces = pool({ 'virtual:faces': each(['raccoon', 'flamingo', 'lion'], (id) => ['down-0', 'down-hit'].map((n) => frame(id, n))) });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/patience/src/main.ts'], outfile: `${out}/patience.js`, plugins: [faces, samples('patience')], ...WHOLE });
}
