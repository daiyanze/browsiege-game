// The web files of the phone app, for `bun build.mjs --app`: the lobby with only the games of app/games.json, started by
// app/src/hall.ts. Paths are from the top of the repository.
// `--site` makes the same games for browsers and for the program for the computer, with a plain list as the first page.
import { pageOf } from '../../shared/tools/page.mjs';
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { makeLobby } from '../../lobby/build.mjs';

const common = { bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning' };
const change = (file, ...pairs) => {
  let text = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (!text.includes(a)) throw new Error(`${file} has changed: ${a}`); text = text.replace(a, () => b); }
  writeFileSync(file, text);
};

/** `make` has a function for every game but the tide, by its id in app/games.json. */
export async function makeApp({ level, make, web }) {
  const games = JSON.parse(readFileSync('app/games.json', 'utf8')), out = process.env.APP_OUT || 'app/www';
  const { version, shell, feed } = JSON.parse(readFileSync('app/app.json', 'utf8'));
  const app = { version: process.env.APP_VERSION || version, shell, feed: process.env.APP_FEED || feed, test: process.env.APP_TEST || '' };
  await makeLobby({ level, make, web, app: out });
  const define = { APP: JSON.stringify(app), WAYS: JSON.stringify(Object.fromEntries(games.filter((g) => g.way).map((g) => [g.id, g.way]))) };
  await build({ ...common, entryPoints: ['app/src/hall.ts', ...(app.test ? ['app/test/selftest.ts'] : [])], outdir: out, entryNames: '[name]', define });
  await build({ ...common, entryPoints: ['app/src/frame.ts'], outdir: `${out}/games` });
  if (app.test) writeFileSync(`${out}/games/frame.js`, `addEventListener('error', (e) => top.dispatchEvent(new ErrorEvent('error', { message: location.pathname + ' ' + e.message })));\n${readFileSync(`${out}/games/frame.js`, 'utf8')}`);
  // The frame keeps clear of the notch and of the system's bars. Newer web views tell a page in a frame of them all the
  // same, and then it would keep clear of them a second time, so the games in the app are told that there are none.
  for (const f of readdirSync(`${out}/games`, { recursive: true }).map(String).filter((f) => /\.(html|js)$/.test(f))) {
    const text = readFileSync(`${out}/games/${f}`, 'utf8'), clear = text.replace(/env\(safe-area-inset-\w+(,\s*\w+)?\)/g, '0px');
    if (clear !== text) writeFileSync(`${out}/games/${f}`, clear);
  }
  change(`${out}/index.html`, ['<script src="lobby.js"></script>', `${app.test ? '<script src="selftest.js"></script>\n' : ''}<script src="hall.js"></script>`],
    ['content="width=device-width,initial-scale=1,viewport-fit=cover"', 'content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"'],
    ['</style>', `#stage{background:#000}iframe{left:var(--l);top:var(--t);width:calc(100% - var(--l) - var(--r));height:calc(100% - var(--t) - var(--b))}
#note{position:absolute;left:calc(var(--side) + var(--l));top:calc(14px + var(--t));max-width:34vw;font-size:13px;color:#e3c9b4}
@media(max-height:480px){#note{left:auto;right:calc(var(--side) + var(--r))}}
#modes .two:has(#multi[hidden]){grid-template-columns:minmax(0,1fr)}
</style>`]);
  for (const { id } of games) change(`${out}/games/${id}.html`, ['<script src="inside.js">', '<script src="frame.js"></script>\n<script src="inside.js">']);
  for (const l of readdirSync(`${out}/games/tide`)) change(`${out}/games/tide/${l}/field.html`, ['<script src="tune.js">', '<script src="frame.js"></script>\n<script src="tune.js">']);
  return out;
}

export async function makeSite({ level, make }) {
  const games = JSON.parse(readFileSync('app/games.json', 'utf8')), own = games.filter((g) => g.id !== 'tide'), out = 'dist/site';
  const { version } = JSON.parse(readFileSync('app/app.json', 'utf8'));
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const { id } of own) {
    if (!make[id]) throw new Error(`app/games.json: nobody makes ${id}`);
    await make[id]();
    cpSync(`dist/${id}/${id}.js`, `${out}/${id}.js`);
    if (existsSync(`dist/${id}/heroes`)) cpSync(`dist/${id}/heroes`, `${out}/heroes`, { recursive: true });
  }
  await build({ ...common, entryPoints: ['games/city/src/web.ts'], outfile: `${out}/game.js` });
  for (const d of ['noto.woff2', 'play']) cpSync(`games/city/web/${d}`, `${out}/${d}`, { recursive: true });
  cpSync('app/web/fonts', `${out}/fonts`, { recursive: true });
  cpSync('lobby/fonts/smiley.woff2', `${out}/fonts/smiley.woff2`);
  await build({ ...common, entryPoints: ['app/src/shell.ts', 'app/src/home.ts', 'app/src/pads.ts', 'app/src/desk.ts'], outdir: out, define: { APP: JSON.stringify({ version }) } });

  // The name of the page is the key of its results, so it is the same in every language.
  for (const lang of ['zh', 'en', 'fr', 'de', 'pt']) {
    mkdirSync(`${out}/tide/${lang}`, { recursive: true });
    for (const [kind, file] of Object.entries({ touch: 'field', keys: 'wide' })) writeFileSync(`${out}/tide/${lang}/${file}.html`, level(kind, lang).replace('<html ', '<html data-hall="../../index.html" ').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="../../">\n<script src="pads.js"></script>'));
  }
  const page = (file, text) => {
    const put = text.replace(/<meta name="claude:search"[^>]*>\n/, '').replace(/(<meta name="viewport"[^>]*>)/, (_, m) => `${m}\n<script src="shell.js"></script>`);
    if (put === text) throw new Error(`${file}: no viewport to put shell.js behind`);
    writeFileSync(`${out}/${file}`, put);
  };
  const field = "stage.src = touch ? 'level-sale.html' : 'level-sale-wide.html';";
  const tide = readFileSync('games/city/web/index.html', 'utf8');
  // The website's page fills the window. Here that is the whole screen, so it has to stay clear of the notch.
  const swap = (text, a, b) => { if (!text.includes(a)) throw new Error(`games/city/web/index.html has changed: ${a}`); return text.replace(a, () => b); };
  let whole = swap(tide, field, `stage.src = \`tide/\${document.documentElement.lang.slice(0, 2)}/\${touch ? 'field' : 'wide'}.html\`;`);
  whole = swap(whole, 'content="width=device-width,initial-scale=1"', 'content="width=device-width,initial-scale=1,viewport-fit=cover"');
  whole = swap(whole, 'view.content = `width=${asked = want}`', 'view.content = `width=${asked = want},viewport-fit=cover`');
  whole = swap(whole, '</style>', 'body{padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);box-sizing:border-box}\n</style>');
  whole = swap(whole, 'const w = innerWidth, h = innerHeight;', 'const p = getComputedStyle(document.body), top = parseFloat(p.paddingTop), w = innerWidth, h = innerHeight - top - parseFloat(p.paddingBottom);');
  whole = swap(whole, 'scale(${k})`);', 'scale(${k})`) + `;top:${top}px`;');
  page('tide.html', whole);
  for (const { id } of own) page(`${id}.html`, pageOf(id));
  const face = (id) => `<img alt="" src="data:image/png;base64,${readFileSync(`shared/assets/${id === 'badger' ? 'player' : `heroes/${id}`}/right-1.png`).toString('base64')}">`;
  const card = (g) => `<a id="${g.id}" href="${g.id}.html" style="background:${g.paint};color:${g.ink}"><div><b></b><span></span></div><i>${g.cast.map(face).join('')}</i></a>`;
  page('index.html', readFileSync('app/web/index.html', 'utf8').replace('{{hall}}', () => ['badger', 'fox', 'penguin'].map(face).join('')).replace('{{games}}', () => games.map(card).join('\n')));
  return out;
}

/** Copies dist/lobby/ for the program for the computer and puts the list's own first scripts into its pages. */
export function addLobby(out) {
  if (!existsSync('dist/lobby/lobby.js')) throw new Error('first bun build.mjs --lobby');
  rmSync(out, { recursive: true, force: true });
  cpSync('dist/lobby', out, { recursive: true });
  const front = (file, script) => {
    const text = readFileSync(file, 'utf8'), put = text.replace(/(<meta name="viewport"[^>]*>)/, (_, m) => `${m}\n<script src="${script}"></script>`);
    if (put === text) throw new Error(`${file}: no viewport to put ${script} behind`);
    writeFileSync(file, put);
  };
  front(`${out}/index.html`, '../desk.js');
  for (const f of readdirSync(`${out}/games`)) if (f.endsWith('.html')) front(`${out}/games/${f}`, '../../pads.js');
}
