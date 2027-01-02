import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { CAST, each, frame, pool } from '../../shared/tools/pool.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// The slot machine. Everybody of the list can be played, and four of them are on the reels.
export default async function makeSlots() {
  const out = 'dist/slots';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('slots'));
  const faces = pool({ 'virtual:faces': each(CAST, (id) => ['down-0', 'down-hit'].map((n) => frame(id, n))) });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/slots/src/main.ts'], outfile: `${out}/slots.js`, plugins: [faces, samples('slots')], ...WHOLE });
}
