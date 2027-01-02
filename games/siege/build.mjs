import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { pool, sheet } from '../../shared/tools/pool.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own too. It borrows the pictures of the popup tide's foes.
export default async function makeSiege() {
  const out = 'dist/siege';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('siege'));
  const { outputFiles } = await build({ entryPoints: ['games/siege/src/data.ts'], bundle: true, format: 'esm', write: false });
  const { KINDS } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const animals = pool({ 'virtual:animals': sheet(KINDS, ['down-0', 'down-1', 'down-hit', 'right-0', 'right-hit', 'up-0', 'up-hit']) });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/siege/src/main.ts'], outfile: `${out}/siege.js`, plugins: [animals, samples('siege')], ...WHOLE });
}
