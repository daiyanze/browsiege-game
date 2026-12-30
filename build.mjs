// Build script: turns the art in assets/ into game data, bundles the three entry points
// and copies static files and icons.
// `bun build.mjs` writes dist/. `bun build.mjs --test` also writes dist-test/, the same
// extension with access to every site granted up front, for automated browser tests.
// `bun build.mjs --web` writes dist-web/, the popup tide on pages of our own, with mods.
// `bun build.mjs --app` writes only app/www/, the three games that the phone app carries. See app/README.md.
// `bun build.mjs --unpack` writes only dist-unpack/, the shooter with the bomb.
// `bun build.mjs --escape` writes only dist-escape/, the zombie escape.
// `bun build.mjs --siege` writes only dist-siege/, the tower defence.
// `bun build.mjs --closeall` writes only dist-closeall/, the side-scroller.
// `bun build.mjs --fighter` writes only dist-fighter/, the three against three fight.
// `bun build.mjs --combo` writes only dist-combo/, the keycap boss fight.
// `bun build.mjs --brawl` writes only dist-brawl/, the six against six brawl.
// `bun build.mjs --poker` writes only dist-poker/, Texas hold'em.
// `bun build.mjs --partners` writes only dist-partners/, the card game with hidden partners.
// `bun build.mjs --patience` writes only dist-patience/, the patiences.
// `bun build.mjs --legion` writes only dist-legion/, the four against four lanes.
// `bun build.mjs --run` writes only dist-run/, the side-scrolling shooter.
// `bun build.mjs --football` writes only dist-football/, the football match.
// `bun build.mjs --busyline` writes only dist-busyline/, 32 against 32 over five points.
// `bun build.mjs --hoops` writes only dist-hoops/, the three against three basketball.
// `bun build.mjs --blockade` writes only dist-blockade/, the sea battle.
// `bun build.mjs --climb` writes only dist-climb/, the race to the top.
// `bun build.mjs --bubbles` writes only dist-bubbles/, the message bubbles.
// `bun build.mjs --pool` writes only dist-pool/, the billiards game.
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { inflateSync } from 'node:zlib';

const test = process.argv.includes('--test');
const web = process.argv.includes('--web');

// ---- player sprite --------------------------------------------------------
// Reads the frames named in assets/player/sprite.json and writes them into a small
// generated module as palette-indexed text. The game draws them with fillRect, so no
// image has to be loaded inside the page (a page's content policy cannot block it).

const CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function pixelsFromSvg(text, file) {
  const vb = /viewBox="\s*0\s+0\s+(\d+)\s+(\d+)\s*"/.exec(text);
  if (!vb) throw new Error(`${file}: needs viewBox="0 0 W H" in whole pixels`);
  const w = +vb[1];
  const h = +vb[2];
  const px = Array.from({ length: h }, () => new Array(w).fill(null));
  for (const m of text.matchAll(/<rect\s([^>]*?)\/?>/g)) {
    const a = Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((x) => [x[1], x[2]]));
    if (!/^#[0-9a-f]{6}$/i.test(a.fill || '')) throw new Error(`${file}: every <rect> needs a #rrggbb fill`);
    for (let y = +a.y; y < +a.y + +a.height; y++) for (let x = +a.x; x < +a.x + +a.width; x++) if (px[y] && x < w) px[y][x] = a.fill.toLowerCase();
  }
  return { w, h, px };
}

function pixelsFromPng(buf, file) {
  let at = 8;
  let w = 0;
  let h = 0;
  let type = 0;
  const idat = [];
  while (at < buf.length) {
    const len = buf.readUInt32BE(at);
    const name = buf.toString('latin1', at + 4, at + 8);
    const data = buf.subarray(at + 8, at + 8 + len);
    if (name === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      type = data[9];
      if (data[8] !== 8 || (type !== 6 && type !== 2) || data[12] !== 0) throw new Error(`${file}: PNG must be 8-bit RGB or RGBA, not interlaced`);
    } else if (name === 'IDAT') idat.push(data);
    at += len + 12;
  }
  const bpp = type === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const l = x >= bpp ? out[y * stride + x - bpp] : 0;
      const u = y ? out[(y - 1) * stride + x] : 0;
      const ul = y && x >= bpp ? out[(y - 1) * stride + x - bpp] : 0;
      const pa = Math.abs(u - ul);
      const pb = Math.abs(l - ul);
      const pc = Math.abs(l + u - 2 * ul);
      const paeth = pa <= pb && pa <= pc ? l : pb <= pc ? u : ul;
      out[y * stride + x] = (v + [0, l, u, (l + u) >> 1, paeth][f]) & 255;
    }
  }
  const px = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      const i = y * stride + x * bpp;
      if (bpp === 4 && out[i + 3] < 128) return null;
      return '#' + [out[i], out[i + 1], out[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
    }),
  );
  return { w, h, px };
}

/** Reads the frames of one figure and its sprite.json. A figure without a left side gets its right one mirrored. */
function readFigure(dir) {
  const cfg = JSON.parse(readFileSync(`${dir}/sprite.json`, 'utf8'));
  // Each direction names its frames by file. The files are collected once and referred to by index.
  const DIRS = ['down', 'right', 'left', 'up'];
  const files = [];
  const index = (f) => {
    if (typeof f !== 'string') throw new Error('sprite.json: every direction needs idle, walk and attack files');
    if (!files.includes(f)) files.push(f);
    return files.indexOf(f);
  };
  const dirs = Object.fromEntries(DIRS.map((d) => {
    const c = cfg[d];
    if (d === 'left' && !c) return [d, null];
    if (!c || !Array.isArray(c.walk) || !c.walk.length) throw new Error(`sprite.json: direction "${d}" is missing or has no walk frames`);
    return [d, { idle: index(c.idle), walk: c.walk.map(index), attack: index(c.attack) }];
  }));
  const frames = files.map((f) => (f.endsWith('.svg') ? pixelsFromSvg(readFileSync(`${dir}/${f}`, 'utf8'), f) : pixelsFromPng(readFileSync(`${dir}/${f}`), f)));
  const { w, h } = frames[0];
  if (frames.some((f) => f.w !== w || f.h !== h)) throw new Error('player frames must all have the same size');
  const palette = [];
  const rows = frames.map((f) =>
    f.px.map((row) => row.map((c) => {
      if (!c) return '.';
      let i = palette.indexOf(c);
      if (i < 0) i = palette.push(c) - 1;
      if (i >= CHARS.length) throw new Error('player frames use more than 62 colours');
      return CHARS[i];
    }).join('')),
  );
  if (!dirs.left) delete dirs.left;
  return { w, h, scale: cfg.scale, anchor: cfg.anchor, radius: cfg.radius, dirs, palette, frames: rows };
}

function genPlayerArt() {
  const art = readFigure('assets/player');
  mkdirSync('src/game/generated', { recursive: true });
  writeFileSync(
    'src/game/generated/player-art.ts',
    '// Generated by build.mjs from assets/player. Do not edit by hand: replace the assets and rebuild.\n' +
      `export const PLAYER_ART = ${JSON.stringify(art, null, 1)};\n`,
  );
}

// The heroes of the popup tide, one folder each. Their pixels are packed as pairs of characters,
// a colour and how often it follows, because there will be many of them.
function genHeroArt() {
  const pack = (rows) => rows.join('').replace(/(.)\1*/g, (run, ch) => {
    let out = '';
    for (let n = run.length; n > 0; n -= CHARS.length) out += ch + CHARS[Math.min(n, CHARS.length) - 1];
    return out;
  });
  const all = {};
  for (const id of readdirSync('assets/heroes').filter((f) => !f.includes('.')).sort()) {
    const { radius, ...art } = readFigure(`assets/heroes/${id}`);
    all[id] = { ...art, frames: art.frames.map(pack) };
  }
  mkdirSync('src/game/generated', { recursive: true });
  writeFileSync(
    'src/game/generated/hero-art.ts',
    '// Generated by build.mjs from assets/heroes. Do not edit by hand: replace the assets and rebuild.\n' +
      `export const HERO_ART = ${JSON.stringify(all, null, 1)};\n`,
  );
}

// ---- Chrome's own texts -----------------------------------------------------
// The store description and the button tooltip follow the browser's language. Chrome wants
// them in _locales; they are written from src/i18n so that all text lives in one place.
const LOCALES = { en: 'en', de: 'de', fr: 'fr', pt_BR: 'pt', pt_PT: 'pt', zh_CN: 'zh', zh_TW: 'zh' };

async function writeLocales(out) {
  const res = await build({ entryPoints: ['src/i18n/system.ts'], bundle: true, format: 'esm', write: false });
  const { SYSTEM } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  for (const [dir, lang] of Object.entries(LOCALES)) {
    const t = SYSTEM[lang];
    mkdirSync(`${out}/_locales/${dir}`, { recursive: true });
    writeFileSync(`${out}/_locales/${dir}/messages.json`, JSON.stringify({ description: { message: t.storeDescription }, start: { message: t.start } }, null, 2) + '\n');
  }
}

async function make(out, minify, patchManifest) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const common = { bundle: true, format: 'iife', target: 'chrome111', minify, legalComments: 'none', logLevel: 'warning' };
  await build({ ...common, entryPoints: ['src/game/main.ts'], outfile: `${out}/game.js` });
  await build({ ...common, entryPoints: ['src/background.ts'], outfile: `${out}/background.js` });
  await build({ ...common, entryPoints: ['src/options.ts'], outfile: `${out}/options.js` });
  cpSync('static', out, { recursive: true });
  await writeLocales(out);
  for (const s of [16, 32, 48, 128]) cpSync(`assets/icons/icon-${s}.png`, `${out}/icon${s}.png`);
  if (patchManifest) {
    const m = JSON.parse(readFileSync(`${out}/manifest.json`, 'utf8'));
    patchManifest(m);
    writeFileSync(`${out}/manifest.json`, JSON.stringify(m, null, 2));
  }
}

// ---- pages of our own ---------------------------------------------------------
// The popup tide without the extension. dist-web/ has each level as a page, and arcade.js,
// which carries the game and the levels inside it to run them, with or without a mod, in a
// sandboxed frame that can load nothing.

const read = (f) => readFileSync(`web/${f}`, 'utf8');
/** Width of a title in ems, so that the level can make it fit. */
const ems = (s) => [...s].reduce((n, c) => n + (c > '\u2e80' ? 1 : c === ' ' ? 0.3 : 0.62), 0).toFixed(2);

function level(kind, lang) {
  const t = JSON.parse(read('levels/sale.json'))[lang];
  const all = { ...t, htmlLang: { zh: 'zh-CN', pt: 'pt-BR' }[lang] || lang, sEm: ems(t.sName) };
  return read(`levels/sale-${kind}.html`).replace(/\{\{(\w+)\}\}/g, (_, k) => {
    if (!(k in all)) throw new Error(`sale-${kind}.html: no text ${k} in ${lang}`);
    return String(all[k]).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  });
}

/** The files a level loads, as data URLs. In the sandbox there is nothing to load them from. */
function levelFiles(pages) {
  const names = new Set(pages.flatMap((h) => [...h.matchAll(/(?:src="|url\()([\w/-]+\.(?:svg|woff2))/g)].map((m) => m[1])));
  return Object.fromEntries([...names].map((f) => [f, `data:${f.endsWith('.svg') ? 'image/svg+xml' : 'font/woff2'};base64,${readFileSync(`web/${f}`).toString('base64')}`]));
}

/** Checks our own mods and writes them, as text, into one file for the page that lists them. */
async function listMods(out) {
  const { checkMod } = await import(`${pathToFileURL(resolve(out, 'check-mod.mjs')).href}?${Date.now()}`);
  const dirs = readdirSync('mods', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const list = dirs.map((dir) => {
    const script = existsSync(`mods/${dir}/mod.js`);
    const file = `mods/${dir}/mod.${script ? 'js' : 'json'}`;
    const text = readFileSync(file, 'utf8');
    let def;
    if (script) runInNewContext(text, { Browsiege: { mod: (d) => (def = d) } }, { filename: file, timeout: 1000 });
    else def = JSON.parse(text);
    const wrong = checkMod(def);
    if (def?.id !== dir) wrong.push(`id: must be the name of the folder, ${dir}`);
    if (wrong.length) throw new Error(`${file}\n  ${wrong.join('\n  ')}`);
    return { id: def.id, version: def.version, name: def.name, about: def.about, script, text };
  });
  writeFileSync(`${out}/mods.js`, `// Generated by build.mjs from mods/.\nBROWSIEGE_MODS = ${JSON.stringify(list).replace(/</g, '\\u003c')};\n`);
}

async function makeWeb() {
  const out = 'dist-web';
  const common = { bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning' };
  rmSync(out, { recursive: true, force: true });
  // The games that have a build of their own.
  const own = /^web\/(escape|siege|unpack|busyline|closeall|fighter|combo|brawl|run|football|hoops|climb|legion|partners|patience|poker|pool|blockade|bubbles)\.html$/;
  cpSync('web', out, { recursive: true, filter: (f) => !f.startsWith('web/levels') && !own.test(f) });
  cpSync('src/game/mod/api.ts', `${out}/browsiege-mod.d.ts`);
  for (const kind of ['touch', 'keys']) writeFileSync(`${out}/level-sale${kind === 'keys' ? '-wide' : ''}.html`, level(kind, 'zh'));
  await build({ ...common, entryPoints: ['src/game/web.ts'], outfile: `${out}/game.js` });
  const levels = Object.fromEntries(['touch', 'keys'].map((kind) => [kind, Object.fromEntries(['zh', 'en', 'fr', 'de', 'pt'].map((l) => [l, level(kind, l).replace('<script src="game.js"></script>\n', '')]))]));
  const parts = { name: 'parts', setup(b) {
    b.onResolve({ filter: /^virtual:parts$/ }, () => ({ path: 'parts', namespace: 'parts' }));
    b.onLoad({ filter: /.*/, namespace: 'parts' }, () => ({ contents: `export const GAME = ${JSON.stringify(readFileSync(`${out}/game.js`, 'utf8'))};\nexport const LEVELS = ${JSON.stringify(levels)};\nexport const FILES = ${JSON.stringify(levelFiles(Object.values(levels).flatMap((l) => Object.values(l))))};` }));
  } };
  await build({ ...common, entryPoints: ['src/web/arcade.ts'], outfile: `${out}/arcade.js`, plugins: [parts] });
  await build({ ...common, format: 'esm', platform: 'neutral', entryPoints: ['src/game/mod/check.ts'], outfile: `${out}/check-mod.mjs` });
  await listMods(out);
}

// ---- the escape -----------------------------------------------------------------
// A game of its own that shares only the badgers with the rest: dist-escape/index.html and one script.
async function makeEscape() {
  const out = 'dist-escape';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/escape.html', `${out}/index.html`);
  const team = { name: 'team', setup(b) {
    b.onResolve({ filter: /^virtual:team$/ }, () => ({ path: 'team', namespace: 'team' }));
    b.onLoad({ filter: /.*/, namespace: 'team' }, () => ({ contents: readFileSync('assets/escape/team.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', entryPoints: ['src/escape/main.ts'], outfile: `${out}/escape.js`, plugins: [team] });
}

if (process.argv.includes('--escape')) {
  await makeEscape();
  console.log('built dist-escape');
  process.exit();
}

// ---- the unpacking ---------------------------------------------------------------
// A shooter in rounds, seen through one's own eyes or from above. It borrows the escape's team
// and the weapons of the popup tide.
async function makeUnpack() {
  const out = 'dist-unpack';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/unpack.html', `${out}/index.html`);
  const team = { name: 'team', setup(b) {
    b.onResolve({ filter: /^virtual:team$/ }, () => ({ path: 'team', namespace: 'team' }));
    b.onLoad({ filter: /.*/, namespace: 'team' }, () => ({ contents: readFileSync('assets/escape/team.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', entryPoints: ['src/unpack/main.ts'], outfile: `${out}/unpack.js`, plugins: [team] });
}

if (process.argv.includes('--unpack')) {
  await makeUnpack();
  console.log('built dist-unpack');
  process.exit();
}

// ---- the siege ------------------------------------------------------------------
// A game of its own too. It borrows the pictures of the popup tide's foes.
async function makeSiege() {
  const out = 'dist-siege';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/siege.html', `${out}/index.html`);
  const animals = { name: 'animals', setup(b) {
    b.onResolve({ filter: /^virtual:animals$/ }, () => ({ path: 'animals', namespace: 'animals' }));
    b.onLoad({ filter: /.*/, namespace: 'animals' }, () => ({ contents: readFileSync('assets/siege/animals.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/siege/main.ts'], outfile: `${out}/siege.js`, plugins: [animals] });
}

if (process.argv.includes('--siege')) {
  await makeSiege();
  console.log('built dist-siege');
  process.exit();
}

// ---- the combo game ---------------------------------------------------------------
// A game of its own. Its heroes are those of the escape, its foes those of the popup tide.
async function makeCombo() {
  const out = 'dist-combo';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/combo.html', `${out}/index.html`);
  const team = { name: 'team', setup(b) {
    b.onResolve({ filter: /^virtual:team$/ }, () => ({ path: 'team', namespace: 'team' }));
    b.onLoad({ filter: /.*/, namespace: 'team' }, () => ({ contents: readFileSync('assets/escape/team.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/combo/main.ts'], outfile: `${out}/combo.js`, plugins: [team] });
}

if (process.argv.includes('--combo')) {
  await makeCombo();
  console.log('built dist-combo');
  process.exit();
}

// ---- the brawl ------------------------------------------------------------------
// A game of its own. It takes its fighters, seen from the side, from the heroes' folders.
async function makeBrawl() {
  const out = 'dist-brawl';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/brawl.html', `${out}/index.html`);
  const { outputFiles } = await build({ entryPoints: ['src/brawl/data.ts'], bundle: true, format: 'esm', write: false });
  const { HEROES } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const pictures = Object.fromEntries(HEROES.map((id) => [id, ['0', '1', '2', 'hit'].map((n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'assets/player' : `assets/heroes/${id}`}/right-${n}.png`).toString('base64')}`)]));
  const fighters = { name: 'fighters', setup(b) {
    b.onResolve({ filter: /^virtual:fighters$/ }, () => ({ path: 'fighters', namespace: 'fighters' }));
    b.onLoad({ filter: /.*/, namespace: 'fighters' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/brawl/main.ts'], outfile: `${out}/brawl.js`, plugins: [fighters] });
}

if (process.argv.includes('--brawl')) {
  await makeBrawl();
  console.log('built dist-brawl');
  process.exit();
}

// ---- the card game --------------------------------------------------------------
// A game of its own. The heroes sit around the table and are seen from the front.
async function makePartners() {
  const out = 'dist-partners';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/partners.html', `${out}/index.html`);
  const folders = ['badger', ...readdirSync('assets/heroes').filter((f) => !f.includes('.')).sort()];
  const pictures = Object.fromEntries(folders.map((id) => [id, ['down-0', 'down-hit', 'right-0', 'right-hit'].map((n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'assets/player' : `assets/heroes/${id}`}/${n}.png`).toString('base64')}`)]));
  const faces = { name: 'faces', setup(b) {
    b.onResolve({ filter: /^virtual:faces$/ }, () => ({ path: 'faces', namespace: 'faces' }));
    b.onLoad({ filter: /.*/, namespace: 'faces' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/partners/main.ts'], outfile: `${out}/partners.js`, plugins: [faces] });
}

if (process.argv.includes('--partners')) {
  await makePartners();
  console.log('built dist-partners');
  process.exit();
}

// ---- poker ----------------------------------------------------------------------
// Another card game with the heroes around the table. Everybody of the list can be played, so all of them are in it.
async function makePoker() {
  const out = 'dist-poker';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/poker.html', `${out}/index.html`);
  const { outputFiles } = await build({ entryPoints: ['src/content/cast.ts'], bundle: true, format: 'esm', write: false });
  const { CAST } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const pictures = Object.fromEntries(CAST.map((id) => [id, ['down-0', 'down-hit', 'right-0', 'right-hit'].map((n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'assets/player' : `assets/heroes/${id}`}/${n}.png`).toString('base64')}`)]));
  const faces = { name: 'faces', setup(b) {
    b.onResolve({ filter: /^virtual:faces$/ }, () => ({ path: 'faces', namespace: 'faces' }));
    b.onLoad({ filter: /.*/, namespace: 'faces' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/poker/main.ts'], outfile: `${out}/poker.js`, plugins: [faces] });
}

if (process.argv.includes('--poker')) {
  await makePoker();
  console.log('built dist-poker');
  process.exit();
}

// ---- the patiences --------------------------------------------------------------
// The other card game. It only needs the three animals on the court cards.
async function makePatience() {
  const out = 'dist-patience';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/patience.html', `${out}/index.html`);
  const faces = { name: 'faces', setup(b) {
    b.onResolve({ filter: /^virtual:faces$/ }, () => ({ path: 'faces', namespace: 'faces' }));
    b.onLoad({ filter: /.*/, namespace: 'faces' }, () => ({ contents: `export default ${JSON.stringify(Object.fromEntries(['raccoon', 'flamingo', 'lion'].map((id) => [id, ['0', 'hit'].map((n) => `data:image/png;base64,${readFileSync(`assets/heroes/${id}/down-${n}.png`).toString('base64')}`)])))};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/patience/main.ts'], outfile: `${out}/patience.js`, plugins: [faces] });
}

if (process.argv.includes('--patience')) {
  await makePatience();
  console.log('built dist-patience');
  process.exit();
}

// ---- the side-scroller ----------------------------------------------------------------
// Another game of its own, with the animals from the side: how they stand and the moves tools/heroes/moves.mjs adds.
async function makeCloseall() {
  const out = 'dist-closeall';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/closeall.html', `${out}/index.html`);
  const { outputFiles } = await build({ stdin: { contents: "export * from './src/closeall/data'; export * from './src/closeall/looks';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { HEROES, POSES, PICS } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const png = (id, side, n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'assets/player' : `assets/heroes/${id}`}/${side}-${n}.png`).toString('base64')}`;
  // The badger's key can be read from both sides, the others are mirrored.
  const pictures = Object.fromEntries(HEROES.map((id) => [id, (id === 'badger' ? ['right', 'left'] : ['right']).flatMap((side) => POSES.map((n) => png(id, side, n)))]));
  // Their blows are larger pictures, a set for each hero.
  const blows = Object.fromEntries(HEROES.map((id) => [id, (id === 'badger' ? ['', '-left'] : ['']).flatMap((side) => PICS[id].map((n) => png(id, 'fight', n + side)))]));
  const fighters = { name: 'fighters', setup(b) {
    b.onResolve({ filter: /^virtual:fighters$/ }, () => ({ path: 'fighters', namespace: 'fighters' }));
    b.onLoad({ filter: /.*/, namespace: 'fighters' }, () => ({ contents: `export default ${JSON.stringify(pictures)}; export const BLOWS = ${JSON.stringify(blows)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/closeall/main.ts'], outfile: `${out}/closeall.js`, plugins: [fighters] });
}

// ---- the fight, three against three ----------------------------------------------------
// The larger pictures of tools/heroes/fight.mjs, and everybody else as a crowd that watches.
async function makeFighter() {
  const out = 'dist-fighter';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/fighter.html', `${out}/index.html`);
  const { outputFiles } = await build({ stdin: { contents: "export { HEROES } from './src/fighter/data'; export { PICS } from './src/fighter/kits';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { HEROES, PICS } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const png = (id, name) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'assets/player' : `assets/heroes/${id}`}/${name}.png`).toString('base64')}`;
  // The badger's key can be read from both sides, the others are mirrored. One file for each hero, so that a page only asks for the six who fight. See `fetchHero` in src/fighter/render.ts.
  mkdirSync(`${out}/heroes`);
  for (const id of HEROES) writeFileSync(`${out}/heroes/${id}.js`, `(window.fighterPictures??={}).${id}=${JSON.stringify((id === 'badger' ? ['', '-left'] : ['']).flatMap((side) => PICS[id].map((n) => png(id, `fight-${n}${side}`))))};\n`);
  const crowd = ['owl', 'cat', 'lion', 'duck', 'octopus', 'frog', 'koala', 'parrot', 'pig', 'snail', 'llama', 'zebra', 'crab', 'cow', 'seal', 'tiger', 'bat', 'sheep', 'beaver', 'hippo', 'monkey', 'panda', 'raccoon', 'mole'].map((id) => [png(id, 'right-0'), png(id, 'right-hit')]);
  const ring = { name: 'ring', setup(b) {
    b.onResolve({ filter: /^virtual:ring$/ }, () => ({ path: 'ring', namespace: 'ring' }));
    b.onLoad({ filter: /.*/, namespace: 'ring' }, () => ({ contents: `export const CROWD = ${JSON.stringify(crowd)}; export const FACES = ${JSON.stringify(Object.fromEntries(HEROES.map((id) => [id, png(id, 'right-0')])))};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/fighter/main.ts'], outfile: `${out}/fighter.js`, plugins: [ring] });
}

if (process.argv.includes('--fighter')) {
  await makeFighter();
  console.log('built dist-fighter');
  process.exit();
}

if (process.argv.includes('--closeall')) {
  await makeCloseall();
  console.log('built dist-closeall');
  process.exit();
}

// ---- the shooter ----------------------------------------------------------------
// A game of its own. Its heroes have poses without a weapon, drawn by tools/run/draw.mjs.
async function makeRun() {
  const out = 'dist-run';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/run.html', `${out}/index.html`);
  const png = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`;
  // The order is POSES in src/run/render.ts. The blow is the one everybody has already.
  const poses = ['stand', 'run-0', 'run-1', 'run-2', 'run-3', 'crouch', 'air', 'throw', 'down'];
  const pictures = {
    heroes: Object.fromEntries(['badger', 'kangaroo', 'gorilla', 'fox'].map((id) => [id, [...poses.map((p) => png(`assets/run/${id}/${p}.png`)), png(`${id === 'badger' ? 'assets/player' : `assets/heroes/${id}`}/right-hit.png`)]])),
    captives: Object.fromEntries(['panda', 'frog', 'rabbit', 'owl'].map((id) => [id, png(`assets/heroes/${id}/down-0.png`)])),
  };
  const runners = { name: 'runners', setup(b) {
    b.onResolve({ filter: /^virtual:runners$/ }, () => ({ path: 'runners', namespace: 'runners' }));
    b.onLoad({ filter: /.*/, namespace: 'runners' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/run/main.ts'], outfile: `${out}/run.js`, plugins: [runners] });
}

if (process.argv.includes('--run')) {
  await makeRun();
  console.log('built dist-run');
  process.exit();
}

// ---- the football -----------------------------------------------------------------
// A game of its own. Most pictures come from the heroes' folders, those of kicking and sliding from its own.
async function makeFootball() {
  const out = 'dist-football';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/football.html', `${out}/index.html`);
  const { outputFiles } = await build({ entryPoints: ['src/football/data.ts'], bundle: true, format: 'esm', write: false });
  const { TEAMS, LOOKS } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const file = (id, look) => { const own = `assets/football/${id}/${look}.png`; return existsSync(own) ? own : `assets/heroes/${id}/${look}.png`; };
  const pictures = Object.fromEntries(TEAMS.flat().map((id) => [id, LOOKS.map((look) => readFileSync(file(id, look)).toString('base64'))]));
  const players = { name: 'players', setup(b) {
    b.onResolve({ filter: /^virtual:players$/ }, () => ({ path: 'players', namespace: 'players' }));
    b.onLoad({ filter: /.*/, namespace: 'players' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/football/main.ts'], outfile: `${out}/football.js`, plugins: [players] });
}

if (process.argv.includes('--football')) {
  await makeFootball();
  console.log('built dist-football');
  process.exit();
}

// ---- the basketball ---------------------------------------------------------------
// A game of its own on the engine. Its players are the heroes with empty hands, from assets/hoops.
async function makeHoops() {
  const out = 'dist-hoops';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/hoops.html', `${out}/index.html`);
  const pictures = Object.fromEntries(readdirSync('assets/hoops').sort().map((id) => [id, ['down', 'right', 'up'].flatMap((d) => [0, 1, 2].map((n) => `data:image/png;base64,${readFileSync(`assets/hoops/${id}/${d}-${n}.png`).toString('base64')}`))]));
  const players = { name: 'players', setup(b) {
    b.onResolve({ filter: /^virtual:players$/ }, () => ({ path: 'players', namespace: 'players' }));
    b.onLoad({ filter: /.*/, namespace: 'players' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/hoops/main.ts'], outfile: `${out}/hoops.js`, plugins: [players] });
}

if (process.argv.includes('--hoops')) {
  await makeHoops();
  console.log('built dist-hoops');
  process.exit();
}

// ---- the busy line ---------------------------------------------------------------
// 32 against 32 over five points. It shares the team and the weapons with the unpacking.
async function makeBusyline() {
  const out = 'dist-busyline';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/busyline.html', `${out}/index.html`);
  const team = { name: 'team', setup(b) {
    b.onResolve({ filter: /^virtual:team$/ }, () => ({ path: 'team', namespace: 'team' }));
    b.onLoad({ filter: /.*/, namespace: 'team' }, () => ({ contents: readFileSync('assets/escape/team.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', entryPoints: ['src/busyline/main.ts'], outfile: `${out}/busyline.js`, plugins: [team] });
}

if (process.argv.includes('--busyline')) {
  await makeBusyline();
  console.log('built dist-busyline');
  process.exit();
}

// ---- the bubbles -----------------------------------------------------------------
// A game of its own on a field of tiles, with the figures of the escape.
async function makeBubbles() {
  const out = 'dist-bubbles';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/bubbles.html', `${out}/index.html`);
  const team = { name: 'team', setup(b) {
    b.onResolve({ filter: /^virtual:team$/ }, () => ({ path: 'team', namespace: 'team' }));
    b.onLoad({ filter: /.*/, namespace: 'team' }, () => ({ contents: readFileSync('assets/escape/team.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/bubbles/main.ts'], outfile: `${out}/bubbles.js`, plugins: [team] });
}

if (process.argv.includes('--bubbles')) {
  await makeBubbles();
  console.log('built dist-bubbles');
  process.exit(0);
}

// ---- the climb ------------------------------------------------------------------
// A game of its own with everybody from the cast, seen from the side, and from behind while they climb.
async function makeClimb() {
  const out = 'dist-climb';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/climb.html', `${out}/index.html`);
  const { outputFiles } = await build({ entryPoints: ['src/content/cast.ts'], bundle: true, format: 'esm', write: false });
  const { CAST } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const pictures = Object.fromEntries(CAST.map((id) => [id, ['right-0', 'right-1', 'right-2', 'right-hit', 'up-1', 'up-2'].map((n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'assets/player' : `assets/heroes/${id}`}/${n}.png`).toString('base64')}`)]));
  const climbers = { name: 'climbers', setup(b) {
    b.onResolve({ filter: /^virtual:climbers$/ }, () => ({ path: 'climbers', namespace: 'climbers' }));
    b.onLoad({ filter: /.*/, namespace: 'climbers' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/climb/main.ts'], outfile: `${out}/climb.js`, plugins: [climbers] });
}

if (process.argv.includes('--climb')) {
  await makeClimb();
  console.log('built dist-climb');
  process.exit();
}

// ---- the pool table ------------------------------------------------------------------
// A game of its own. Everybody from the cast is a player, or stands around the table.
async function makePool() {
  const out = 'dist-pool';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/pool.html', `${out}/index.html`);
  const { outputFiles } = await build({ entryPoints: ['src/content/cast.ts'], bundle: true, format: 'esm', write: false });
  const { CAST } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const pictures = Object.fromEntries(CAST.map((id) => [id, ['right-0', 'down-0'].map((n) => `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'assets/player' : `assets/heroes/${id}`}/${n}.png`).toString('base64')}`)]));
  // The knocks of a real table, see assets/pool/README.md.
  const clips = Object.fromEntries(['ball', 'break', 'tick', 'cue', 'rail', 'rail2', 'pot'].map((n) => [n, `data:audio/wav;base64,${readFileSync(`assets/pool/${n}.wav`).toString('base64')}`]));
  const players = { name: 'players', setup(b) {
    b.onResolve({ filter: /^virtual:players$/ }, () => ({ path: 'players', namespace: 'players' }));
    b.onLoad({ filter: /.*/, namespace: 'players' }, () => ({ contents: `export default ${JSON.stringify(pictures)};` }));
    b.onResolve({ filter: /^virtual:clips$/ }, () => ({ path: 'clips', namespace: 'clips' }));
    b.onLoad({ filter: /.*/, namespace: 'clips' }, () => ({ contents: `export default ${JSON.stringify(clips)};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', entryPoints: ['src/pool/main.ts'], outfile: `${out}/pool.js`, plugins: [players] });
}

if (process.argv.includes('--pool')) {
  await makePool();
  console.log('built dist-pool');
  process.exit();
}

// ---- the legion -----------------------------------------------------------------
// A game of its own. It shares the popups, the weapons and the animals with the rest.
async function makeLegion() {
  const out = 'dist-legion';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/legion.html', `${out}/index.html`);
  const animals = { name: 'animals', setup(b) {
    b.onResolve({ filter: /^virtual:animals$/ }, () => ({ path: 'animals', namespace: 'animals' }));
    b.onLoad({ filter: /.*/, namespace: 'animals' }, () => ({ contents: readFileSync('assets/legion/animals.png'), loader: 'dataurl' }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning', entryPoints: ['src/legion/main.ts'], outfile: `${out}/legion.js`, plugins: [animals] });
}

if (process.argv.includes('--legion')) {
  await makeLegion();
  console.log('built dist-legion');
  process.exit();
}

// ---- the sea battle -------------------------------------------------------------
// A game of its own. The ships and seas are drawn on the spot.
if (process.argv.includes('--blockade')) {
  const out = 'dist-blockade';
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync('web/blockade.html', `${out}/index.html`);
  // The real guns, and the animals for the flags.
  const guns = Object.fromEntries(readdirSync('assets/blockade').filter((f) => f.endsWith('.mp3')).map((f) => [f.slice(0, -4), `data:audio/mpeg;base64,${readFileSync(`assets/blockade/${f}`).toString('base64')}`]));
  const cast = [...readFileSync('src/content/cast.ts', 'utf8').split('] as const')[0].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  const crew = Object.fromEntries(cast.map((id) => [id, `data:image/png;base64,${readFileSync(`${id === 'badger' ? 'assets/player' : `assets/heroes/${id}`}/down-0.png`).toString('base64')}`]));
  const data = { name: 'blockade', setup(b) {
    b.onResolve({ filter: /^virtual:(guns|crew)$/ }, (a) => ({ path: a.path.slice(8), namespace: 'blockade' }));
    b.onLoad({ filter: /.*/, namespace: 'blockade' }, (a) => ({ contents: `export default ${JSON.stringify({ guns, crew }[a.path])};` }));
  } };
  await build({ bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'inline', logLevel: 'warning', entryPoints: ['src/blockade/main.ts'], outfile: `${out}/blockade.js`, plugins: [data] });
  console.log('built dist-blockade');
  process.exit();
}

genPlayerArt();
genHeroArt();
const site = process.argv.includes('--site');
if (site || process.argv.includes('--app')) {
  const { makeApp } = await import('./app/tools/web.mjs');
  console.log('built', await makeApp({ site, level, make: { escape: makeEscape, siege: makeSiege, brawl: makeBrawl, combo: makeCombo, legion: makeLegion, hoops: makeHoops, closeall: makeCloseall, football: makeFootball, busyline: makeBusyline, run: makeRun, climb: makeClimb, partners: makePartners, unpack: makeUnpack, pool: makePool, patience: makePatience } }));
  process.exit();
}
await make('dist', true);
if (test) {
  await make('dist-test', false, (m) => {
    m.host_permissions = ['<all_urls>'];
    delete m.optional_host_permissions;
  });
}
if (web) await makeWeb();
console.log('built', ['dist', test && 'dist-test', web && 'dist-web'].filter(Boolean).join(' + '));
