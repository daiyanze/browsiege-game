import { build } from 'esbuild';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';
import { pageOf } from '../../shared/tools/page.mjs';

// A game of its own. The heroes sit around the table and are seen from the front and the side.
export default async function makeMaximize() {
  const out = 'dist/maximize';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('maximize'));
  const folders = ['badger', ...readdirSync('shared/assets/heroes').filter((f) => !f.includes('.')).sort()];
  const pictures = Object.fromEntries(folders.map((id) => [id, ['down-0', 'down-hit', 'right-0', 'right-hit'].map((n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${id}`}/${n}.png`).toString('base64')}`)]));
  const faces = { name: 'faces', setup(b) {
    b.onResolve({ filter: /^virtual:faces$/ }, () => ({ path: 'faces', namespace: 'faces' }));
    b.onLoad({ filter: /.*/, namespace: 'faces' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/maximize/src/main.ts'], outfile: `${out}/maximize.js`, plugins: [faces, samples('maximize')], ...WHOLE });
}
