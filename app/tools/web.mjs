// The web files of the phone app, for `bun build.mjs --app`: the games as they are on the website, each page with
// the app's shell.js in front, and a first page. Paths are from the top of the repository.
// `--site` makes the same pages for browsers and for the program for the computer: there the tide has its wide level too.
import { pageOf } from '../../shared/tools/page.mjs';
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

/** `make` has a function for every game but the tide, by its id in app/games.json. */
export async function makeApp({ level, make, site }) {
  const games = JSON.parse(readFileSync('app/games.json', 'utf8')), own = games.filter((g) => g.id !== 'tide');
  const out = site ? 'dist/site' : process.env.APP_OUT || 'app/www';
  const { version, shell, feed } = JSON.parse(readFileSync('app/app.json', 'utf8'));
  const app = { version: process.env.APP_VERSION || version, shell, feed: process.env.APP_FEED || feed, test: process.env.APP_TEST || '' };
  const common = { bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning' };
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const { id } of own) {
    if (!make[id]) throw new Error(`app/games.json: nobody makes ${id}`);
    await make[id]();
    cpSync(`dist/${id}/${id}.js`, `${out}/${id}.js`);
  }
  await build({ ...common, entryPoints: ['games/city/src/web.ts'], outfile: `${out}/game.js` });
  for (const d of ['noto.woff2', 'play']) cpSync(`games/city/web/${d}`, `${out}/${d}`, { recursive: true });
  cpSync('app/web/fonts', `${out}/fonts`, { recursive: true });
  await build({ ...common, entryPoints: ['app/src/shell.ts', 'app/src/home.ts', 'app/src/pads.ts', 'app/src/hall.ts'], outdir: out, define: { APP: JSON.stringify(app), WAYS: JSON.stringify(Object.fromEntries(games.filter((g) => g.way).map((g) => [`${g.id}.html`, g.way]))) } });

  // The name of the page is the key of its results, so it is the same in every language.
  for (const lang of ['zh', 'en', 'fr', 'de', 'pt']) {
    mkdirSync(`${out}/tide/${lang}`, { recursive: true });
    for (const [kind, file] of Object.entries(site ? { touch: 'field', keys: 'wide' } : { touch: 'field' })) writeFileSync(`${out}/tide/${lang}/${file}.html`, level(kind, lang).replace('<html ', '<html data-hall="../../index.html" ').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="../../">\n<script src="pads.js"></script>'));
  }
  const page = (file, text) => {
    const head = app.test ? '<script src="shell.js"></script><script src="selftest.js"></script>' : '<script src="shell.js"></script>';
    const put = text.replace(/<meta name="claude:search"[^>]*>\n/, '').replace(/(<meta name="viewport"[^>]*>)/, (_, m) => `${m}\n${head}`);
    if (put === text) throw new Error(`${file}: no viewport to put shell.js behind`);
    writeFileSync(`${out}/${file}`, put);
  };
  const field = "stage.src = touch ? 'level-sale.html' : 'level-sale-wide.html';";
  const tide = readFileSync('games/city/web/index.html', 'utf8');
  // The website's page fills the window. Here that is the whole screen, so it has to stay clear of the notch.
  const swap = (text, a, b) => { if (!text.includes(a)) throw new Error(`games/city/web/index.html has changed: ${a}`); return text.replace(a, () => b); };
  let whole = swap(tide, field, `stage.src = \`tide/\${document.documentElement.lang.slice(0, 2)}/${site ? "${touch ? 'field' : 'wide'}" : 'field'}.html\`;`);
  whole = swap(whole, 'content="width=device-width,initial-scale=1"', 'content="width=device-width,initial-scale=1,viewport-fit=cover"');
  whole = swap(whole, 'view.content = `width=${asked = want}`', 'view.content = `width=${asked = want},viewport-fit=cover`');
  whole = swap(whole, '</style>', 'body{padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);box-sizing:border-box}\n</style>');
  whole = swap(whole, 'const w = innerWidth, h = innerHeight;', 'const p = getComputedStyle(document.body), top = parseFloat(p.paddingTop), w = innerWidth, h = innerHeight - top - parseFloat(p.paddingBottom);');
  whole = swap(whole, 'scale(${k})`);', 'scale(${k})`) + `;top:${top}px`;');
  page('tide.html', site ? whole : whole.replace(/const touch = .*;/, 'const touch = true;'));
  for (const { id } of own) page(`${id}.html`, pageOf(id));
  const face = (id) => `<img alt="" src="data:image/png;base64,${readFileSync(`shared/assets/${id === 'badger' ? 'player' : `heroes/${id}`}/right-1.png`).toString('base64')}">`;
  const card = (g) => `<a id="${g.id}" href="${g.id}.html" style="background:${g.paint};color:${g.ink}"><div><b></b><span></span></div><i>${g.cast.map(face).join('')}</i></a>`;
  page('index.html', readFileSync('app/web/index.html', 'utf8').replace('{{hall}}', () => ['badger', 'fox', 'penguin'].map(face).join('')).replace('{{games}}', () => games.map(card).join('\n')));
  // The lobby, where friends in one network meet. A browser cannot find them, so the website's list has no link to it, and
  // its package none of its files: the program for the computer brings them along by itself.
  if (!site) addLobby(`${out}/lobby`, '../', app.test ? ['selftest.js'] : []);
  if (app.test) await build({ ...common, entryPoints: ['app/test/selftest.ts'], outfile: `${out}/selftest.js`, define: { APP: JSON.stringify(app) } });
  return out;
}

/** Copies dist/lobby/ and puts the app's own first scripts into its pages. The films of the games would be half of the app. */
export function addLobby(out, up, more = [], films = false) {
  if (!existsSync('dist/lobby/lobby.js')) throw new Error('first bun build.mjs --lobby');
  cpSync('dist/lobby', out, { recursive: true });
  if (!films) rmSync(`${out}/film`, { recursive: true, force: true });
  const front = (file, script) => {
    const text = readFileSync(file, 'utf8'), put = text.replace(/(<meta name="viewport"[^>]*>)/, (_, m) => `${m}\n<script src="${script}"></script>`);
    if (put === text) throw new Error(`${file}: no viewport to put ${script} behind`);
    writeFileSync(file, put);
  };
  for (const s of [...more, 'hall.js']) front(`${out}/index.html`, up + s);
  for (const f of readdirSync(`${out}/games`)) if (f.endsWith('.html')) front(`${out}/games/${f}`, `../${up}pads.js`);
}
