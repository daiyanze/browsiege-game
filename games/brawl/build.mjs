import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { each, frame, pool } from '../../shared/tools/pool.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own. It takes its fighters, seen from the side, from the heroes' folders.
export default async function makeBrawl() {
  const out = 'dist/brawl';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('brawl'));
  const { outputFiles } = await build({ entryPoints: ['games/brawl/src/data.ts'], bundle: true, format: 'esm', write: false });
  const { HEROES } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const fighters = pool({ 'virtual:fighters': each(HEROES, (id) => ['right-0', 'right-1', 'right-2', 'right-hit'].map((n) => frame(id, n))) });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/brawl/src/main.ts'], outfile: `${out}/brawl.js`, plugins: [fighters, samples('brawl')], ...WHOLE });
}
