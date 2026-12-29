// The web files of the phone app, for `node build.mjs --app`: the games as they are on the website, each page with
// the app's shell.js in front, and a first page. Paths are from the top of the repository.
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

export async function makeApp({ level, makeEscape, makeSiege }) {
  const out = process.env.APP_OUT || 'app/www';
  const { version, shell, feed } = JSON.parse(readFileSync('app/app.json', 'utf8'));
  const app = { version: process.env.APP_VERSION || version, shell, feed: process.env.APP_FEED || feed, test: process.env.APP_TEST || '' };
  const common = { bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning' };
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  await makeEscape();
  await makeSiege();
  for (const g of ['escape', 'siege']) cpSync(`dist-${g}/${g}.js`, `${out}/${g}.js`);
  await build({ ...common, entryPoints: ['src/game/web.ts'], outfile: `${out}/game.js` });
  for (const d of ['noto.woff2', 'play']) cpSync(`web/${d}`, `${out}/${d}`, { recursive: true });
  cpSync('app/web/fonts', `${out}/fonts`, { recursive: true });
  await build({ ...common, entryPoints: ['app/src/shell.ts', 'app/src/home.ts'], outdir: out, define: { APP: JSON.stringify(app) } });

  // The name of the page is the key of its results, so it is the same in every language.
  for (const lang of ['zh', 'en', 'fr', 'de', 'pt']) {
    mkdirSync(`${out}/tide/${lang}`, { recursive: true });
    writeFileSync(`${out}/tide/${lang}/field.html`, level('touch', lang).replace('<html ', '<html data-hall="../../index.html" ').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="../../">'));
  }
  const page = (file, text) => {
    const head = app.test ? '<script src="shell.js"></script><script src="selftest.js"></script>' : '<script src="shell.js"></script>';
    const put = text.replace(/<meta name="claude:search"[^>]*>\n/, '').replace(/(<meta name="viewport"[^>]*>)/, (_, m) => `${m}\n${head}`);
    if (put === text) throw new Error(`${file}: no viewport to put shell.js behind`);
    writeFileSync(`${out}/${file}`, put);
  };
  const field = "stage.src = touch ? 'level-sale.html' : 'level-sale-wide.html';";
  const tide = readFileSync('web/index.html', 'utf8');
  // The website's page fills the window. Here that is the whole screen, so it has to stay clear of the notch.
  const swap = (text, a, b) => { if (!text.includes(a)) throw new Error(`web/index.html has changed: ${a}`); return text.replace(a, () => b); };
  let own = swap(tide, field, 'stage.src = `tide/${document.documentElement.lang.slice(0, 2)}/field.html`;');
  own = swap(own, 'content="width=device-width,initial-scale=1"', 'content="width=device-width,initial-scale=1,viewport-fit=cover"');
  own = swap(own, 'view.content = `width=${asked = want}`', 'view.content = `width=${asked = want},viewport-fit=cover`');
  own = swap(own, '</style>', 'body{padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);box-sizing:border-box}\n</style>');
  own = swap(own, 'const w = innerWidth, h = innerHeight;', 'const p = getComputedStyle(document.body), top = parseFloat(p.paddingTop), w = innerWidth, h = innerHeight - top - parseFloat(p.paddingBottom);');
  own = swap(own, 'scale(${k})`);', 'scale(${k})`) + `;top:${top}px`;');
  page('tide.html', own.replace(/const touch = .*;/, 'const touch = true;'));
  for (const g of ['escape', 'siege']) page(`${g}.html`, readFileSync(`web/${g}.html`, 'utf8'));
  const face = (id) => `<img alt="" src="data:image/png;base64,${readFileSync(`assets/${id === 'badger' ? 'player' : `heroes/${id}`}/right-1.png`).toString('base64')}">`;
  const cast = { tide: ['badger', 'shark', 'peacock'], escape: ['fox', 'rabbit', 'frog'], siege: ['kangaroo', 'octopus', 'elephant'] };
  page('index.html', readFileSync('app/web/index.html', 'utf8').replace(/\{\{(\w+)\}\}/g, (_, g) => cast[g].map((id) => face(id)).join('')));
  if (app.test) await build({ ...common, entryPoints: ['app/test/selftest.ts'], outfile: `${out}/selftest.js`, define: { APP: JSON.stringify(app) } });
  return out;
}
