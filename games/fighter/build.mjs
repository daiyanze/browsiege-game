import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pageOf } from '../../shared/tools/page.mjs';
import { WHOLE, samples } from '../../shared/mods/build.mjs';

// The larger pictures of tools/heroes/fight.mjs, and everybody else as a crowd that watches.
export default async function makeFighter() {
  const out = 'dist/fighter';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, pageOf('fighter'));
  const { outputFiles } = await build({ stdin: { contents: "export { HEROES } from './games/fighter/src/data'; export { PICS } from './games/fighter/src/kits';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { HEROES, PICS } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const png = (id, name) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${id}`}/${name}.png`).toString('base64')}`;
  // The badger's key can be read from both sides, the others are mirrored. One file for each hero, so that a page only asks for the six who fight. See `fetchHero` in games/fighter/src/render.ts.
  mkdirSync(`${out}/heroes`);
  for (const id of HEROES) writeFileSync(`${out}/heroes/${id}.js`, `(window.fighterPictures??={}).${id}=${JSON.stringify((id === 'badger' ? ['', '-left'] : ['']).flatMap((side) => PICS[id].map((n) => png(id, `fight-${n}${side}`))))};\n`);
  const crowd = ['owl', 'cat', 'lion', 'duck', 'octopus', 'frog', 'koala', 'parrot', 'pig', 'armadillo', 'llama', 'zebra', 'crab', 'cow', 'seal', 'tiger', 'bat', 'sheep', 'beaver', 'hippo', 'monkey', 'panda', 'raccoon', 'mole'].map((id) => [png(id, 'right-0'), png(id, 'right-hit')]);
  const ring = { name: 'ring', setup(b) {
    b.onResolve({ filter: /^virtual:ring$/ }, () => ({ path: 'ring', namespace: 'ring' }));
    b.onLoad({ filter: /.*/, namespace: 'ring' }, () => ({ contents: `export const CROWD = ${JSON.stringify(crowd)}; export const FACES = ${JSON.stringify(Object.fromEntries(HEROES.map((id) => [id, png(id, 'right-0')])))};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['games/fighter/src/main.ts'], outfile: `${out}/fighter.js`, plugins: [ring, samples('fighter')], ...WHOLE });
}
