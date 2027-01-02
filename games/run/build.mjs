import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { each, frame, picture, pool } from '../../shared/tools/pool.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own. Its heroes have poses without a weapon, drawn by tools/run/draw.mjs.
export default async function makeRun() {
  const out = 'dist/run';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('run'));
  // The order is POSES in games/run/src/render.ts. The blow is the one everybody has already.
  const poses = ['stand', 'run-0', 'run-1', 'run-2', 'run-3', 'crouch', 'air', 'throw', 'down'];
  const pictures = {
    heroes: each(['badger', 'kangaroo', 'gorilla', 'fox'], (id) => [...poses.map((p) => picture(`games/run/assets/${id}/${p}.png`)), frame(id, 'right-hit')]),
    captives: each(['panda', 'frog', 'rabbit', 'owl'], (id) => frame(id, 'down-0')),
  };
  const runners = pool({ 'virtual:runners': pictures });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/run/src/main.ts'], outfile: `${out}/run.js`, plugins: [runners, samples('run')], ...WHOLE });
}
