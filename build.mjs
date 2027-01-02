// Build script: turns the art in assets/ into game data, bundles the three entry points
// and copies static files and icons.
// `bun build.mjs` writes dist/extension/. `bun build.mjs --test` also writes dist/extension-test/, the same
// extension with access to every site granted up front, for automated browser tests.
// `bun build.mjs --web` writes dist/arcade/, the popup tide on pages of our own, with mods.
// `bun build.mjs --brawl`, or any other folder of games/, writes only that game, into dist/brawl/.
// `bun build.mjs --app` writes only app/www/, the hall of the phone app with the games that it carries. See app/README.md.
// `bun build.mjs --lobby` writes only dist/lobby/, the page from which every game is opened, with all of them. See lobby/README.md.
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { inflateSync } from 'node:zlib';

/** Every folder in games/ with a build.mjs is a game with a page of its own. */
const make = {};
for (const id of readdirSync('games').sort()) if (existsSync(`games/${id}/build.mjs`)) make[id] = (await import(`./games/${id}/build.mjs`)).default;
const asked = process.argv.slice(2).map((a) => a.replace(/^--/, '')).filter((a) => make[a]);
if (asked.length) {
  for (const id of asked) { await make[id](); console.log(`built dist/${id}`); }
  process.exit();
}

const test = process.argv.includes('--test');
const web = process.argv.includes('--web');

// ---- player sprite --------------------------------------------------------
// Reads the frames named in shared/assets/player/sprite.json and writes them into a small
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
  const art = readFigure('shared/assets/player');
  mkdirSync('games/city/src/generated', { recursive: true });
  writeFileSync(
    'games/city/src/generated/player-art.ts',
    '// Generated by build.mjs from shared/assets/player. Do not edit by hand: replace the assets and rebuild.\n' +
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
  for (const id of readdirSync('shared/assets/heroes').filter((f) => !f.includes('.')).sort()) {
    const { radius, ...art } = readFigure(`shared/assets/heroes/${id}`);
    all[id] = { ...art, frames: art.frames.map(pack) };
  }
  mkdirSync('games/city/src/generated', { recursive: true });
  writeFileSync(
    'games/city/src/generated/hero-art.ts',
    '// Generated by build.mjs from shared/assets/heroes. Do not edit by hand: replace the assets and rebuild.\n' +
      `export const HERO_ART = ${JSON.stringify(all, null, 1)};\n`,
  );
}

// ---- Chrome's own texts -----------------------------------------------------
// The store description and the button tooltip follow the browser's language. Chrome wants
// them in _locales; they are written from games/city/i18n so that all text lives in one place.
const LOCALES = { en: 'en', de: 'de', fr: 'fr', pt_BR: 'pt', pt_PT: 'pt', zh_CN: 'zh', zh_TW: 'zh' };

async function writeLocales(out) {
  const res = await build({ entryPoints: ['games/city/i18n/system.ts'], bundle: true, format: 'esm', write: false });
  const { SYSTEM } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  for (const [dir, lang] of Object.entries(LOCALES)) {
    const t = SYSTEM[lang];
    mkdirSync(`${out}/_locales/${dir}`, { recursive: true });
    writeFileSync(`${out}/_locales/${dir}/messages.json`, JSON.stringify({ description: { message: t.storeDescription }, start: { message: t.start } }, null, 2) + '\n');
  }
}

async function makeExtension(out, minify, patchManifest) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const common = { bundle: true, format: 'iife', target: 'chrome111', minify, legalComments: 'none', logLevel: 'warning' };
  await build({ ...common, entryPoints: ['games/city/src/main.ts'], outfile: `${out}/game.js` });
  await build({ ...common, entryPoints: ['extension/src/background.ts'], outfile: `${out}/background.js` });
  await build({ ...common, entryPoints: ['extension/src/options.ts'], outfile: `${out}/options.js` });
  cpSync('extension/static', out, { recursive: true });
  await writeLocales(out);
  for (const s of [16, 32, 48, 128]) cpSync(`extension/icons/icon-${s}.png`, `${out}/icon${s}.png`);
  if (patchManifest) {
    const m = JSON.parse(readFileSync(`${out}/manifest.json`, 'utf8'));
    patchManifest(m);
    writeFileSync(`${out}/manifest.json`, JSON.stringify(m, null, 2));
  }
}

// ---- pages of our own ---------------------------------------------------------
// The popup tide without the extension. dist/arcade/ has each level as a page, and arcade.js,
// which carries the game and the levels inside it to run them, with or without a mod, in a
// sandboxed frame that can load nothing.

const read = (f) => readFileSync(`games/city/web/${f}`, 'utf8');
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
  return Object.fromEntries([...names].map((f) => [f, `data:${f.endsWith('.svg') ? 'image/svg+xml' : 'font/woff2'};base64,${readFileSync(`games/city/web/${f}`).toString('base64')}`]));
}

/** Checks our own mods and writes them, as text, into one file for the page that lists them. */
async function listMods(out) {
  const { checkMod } = await import(`${pathToFileURL(resolve(out, 'check-mod.mjs')).href}?${Date.now()}`);
  const dirs = readdirSync('games/city/mods', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const list = dirs.map((dir) => {
    const script = existsSync(`games/city/mods/${dir}/mod.js`);
    const file = `games/city/mods/${dir}/mod.${script ? 'js' : 'json'}`;
    const text = readFileSync(file, 'utf8');
    let def;
    if (script) runInNewContext(text, { Browsiege: { mod: (d) => (def = d) } }, { filename: file, timeout: 1000 });
    else def = JSON.parse(text);
    const wrong = checkMod(def);
    if (def?.id !== dir) wrong.push(`id: must be the name of the folder, ${dir}`);
    if (wrong.length) throw new Error(`${file}\n  ${wrong.join('\n  ')}`);
    return { id: def.id, version: def.version, name: def.name, about: def.about, script, text };
  });
  writeFileSync(`${out}/mods.js`, `// Generated by build.mjs from games/city/mods/.\nBROWSIEGE_MODS = ${JSON.stringify(list).replace(/</g, '\\u003c')};\n`);
}

async function makeWeb() {
  const out = 'dist/arcade';
  const common = { bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning' };
  rmSync(out, { recursive: true, force: true });
    cpSync('games/city/web', out, { recursive: true, filter: (f) => !f.startsWith('games/city/web/levels') });
  cpSync('games/city/src/mod/api.ts', `${out}/browsiege-mod.d.ts`);
  for (const kind of ['touch', 'keys']) writeFileSync(`${out}/level-sale${kind === 'keys' ? '-wide' : ''}.html`, level(kind, 'zh'));
  await build({ ...common, entryPoints: ['games/city/src/web.ts'], outfile: `${out}/game.js` });
  const levels = Object.fromEntries(['touch', 'keys'].map((kind) => [kind, Object.fromEntries(['zh', 'en', 'fr', 'de', 'pt'].map((l) => [l, level(kind, l).replace('<script src="game.js"></script>\n', '')]))]));
  const parts = { name: 'parts', setup(b) {
    b.onResolve({ filter: /^virtual:parts$/ }, () => ({ path: 'parts', namespace: 'parts' }));
    b.onLoad({ filter: /.*/, namespace: 'parts' }, () => ({ contents: `export const GAME = ${JSON.stringify(readFileSync(`${out}/game.js`, 'utf8'))};\nexport const LEVELS = ${JSON.stringify(levels)};\nexport const FILES = ${JSON.stringify(levelFiles(Object.values(levels).flatMap((l) => Object.values(l))))};` }));
  } };
  await build({ ...common, entryPoints: ['games/city/arcade/arcade.ts'], outfile: `${out}/arcade.js`, plugins: [parts] });
  await build({ ...common, format: 'esm', platform: 'neutral', entryPoints: ['games/city/src/mod/check.ts'], outfile: `${out}/check-mod.mjs` });
  await listMods(out);
  await makeWorkshop(out, common);
}

/** workshop.js, with the texts that the AI reads and the script that tries its mods out. */
async function makeWorkshop(out, common) {
  const trial = await build({ ...common, entryPoints: ['games/city/arcade/trial.ts'], write: false });
  const text = (f) => readFileSync(f, 'utf8');
  const parts = {
    API: text('games/city/src/mod/api.ts'), CHECK: text('games/city/src/mod/check.ts'),
    EXAMPLES: ['static-coil', 'zombie-tab'].map((id) => text(`games/city/mods/${id}/mod.js`)), TRIAL: trial.outputFiles[0].text, SAMPLE: text('games/city/arcade/sample-mod.js'),
  };
  const guide = { name: 'guide', setup(b) {
    b.onResolve({ filter: /^virtual:guide$/ }, () => ({ path: 'guide', namespace: 'guide' }));
    b.onLoad({ filter: /.*/, namespace: 'guide' }, () => ({ contents: Object.entries(parts).map(([k, v]) => `export const ${k} = ${JSON.stringify(v)};`).join('\n') }));
  } };
  await build({ ...common, entryPoints: ['games/city/arcade/workshop.ts'], outfile: `${out}/workshop.js`, plugins: [guide] });
}

genPlayerArt();
genHeroArt();
if (process.argv.includes('--lobby')) {
  const { makeLobby, makeServer } = await import('./lobby/build.mjs');
  console.log('built', await makeLobby({ level, web: makeWeb, make, edit: process.argv.includes('--edit') }));
  // As the program for the computer has it, for tools/package.mjs.
  if (process.argv.includes('--hall')) { (await import('./app/tools/web.mjs')).addLobby('dist/hall'); console.log('built', await makeServer('dist/server')); }
  process.exit();
}
const site = process.argv.includes('--site');
if (site || process.argv.includes('--app')) {
  const { makeApp, makeSite } = await import('./app/tools/web.mjs');
  console.log('built', await (site ? makeSite : makeApp)({ level, make, web: makeWeb }));
  process.exit();
}
await makeExtension('dist/extension', true);
if (test) {
  await makeExtension('dist/extension-test', false, (m) => {
    m.host_permissions = ['<all_urls>'];
    delete m.optional_host_permissions;
  });
}
if (web) await makeWeb();
console.log('built', ['dist/extension', test && 'dist/extension-test', web && 'dist/arcade'].filter(Boolean).join(' + '));
