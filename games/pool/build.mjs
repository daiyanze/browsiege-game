import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own. Everybody from the cast is a player, or stands around the table.
export default async function makePool() {
  const out = 'dist/pool';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('pool'));
  const { outputFiles } = await build({ entryPoints: ['shared/content/cast.ts'], bundle: true, format: 'esm', write: false });
  const { CAST } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const pictures = Object.fromEntries(CAST.map((id) => [id, ['right-0', 'down-0'].map((n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${id}`}/${n}.png`).toString('base64')}`)]));
  // The knocks of a real table, see games/pool/assets/README.md.
  const clips = Object.fromEntries(['ball', 'break', 'tick', 'cue', 'rail', 'rail2', 'pot'].map((n) => [n, `data:audio/wav;base64,${readFileSync(`games/pool/assets/${n}.wav`).toString('base64')}`]));
  const players = { name: 'players', setup(b) {
    b.onResolve({ filter: /^virtual:players$/ }, () => ({ path: 'players', namespace: 'players' }));
    b.onLoad({ filter: /.*/, namespace: 'players' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
    b.onResolve({ filter: /^virtual:clips$/ }, () => ({ path: 'clips', namespace: 'clips' }));
    b.onLoad({ filter: /.*/, namespace: 'clips' }, () => ({ contents: `export default ${JSON.stringify(clips)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', entryPoints: ['games/pool/src/main.ts'], outfile: `${out}/pool.js`, plugins: [players, samples('pool')], ...WHOLE });
}
