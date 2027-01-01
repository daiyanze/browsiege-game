import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own: dist/slide/index.html and one script. The figures come from the sheet every game shares.
export default async function makeSlide() {
  const out = 'dist/slide';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('slide'));
  const team = { name: 'team', setup(b) {
    b.onResolve({ filter: /^virtual:team$/ }, () => ({ path: 'team', namespace: 'team' }));
    b.onLoad({ filter: /.*/, namespace: 'team' }, () => ({ contents: readFileSync('shared/assets/team.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', entryPoints: ['games/slide/src/main.ts'], outfile: `${out}/slide.js`, plugins: [team, samples('slide')], ...WHOLE });
}
