import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own. Its heroes have poses without a weapon, drawn by tools/run/draw.mjs.
export default async function makeRun() {
  const out = 'dist/run';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('run'));
  const png = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`;
  // The order is POSES in games/run/src/render.ts. The blow is the one everybody has already.
  const poses = ['stand', 'run-0', 'run-1', 'run-2', 'run-3', 'crouch', 'air', 'throw', 'down'];
  const pictures = {
    heroes: Object.fromEntries(['badger', 'kangaroo', 'gorilla', 'fox'].map((id) => [id, [...poses.map((p) => png(`games/run/assets/${id}/${p}.png`)), png(`${id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${id}`}/right-hit.png`)]])),
    captives: Object.fromEntries(['panda', 'frog', 'rabbit', 'owl'].map((id) => [id, png(`shared/assets/heroes/${id}/down-0.png`)])),
  };
  const runners = { name: 'runners', setup(b) {
    b.onResolve({ filter: /^virtual:runners$/ }, () => ({ path: 'runners', namespace: 'runners' }));
    b.onLoad({ filter: /.*/, namespace: 'runners' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/run/src/main.ts'], outfile: `${out}/run.js`, plugins: [runners, samples('run')], ...WHOLE });
}
