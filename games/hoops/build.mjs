import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own on the engine. Its players have the heads all games share; their bodies are drawn while it runs.
export default async function makeHoops() {
  const out = 'dist/hoops';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('games/hoops/page.html', `${out}/index.html`);
  const heads = { name: 'heads', setup(b) {
    b.onResolve({ filter: /^virtual:heads$/ }, () => ({ path: 'heads', namespace: 'heads' }));
    b.onLoad({ filter: /.*/, namespace: 'heads' }, () => ({ contents: readFileSync('shared/assets/heads.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/hoops/src/main.ts'], outfile: `${out}/hoops.js`, plugins: [heads, samples('hoops')], ...WHOLE });
}
