// Builds a board game: `export default () => makeBoard('chess')` is all of its build.mjs. It needs page.html, src/main.ts and
// src/game.ts, whose `game` also goes into the worker in which the computer thinks.
import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { WHOLE, samples } from '../mods/build.mjs';
import { pageOf } from '../tools/page.mjs';
import { each, everyone, frame, pool } from '../tools/pool.mjs';

const common = { bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning' };
export async function makeBoard(id, plugins = []) {
  const out = `dist/${id}`;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf(id));
  const faces = pool({ 'virtual:heroes': each(everyone(), (h) => [frame(h, 'down-0'), frame(h, 'down-hit')]) }, 'faces');
  const worker = await build({ ...common, stdin: { contents: `import { game } from './games/${id}/src/game'; import { serve } from './shared/board/serve'; serve(game);`, resolveDir: '.', loader: 'ts' }, write: false });
  const given = { name: 'board', setup(b) {
    b.onResolve({ filter: /^virtual:thinker$/ }, ({ path }) => ({ path, namespace: 'board' }));
    b.onLoad({ filter: /.*/, namespace: 'board' }, () => ({ contents: JSON.stringify(worker.outputFiles[0].text), loader: 'json' }));
  } };
  await build({ ...common, entryPoints: [`games/${id}/src/main.ts`], outfile: `${out}/${id}.js`, plugins: [given, faces, samples(id), ...plugins], ...WHOLE });
}
