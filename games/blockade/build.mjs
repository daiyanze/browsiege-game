import { build } from 'esbuild';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own. The ships and seas are drawn on the spot.
export default async function makeBlockade() {
  const out = 'dist/blockade';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('blockade'));
  // The real guns, and the animals for the flags.
  const guns = Object.fromEntries(readdirSync('games/blockade/assets').filter((f) => f.endsWith('.mp3')).map((f) => [f.slice(0, -4), `data:audio/mpeg;base64,${readFileSync(`games/blockade/assets/${f}`).toString('base64')}`]));
  const cast = [...readFileSync('shared/content/cast.ts', 'utf8').split('] as const')[0].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  const crew = Object.fromEntries(cast.map((id) => [id, `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${id}`}/down-0.png`).toString('base64')}`]));
  const data = { name: 'blockade', setup(b) {
    b.onResolve({ filter: /^virtual:(guns|crew)$/ }, (a) => ({ path: a.path.slice(8), namespace: 'blockade' }));
    b.onLoad({ filter: /.*/, namespace: 'blockade' }, (a) => ({ contents: `export default ${JSON.stringify({ guns, crew }[a.path])};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', entryPoints: ['games/blockade/src/main.ts'], outfile: `${out}/blockade.js`, plugins: [data, samples('blockade')], ...WHOLE });
}
