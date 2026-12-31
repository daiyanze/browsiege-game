import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// A game of its own: dist/slash/index.html and one script. MEET is the service that phones find the computer with, see README.md.
export default async function makeSlash() {
  const out = 'dist/slash', { MEET = 'https://browsiegine-meet.ginoalex8964.workers.dev' } = process.env;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('games/slash/page.html', `${out}/index.html`);
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', define: { MEET: JSON.stringify(MEET) }, entryPoints: ['games/slash/src/main.ts'], outfile: `${out}/slash.js`, plugins: [samples('slash')], ...WHOLE });
}
