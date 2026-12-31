import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';

// A game of its own too. It borrows the pictures of the popup tide's foes.
export default async function makeSiege() {
  const out = 'dist/siege';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('games/siege/page.html', `${out}/index.html`);
  const animals = { name: 'animals', setup(b) {
    b.onResolve({ filter: /^virtual:animals$/ }, () => ({ path: 'animals', namespace: 'animals' }));
    b.onLoad({ filter: /.*/, namespace: 'animals' }, () => ({ contents: readFileSync('games/siege/assets/animals.png'), loader: 'dataurl' }));
  } };
  // The sample mods, as text: they are only run in the frame that every mod gets.
  const mods = { name: 'mods', setup(b) {
    b.onResolve({ filter: /^mod:/ }, ({ path }) => ({ path: path.slice(4), namespace: 'mod' }));
    b.onLoad({ filter: /.*/, namespace: 'mod' }, ({ path }) => ({ contents: readFileSync(`games/siege/mods/${path}`), loader: 'text' }));
  } };
  // In a function with a name, so that the page can hand its own code to that frame, see src/modpage.ts.
  const whole = { banner: { js: '(function siegeScript(){' }, footer: { js: '})();' } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/siege/src/main.ts'], outfile: `${out}/siege.js`, plugins: [animals, mods], ...whole });
}
