// The lobby for `bun build.mjs --lobby`: its page, and in games/ every game as it is on the website, each page with
// lobby/src/inside.ts in front. Paths are from the top of the repository.
import { build } from 'esbuild';
import { pageOf } from '../shared/tools/page.mjs';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

/** Who can be the hero of a game: the file that says so and the name in it. The lobby itself imports no game. */
const ALL = ['shared/content/cast.ts', 'CAST'];
const WHO = {
  bubbles: ALL, climb: ALL, partners: ALL, poker: ALL, pool: ALL, unpack: ALL, busyline: ALL, escape: ALL,
  admin: ALL, blackjack: ALL, hearts: ALL, maximize: ALL, slots: ALL, blockade: ALL, xiangqi: ALL, chess: ALL, gomoku: ALL, mahjong: ALL, cache: ALL,
  brawl: ['games/brawl/src/data.ts', 'HEROES'], closeall: ['games/closeall/src/data.ts', 'HEROES'], combo: ['games/combo/src/data.ts', 'HEROES'],
  fighter: ['games/fighter/src/data.ts', 'HEROES'], hoops: ['games/hoops/src/data.ts', 'HEROES'], run: ['games/run/src/data.ts', 'HEROES'],
  plug: ['games/plug/src/data.ts', 'CAST'], patch: ['games/patch/src/data.ts', 'HEROES'], slide: ['games/slide/src/data.ts', 'PLAYED'],
};
const TONGUES = ['zh', 'en', 'fr', 'de', 'pt'];

const load = async (file) => {
  const { outputFiles } = await build({ entryPoints: [file], bundle: true, format: 'esm', write: false });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
};
/** The order and the kind of every game are in lobby/games.json. The app's list has the rest of those that it has too. */
export function listGames() {
  const app = JSON.parse(readFileSync('app/games.json', 'utf8'));
  return JSON.parse(readFileSync('lobby/games.json', 'utf8')).map((g) => ({ ...app.find((a) => a.id === g.id), ...g }));
}

/**
 * Everything about these games out of the lobby's own files, so that the phone app says nothing of games that it does not
 * have. It goes by how those files are written: a game has lines of its own there. What it misses is an error.
 */
const without = (ids) => ({ name: 'without', setup(b) {
  const some = `(?:${ids.join('|')})`;
  b.onLoad({ filter: /lobby\/src\/(facts|heroes|hall\/(hall|build))\.ts$/ }, ({ path }) => {
    const contents = readFileSync(path, 'utf8')
      .replace(new RegExp(`^  ${some}(?:\\(k\\)|: \\{ put\\(hero\\)) \\{\\n[\\s\\S]*?^  \\}(?: \\})?,\\n`, 'gm'), '')
      .replace(new RegExp(`^  ${some}: .*,\\n`, 'gm'), '')
      .replace(new RegExp(`\\['${some}', [^\\]]*\\],`, 'g'), '')
      .replace(new RegExp(`\\b(?:id|p\\.of) === '${some}'`, 'g'), 'false');
    const left = new RegExp(`'${some}'|^  ${some}\\b.*`, 'm').exec(contents);
    if (left) throw new Error(`${path} still has ${left[0]}`);
    return { contents, loader: 'ts' };
  });
} });

/**
 * `make` has a function for every game but the tide, by its id in games.json. `app` is for the phone app: where it goes,
 * with only the games of app/games.json, for fingers, without mods, and nothing in it tells of the other games.
 */
export async function makeLobby({ level, make, web, edit = false, app = '' }) {
  const all = listGames(), has = app && JSON.parse(readFileSync('app/games.json', 'utf8')).map((g) => g.id);
  const games = app ? all.filter((g) => has.includes(g.id)) : all, out = app || (edit ? 'dist/lobby-edit' : 'dist/lobby');
  // The hall is the same everywhere, so every game there has to have its bay, and no bay a game that is not there. In the
  // app the bay of a game that it does not have is an empty one.
  const bays = JSON.parse(readFileSync('lobby/src/hall/bays.json', 'utf8'), (_, v) => (app && typeof v === 'string' && all.some((g) => g.id === v) && !has.includes(v) ? null : v)), there = Object.values(bays).flat(2).filter((id) => typeof id === 'string');
  if (there.sort().join() !== games.map((g) => g.id).sort().join()) throw new Error(`lobby/src/hall/bays.json has ${there}\nthe ${app ? 'app' : 'lobby'} has ${games.map((g) => g.id)}`);
  const common = { bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning' };
  rmSync(out, { recursive: true, force: true });
  mkdirSync(`${out}/games`, { recursive: true });
  cpSync('lobby/page.html', `${out}/index.html`);
  for (const d of ['art', 'fonts', 'film']) cpSync(`lobby/${d}`, `${out}/${d}`, { recursive: true, filter: (f) => { const [, id] = /([a-z]+)-[a-z]+\.\w+$/.exec(f) ?? []; return !app || !id || id === 'hall' || d === 'fonts' || has.includes(id); } });
  cpSync('app/web/fonts/smiley-latin.woff2', `${out}/fonts/smiley-latin.woff2`);
  cpSync('extension/icons/icon-128.png', `${out}/icon.png`);

  // Everybody there is a picture of, with the names they have in the tide, which knows them all.
  const names = {};
  for (const l of TONGUES) names[l] = (await load(`games/city/i18n/${l}.ts`)).game.tide.heroes;
  const who = {};
  for (const [id, [file, name]] of Object.entries(WHO)) if (games.some((g) => g.id === id)) who[id] = ((all) => (Array.isArray(all) ? all : Object.keys(all)))((await load(file))[name]).map((h) => h.id ?? h);
  // The order of the rows of art/cast.webp, which lobby/sheet.py makes.
  const sheet = JSON.parse(readFileSync('lobby/cast.json', 'utf8'));
  if (sheet.join() !== Object.keys(names.zh).join()) throw new Error('somebody new: write lobby/cast.json again and run python3 lobby/sheet.py');
  const cast = Object.fromEntries(Object.keys(names.zh).map((id) => [id, { row: sheet.indexOf(id), name: Object.fromEntries(TONGUES.map((l) => [l, names[l][id].name])) }]));
  // The mods, as the pages of the website have them.
  let mods = [];
  if (!app) {
    await web();
    mods = Function(`${readFileSync('dist/arcade/mods.js', 'utf8').replace('BROWSIEGE_MODS =', 'return')}`)();
    for (const f of ['arcade.js', 'mods.js']) cpSync(`dist/arcade/${f}`, `${out}/games/${f}`);
    for (const id of ['plain', ...mods.map((m) => m.id)]) cpSync(`games/city/web/shots/${id}.jpg`, `${out}/art/mod-${id}.jpg`);
  }
  const most = await seats(games);
  const people = { name: 'cast', setup(b) {
    b.onResolve({ filter: /^virtual:cast$/ }, () => ({ path: 'cast', namespace: 'cast' }));
    b.onLoad({ filter: /.*/, namespace: 'cast' }, () => ({ contents: `export const CAST = ${JSON.stringify(cast)}; export const WHO = ${JSON.stringify(who)}; export const MODS = ${JSON.stringify(mods.map(({ id, name, about }) => ({ id, name, about })))}; export const GAMES = ${JSON.stringify(games.map(({ id, kind, paint, ink, name, line, boosts, shared }) => ({ id, kind, paint, ink, name, line, boosts, shared, most: most[id] })))};` }));
  } };
  // What the hall itself can be given: the samples, and what runs in the frame of a mod that is a script.
  const inner = app ? '' : (await build({ ...common, entryPoints: ['lobby/src/mod-frame.ts'], write: false })).outputFiles[0].text;
  const samples = app ? [] : readdirSync('lobby/mods').filter((f) => /\.(js|json)$/.test(f)).sort((a, b) => a.endsWith('.js') - b.endsWith('.js') || (a < b ? -1 : 1)).map((file) => ({ file, text: readFileSync(`lobby/mods/${file}`, 'utf8') }));
  const extras = { name: 'hall-mods', setup(b) {
    b.onResolve({ filter: /^virtual:hall-mods$/ }, () => ({ path: 'hall-mods', namespace: 'hall-mods' }));
    b.onLoad({ filter: /.*/, namespace: 'hall-mods' }, () => ({ contents: `export const SAMPLES = ${JSON.stringify(samples)}; export const FRAME = ${JSON.stringify(inner)};` }));
  } };
  const yard = { name: 'bays', setup(b) { b.onLoad({ filter: /hall\/bays\.json$/ }, () => ({ contents: JSON.stringify(bays), loader: 'json' })); } };
  await build({ ...common, entryPoints: ['lobby/src/main.ts'], outfile: `${out}/lobby.js`, plugins: [people, extras, yard, ...(app ? [without([...all.map((g) => g.id).filter((id) => !has.includes(id)), 'city'])] : [])], define: { IN_APP: String(!!app) } });
  // To arrange the hall, and to test that, it takes no games.
  if (edit) { for (const d of ['games', 'film']) rmSync(`${out}/${d}`, { recursive: true, force: true }); return out; }
  await build({ ...common, entryPoints: ['lobby/src/inside.ts'], outfile: `${out}/games/inside.js` });
  await build({ ...common, entryPoints: ['lobby/src/tune.ts'], outfile: `${out}/games/tune.js` });

  const page = (id, text) => {
    const put = text.replace(/<meta name="claude:search"[^>]*>\n/, '').replace(/<meta name="viewport"[^>]*>/, (m) => `${m}\n<script src="inside.js"></script>`);
    if (!put.includes('src="inside.js"')) throw new Error(`${id}: no viewport to put inside.js behind`);
    if (put.includes('data-from=')) throw new Error(`${id}: a style that it shares is not in it`);
    writeFileSync(`${out}/games/${id}.html`, put);
  };
  for (const { id } of games.filter((g) => g.id !== 'tide')) {
    if (!make[id]) throw new Error(`lobby/games.json: nobody makes ${id}`);
    await make[id]();
    cpSync(`dist/${id}/${id}.js`, `${out}/games/${id}.js`);
    if (existsSync(`dist/${id}/heroes`)) cpSync(`dist/${id}/heroes`, `${out}/games/heroes`, { recursive: true });
    page(id, pageOf(id));
  }

  if (!app) page('mod', readFileSync('lobby/mod.html', 'utf8'));

  // The tide. The name of its field is the key of its results: the same in every language, and the same as on the website.
  await build({ ...common, entryPoints: ['games/city/src/web.ts'], outfile: `${out}/games/game.js` });
  for (const d of ['noto.woff2', 'play']) cpSync(`games/city/web/${d}`, `${out}/games/${d}`, { recursive: true });
  // In the app it was `field` from the first version on.
  const fields = app ? { touch: 'field' } : { touch: 'tide-field', keys: 'tide-wide' };
  for (const l of TONGUES) for (const [kind, file] of Object.entries(fields)) {
    mkdirSync(`${out}/games/tide/${l}`, { recursive: true });
    writeFileSync(`${out}/games/tide/${l}/${file}.html`, level(kind, l).replace('<html ', '<html data-hall="lobby:" ').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="../../">\n<script src="tune.js"></script>'));
  }
  const field = "stage.src = touch ? 'level-sale.html' : 'level-sale-wide.html';", tide = readFileSync('games/city/web/index.html', 'utf8');
  if (!tide.includes(field)) throw new Error('games/city/web/index.html has changed: the line that names its field');
  if (app && !/const touch = .*;/.test(tide)) throw new Error('games/city/web/index.html has changed: whether it is for fingers');
  const own = tide.replace(field, () => `stage.src = \`tide/\${document.documentElement.lang.slice(0, 2)}/${app ? 'field' : "${touch ? 'tide-field' : 'tide-wide'}"}.html\`;`);
  page('tide', app ? own.replace(/const touch = .*;/, 'const touch = true;') : own);
  return `${out}, ${games.length} games`;
}

/** How each of these games is played together, as `virtual:online`. */
function rules(list) {
  const games = list.map((g) => [g.id, `games/${g.id === 'tide' ? 'city' : g.id}/src/online.ts`]), missing = games.filter(([, file]) => !existsSync(file));
  if (missing.length) throw new Error(`cannot be played together: ${missing.map(([id]) => id)}`);
  return { name: 'online', setup(b) {
    b.onResolve({ filter: /^virtual:online$/ }, () => ({ path: 'online', namespace: 'online' }));
    b.onLoad({ filter: /.*/, namespace: 'online' }, () => ({ resolveDir: '.', contents: `${games.map(([, file], i) => `import { online as g${i} } from './${file}';`).join('\n')}\nexport const GAMES = { ${games.map(([id], i) => `${id}: g${i}`).join(', ')} };` }));
  } };
}
/** How many can play each of them together. Only these numbers go into the lobby, not the rules. */
async function seats(list) {
  const { outputFiles } = await build({ stdin: { contents: "export { GAMES } from 'virtual:online';", resolveDir: '.' }, bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'warning', plugins: [rules(list)] });
  const { GAMES } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  return Object.fromEntries(Object.entries(GAMES).map(([id, g]) => [id, g.seats[1]]));
}

/** The server behind the program for the computer, in one file, with the rules of every game and none of their pages. Beside it desktop/near.js with the package that it needs. */
export async function makeServer(out) {
  const online = rules(listGames());
  await build({ bundle: true, format: 'esm', platform: 'node', target: 'node22', minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['lobby/src/server.ts'], outfile: `${out}/server.js`, plugins: [online] });
  // That package is an older kind, which asks for the parts of Node in its own way.
  await build({ bundle: true, format: 'esm', platform: 'node', target: 'node22', logLevel: 'warning', legalComments: 'inline', entryPoints: ['desktop/near.js'], outfile: `${out}/near.js`, banner: { js: "import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);" } });
  return `${out}/server.js`;
}
