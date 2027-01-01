import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// 32 against 32 over five points. It shares the team and the weapons with the unpacking.
export default async function makeBusyline() {
  const out = 'dist/busyline';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('busyline'));
  const team = { name: 'team', setup(b) {
    b.onResolve({ filter: /^virtual:folk$/ }, () => ({ path: 'team', namespace: 'team' }));
    b.onLoad({ filter: /.*/, namespace: 'team' }, () => ({ contents: readFileSync('games/busyline/assets/folk.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', entryPoints: ['games/busyline/src/main.ts'], outfile: `${out}/busyline.js`, plugins: [team, samples('busyline')], ...WHOLE });
}
