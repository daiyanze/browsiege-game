import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own: a map in days, a town and battles on six-sided cells. Its troops are the popups.
export default async function makePatch() {
  const out = 'dist/patch', poses = ['down-0', 'right-0', 'right-1', 'right-2', 'right-hit'];
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('games/patch/page.html', `${out}/index.html`);
  const pictures = Object.fromEntries(['badger', 'kangaroo', 'hamster', 'owl', 'shark', 'fox', 'octopus', 'elephant'].flatMap((id) => poses.map((n) => [`${id}/${n}`, `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${id}`}/${n}.png`).toString('base64')}`])));
  const heroes = { name: 'heroes', setup(b) {
    b.onResolve({ filter: /^virtual:patch-heroes$/ }, () => ({ path: 'heroes', namespace: 'heroes' }));
    b.onLoad({ filter: /.*/, namespace: 'heroes' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/patch/src/main.ts'], outfile: `${out}/patch.js`, plugins: [heroes, samples('patch')], ...WHOLE });
}
