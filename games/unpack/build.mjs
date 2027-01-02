import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A shooter in rounds, seen through one's own eyes or from above. It shares the people with Busy Line
// and the weapons of the popup tide.
export default async function makeUnpack() {
  const out = 'dist/unpack';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('unpack'));
  const folk = { name: 'folk', setup(b) {
    b.onResolve({ filter: /^virtual:folk$/ }, () => ({ path: 'folk', namespace: 'folk' }));
    b.onLoad({ filter: /.*/, namespace: 'folk' }, () => ({ contents: readFileSync('shared/assets/folk.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', entryPoints: ['games/unpack/src/main.ts'], outfile: `${out}/unpack.js`, plugins: [folk, samples('unpack')], ...WHOLE });
}
