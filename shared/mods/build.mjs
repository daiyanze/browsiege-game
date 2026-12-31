// For the build.mjs of every game with mods: `plugins: [..., samples('brawl')], ...WHOLE`.
import { existsSync, readFileSync, readdirSync } from 'node:fs';

/** The whole script in a function with a name, so that the page can hand its own code to the frame of a mod, see page.ts. */
export const WHOLE = { banner: { js: '(function gameScript(){' }, footer: { js: '})();' } };

/** What stands in a mod file. It runs a script right here: only for mods that we know. */
export function modIn(file) {
  const text = readFileSync(file, 'utf8');
  if (file.endsWith('.json')) return JSON.parse(text);
  const call = /(\w+)\.mod\(/.exec(text)?.[1], found = [];
  if (!call) throw new Error(`${file}: hands in no mod`);
  new Function(call, text)({ mod: (m) => found.push(m) });
  if (found.length !== 1) throw new Error(`${file}: .mod() has to be called once`);
  return found[0];
}
/** The sample mods as text: the game runs them only in the frame that every mod gets. JSON first, which is easier to begin with. */
export function samplesOf(id) {
  const at = `games/${id}/mods`;
  if (!existsSync(at)) return [];
  return readdirSync(at).filter((f) => /\.(js|json)$/.test(f)).sort((a, b) => a.endsWith('.js') - b.endsWith('.js') || (a < b ? -1 : 1)).map((file) => { const { name, about } = modIn(`${at}/${file}`); return { file, text: readFileSync(`${at}/${file}`, 'utf8'), name, about: about ?? '' }; });
}
export const samples = (id) => ({ name: 'mods', setup(b) {
  b.onResolve({ filter: /^mods:/ }, ({ path }) => ({ path: path.slice(5), namespace: 'mods' }));
  b.onLoad({ filter: /.*/, namespace: 'mods' }, ({ path }) => ({ contents: JSON.stringify(samplesOf(path)), loader: 'json' }));
} });
