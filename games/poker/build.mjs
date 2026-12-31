import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';
import { pageOf } from '../../shared/tools/page.mjs';

// Card games with the heroes around a table that bets. Everybody of the list can be played, so all of them are in it.
export default async function makePoker() {
  const out = `dist/poker`;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('poker'));
  const { outputFiles } = await build({ entryPoints: ['shared/content/cast.ts'], bundle: true, format: 'esm', write: false });
  const { CAST } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const pictures = Object.fromEntries(CAST.map((id) => [id, ['down-0', 'down-hit', 'right-0', 'right-hit'].map((n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${id}`}/${n}.png`).toString('base64')}`)]));
  const faces = { name: 'faces', setup(b) {
    b.onResolve({ filter: /^virtual:faces$/ }, () => ({ path: 'faces', namespace: 'faces' }));
    b.onLoad({ filter: /.*/, namespace: 'faces' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: [`games/poker/src/main.ts`], outfile: `${out}/poker.js`, plugins: [faces, samples('poker')], ...WHOLE });
}
