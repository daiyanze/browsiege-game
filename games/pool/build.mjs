import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { CAST, each, frame, pool } from '../../shared/tools/pool.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own. Everybody from the cast is a player, or stands around the table.
export default async function makePool() {
  const out = 'dist/pool';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('pool'));
  // The knocks of a real table, see games/pool/assets/README.md.
  const clips = Object.fromEntries(['ball', 'break', 'tick', 'cue', 'rail', 'rail2', 'pot'].map((n) => [n, `data:audio/wav;base64,${readFileSync(`games/pool/assets/${n}.wav`).toString('base64')}`]));
  const knocks = { name: 'clips', setup(b) {
    b.onResolve({ filter: /^virtual:clips$/ }, () => ({ path: 'clips', namespace: 'clips' }));
    b.onLoad({ filter: /.*/, namespace: 'clips' }, () => ({ contents: `export default ${JSON.stringify(clips)};` }));
  } };
  const players = pool({ 'virtual:players': each(CAST, (id) => [frame(id, 'right-0'), frame(id, 'down-0')]) });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', entryPoints: ['games/pool/src/main.ts'], outfile: `${out}/pool.js`, plugins: [players, knocks, samples('pool')], ...WHOLE });
}
