// Builds a board game: `export default () => makeBoard('chess')` is all of its build.mjs. It needs page.html, src/main.ts and
// src/game.ts, whose `game` also goes into the worker in which the computer thinks.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { WHOLE, samples } from '../mods/build.mjs';
import { pageOf } from '../tools/page.mjs';

const common = { bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning' };
export async function makeBoard(id, plugins = []) {
  const out = `dist/${id}`;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf(id));
  const folders = ['badger', ...readdirSync('shared/assets/heroes').filter((f) => !f.includes('.')).sort()];
  const faces = Object.fromEntries(folders.map((h) => [h, ['down-0', 'down-hit'].map((n) => `data:image/png;base64,${readFileSync(`${h === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${h}`}/${n}.png`).toString('base64')}`)]));
  const worker = await build({ ...common, stdin: { contents: `import { game } from './games/${id}/src/game'; import { serve } from './shared/board/serve'; serve(game);`, resolveDir: '.', loader: 'ts' }, write: false });
  const texts = { 'virtual:thinker': worker.outputFiles[0].text, 'virtual:heroes': faces };
  const given = { name: 'board', setup(b) {
    b.onResolve({ filter: /^virtual:(thinker|heroes)$/ }, ({ path }) => ({ path, namespace: 'board' }));
    b.onLoad({ filter: /.*/, namespace: 'board' }, ({ path }) => ({ contents: JSON.stringify(texts[path]), loader: 'json' }));
  } };
  await build({ ...common, entryPoints: [`games/${id}/src/main.ts`], outfile: `${out}/${id}.js`, plugins: [given, samples(id), ...plugins], ...WHOLE });
}
