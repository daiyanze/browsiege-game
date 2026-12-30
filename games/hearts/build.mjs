// Builds dist-hearts/: index.html and hearts.js. `bun games/hearts/build.mjs`, from the top of the repository.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const out = 'dist-hearts';
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
// The table looks as in the other card game, until both take it from one shared place.
const style = readFileSync('games/partners/page.html', 'utf8').match(/<style>([\s\S]*?)<\/style>/)[1];
writeFileSync(`${out}/index.html`, readFileSync('games/hearts/page.html', 'utf8').replace('/* the shared table */', () => style));
const folders = ['badger', ...readdirSync('shared/assets/heroes').filter((f) => !f.includes('.')).sort()];
const pictures = Object.fromEntries(folders.map((id) => [id, ['down-0', 'down-hit', 'right-0', 'right-hit'].map((n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${id}`}/${n}.png`).toString('base64')}`)]));
const faces = { name: 'faces', setup(b) {
  b.onResolve({ filter: /^virtual:faces$/ }, () => ({ path: 'faces', namespace: 'faces' }));
  b.onLoad({ filter: /.*/, namespace: 'faces' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
} };
await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/hearts/src/main.ts'], outfile: `${out}/hearts.js`, plugins: [faces] });
console.log('built dist-hearts');
