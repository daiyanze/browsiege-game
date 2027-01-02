import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { frame, pool } from '../../shared/tools/pool.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own: a map in days, a town and battles on six-sided cells. Its troops are the popups.
export default async function makePatch() {
  const out = 'dist/patch', poses = ['down-0', 'right-0', 'right-1', 'right-2', 'right-hit'];
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('patch'));
  const pictures = Object.fromEntries(['badger', 'kangaroo', 'hamster', 'owl', 'shark', 'fox', 'octopus', 'elephant'].flatMap((id) => poses.map((n) => [`${id}/${n}`, frame(id, n)])));
  const heroes = pool({ 'virtual:patch-heroes': pictures });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/patch/src/main.ts'], outfile: `${out}/patch.js`, plugins: [heroes, samples('patch')], ...WHOLE });
}
