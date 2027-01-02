import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';
import { pageOf } from '../../shared/tools/page.mjs';
import { CAST, each, frame, pool } from '../../shared/tools/pool.mjs';

export default async function makeBlackjack() {
  const out = `dist/blackjack`;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('blackjack'));
  const faces = pool({ 'virtual:faces': each(CAST, (id) => ['down-0', 'down-hit', 'right-0', 'right-hit'].map((n) => frame(id, n))) });
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: [`games/blackjack/src/main.ts`], outfile: `${out}/blackjack.js`, plugins: [faces, samples('blackjack')], ...WHOLE });
}
