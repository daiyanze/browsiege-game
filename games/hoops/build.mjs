import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own on the engine. Its players are the heroes with empty hands, from assets/.
export default async function makeHoops() {
  const out = 'dist/hoops';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('games/hoops/page.html', `${out}/index.html`);
  const pictures = Object.fromEntries(readdirSync('games/hoops/assets').sort().map((id) => [id, ['down', 'right', 'up'].flatMap((d) => [0, 1, 2].map((n) => `data:image/png;base64,${readFileSync(`games/hoops/assets/${id}/${d}-${n}.png`).toString('base64')}`))]));
  const players = { name: 'players', setup(b) {
    b.onResolve({ filter: /^virtual:players$/ }, () => ({ path: 'players', namespace: 'players' }));
    b.onLoad({ filter: /.*/, namespace: 'players' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/hoops/src/main.ts'], outfile: `${out}/hoops.js`, plugins: [players, samples('hoops')], ...WHOLE });
}
