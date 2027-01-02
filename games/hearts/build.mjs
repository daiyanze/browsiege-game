import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';
import { pageOf } from '../../shared/tools/page.mjs';
import { each, everyone, frame, pool } from '../../shared/tools/pool.mjs';

// Hearts for one against three computers: index.html and hearts.js in dist/hearts/.
export default async function makeHearts() {
  const out = 'dist/hearts';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('hearts'));
  const faces = pool({ 'virtual:faces': each(everyone(), (id) => ['down-0', 'down-hit', 'right-0', 'right-hit'].map((n) => frame(id, n))) });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/hearts/src/main.ts'], outfile: `${out}/hearts.js`, plugins: [faces, samples('hearts')], ...WHOLE });
}
