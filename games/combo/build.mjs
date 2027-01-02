import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { CAST, TWELVE, pool, sheet } from '../../shared/tools/pool.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own. Its heroes are those of the escape, its foes those of the popup tide.
export default async function makeCombo() {
  const out = 'dist/combo';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('combo'));
  const team = pool({ 'virtual:team': sheet(CAST, TWELVE, { bare: true }) });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/combo/src/main.ts'], outfile: `${out}/combo.js`, plugins: [team, samples('combo')], ...WHOLE });
}
