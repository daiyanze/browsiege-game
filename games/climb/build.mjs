import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { CAST, each, frame, pool } from '../../shared/tools/pool.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own with everybody from the cast, seen from the side, and from behind while they climb.
export default async function makeClimb() {
  const out = 'dist/climb';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('climb'));
  const climbers = pool({ 'virtual:climbers': each(CAST, (id) => ['right-0', 'right-1', 'right-2', 'right-hit', 'up-1', 'up-2'].map((n) => frame(id, n))) });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/climb/src/main.ts'], outfile: `${out}/climb.js`, plugins: [climbers, samples('climb')], ...WHOLE });
}
