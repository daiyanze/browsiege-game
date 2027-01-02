import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';
import { pageOf } from '../../shared/tools/page.mjs';
import { CAST, each, frame, pool } from '../../shared/tools/pool.mjs';

// Card games with the heroes around a table that bets. Everybody of the list can be played, so all of them are in it.
export default async function makePoker() {
  const out = `dist/poker`;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('poker'));
  const faces = pool({ 'virtual:faces': each(CAST, (id) => ['down-0', 'down-hit', 'right-0', 'right-hit'].map((n) => frame(id, n))) });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: [`games/poker/src/main.ts`], outfile: `${out}/poker.js`, plugins: [faces, samples('poker')], ...WHOLE });
}
