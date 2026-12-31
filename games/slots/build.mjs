import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// The slot machine. Everybody of the list can be played, and four of them are on the reels.
export default async function makeSlots() {
  const out = 'dist/slots';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('games/slots/page.html', `${out}/index.html`);
  const { outputFiles } = await build({ entryPoints: ['shared/content/cast.ts'], bundle: true, format: 'esm', write: false });
  const { CAST } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const pictures = Object.fromEntries(CAST.map((id) => [id, ['down-0', 'down-hit'].map((n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${id}`}/${n}.png`).toString('base64')}`)]));
  const faces = { name: 'faces', setup(b) {
    b.onResolve({ filter: /^virtual:faces$/ }, () => ({ path: 'faces', namespace: 'faces' }));
    b.onLoad({ filter: /.*/, namespace: 'faces' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/slots/src/main.ts'], outfile: `${out}/slots.js`, plugins: [faces, samples('slots')], ...WHOLE });
}
