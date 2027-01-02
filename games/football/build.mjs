import { build } from 'esbuild';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { each, frame, picture, pool } from '../../shared/tools/pool.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own. Most pictures come from the heroes' folders, those of kicking and sliding from its own.
export default async function makeFootball() {
  const out = 'dist/football';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('football'));
  const { outputFiles } = await build({ entryPoints: ['games/football/src/data.ts'], bundle: true, format: 'esm', write: false });
  const { TEAMS, LOOKS } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const own = (id, look) => `games/football/assets/${id}/${look}.png`;
  const pictures = each(TEAMS.flat(), (id) => LOOKS.map((look) => (existsSync(own(id, look)) ? picture(own(id, look)) : frame(id, look))));
  const players = pool({ 'virtual:players': pictures });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/football/src/main.ts'], outfile: `${out}/football.js`, plugins: [players, samples('football')], ...WHOLE });
}
