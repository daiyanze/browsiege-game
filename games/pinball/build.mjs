import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { CAST, TWELVE, pool, sheet } from '../../shared/tools/pool.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own: dist/pinball/index.html and one script. The figures come from the sheet every game shares.
export default async function makePinball() {
  const out = 'dist/pinball';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('pinball'));
  const team = pool({ 'virtual:team': sheet(CAST, TWELVE, { bare: true }) });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', entryPoints: ['games/pinball/src/main.ts'], outfile: `${out}/pinball.js`, plugins: [team, samples('pinball')], ...WHOLE });
}
