import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';
import { pageOf } from '../../shared/tools/page.mjs';
import { each, everyone, frame, pool } from '../../shared/tools/pool.mjs';

// A game of its own. The heroes sit around the table and are seen from the front.
export default async function makeAdmin() {
  const out = 'dist/admin';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('admin'));
  const faces = pool({ 'virtual:faces': each(everyone(), (id) => ['down-0', 'down-hit', 'right-0', 'right-hit'].map((n) => frame(id, n))) });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/admin/src/main.ts'], outfile: `${out}/admin.js`, plugins: [faces, samples('admin')], ...WHOLE });
}
